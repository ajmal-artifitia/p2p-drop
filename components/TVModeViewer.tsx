'use client';

import React, { useEffect, useState } from 'react';
import { useWebRTCStore } from '../store/useWebRTCStore';
import QRCodeRenderer from './QRCodeRenderer';
import { Tv, Clock, Image as ImageIcon, X, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface TVModeViewerProps {
  onClose: () => void;
}

export default function TVModeViewer({ onClose }: TVModeViewerProps) {
  const {
    localName,
    activeTVImage,
    clearActiveTVImage,
    createOffer,
    pendingInvite,
  } = useWebRTCStore();

  const [time, setTime] = useState<string>('');
  const [showInviteOverlay, setShowInviteOverlay] = useState(true);

  // Clock ticks
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Automatically generate invitation Offer on TV Mode load so devices can instantly connect!
  useEffect(() => {
    createOffer().catch((err) => console.error('Failed to create TV offer:', err));
  }, [createOffer]);

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 flex flex-col justify-between overflow-hidden text-zinc-100 select-none">
      
      {/* Background Slideshow Image */}
      <div className="absolute inset-0 z-0 bg-black">
        <AnimatePresence mode="wait">
          {activeTVImage ? (
            <motion.img
              key={activeTVImage}
              src={activeTVImage}
              alt="Projected"
              className="w-full h-full object-contain"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.8, ease: 'easeInOut' }}
            />
          ) : (
            <motion.div
              key="standby"
              className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900 to-indigo-950/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="relative text-center max-w-lg px-6">
                {/* Floating ambient glow spheres */}
                <div className="absolute -top-12 -left-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl" />

                <Tv className="w-16 h-16 text-zinc-700 mx-auto mb-6 animate-pulse" />
                <h1 className="text-3xl font-black text-zinc-300 tracking-tight">TV STANDBY MODE</h1>
                <p className="text-sm text-zinc-500 mt-2 leading-relaxed">
                  Connect from your phone or PC by scanning the QR code, then drop images to project them instantly onto this screen.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Floating HUD elements */}
      {/* Top Bar */}
      <div className="relative z-10 w-full p-6 flex justify-between items-start bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-zinc-900/80 backdrop-blur-md rounded-xl border border-white/5 flex items-center justify-center">
            <Tv className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-zinc-100 tracking-wide uppercase">P2P Screen Cast</h2>
            <p className="text-xs text-zinc-400 font-mono">Peer ID: {localName}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Active Image Indicator */}
          {activeTVImage && (
            <button
              onClick={clearActiveTVImage}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900/80 backdrop-blur-md hover:bg-zinc-800 rounded-xl border border-white/5 text-xs font-semibold text-zinc-300 transition"
            >
              <ImageIcon className="w-4 h-4 text-emerald-400" />
              <span>Back to Standby</span>
            </button>
          )}

          {/* Toggle Invite Overlay */}
          <button
            onClick={() => setShowInviteOverlay((prev) => !prev)}
            className="px-3.5 py-1.5 bg-indigo-500/20 backdrop-blur-md hover:bg-indigo-500/30 text-indigo-300 text-xs font-bold rounded-xl border border-indigo-500/30 transition"
          >
            {showInviteOverlay ? 'Hide QR Code' : 'Show QR Code'}
          </button>

          {/* Clock */}
          <div className="px-3.5 py-1.5 bg-zinc-900/80 backdrop-blur-md rounded-xl border border-white/5 text-xs font-mono font-bold text-zinc-300 flex items-center gap-2">
            <Clock className="w-4 h-4 text-zinc-500" />
            <span>{time}</span>
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl text-rose-400 transition"
            title="Exit TV Mode"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating QR Connection Card Overlay */}
      <AnimatePresence>
        {showInviteOverlay && (
          <motion.div
            className="absolute bottom-6 left-6 z-20"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 20 }}
          >
            <div className="bg-zinc-900/90 backdrop-blur-lg border border-zinc-800 p-5 rounded-3xl shadow-2xl flex flex-col max-w-[280px]">
              <div className="text-center mb-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                  Quick Connect
                </span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Scan to drop files directly onto this TV
                </p>
              </div>

              {pendingInvite?.offerSDP ? (
                <div className="p-2 bg-white rounded-2xl flex justify-center shadow-lg">
                  <QRCodeRenderer
                    value={pendingInvite.offerSDP}
                    size={170}
                  />
                </div>
              ) : (
                <div className="h-[186px] flex flex-col items-center justify-center bg-zinc-950/50 rounded-2xl border border-zinc-800">
                  <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin mb-2"></div>
                  <span className="text-[10px] text-zinc-500">Generating invite...</span>
                </div>
              )}

              <p className="text-[9px] font-mono text-zinc-500 mt-3 text-center truncate">
                {localName}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connection notification hint */}
      <div className="absolute bottom-6 right-6 z-10 pointer-events-none">
        <div className="flex items-center gap-2 bg-zinc-900/60 backdrop-blur-md border border-white/5 px-4 py-2 rounded-2xl shadow-xl">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
          <span className="text-xs font-semibold text-zinc-300">TV Cast Signal Active</span>
        </div>
      </div>
    </div>
  );
}
