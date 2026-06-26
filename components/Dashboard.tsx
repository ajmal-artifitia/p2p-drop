'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useWebRTCStore, FileTransfer } from '../store/useWebRTCStore';
import ConnectionWizard from './ConnectionWizard';
import ProfileModal from './ProfileModal';
import {
  Monitor,
  Smartphone,
  Tv,
  Plus,
  History,
  Trash2,
  Download,
  AlertCircle,
  Clock,
  ShieldCheck,
  Zap,
  Info,
  CheckCircle,
  Eye,
  X,
  FileText,
  Video,
  FileImage,
  Sparkles,
} from 'lucide-react';

export default function Dashboard() {
  const {
    localName,
    localDeviceType,
    peers,
    transfers,
    isTVMode,
    setTVMode,
    clearTransfers,
    disconnectPeer,
    sendFile,
    cancelTransfer,
  } = useWebRTCStore();

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedPeerForUpload, setSelectedPeerForUpload] = useState<string | null>(null);
  const [previewFileUrl, setPreviewFileUrl] = useState<{ url: string; name: string; type: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trigger file selection for a specific peer
  const handlePeerClick = (peerId: string) => {
    setSelectedPeerForUpload(peerId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  // Handle manual file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && selectedPeerForUpload) {
      const file = e.target.files[0];
      sendFile(selectedPeerForUpload, file).catch((err) =>
        console.error('File transfer trigger failed:', err)
      );
    }
  };

  // Handle drag over/leave/drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const peerList = Object.values(peers);

      if (peerList.length === 1) {
        // Automatically send to the single connected peer
        sendFile(peerList[0].id, file).catch((err) =>
          console.error('File transfer trigger failed:', err)
        );
      } else if (peerList.length > 1) {
        // Multi-peer choice
        const choice = prompt(
          `Which device do you want to send "${file.name}" to?\nAvailable:\n` +
            peerList.map((p, i) => `${i + 1}. ${p.name}`).join('\n')
        );
        if (choice) {
          const idx = parseInt(choice) - 1;
          if (idx >= 0 && idx < peerList.length) {
            sendFile(peerList[idx].id, file).catch((err) =>
              console.error('File transfer trigger failed:', err)
            );
          }
        }
      } else {
        alert('Please connect a device first before transferring files.');
      }
    }
  };

  // Human-readable speed formatting
  const formatSpeed = (bytesPerSec: number) => {
    if (bytesPerSec === 0) return '0 B/s';
    const k = 1024;
    const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
    const i = Math.floor(Math.log(bytesPerSec) / Math.log(k));
    return parseFloat((bytesPerSec / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Human-readable file size formatting
  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Get matching icon for device types
  const getDeviceIcon = (type: 'desktop' | 'mobile' | 'tv', sizeClass = 'w-6 h-6') => {
    switch (type) {
      case 'mobile':
        return <Smartphone className={sizeClass} />;
      case 'tv':
        return <Tv className={sizeClass} />;
      default:
        return <Monitor className={sizeClass} />;
    }
  };

  // Get matching icon for files
  const getFileIcon = (type: string, sizeClass = 'w-5 h-5') => {
    if (type.startsWith('image/')) return <FileImage className={`${sizeClass} text-emerald-400`} />;
    if (type.startsWith('video/')) return <Video className={`${sizeClass} text-amber-400`} />;
    if (type.startsWith('audio/')) return <Video className={`${sizeClass} text-sky-400`} />;
    return <FileText className={`${sizeClass} text-indigo-400`} />;
  };

  const peerList = Object.values(peers);
  const transferList = Object.values(transfers).sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
      className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col relative font-sans selection:bg-indigo-500/30 selection:text-indigo-200"
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Drag & Drop Overlay */}
      {dragActive && (
        <div className="absolute inset-0 z-50 bg-indigo-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 border-4 border-dashed border-indigo-500 rounded-none pointer-events-none animate-pulse">
          <div className="p-6 bg-indigo-500/20 text-indigo-400 rounded-3xl mb-4 border border-indigo-500/30">
            <Plus className="w-12 h-12" />
          </div>
          <h2 className="text-2xl font-black text-indigo-200 tracking-tight">Drop your file anywhere</h2>
          <p className="text-sm text-indigo-400/80 mt-1">Files are transferred directly to peers securely</p>
        </div>
      )}

      {/* Main Header / Navigation */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/60 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/35">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-black tracking-tight text-white flex items-center gap-1">
                P2P Drop <span className="text-[10px] font-bold px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-full">Serverless</span>
              </span>
              <p className="text-[10px] text-zinc-500 font-mono tracking-wider uppercase">Direct WebRTC</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick TV Mode toggle */}
            <button
              onClick={() => setTVMode(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 active:bg-zinc-950 text-xs font-bold text-zinc-300 rounded-xl border border-zinc-800 transition"
            >
              <Tv className="w-4 h-4 text-indigo-400" />
              <span className="hidden sm:inline">TV Mode</span>
            </button>

            {/* Local profile trigger */}
            <button
              onClick={() => setShowProfileModal(true)}
              className="flex items-center gap-2.5 px-4 py-2 bg-indigo-500/10 hover:bg-indigo-500/25 text-indigo-400 text-xs font-bold rounded-xl border border-indigo-500/20 transition"
            >
              {getDeviceIcon(localDeviceType, 'w-4 h-4')}
              <span className="max-w-[120px] truncate">{localName}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Dashboard Body Content */}
      <main className="max-w-6xl w-full mx-auto px-4 py-8 flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-8 items-start">
        {/* Left column - Devices Radar & Connectivity */}
        <section className="lg:col-span-8 w-full flex flex-col gap-6">
          
          {/* Main Peer Interaction Radar Area */}
          <div className="bg-zinc-900/40 border border-zinc-800 rounded-3xl p-6 relative overflow-hidden flex flex-col items-center justify-center min-h-[420px] bg-radial-gradient">
            
            {/* Radar design grid circles */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-80 h-80 border border-zinc-800/60 rounded-full animate-pulse"></div>
              <div className="w-[450px] h-[450px] border border-zinc-800/30 rounded-full absolute"></div>
              <div className="w-[180px] h-[180px] border border-zinc-800/80 rounded-full absolute"></div>
            </div>

            {/* Floating particles or flares for dynamic look */}
            <div className="absolute top-10 left-12 w-1.5 h-1.5 bg-indigo-500/30 rounded-full blur-sm animate-ping" style={{ animationDuration: '3s' }}></div>
            <div className="absolute bottom-16 right-16 w-2 h-2 bg-emerald-500/20 rounded-full blur-sm animate-ping" style={{ animationDuration: '4s' }}></div>

            {peerList.length === 0 ? (
              /* Standby / No Connected Devices view */
              <div className="text-center max-w-sm z-10 py-10">
                <div className="w-16 h-16 bg-zinc-850 text-zinc-500 rounded-3xl flex items-center justify-center mx-auto mb-5 border border-zinc-800 shadow-inner">
                  {getDeviceIcon(localDeviceType, 'w-8 h-8')}
                </div>
                <h3 className="text-xl font-extrabold text-zinc-200 tracking-tight">Ready to Connect</h3>
                <p className="text-xs text-zinc-500 mt-2 leading-relaxed">
                  Open this website on another device (PC, tablet, TV, or phone) and complete the secure hand-shake to share files directly.
                </p>

                <button
                  onClick={() => setShowWizard(true)}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white rounded-xl shadow-lg shadow-indigo-600/20 active:scale-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Connect Device</span>
                </button>
              </div>
            ) : (
              /* Connected Devices Radar view */
              <div className="w-full flex flex-col items-center z-10">
                <span className="text-[10px] font-black tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-6 uppercase flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                  <span>Direct Link Established</span>
                </span>

                {/* Radar Grid of Devices */}
                <div className="flex flex-wrap items-center justify-center gap-6 max-w-2xl py-6">
                  {peerList.map((peer) => (
                    <button
                      key={peer.id}
                      onClick={() => handlePeerClick(peer.id)}
                      className="group flex flex-col items-center justify-center p-5 bg-zinc-900 hover:bg-indigo-950/20 border border-zinc-800 hover:border-indigo-500/30 w-36 h-36 rounded-2xl relative transition duration-300 text-center active:scale-95 shadow-lg"
                    >
                      <div className="w-12 h-12 bg-zinc-800 group-hover:bg-indigo-500/25 group-hover:text-indigo-400 text-zinc-300 rounded-xl flex items-center justify-center mb-3 border border-zinc-700/50 group-hover:border-indigo-500/20 transition duration-250">
                        {getDeviceIcon(peer.deviceType, 'w-6 h-6')}
                      </div>
                      <span className="text-xs font-bold text-zinc-200 truncate w-full group-hover:text-indigo-300">
                        {peer.name}
                      </span>
                      <span className="text-[9px] font-semibold text-zinc-500 mt-1 uppercase tracking-wider">
                        {peer.deviceType}
                      </span>

                      {/* Drop Indicator hint */}
                      <span className="absolute bottom-1.5 text-[9px] text-zinc-500 group-hover:text-indigo-400 group-hover:underline opacity-0 group-hover:opacity-100 transition duration-150">
                        Tap to Drop
                      </span>

                      {/* Disconnect hover utility */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Disconnect from ${peer.name}?`)) {
                            disconnectPeer(peer.id);
                          }
                        }}
                        className="absolute top-2 right-2 p-1 bg-zinc-950/60 hover:bg-rose-500/20 hover:text-rose-400 rounded-lg text-zinc-500 border border-zinc-800 transition opacity-0 group-hover:opacity-100"
                        title="Disconnect Device"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </button>
                  ))}
                </div>

                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() => setShowWizard(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300 border border-zinc-800 rounded-xl transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Sync Another Device</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Core Security & Connection Guidelines (Decentralized architecture proof) */}
          <div className="bg-zinc-900/20 border border-zinc-800/60 rounded-3xl p-5 flex items-start gap-4">
            <div className="p-3 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-2xl shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-zinc-200">100% Serverless & Secure</h4>
              <p className="text-xs text-zinc-500 leading-relaxed mt-1">
                Your files are streamed directly between browsers using **WebRTC DataChannels** with peer-to-peer encryption. File chunks are chunked dynamically in your browser memory and transfer directly to the receiving device. No server caches, storage limits, or network snoops.
              </p>
            </div>
          </div>
        </section>

        {/* Right column - Files Transfer Feed */}
        <section className="lg:col-span-4 w-full flex flex-col gap-6">
          <div className="bg-zinc-900/40 border border-zinc-800 rounded-3xl p-5 flex flex-col min-h-[420px] max-h-[640px] overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-zinc-400" />
                <h3 className="font-bold text-sm text-zinc-200">File Transfer Feed</h3>
              </div>
              {transferList.length > 0 && (
                <button
                  onClick={clearTransfers}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 hover:bg-zinc-800 rounded-lg text-xs font-semibold text-rose-400 transition"
                  title="Clear history"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto mt-4 space-y-3.5 pr-1.5">
              {transferList.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 text-zinc-500">
                  <Info className="w-8 h-8 text-zinc-700 mb-2" />
                  <p className="text-xs font-medium">No files shared yet</p>
                  <p className="text-[10px] text-zinc-600 mt-0.5">Drag files over or tap a connected device above</p>
                </div>
              ) : (
                transferList.map((tx) => {
                  const isSending = tx.direction === 'send';
                  const isCompleted = tx.status === 'completed';
                  const isTransferring = tx.status === 'transferring';
                  const isFailed = tx.status === 'failed';

                  return (
                    <div
                      key={tx.id}
                      className={`p-3.5 rounded-2xl border flex flex-col gap-2.5 transition duration-150 ${
                        isTransferring
                          ? 'bg-indigo-500/5 border-indigo-500/25'
                          : 'bg-zinc-950 border-zinc-900'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 bg-zinc-900 rounded-xl shrink-0">
                          {getFileIcon(tx.fileType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-zinc-100 truncate" title={tx.fileName}>
                            {tx.fileName}
                          </h4>
                          <p className="text-[10px] text-zinc-500 mt-0.5 flex flex-wrap items-center gap-1.5 font-mono">
                            <span>{formatSize(tx.fileSize)}</span>
                            <span>•</span>
                            <span>{isSending ? `To: ${tx.peerName}` : `From: ${tx.peerName}`}</span>
                          </p>
                        </div>
                      </div>

                      {/* Progress bar info */}
                      {isTransferring && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center text-[10px] font-bold text-zinc-400">
                            <span className="text-indigo-400 font-mono">{formatSpeed(tx.speed)}</span>
                            <span>{tx.progress}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 transition-all duration-150"
                              style={{ width: `${tx.progress}%` }}
                            ></div>
                          </div>
                        </div>
                      )}

                      {/* Completed / Action info */}
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-900/50">
                        <div className="flex items-center gap-1">
                          {isCompleted && (
                            <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Completed</span>
                            </span>
                          )}
                          {isFailed && (
                            <span className="text-[10px] font-bold text-rose-400 flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span className="truncate max-w-[150px]">{tx.error || 'Failed'}</span>
                            </span>
                          )}
                          {tx.status === 'pending' && (
                            <span className="text-[10px] font-semibold text-zinc-500 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 animate-spin" />
                              <span>Connecting...</span>
                            </span>
                          )}
                        </div>

                        {/* File actionable button triggers */}
                        <div className="flex gap-2">
                          {isTransferring && (
                            <button
                              onClick={() => cancelTransfer(tx.id)}
                              className="px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[10px] font-bold rounded-lg border border-rose-500/20 transition"
                            >
                              Cancel
                            </button>
                          )}
                          {!isSending && isCompleted && tx.fileUrl && (
                            <>
                              {/* Preview for inspectable types */}
                              {(tx.fileType.startsWith('image/') || tx.fileType.startsWith('video/') || tx.fileType === 'application/pdf') && (
                                <button
                                  onClick={() => setPreviewFileUrl({ url: tx.fileUrl!, name: tx.fileName, type: tx.fileType })}
                                  className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg border border-zinc-700 transition"
                                  title="Preview File"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              
                              {/* Direct download trigger */}
                              <a
                                href={tx.fileUrl}
                                download={tx.fileName}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-xs font-bold text-white rounded-lg shadow-sm transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download</span>
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer copyright */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-center">
          <p className="text-[10px] text-zinc-600 font-mono tracking-wide uppercase">
            P2P DROP • SECURE SERVERLESS TRANSMISSION
          </p>
          <p className="text-[10px] text-zinc-500 leading-relaxed max-w-sm sm:text-right">
            By avoiding central cloud servers entirely, transfers remain perfectly encrypted, rapid, and unmonitored.
          </p>
        </div>
      </footer>

      {/* Modals & Overlays */}
      {showProfileModal && (
        <ProfileModal onClose={() => setShowProfileModal(false)} />
      )}

      {showWizard && (
        <ConnectionWizard onClose={() => setShowWizard(false)} />
      )}

      {/* File Preview Overlay Modal */}
      {previewFileUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
          <div className="relative w-full max-w-4xl bg-zinc-900 border border-zinc-800 rounded-3xl p-4 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <span className="text-sm font-bold truncate max-w-md text-zinc-100">{previewFileUrl.name}</span>
              <button
                onClick={() => setPreviewFileUrl(null)}
                className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-black rounded-2xl flex items-center justify-center min-h-[300px]">
              {previewFileUrl.type.startsWith('image/') && (
                <img
                  src={previewFileUrl.url}
                  alt={previewFileUrl.name}
                  className="max-w-full max-h-[70vh] object-contain rounded-lg"
                />
              )}
              {previewFileUrl.type.startsWith('video/') && (
                <video
                  src={previewFileUrl.url}
                  className="max-w-full max-h-[70vh] rounded-lg"
                  controls
                  autoPlay
                />
              )}
              {previewFileUrl.type === 'application/pdf' && (
                <iframe
                  src={previewFileUrl.url}
                  className="w-full h-[65vh] rounded-lg border-none"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
