import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getFilterCssClass } from '../utils/imageProcessing';
import {
  DEFAULT_FRAME_HOLE,
  detectFrameHoleRect,
  getFrameOverlayUrl,
} from '../utils/frameThemes';

export function DispenserStage({
  leftPhotos,
  rightPhotos,
  leftFilters,
  rightFilters,
  globalFilter,
  poseCount = 4,
  frameTheme = 'none',
  city1,
  city2,
  stripTitle,
  showTitle = true,
  dateLabel,
  onRetakeAll,
}) {
  const [printCycle, setPrintCycle] = useState(0);
  const [holeRect, setHoleRect] = useState(null);
  const frameOverlayUrl = getFrameOverlayUrl(frameTheme);

  useEffect(() => {
    let active = true;
    if (!frameOverlayUrl) {
      setHoleRect(null);
      return;
    }
    setHoleRect(DEFAULT_FRAME_HOLE);
    detectFrameHoleRect(frameOverlayUrl).then((rect) => {
      if (active && rect) setHoleRect(rect);
    });
    return () => {
      active = false;
    };
  }, [frameOverlayUrl]);

  const slots = Array.from({ length: poseCount }, (_, i) => i);
  const cleanTitle = (stripTitle || 'OTHER HALF').trim();
  const hasFrameOverlay = Boolean(frameOverlayUrl && holeRect);
  const slotAspect = hasFrameOverlay ? `${(holeRect.natRatio || 0.78).toFixed(4)}` : '4 / 5';

  const innerWindowStyle = hasFrameOverlay
    ? {
        position: 'absolute',
        left: `${holeRect.x * 100}%`,
        top: `${holeRect.y * 100}%`,
        width: `${holeRect.w * 100}%`,
        height: `${holeRect.h * 100}%`,
      }
    : undefined;

  const renderMiniStrip = (role) => {
    const photos = role === 'left' ? leftPhotos : rightPhotos;
    const filters = role === 'left' ? leftFilters : rightFilters;
    const cityLabel = role === 'left' ? city1 || 'YOU' : city2 || 'THEM';

    return (
      <div className="w-[156px] shrink-0 rounded-sm border border-[#e3ddd7] bg-white p-2.5 shadow-xl sm:w-[172px]">
        <div className="font-mono-meta mb-1.5 flex items-center justify-between text-[7px] tracking-[0.2em] text-[#8b847e] uppercase">
          <span className="truncate">{cityLabel}</span>
          <span>{role === 'left' ? '01' : '02'}</span>
        </div>

        <div className="space-y-1.5">
          {slots.map((idx) => {
            const src = photos[idx];
            const filterId = filters?.[idx] || globalFilter || 'bw';
            const filterClass = getFilterCssClass(filterId);

            return (
              <div
                key={`${role}-${idx}`}
                style={{ aspectRatio: slotAspect }}
                className={`relative w-full ${
                  hasFrameOverlay ? 'bg-transparent' : 'overflow-hidden bg-[#1b1918]'
                }`}
              >
                <div
                  style={innerWindowStyle}
                  className={innerWindowStyle ? 'overflow-hidden bg-[#1b1918]' : 'h-full w-full'}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={`${cityLabel} pose ${idx + 1}`}
                      className={`h-full w-full object-cover ${filterClass}`}
                    />
                  ) : (
                    <div className="font-mono-meta flex h-full w-full items-center justify-center text-[8px] text-white/40">
                      0{idx + 1}
                    </div>
                  )}
                </div>

                {hasFrameOverlay && (
                  <img
                    src={frameOverlayUrl}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-2 border-t border-[#ece6e1] pt-1.5 text-center">
          {showTitle && cleanTitle && (
            <p className="font-editorial text-xs font-medium tracking-[0.14em] text-[#181615]">
              {cleanTitle}
            </p>
          )}
          <p className="font-mono-meta text-[6px] tracking-[0.18em] text-[#8b847e] uppercase">
            {dateLabel}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[420px] pt-2">
        <div className="dispenser-housing relative z-20 mx-auto w-full rounded-xl border border-[#c8c3be] bg-gradient-to-b from-[#f3f1ef] via-[#e2dfdc] to-[#cbc6c1] px-5 py-3.5 shadow-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono-meta text-[8px] font-medium tracking-[0.22em] text-[#6d6762] uppercase">
              OTHER HALF · BOOTH DISPENSER
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              <span className="font-mono-meta text-[7px] tracking-widest text-[#6d6762] uppercase">
                PRINTED
              </span>
            </span>
          </div>

          <div className="relative h-3.5 w-full rounded-full border border-[#8e8883] bg-[#161413] shadow-inner">
            <div className="animate-slot-glow absolute inset-x-4 top-0.5 h-1 rounded-full bg-amber-200/35 blur-[1px]" />
          </div>
        </div>

        <div className="relative mx-auto -mt-2 w-[92%] overflow-hidden rounded-b-2xl border-x border-b border-[#d5cfc9] bg-gradient-to-b from-[#dcd7d2] via-[#eae6e1] to-[#f4f1ed] px-4 pt-4 pb-8 shadow-inner">
          <div key={printCycle} className="relative flex items-start justify-center gap-3 pt-1">
            <div className="animate-print-strip-left origin-top">
              {renderMiniStrip('left')}
            </div>
            <div className="animate-print-strip-right -ml-4 origin-top sm:-ml-2">
              {renderMiniStrip('right')}
            </div>
          </div>
        </div>

        <div className="relative z-20 mx-auto -mt-3 h-4 w-[96%] rounded-full border border-[#c8c3be] bg-gradient-to-b from-[#ebe8e5] to-[#cbc6c1] shadow-sm" />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPrintCycle((c) => c + 1)}
          className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3.5 py-1.5 text-[9px] tracking-[0.14em] text-[#4a4541] uppercase transition hover:border-[#181615] hover:text-[#181615]"
        >
          <RotateCcw className="h-3 w-3" />
          Replay Print
        </button>

        <button
          type="button"
          onClick={onRetakeAll}
          className="font-mono-meta inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3.5 py-1.5 text-[9px] tracking-[0.14em] text-[#4a4541] uppercase transition hover:border-[#181615] hover:text-[#181615]"
        >
          Back to Camera
        </button>
      </div>
    </div>
  );
}
