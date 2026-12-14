import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { getFilterCssClass, getFrameRatioMeta } from '../utils/imageProcessing';
import {
  DEFAULT_FRAME_HOLE,
  detectFrameHoleRect,
  getFrameOverlayUrl,
} from '../utils/frameThemes';

export function DispenserStage({
  activeRole = 'left',
  leftPhotos,
  rightPhotos,
  leftFilters,
  rightFilters,
  leftCaptions,
  rightCaptions,
  globalFilter,
  poseCount = 4,
  layoutId = 'strip4x2',
  frameRatio = '4:5',
  frameTheme = 'none',
  captionMode = 'single',
  leftNote = '',
  rightNote = '',
  city1,
  city2,
  songTitle,
  songLyric,
  stripTitle,
  showTitle = true,
  dateLabel,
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

  // Always show current user on the left ("YOU") and partner on the right ("THEM")
  const leftSlotRole = activeRole === 'right' ? 'right' : 'left';
  const rightSlotRole = activeRole === 'right' ? 'left' : 'right';

  const slots = Array.from({ length: poseCount }, (_, i) => i);
  const cleanTitle = (stripTitle || 'OTHER HALF').trim();
  const hasFrameOverlay = Boolean(frameOverlayUrl && holeRect);
  const frameMeta = getFrameRatioMeta(frameRatio);
  const isDarkTheme = layoutId === 'filmstrip' || layoutId === 'contact';
  const isTwin = layoutId === 'twin';
  const slotAspect = hasFrameOverlay
    ? `${(holeRect.natRatio || 0.78).toFixed(4)}`
    : frameMeta.cssValue;

  const innerWindowStyle = hasFrameOverlay
    ? {
        position: 'absolute',
        left: `${holeRect.x * 100}%`,
        top: `${holeRect.y * 100}%`,
        width: `${holeRect.w * 100}%`,
        height: `${holeRect.h * 100}%`,
      }
    : undefined;

  const renderCell = (dataRole, visualSide, idx) => {
    const photos = dataRole === 'left' ? leftPhotos : rightPhotos;
    const filters = dataRole === 'left' ? leftFilters : rightFilters;
    const captions = dataRole === 'left' ? leftCaptions : rightCaptions;
    const src = photos[idx];
    const filterId = filters?.[idx] || globalFilter || 'bw';
    const filterClass = getFilterCssClass(filterId);
    const slotCaption = captions?.[idx];
    const captionText = (slotCaption?.text || '').trim();
    const captionPos = slotCaption?.position || 'below';

    const renderOverlayCaption = () => {
      if (!captionText || captionPos === 'above' || captionPos === 'below') return null;
      const posClass =
        captionPos === 'overlay-top'
          ? 'top-1.5 items-start'
          : captionPos === 'overlay-center'
            ? 'inset-y-0 items-center'
            : 'bottom-1.5 items-end';
      return (
        <div className={`pointer-events-none absolute inset-x-1.5 z-20 flex justify-center ${posClass}`}>
          <span className="font-editorial line-clamp-2 max-w-full rounded-full bg-[#181615]/75 px-2 py-0.5 text-center text-[10px] leading-tight text-white italic shadow-xs">
            {captionText}
          </span>
        </div>
      );
    };

    return (
      <div key={`${dataRole}-${idx}`} className="flex w-full flex-col">
        {captionText && captionPos === 'above' && (
          <p
            className={`font-editorial mb-0.5 line-clamp-2 text-center text-[10px] leading-tight italic ${
              isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#2c2927]'
            }`}
          >
            {captionText}
          </p>
        )}

        <div
          style={{ aspectRatio: slotAspect }}
          className={`relative w-full ${
            hasFrameOverlay
              ? 'bg-transparent'
              : isDarkTheme
                ? 'overflow-hidden bg-[#24201e]'
                : 'overflow-hidden bg-[#efeae4]'
          }`}
        >
        <div
          style={innerWindowStyle}
          className={
            innerWindowStyle
              ? `overflow-hidden ${isDarkTheme ? 'bg-[#24201e]' : 'bg-[#efeae4]'}`
              : 'h-full w-full'
          }
        >
          {src ? (
            <img
              src={src}
              alt={`${visualSide === 'left' ? city1 || 'You' : city2 || 'Them'} pose ${idx + 1}`}
              className={`h-full w-full object-cover ${filterClass}`}
            />
          ) : (
            <div
              className={`font-mono-meta flex h-full w-full flex-col items-center justify-center text-[8px] tracking-wider uppercase ${
                isDarkTheme ? 'text-white/40' : 'text-[#9b928a]'
              }`}
            >
              <span>0{idx + 1}</span>
              <span className="mt-0.5 text-[6px]">
                {visualSide === 'left' ? city1 || 'You' : city2 || 'Them'}
              </span>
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

        {renderOverlayCaption()}
        </div>

        {captionText && captionPos === 'below' && (
          <p
            className={`font-editorial mt-0.5 line-clamp-2 text-center text-[10px] leading-tight italic ${
              isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#2c2927]'
            }`}
          >
            {captionText}
          </p>
        )}
      </div>
    );
  };

  const renderUnifiedCoupleStrip = () => {
    const c1 = (city1 || 'YOU').toUpperCase();
    const c2 = (city2 || 'THEM').toUpperCase();
    const myNote = leftSlotRole === 'left' ? leftNote : rightNote;
    const theirNote = leftSlotRole === 'left' ? rightNote : leftNote;

    return (
      <div
        className={`w-full max-w-[330px] rounded-sm border p-3.5 shadow-xl ${
          isDarkTheme
            ? 'border-[#2c2826] bg-[#181615] text-[#f5f2f0]'
            : 'border-[#e3ddd7] bg-white text-[#181615]'
        }`}
      >
        <div
          className={`font-mono-meta mb-2 flex items-center justify-between text-[8px] tracking-[0.2em] uppercase ${
            isDarkTheme ? 'text-[#a39c96]' : 'text-[#8b847e]'
          }`}
        >
          <span className="truncate">{c1}</span>
          <span className="truncate">{c2}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {slots.map((idx) => (
            <React.Fragment key={idx}>
              {renderCell(leftSlotRole, 'left', idx)}
              {renderCell(rightSlotRole, 'right', idx)}
            </React.Fragment>
          ))}
        </div>

        <div
          className={`mt-3 border-t pt-2.5 text-center ${
            isDarkTheme ? 'border-white/15' : 'border-[#ece6e1]'
          }`}
        >
          {showTitle && cleanTitle && (
            <p className="font-editorial text-lg font-medium tracking-[0.14em]">{cleanTitle}</p>
          )}
          <p
            className={`font-mono-meta mt-0.5 text-[7px] tracking-[0.18em] uppercase ${
              isDarkTheme ? 'text-[#a69f99]' : 'text-[#8b847e]'
            }`}
          >
            {poseCount === 1 ? '1 POSE' : `${poseCount} POSES`} · {c1} ↔ {c2} · {dateLabel}
          </p>

          {captionMode === 'dual' ? (
            <div
              className={`mt-1.5 grid grid-cols-2 divide-x text-center ${
                isDarkTheme ? 'divide-white/15' : 'divide-[#e6e0db]'
              }`}
            >
              <p className="font-editorial line-clamp-1 px-1.5 text-[12px] italic">
                {myNote?.trim() ? `“${myNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
              </p>
              <p className="font-editorial line-clamp-1 px-1.5 text-[12px] italic">
                {theirNote?.trim() ? `“${theirNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
              </p>
            </div>
          ) : (
            <>
              {songLyric?.trim() && (
                <p className="font-editorial mt-1.5 line-clamp-2 text-[13px] leading-snug italic">
                  “{songLyric.replace(/^["“]|["”]$/g, '')}”
                </p>
              )}
              {songTitle?.trim() && (
                <p className="font-mono-meta mt-1 text-[7px] tracking-[0.14em] text-[#9a938d] uppercase">
                  ♪ {songTitle}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const renderSeparateStrip = (dataRole, visualSide) => {
    const cityLabel = visualSide === 'left' ? city1 || 'YOU' : city2 || 'THEM';
    return (
      <div className="w-[148px] shrink-0 rounded-sm border border-[#e3ddd7] bg-white p-2.5 shadow-xl sm:w-[164px]">
        <div className="font-mono-meta mb-1.5 flex items-center justify-between text-[7px] tracking-[0.2em] text-[#8b847e] uppercase">
          <span className="truncate">{cityLabel}</span>
          <span>{visualSide === 'left' ? '01' : '02'}</span>
        </div>
        <div className="space-y-1.5">
          {slots.map((idx) => renderCell(dataRole, visualSide, idx))}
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
      <div className="relative w-full max-w-[400px] pt-1">
        <div className="dispenser-housing relative z-20 mx-auto w-full rounded-2xl border border-[#c8c3be] bg-gradient-to-b from-[#f3f1ef] via-[#e2dfdc] to-[#cbc6c1] px-5 py-3.5 shadow-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono-meta text-[8px] font-medium tracking-[0.2em] text-[#6d6762] uppercase">
              OTHER HALF · PHOTO BOOTH
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              <span className="font-mono-meta text-[7px] font-medium tracking-widest text-[#4a4541] uppercase">
                PRINTED
              </span>
            </span>
          </div>

          <div className="relative h-3.5 w-full rounded-full border border-[#8e8883] bg-[#161413] shadow-inner">
            <div className="animate-slot-glow absolute inset-x-4 top-0.5 h-1 rounded-full bg-amber-200/40" />
          </div>
        </div>

        <div className="relative mx-auto -mt-2 w-[92%] overflow-hidden rounded-b-2xl border-x border-b border-[#d5cfc9] bg-gradient-to-b from-[#dcd7d2] via-[#eae6e1] to-[#f4f1ed] px-4 pt-5 pb-7 shadow-inner">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-black/20 via-black/8 to-transparent"
          />

          {isTwin ? (
            <div key={printCycle} className="relative flex items-start justify-center gap-3 pt-1">
              <div className="animate-print-strip-left origin-top">
                {renderSeparateStrip(leftSlotRole, 'left')}
              </div>
              <div className="animate-print-strip-right -ml-4 origin-top sm:-ml-2">
                {renderSeparateStrip(rightSlotRole, 'right')}
              </div>
            </div>
          ) : (
            <div key={printCycle} className="flex justify-center pt-1">
              <div className="animate-print-strip flex w-full origin-top justify-center">
                {renderUnifiedCoupleStrip()}
              </div>
            </div>
          )}
        </div>

        <div className="relative z-20 mx-auto -mt-3 h-4 w-[96%] rounded-full border border-[#c8c3be] bg-gradient-to-b from-[#ebe8e5] to-[#cbc6c1] shadow-sm" />
      </div>

      <button
        type="button"
        onClick={() => setPrintCycle((c) => c + 1)}
        className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-4 py-1.5 text-xs font-medium text-[#4a4541] shadow-2xs transition hover:border-[#181615] hover:text-[#181615] active:scale-95"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Replay Print Animation
      </button>
    </div>
  );
}
