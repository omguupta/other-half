import React, { useState } from 'react';
import { Heart, Loader2, X } from 'lucide-react';

export function JoinCodeModal({ isOpen, onClose, onJoinCode }) {
  const [codeInput, setCodeInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    let extracted = codeInput.trim();
    if (extracted.includes('session=')) {
      try {
        const parsed = new URL(extracted);
        extracted = parsed.searchParams.get('session') || extracted;
      } catch {
        const match = extracted.match(/session=([A-Za-z0-9-]+)/i);
        if (match) extracted = match[1];
      }
    }

    if (!extracted) {
      setErrorMsg('Please type the room code or paste the invite link they sent you.');
      return;
    }

    setIsLoading(true);
    const result = await onJoinCode(extracted);
    setIsLoading(false);

    if (result?.ok) {
      setCodeInput('');
      setErrorMsg('');
      onClose();
    } else {
      setErrorMsg(result?.message || 'We could not find a booth with that code.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181615]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-step-in w-full max-w-md rounded-3xl border border-[#181615]/12 bg-[#fffdf9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c5651]">
              <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-500" />
              Join Their Booth
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-[#181615]">
              Enter Room Code
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#7c756f] transition hover:bg-[#f4f0ec] hover:text-[#181615]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#5c5651]">
          Paste the invite link or type the short code (like{' '}
          <span className="font-mono-meta font-semibold text-[#181615]">OH-8K2M</span>) your other
          half shared with you.
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <input
            type="text"
            autoFocus
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="OH-XXXX or paste link"
            className="font-mono-meta w-full rounded-2xl border border-[#181615]/20 bg-[#f6f2ed] px-4 py-3.5 text-center text-sm tracking-[0.16em] text-[#181615] uppercase placeholder:tracking-normal placeholder:text-[#9a938d] placeholder:normal-case focus:border-[#181615] focus:bg-white focus:outline-none"
          />

          {errorMsg && (
            <p className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
              {errorMsg}
            </p>
          )}

          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full border border-[#181615]/15 px-5 py-2 text-xs font-semibold text-[#5c5651] transition hover:text-[#181615] active:scale-95"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#181615] px-6 py-2 text-xs font-semibold text-white transition hover:bg-[#312d2b] active:scale-95 disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isLoading ? 'Joining...' : 'Join Booth'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
