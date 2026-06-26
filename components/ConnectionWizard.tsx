'use client';

import React, { useState, useEffect } from 'react';
import { useWebRTCStore } from '../store/useWebRTCStore';
import QRCodeRenderer from './QRCodeRenderer';
import QRScanner from './QRScanner';
import { QrCode, Scan, AlertTriangle, X, Check, Laptop, Smartphone, Tv } from 'lucide-react';

interface ConnectionWizardProps {
  onClose: () => void;
}

export default function ConnectionWizard({ onClose }: ConnectionWizardProps) {
  const {
    createOffer,
    acceptOffer,
    completeConnection,
    pendingInvite,
    pendingAnswer,
    peers,
  } = useWebRTCStore();

  const [activeTab, setActiveTab] = useState<'invite' | 'scan'>('invite');
  const [activeScanner, setActiveScanner] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-generate offer when the modal loads, so the inviter QR is always ready!
  useEffect(() => {
    let active = true;
    const initInvite = async () => {
      setLoading(true);
      try {
        if (active) {
          await createOffer();
        }
      } catch (err: any) {
        if (active) setError(err.message || 'Failed to initialize invitation.');
      } finally {
        if (active) setLoading(false);
      }
    };
    initInvite();
    return () => {
      active = false;
    };
  }, [createOffer]);

  // When we scan any QR code, let's process it automatically
  const handleScanData = async (data: string) => {
    setLoading(true);
    setError(null);
    try {
      if (data.includes('"s":') || data.includes('"n":')) {
        // It's a valid encoded SDP JSON structure!
        if (data.includes('"type":"offer"') || !pendingInvite) {
          // This is an invitation/offer from the host, so we act as the receiver
          await acceptOffer(data);
          // Show the generated answer QR code
          setActiveTab('invite'); 
        } else {
          // This is an answer from the receiver, so we act as the host
          await completeConnection(data);
          onClose(); // Direct linked! Close modal
        }
      } else {
        // Try direct base64 decode check
        const decoded = atob(data);
        if (decoded.includes('"s":')) {
          if (decoded.includes('"type":"offer"') || !pendingInvite) {
            await acceptOffer(data);
            setActiveTab('invite');
          } else {
            await completeConnection(data);
            onClose();
          }
        } else {
          throw new Error('Unsupported or invalid QR Code format.');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Scanning failed. Ensure it is a valid P2P Drop QR Code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800/60 mb-5">
          <div>
            <h3 className="text-lg font-black text-zinc-100 tracking-tight">Direct Link</h3>
            <p className="text-xs text-zinc-400">Connect screen to screen</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab Controls */}
        <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1 rounded-2xl mb-6 border border-zinc-850">
          <button
            onClick={() => setActiveTab('invite')}
            className={`flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-xl transition duration-150 ${
              activeTab === 'invite'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>My QR Code</span>
          </button>
          <button
            onClick={() => setActiveScanner(true)}
            className="flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-xl text-zinc-400 hover:text-zinc-200 transition duration-150"
          >
            <Scan className="w-4 h-4" />
            <span>Scan QR Code</span>
          </button>
        </div>

        {/* Dynamic Display Area */}
        {activeTab === 'invite' && (
          <div className="space-y-5 text-center">
            {pendingAnswer ? (
              // Display the Receiver's Answer QR Code
              <div className="space-y-4">
                <span className="text-[10px] font-black tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full uppercase">
                  Step 2: Show Answer QR
                </span>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mx-auto">
                  Show this QR code back to the Host device to instantly complete the secure connection.
                </p>
                {pendingAnswer.answerSDP ? (
                  <QRCodeRenderer value={pendingAnswer.answerSDP} size={220} />
                ) : (
                  <div className="h-[220px] bg-zinc-950 rounded-2xl flex items-center justify-center border border-zinc-800">
                    <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>
            ) : (
              // Display standard Invitation/Offer QR Code
              <div className="space-y-4">
                <span className="text-[10px] font-black tracking-widest text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full uppercase">
                  Show to other device
                </span>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mx-auto">
                  Scan this QR code from the other device. Once scanned, tap the button below to scan back their answer!
                </p>

                {pendingInvite?.offerSDP ? (
                  <QRCodeRenderer value={pendingInvite.offerSDP} size={220} />
                ) : (
                  <div className="h-[220px] bg-zinc-950 rounded-2xl flex items-center justify-center border border-zinc-800">
                    <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    onClick={() => setActiveScanner(true)}
                    disabled={!pendingInvite?.offerSDP}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-bold text-white rounded-xl transition duration-150 shadow-md"
                  >
                    <Scan className="w-4 h-4" />
                    <span>Scan Answer QR to Complete</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live scanner trigger */}
        {activeScanner && (
          <QRScanner
            onScan={(data) => {
              setActiveScanner(false);
              handleScanData(data);
            }}
            onClose={() => setActiveScanner(false)}
          />
        )}

        <div className="mt-6 pt-4 border-t border-zinc-800/60 text-center">
          <p className="text-[10px] text-zinc-500 font-mono">
            No central coordination • All transfers are 100% serverless
          </p>
        </div>
      </div>
    </div>
  );
}
