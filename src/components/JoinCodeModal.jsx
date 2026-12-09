import React, { useState } from 'react';
import { Loader2, X } from 'lucide-react';

export function JoinCodeModal({ isOpen, onClose, onJoinCode }) {
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const extractCode = (raw) => {
    const trimmed = raw.trim();
    try {
      if (trimmed.includes('session=') || trimmed.includes('code=')) {
        const u = new URL(trimmed.startsWith('http') ? trimmed : `https://x.local/${trimmed}`);
        return (u.searchParams.get('session') || u.searchParams.get('code') || '').toUpperCase();
      }
    } catch {
      // fall back to raw code
    }
    return trimmed.toUpperCase();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsed = extractCode(codeInput);
    if (!parsed) {
      setError('Please enter a session code or invite link.');
      return;
    }

    setIsLoading(true);
    setError('');
    const result = await onJoinCode(parsed);
    setIsLoading(false);

    if (!result.ok) {
      setError(result.message || 'No session found for that code.');
      return;
    }

    setCodeInput('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171514]/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#171514]/15 bg-[#f5f2f0] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-meta text-[10px] tracking-[0.22em] text-[#7c756f] uppercase">
              Partner Sync
            </p>
            <h2 className="font-editorial mt-1 text-2xl text-[#171514]">
              Join Partner Session
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#6e6761] transition hover:bg-[#171514]/8 hover:text-[#171514]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#645e59]">
          Enter your partner’s room code (like <code className="font-mono-meta">OH-7K4M</code>) or
          paste their full invite link to load their half of the strip.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              setError('');
            }}
            placeholder="OH-XXXX or https://...?session=OH-XXXX"
            autoFocus
            className="font-mono-meta w-full rounded-lg border border-[#171514]/20 bg-white px-4 py-2.5 text-sm tracking-[0.12em] text-[#171514] placeholder:text-[#b2aba5] focus:border-[#171514] focus:outline-none"
          />

          {error && <p className="text-xs leading-relaxed text-[#8c2d25]">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="rounded-full px-4 py-2 text-xs font-medium tracking-wider text-[#645e59] uppercase hover:text-[#171514]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-full bg-[#171514] px-5 py-2 text-xs font-medium tracking-[0.14em] text-[#f5f2f0] uppercase transition hover:bg-[#2c2927] disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isLoading ? 'Loading...' : 'Load Half'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
