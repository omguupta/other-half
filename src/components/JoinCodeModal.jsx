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
      setErrorMsg('Enter the session code or paste the invite link from your partner.');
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
      setErrorMsg(result?.message || 'Could not find a session with that code.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241b18]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-step-in w-full max-w-md rounded-3xl border border-[#8b2635]/15 bg-[#fffdf9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-[#8b2635] uppercase">
              <Heart className="h-3 w-3 fill-current" />
              Join Partner Booth
            </p>
            <h2 className="font-editorial mt-1 text-3xl font-medium text-[#241b18]">
              Step inside together
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#8c7872] transition hover:bg-[#f6ece8] hover:text-[#241b18]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#6e5f5a]">
          Paste the invite link or type the 6-character code (like{' '}
          <span className="font-mono-meta text-[#241b18]">OH-8K2M</span>) your partner shared with
          you.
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
            placeholder="OH-XXXX or paste invite link"
            className="font-mono-meta w-full rounded-2xl border border-[#8b2635]/25 bg-[#fdf8f6] px-4 py-3 text-center text-sm tracking-[0.18em] text-[#241b18] uppercase placeholder:tracking-normal placeholder:text-[#b8a8a3] placeholder:normal-case focus:border-[#8b2635] focus:bg-white focus:outline-none"
          />

          {errorMsg && (
            <p className="mt-2.5 rounded-xl bg-[#8b2635]/8 px-3 py-2 text-xs text-[#731e2b]">
              {errorMsg}
            </p>
          )}

          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#241b18]/15 px-4 py-2.5 text-xs font-medium text-[#6e5f5a] transition hover:text-[#241b18]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-full bg-[#8b2635] px-5 py-2.5 text-xs font-medium tracking-[0.1em] text-white uppercase transition hover:bg-[#731e2b] disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isLoading ? 'Entering...' : 'Enter Booth'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
