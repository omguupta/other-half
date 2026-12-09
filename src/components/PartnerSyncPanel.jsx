import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CloudCheck,
  Download,
  Link2,
  Loader2,
  RefreshCw,
  Users,
} from 'lucide-react';

export function PartnerSyncPanel({
  sessionCode,
  activeRole,
  poseCount = 4,
  leftCount,
  rightCount,
  syncStatus,
  syncError,
  onCopyShareLink,
  onManualSync,
  onSwitchRole,
  onDownloadPng,
  isExporting,
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleCopyLinkClick = async () => {
    const ok = await onCopyShareLink();
    if (ok !== false) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleRefreshClick = async () => {
    if (!onManualSync || isRefreshing) return;
    setIsRefreshing(true);
    await onManualSync();
    setTimeout(() => setIsRefreshing(false), 450);
  };

  const totalSlots = poseCount * 2;
  const totalCaptured = leftCount + rightCount;

  return (
    <section className="pt-6">
      {/* Live Session Code & Cloud Sync Status */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#171514]/12 bg-white/75 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="font-mono-meta text-[9px] tracking-[0.18em] text-[#7c756f] uppercase">
            Session Code
          </span>
          <button
            type="button"
            onClick={handleCopyCode}
            title="Click to copy session code"
            className="font-mono-meta rounded bg-[#171514] px-2.5 py-0.5 text-[11px] font-medium tracking-[0.16em] text-[#f5f2f0] transition hover:bg-[#2d2927]"
          >
            {copiedCode ? 'COPIED' : sessionCode}
          </button>
        </div>

        <div className="font-mono-meta flex items-center gap-2 text-[9px] tracking-[0.14em] uppercase">
          {syncStatus === 'saving' && (
            <span className="inline-flex items-center gap-1 text-[#7c756f]">
              <Loader2 className="h-3 w-3 animate-spin" />
              Syncing...
            </span>
          )}
          {syncStatus === 'saved' && (
            <span className="inline-flex items-center gap-1 text-[#2f5e3b]">
              <CloudCheck className="h-3.5 w-3.5" />
              Live Synced
            </span>
          )}
          {syncStatus === 'error' && (
            <span className="inline-flex items-center gap-1 text-[#8c2d25]">
              <AlertCircle className="h-3.5 w-3.5" />
              Sync Error
            </span>
          )}
          {syncStatus === 'idle' && <span className="text-[#8e8781]">Auto-Sync On</span>}

          {onManualSync && (
            <button
              type="button"
              onClick={handleRefreshClick}
              title="Check for partner retakes now"
              className="rounded border border-[#171514]/15 bg-[#f5f2f0] p-1 text-[#4c4642] transition hover:border-[#171514]/40 hover:text-[#171514]"
            >
              <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {syncError && (
        <div className="mb-4 rounded-lg border border-[#8c2d25]/30 bg-[#8c2d25]/8 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#73231d]">
          {syncError}
        </div>
      )}

      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono-meta text-[10px] tracking-[0.22em] text-[#7c756f] uppercase">
          Long-Distance Partner Sync
        </span>
        <span className="font-mono-meta text-[10px] tracking-[0.14em] text-[#59534e]">
          {totalCaptured}/{totalSlots} FRAMES FILLED
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleCopyLinkClick}
          className="flex items-center justify-center gap-2 rounded-full border border-[#171514] bg-white px-4 py-3 text-xs font-medium tracking-[0.12em] text-[#171514] uppercase transition hover:bg-[#171514] hover:text-[#f5f2f0]"
        >
          {copiedLink ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Invite Link Copied
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5" />
              Copy Partner Invite Link
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSwitchRole(activeRole === 'left' ? 'right' : 'left')}
          className="flex items-center justify-center gap-2 rounded-full border border-[#171514]/25 bg-white/70 px-4 py-3 text-xs font-medium tracking-[0.12em] text-[#3c3734] uppercase transition hover:border-[#171514] hover:bg-white hover:text-[#171514]"
        >
          <Users className="h-3.5 w-3.5" />
          {activeRole === 'left' ? 'Preview Partner Side (P2)' : 'Switch to Person 1 (P1)'}
        </button>
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed text-[#76706a]">
        {activeRole === 'left'
          ? 'Your live camera runs directly inside your frames on the left. Click Copy Partner Invite Link and send it to your partner — any retakes they do sync back automatically.'
          : 'Your live camera runs right next to your partner’s frames on the strip. Use Align Grid or Ghost to match their distance, then download the combined PNG.'}
      </p>

      {/* Primary High-Resolution Export CTA */}
      <div className="mt-5">
        <button
          type="button"
          disabled={isExporting}
          onClick={onDownloadPng}
          className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[#171514] px-6 py-3.5 text-xs font-medium tracking-[0.16em] text-[#f5f2f0] uppercase shadow-sm transition hover:bg-[#2c2826] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {isExporting ? 'Developing Strip PNG...' : 'Download High-Res Strip PNG'}
        </button>
      </div>
    </section>
  );
}
