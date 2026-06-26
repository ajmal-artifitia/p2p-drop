'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, ExternalLink } from 'lucide-react';

interface QRCodeRendererProps {
  value: string;
  size?: number;
  label?: string;
}

export default function QRCodeRenderer({ value, size = 250, label }: QRCodeRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (canvasRef.current && value) {
      QRCode.toCanvas(
        canvasRef.current,
        value,
        {
          width: size,
          margin: 2,
          color: {
            dark: '#18181b', // zinc-900
            light: '#ffffff',
          },
        },
        (err) => {
          if (err) console.error('Error generating QR code:', err);
        }
      );
    }
  }, [value, size]);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-4 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 shadow-xl max-w-sm mx-auto">
      <div className="relative p-3 bg-white rounded-xl overflow-hidden mb-4">
        <canvas ref={canvasRef} className="max-w-full rounded-md" />
      </div>

      {label && (
        <p className="text-sm font-medium text-zinc-300 mb-3 text-center">{label}</p>
      )}

      <div className="w-full flex gap-2">
        <button
          onClick={copyToClipboard}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-900 text-zinc-200 text-sm font-medium rounded-xl border border-zinc-700/50 transition duration-150 shadow-sm"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-zinc-400" />
              <span>Copy Code</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
