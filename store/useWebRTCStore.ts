import { create } from 'zustand';
import { RTC_CONFIG, optimizeSDP, encodeSDP, decodeSDP, generateDeviceName } from '../lib/webrtc';

export interface PeerInfo {
  id: string;
  name: string;
  deviceType: 'desktop' | 'mobile' | 'tv';
  connectionState: 'connecting' | 'connected' | 'disconnected';
  isInitiator: boolean;
}

export interface FileTransfer {
  id: string;
  peerId: string;
  peerName: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  direction: 'send' | 'receive';
  progress: number; // 0 to 100
  speed: number; // bytes per second
  status: 'pending' | 'transferring' | 'completed' | 'failed';
  error?: string;
  fileUrl?: string; // Object URL for received file downloads
  timestamp: number;
}

// Maps stored outside Zustand state to prevent circular/complex references
export const peerConnections = new Map<string, RTCPeerConnection>();
export const dataChannels = new Map<string, RTCDataChannel>();
export const fileChunksMap = new Map<string, ArrayBuffer[]>();

interface WebRTCStore {
  // Local profile
  localId: string;
  localName: string;
  localDeviceType: 'desktop' | 'mobile' | 'tv';
  
  // App options
  isTVMode: boolean;
  activeTVImage: string | null; // Currently displayed full screen image URL
  
  // Peer states
  peers: Record<string, PeerInfo>;
  
  // Transfers
  transfers: Record<string, FileTransfer>;
  
  // Outstanding invites
  pendingInvite: {
    peerId: string;
    offerSDP: string;
    iceGathered: boolean;
  } | null;

  pendingAnswer: {
    peerId: string;
    answerSDP: string;
    iceGathered: boolean;
  } | null;

  // Actions
  initializeLocalProfile: () => void;
  setLocalProfile: (name: string, deviceType: 'desktop' | 'mobile' | 'tv') => void;
  setTVMode: (enabled: boolean) => void;
  clearActiveTVImage: () => void;
  clearTransfers: () => void;
  
  // Connection Flow
  createOffer: () => Promise<string>;
  acceptOffer: (encodedOffer: string) => Promise<string>;
  completeConnection: (encodedAnswer: string) => Promise<void>;
  disconnectPeer: (peerId: string) => void;
  
  // Data Transfer
  sendFile: (peerId: string, file: File) => Promise<void>;
  cancelTransfer: (transferId: string) => void;
}

// Helper to determine device type based on user agent
function detectDeviceType(): 'desktop' | 'mobile' | 'tv' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('smart-tv') || ua.includes('smarttv') || ua.includes('googletv') || ua.includes('appletv') || ua.includes('hbbtv')) {
    return 'tv';
  }
  if (/mobile|android|iphone|ipad|phone/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

export const useWebRTCStore = create<WebRTCStore>((set, get) => ({
  localId: '',
  localName: '',
  localDeviceType: 'desktop',
  isTVMode: false,
  activeTVImage: null,
  peers: {},
  transfers: {},
  pendingInvite: null,
  pendingAnswer: null,

  initializeLocalProfile: () => {
    if (get().localId) return;
    const storedId = localStorage.getItem('p2p_drop_id') || Math.random().toString(36).substring(2, 11);
    const storedName = localStorage.getItem('p2p_drop_name') || generateDeviceName();
    const storedType = (localStorage.getItem('p2p_drop_type') as any) || detectDeviceType();
    
    localStorage.setItem('p2p_drop_id', storedId);
    localStorage.setItem('p2p_drop_name', storedName);
    localStorage.setItem('p2p_drop_type', storedType);

    set({
      localId: storedId,
      localName: storedName,
      localDeviceType: storedType,
      isTVMode: storedType === 'tv',
    });
  },

  setLocalProfile: (name, deviceType) => {
    localStorage.setItem('p2p_drop_name', name);
    localStorage.setItem('p2p_drop_type', deviceType);
    set({
      localName: name,
      localDeviceType: deviceType,
      isTVMode: deviceType === 'tv',
    });
  },

  setTVMode: (enabled) => {
    set({ isTVMode: enabled });
    if (!enabled) {
      set({ activeTVImage: null });
    }
  },

  clearActiveTVImage: () => {
    set({ activeTVImage: null });
  },

  clearTransfers: () => {
    const activeTransfers = { ...get().transfers };
    const clearedTransfers: Record<string, FileTransfer> = {};
    
    Object.keys(activeTransfers).forEach((id) => {
      const tx = activeTransfers[id];
      if (tx.status === 'transferring' || tx.status === 'pending') {
        clearedTransfers[id] = tx; // Keep active ones
      } else {
        // Clean up received object URLs to prevent memory leaks
        if (tx.direction === 'receive' && tx.fileUrl) {
          try {
            URL.revokeObjectURL(tx.fileUrl);
          } catch (e) {
            console.error(e);
          }
        }
      }
    });
    set({ transfers: clearedTransfers });
  },

  createOffer: async () => {
    const { localName, localDeviceType } = get();
    const peerId = Math.random().toString(36).substring(2, 11);

    // Clean up any existing connection under this ID
    if (peerConnections.has(peerId)) {
      peerConnections.get(peerId)?.close();
      peerConnections.delete(peerId);
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peerConnections.set(peerId, pc);

    const dc = pc.createDataChannel('file-transfer', { ordered: true });
    dataChannels.set(peerId, dc);

    set({
      pendingInvite: {
        peerId,
        offerSDP: '',
        iceGathered: false,
      },
    });

    setupDataChannel(peerId, dc);

    // ICE Gathering
    return new Promise<string>((resolve, reject) => {
      pc.onicecandidate = (event) => {
        if (!event.candidate) {
          // ICE gathering completed
          const finalSDP = pc.localDescription?.sdp || '';
          const encoded = encodeSDP(finalSDP, localName, localDeviceType);
          
          set((state) => ({
            pendingInvite: state.pendingInvite ? {
              ...state.pendingInvite,
              offerSDP: encoded,
              iceGathered: true,
            } : null,
          }));
          resolve(encoded);
        }
      };

      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch((err) => {
          console.error('Failed to create offer:', err);
          reject(err);
        });
    });
  },

  acceptOffer: async (encodedOffer) => {
    const { localName, localDeviceType } = get();
    const offerDetails = decodeSDP(encodedOffer);
    if (!offerDetails) {
      throw new Error('Invalid Offer code.');
    }

    const peerId = Math.random().toString(36).substring(2, 11);

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peerConnections.set(peerId, pc);

    set({
      pendingAnswer: {
        peerId,
        answerSDP: '',
        iceGathered: false,
      },
    });

    // Listen for data channel
    pc.ondatachannel = (event) => {
      const dc = event.channel;
      dataChannels.set(peerId, dc);
      setupDataChannel(peerId, dc);
    };

    // Add peer as connecting
    set((state) => ({
      peers: {
        ...state.peers,
        [peerId]: {
          id: peerId,
          name: offerDetails.name,
          deviceType: offerDetails.deviceType as any,
          connectionState: 'connecting',
          isInitiator: false,
        },
      },
    }));

    // Handle session description
    await pc.setRemoteDescription(
      new RTCSessionDescription({
        type: 'offer',
        sdp: offerDetails.sdp,
      })
    );

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    return new Promise<string>((resolve, reject) => {
      pc.onicecandidate = (event) => {
        if (!event.candidate) {
          // ICE gathering completed
          const finalSDP = pc.localDescription?.sdp || '';
          const encoded = encodeSDP(finalSDP, localName, localDeviceType);
          
          set((state) => ({
            pendingAnswer: state.pendingAnswer ? {
              ...state.pendingAnswer,
              answerSDP: encoded,
              iceGathered: true,
            } : null,
          }));
          resolve(encoded);
        }
      };
    });
  },

  completeConnection: async (encodedAnswer) => {
    const invite = get().pendingInvite;
    if (!invite) {
      throw new Error('No active invite session found.');
    }

    const answerDetails = decodeSDP(encodedAnswer);
    if (!answerDetails) {
      throw new Error('Invalid Answer code.');
    }

    const pc = peerConnections.get(invite.peerId);
    if (!pc) {
      throw new Error('WebRTC peer connection object not found.');
    }

    // Register peer in local list
    set((state) => ({
      peers: {
        ...state.peers,
        [invite.peerId]: {
          id: invite.peerId,
          name: answerDetails.name,
          deviceType: answerDetails.deviceType as any,
          connectionState: 'connecting',
          isInitiator: true,
        },
      },
      pendingInvite: null, // Done with invite
    }));

    await pc.setRemoteDescription(
      new RTCSessionDescription({
        type: 'answer',
        sdp: answerDetails.sdp,
      })
    );
  },

  disconnectPeer: (peerId) => {
    const pc = peerConnections.get(peerId);
    if (pc) {
      pc.close();
      peerConnections.delete(peerId);
    }
    const dc = dataChannels.get(peerId);
    if (dc) {
      dc.close();
      dataChannels.delete(peerId);
    }

    set((state) => {
      const updatedPeers = { ...state.peers };
      delete updatedPeers[peerId];
      return { peers: updatedPeers };
    });
  },

  sendFile: async (peerId, file) => {
    const dc = dataChannels.get(peerId);
    if (!dc || dc.readyState !== 'open') {
      throw new Error('Data channel is not open or available.');
    }

    const transferId = 'tx_' + Math.random().toString(36).substring(2, 11);
    const peer = get().peers[peerId];
    
    const newTransfer: FileTransfer = {
      id: transferId,
      peerId,
      peerName: peer ? peer.name : 'Unknown Device',
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'application/octet-stream',
      direction: 'send',
      progress: 0,
      speed: 0,
      status: 'pending',
      timestamp: Date.now(),
    };

    set((state) => ({
      transfers: {
        ...state.transfers,
        [transferId]: newTransfer,
      },
    }));

    // Send metadata packet
    dc.send(
      JSON.stringify({
        type: 'meta',
        id: transferId,
        name: file.name,
        size: file.size,
        mime: file.type,
      })
    );

    // Update state to transferring
    set((state) => ({
      transfers: {
        ...state.transfers,
        [transferId]: {
          ...state.transfers[transferId],
          status: 'transferring',
          timestamp: Date.now(),
        },
      },
    }));

    const CHUNK_SIZE = 16384; // 16KB optimal chunk size
    let offset = 0;
    const startTime = Date.now();

    const sendChunks = () => {
      while (offset < file.size) {
        // Handle backpressure
        if (dc.bufferedAmount > 64 * 1024) {
          dc.onbufferedamountlow = () => {
            dc.onbufferedamountlow = null;
            sendChunks();
          };
          return;
        }

        const slice = file.slice(offset, offset + CHUNK_SIZE);
        const reader = new FileReader();

        reader.onload = (e) => {
          const buffer = e.target?.result as ArrayBuffer;
          if (dc.readyState !== 'open') {
            set((state) => ({
              transfers: {
                ...state.transfers,
                [transferId]: {
                  ...state.transfers[transferId],
                  status: 'failed',
                  error: 'Connection closed during transfer',
                },
              },
            }));
            return;
          }

          dc.send(buffer);
          offset += buffer.byteLength;

          const progress = Math.min(100, Math.round((offset / file.size) * 100));
          const elapsed = (Date.now() - startTime) / 1000;
          const speed = elapsed > 0 ? Math.round(offset / elapsed) : 0;

          set((state) => ({
            transfers: {
              ...state.transfers,
              [transferId]: {
                ...state.transfers[transferId],
                progress,
                speed,
              },
            },
          }));

          if (offset >= file.size) {
            // Signal end of transfer
            dc.send(
              JSON.stringify({
                type: 'end',
                id: transferId,
              })
            );

            set((state) => ({
              transfers: {
                ...state.transfers,
                [transferId]: {
                  ...state.transfers[transferId],
                  status: 'completed',
                  progress: 100,
                },
              },
            }));
          } else {
            sendChunks();
          }
        };

        reader.readAsArrayBuffer(slice);
        return; // pause sync while reader loads
      }
    };

    sendChunks();
  },

  cancelTransfer: (transferId) => {
    const tx = get().transfers[transferId];
    if (!tx) return;

    const dc = dataChannels.get(tx.peerId);
    if (dc && dc.readyState === 'open') {
      dc.send(JSON.stringify({ type: 'cancel', id: transferId }));
    }

    set((state) => ({
      transfers: {
        ...state.transfers,
        [transferId]: {
          ...state.transfers[transferId],
          status: 'failed',
          error: 'Cancelled',
        },
      },
    }));
  },
}));

// Helper to configure a Data Channel with proper receivers and triggers
function setupDataChannel(peerId: string, dc: RTCDataChannel) {
  dc.binaryType = 'arraybuffer';

  dc.onopen = () => {
    useWebRTCStore.setState((state) => {
      const updatedPeers = { ...state.peers };
      if (updatedPeers[peerId]) {
        updatedPeers[peerId].connectionState = 'connected';
      }
      return { peers: updatedPeers };
    });
  };

  dc.onclose = () => {
    useWebRTCStore.setState((state) => {
      const updatedPeers = { ...state.peers };
      if (updatedPeers[peerId]) {
        updatedPeers[peerId].connectionState = 'disconnected';
      }
      return { peers: updatedPeers };
    });
    // Clean up connections if they disconnect
    setTimeout(() => {
      const currentPeer = useWebRTCStore.getState().peers[peerId];
      if (currentPeer && currentPeer.connectionState === 'disconnected') {
        useWebRTCStore.getState().disconnectPeer(peerId);
      }
    }, 5000);
  };

  dc.onerror = () => {
    useWebRTCStore.setState((state) => {
      const updatedPeers = { ...state.peers };
      if (updatedPeers[peerId]) {
        updatedPeers[peerId].connectionState = 'disconnected';
      }
      return { peers: updatedPeers };
    });
  };

  dc.onmessage = (event) => {
    const state = useWebRTCStore.getState();

    if (typeof event.data === 'string') {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'meta') {
          // incoming file transfer metadata
          const { id, name, size, mime } = msg;
          fileChunksMap.set(id, []);

          useWebRTCStore.setState((prev) => ({
            transfers: {
              ...prev.transfers,
              [id]: {
                id,
                peerId,
                peerName: prev.peers[peerId]?.name || 'Unknown Device',
                fileName: name,
                fileSize: size,
                fileType: mime || 'application/octet-stream',
                direction: 'receive',
                progress: 0,
                speed: 0,
                status: 'transferring',
                timestamp: Date.now(),
              },
            },
          }));
        } else if (msg.type === 'end') {
          const transferId = msg.id;
          const chunks = fileChunksMap.get(transferId) || [];
          const tx = state.transfers[transferId];

          if (tx && chunks.length > 0) {
            const blob = new Blob(chunks, { type: tx.fileType });
            const url = URL.createObjectURL(blob);

            useWebRTCStore.setState((prev) => ({
              transfers: {
                ...prev.transfers,
                [transferId]: {
                  ...prev.transfers[transferId],
                  status: 'completed',
                  progress: 100,
                  fileUrl: url,
                },
              },
            }));

            // TV Mode Image Auto-Display
            if (useWebRTCStore.getState().isTVMode && tx.fileType.startsWith('image/')) {
              useWebRTCStore.setState({ activeTVImage: url });
            }
          }
        } else if (msg.type === 'cancel') {
          const transferId = msg.id;
          useWebRTCStore.setState((prev) => ({
            transfers: {
              ...prev.transfers,
              [transferId]: {
                ...prev.transfers[transferId],
                status: 'failed',
                error: 'Sender cancelled the transfer',
              },
            },
          }));
        }
      } catch (err) {
        console.error('Error parsing signaling message:', err);
      }
    } else {
      // Binary chunk received
      // Find the active incoming transfer for this peer
      const transfersList = Object.values(useWebRTCStore.getState().transfers);
      const activeIncomingTx = transfersList.find(
        (tx) => tx.peerId === peerId && tx.direction === 'receive' && tx.status === 'transferring'
      );

      if (activeIncomingTx) {
        const chunks = fileChunksMap.get(activeIncomingTx.id);
        if (chunks) {
          chunks.push(event.data);
          
          const currentSize = chunks.reduce((acc, c) => acc + c.byteLength, 0);
          const progress = Math.min(100, Math.round((currentSize / activeIncomingTx.fileSize) * 100));
          const elapsed = (Date.now() - activeIncomingTx.timestamp) / 1000;
          const speed = elapsed > 0 ? Math.round(currentSize / elapsed) : 0;

          useWebRTCStore.setState((prev) => ({
            transfers: {
              ...prev.transfers,
              [activeIncomingTx.id]: {
                ...prev.transfers[activeIncomingTx.id],
                progress,
                speed,
              },
            },
          }));
        }
      }
    }
  };
}
