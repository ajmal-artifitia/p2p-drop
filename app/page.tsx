'use client';

import React, { useEffect, useState } from 'react';
import { useWebRTCStore } from '../store/useWebRTCStore';
import Dashboard from '../components/Dashboard';
import TVModeViewer from '../components/TVModeViewer';
import { Zap } from 'lucide-react';

export default function Home() {
  const { isTVMode, setTVMode, initializeLocalProfile, localName } = useWebRTCStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    initializeLocalProfile();
    const timer = setTimeout(() => {
      setMounted(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [initializeLocalProfile]);

  // Avoid Next.js server-side hydration mismatch by rendering after mount
  if (!mounted || !localName) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-zinc-100 font-sans">
        <div className="relative flex flex-col items-center">
          {/* Pulsing glow background */}
          <div className="absolute w-24 h-24 bg-indigo-500/20 rounded-full blur-2xl animate-pulse"></div>
          
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-600/30 animate-bounce mb-4 relative z-10">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <span className="text-xs font-mono text-zinc-500 tracking-widest uppercase animate-pulse">
            P2P Drop Secure
          </span>
        </div>
      </div>
    );
  }

  if (isTVMode) {
    return <TVModeViewer onClose={() => setTVMode(false)} />;
  }

  return <Dashboard />;
}
