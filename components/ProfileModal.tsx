'use client';

import React, { useState } from 'react';
import { useWebRTCStore } from '../store/useWebRTCStore';
import { Monitor, Smartphone, Tv, Check, User, X } from 'lucide-react';

interface ProfileModalProps {
  onClose: () => void;
}

export default function ProfileModal({ onClose }: ProfileModalProps) {
  const { localName, localDeviceType, setLocalProfile } = useWebRTCStore();
  const [name, setName] = useState(localName);
  const [deviceType, setDeviceType] = useState<'desktop' | 'mobile' | 'tv'>(localDeviceType);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      setLocalProfile(name.trim(), deviceType);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl animate-fade-in">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-200 transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-zinc-800 rounded-2xl">
            <User className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-zinc-100">Local Device Profile</h3>
            <p className="text-xs text-zinc-400">Customize how other devices see you</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Nickname Input */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 block">
              Device Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-zinc-950 border border-zinc-800 text-zinc-100 placeholder-zinc-600 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition"
              placeholder="e.g. Speed Falcon"
              maxLength={25}
              required
            />
          </div>

          {/* Device Type Select */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 block">
              Device Type
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { type: 'desktop', label: 'PC / Laptop', icon: Monitor },
                { type: 'mobile', label: 'Mobile / Tablet', icon: Smartphone },
                { type: 'tv', label: 'TV / Display', icon: Tv },
              ].map((item) => {
                const IconComponent = item.icon;
                const isSelected = deviceType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setDeviceType(item.type as any)}
                    className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition duration-200 text-center relative ${
                      isSelected
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-400'
                        : 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <IconComponent className="w-6 h-6 mb-2" />
                    <span className="text-xs font-medium">{item.label}</span>
                    {isSelected && (
                      <div className="absolute top-2 right-2 bg-indigo-500 text-white rounded-full p-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium text-sm rounded-2xl border border-zinc-700/50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-sm rounded-2xl transition shadow-md shadow-indigo-600/25"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
