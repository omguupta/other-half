import React, { useState } from 'react';
import {
  Check,
  Cloud,
  CloudAlert,
  Copy,
  Download,
  Link2,
  Loader2,
  Send,
  UserCheck,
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
  onSwitchRole,
  onDownloadPng,
  isExporting,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyLink = async () => {
    const ok = await onCopyShareLink();
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    }
  };

  const targetTotal = poseCount * 2;
  const totalCount = leftCount + rightCount;
  const leftComplete = leftCount >= poseCount;
  const bothComplete = leftCount >= poseCount && rightCount >= poseCount;

  return (
    <section className="space-y-4 pt-6">
      {/* Partner Sync Card */}
      <div className="rounded-xl border border-[#171514]/12 bg-white/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-mono-meta text-[9px] tracking-[0.22em] text-[#7c756f] uppercase">
                Partner Sync · Session Code
              </p>
              {syncStatus === 'saving' && (
                <span className="font-mono-meta inline-flex items-center gap-1 text-[9px] tracking-wider text-[#6d6660] uppercase">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  Syncing
                </span>
              )}
              {syncStatus === 'saved' && (
                <span className="font-mono-meta inline-flex items-center gap-1 text-[9px] tracking-wider text-[#4b634e] uppercase">
                  <Cloud className="h-2.5 w-2.5" />
                  Synced
                </span>
              )}
              {syncStatus === 'error' && (
                <span
                  title={syncError}
                  className="font-mono-meta inline-flex items-center gap-1 text-[9px] tracking-wider text-[#8c2d25] uppercase"
                >
                  <CloudAlert className="h-2.5 w-2.5" />
                  Sync Error
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-2.5">
              <span className="font-mono-meta text-base font-medium tracking-[0.18em] text-[#171514]">
                {sessionCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="font-mono-meta inline-flex items-center gap-1 rounded border border-[#171514]/15 bg-[#f5f2f0] px-2 py-0.5 text-[9px] tracking-wider text-[#45403c] uppercase transition hover:border-[#171514]/40"
              >
                {copiedCode ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </button>
            </div>
          </div>

          <span
            className={`font-mono-meta rounded-full px-2.5 py-1 text-[9px] tracking-[0.16em] uppercase ${
              bothComplete
                ? 'bg-[#171514] text-[#f5f2f0]'
                : leftComplete
                  ? 'border border-[#171514]/25 bg-[#f5f2f0] text-[#171514]'
                  : 'bg-[#ebe6e2] text-[#6d6660]'
            }`}
          >
            {bothComplete
              ? `${targetTotal} / ${targetTotal} Complete`
              : leftComplete
                ? 'Ready for Partner 2'
                : `${totalCount} / ${targetTotal} Poses`}
          </span>
        </div>

        {syncStatus === 'error' && syncError && (
          <p className="mt-2 rounded-lg bg-[#8c2d25]/8 px-3 py-2 text-[11px] leading-relaxed text-[#8c2d25]">
            {syncError}
          </p>
        )}

        <p className="mt-2.5 text-xs leading-relaxed text-[#645e59]">
          {activeRole === 'left'
            ? leftComplete
              ? `Your ${poseCount === 1 ? 'pose is' : `${poseCount} poses are`} saved. Send the invite link to your partner so they can complete the right half in the same layout.`
              : `Finish your ${poseCount === 1 ? 'pose' : `${poseCount} poses`} on the left, then copy the invite link so your partner can complete the right half.`
            : bothComplete
              ? 'Both halves are complete! Download your high-resolution strip below or share the finished link back.'
              : `You are completing the right half. Take or upload ${poseCount === 1 ? '1 pose' : `${poseCount} poses`} to match your partner on the left.`}
        </p>

        <div className="mt-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            disabled={syncStatus === 'saving'}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[#171514]/20 bg-white px-4 py-2 text-[11px] font-medium tracking-[0.12em] text-[#171514] uppercase transition hover:border-[#171514] hover:bg-[#f5f2f0] disabled:opacity-50"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Invite Link Copied
              </>
            ) : (
              <>
                {activeRole === 'left' ? (
                  <Send className="h-3.5 w-3.5" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                {activeRole === 'left' ? 'Copy Partner Invite Link' : 'Copy Session Link'}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSwitchRole(activeRole === 'left' ? 'right' : 'left')}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#171514]/15 bg-[#f5f2f0] px-3.5 py-2 text-[11px] font-medium tracking-[0.1em] text-[#45403c] uppercase transition hover:border-[#171514]/40 hover:text-[#171514]"
            title="Switch active column to preview or complete the other half"
          >
            <UserCheck className="h-3.5 w-3.5" />
            {activeRole === 'left' ? 'Act as Partner 2' : 'Back to Person 1'}
          </button>
        </div>
      </div>

      {/* High-Res PNG Download CTA */}
      <button
        type="button"
        disabled={totalCount === 0 || isExporting}
        onClick={onDownloadPng}
        className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[#171514] px-6 py-3.5 text-xs font-medium tracking-[0.18em] text-[#f5f2f0] uppercase shadow-sm transition hover:bg-[#2c2826] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Download className="h-4 w-4" />
        {isExporting
          ? 'Developing High-Res Strip...'
          : bothComplete
            ? `Download High-Res ${poseCount}×2 PNG`
            : `Download Strip PNG (${totalCount}/${targetTotal} Poses)`}
      </button>
    </section>
  );
}
