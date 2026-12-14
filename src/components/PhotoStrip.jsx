import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, MessageSquareText, RotateCcw, Upload, X } from 'lucide-react';
import {
  getCollageRatioMeta,
  getDefaultLayoutForCount,
  getFilterCssClass,
  getFrameRatioMeta,
} from '../utils/imageProcessing';
import {
  DEFAULT_FRAME_HOLE,
  detectFrameHoleRect,
  getFrameOverlayUrl,
} from '../utils/frameThemes';

export function PhotoStrip({
  mode = 'booth', // 'booth' (Screen 2 strip progress) | 'customize' (Screen 4 live styled preview)
  leftPhotos,
  rightPhotos,
  leftFilters,
  rightFilters,
  leftCaptions,
  rightCaptions,
  selectedCaptionTarget,
  selectedFilterTarget,
  onSelectCaptionTarget,
  onSelectPhotoSlot,
  globalFilter,
  poseCount = 4,
  layoutId,
  frameRatio = '4:5',
  collageRatio = 'auto',
  frameTheme = 'none',
  showTitle = true,
  stripTitle = 'OTHER HALF',
  captionMode = 'single',
  leftNote = '',
  rightNote = '',
  activeRole,
  activeSlot,
  retakingSlot,
  onSelectSlot,
  onStartRetake,
  onCancelRetake,
  onUploadSingleSlot,
  onUploadMultiple,
  isAutoRunning,
  onSingleShot,
  cameraStatus,
  city1,
  city2,
  songLyric,
  dateLabel,
}) {
  const fileInputRef = useRef(null);
  const batchInputRef = useRef(null);
  const pendingUploadTarget = useRef({ role: 'left', index: 0 });
  const gridViewportRef = useRef(null);

  const [cellDims, setCellDims] = useState(null);
  const [holeRect, setHoleRect] = useState(null);

  const isBoothMode = mode === 'booth';
  const effectiveFrameTheme = isBoothMode ? 'none' : frameTheme;
  const frameOverlayUrl = getFrameOverlayUrl(effectiveFrameTheme);

  // Always place current user ("YOU") on the left column and partner ("THEM") on the right
  const leftSlotRole = activeRole === 'right' ? 'right' : 'left';
  const rightSlotRole = activeRole === 'right' ? 'left' : 'right';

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

  const triggerSlotUpload = useCallback((e, role, index) => {
    e.stopPropagation();
    pendingUploadTarget.current = { role, index };
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const { role, index } = pendingUploadTarget.current;
      onUploadSingleSlot?.(role, index, file);
    }
    e.target.value = '';
  };

  const handleBatchUpload = (e) => {
    const files = Array.from(e.target.files || []).slice(0, poseCount);
    if (files.length > 0) {
      onUploadMultiple?.(files);
    }
    e.target.value = '';
  };

  const activeLayout = isBoothMode
    ? getDefaultLayoutForCount(poseCount)
    : layoutId || getDefaultLayoutForCount(poseCount);
  const effectiveFrameRatio = frameRatio || '4:5';
  const effectiveCollageRatio = isBoothMode ? 'auto' : collageRatio;

  const frameMeta = getFrameRatioMeta(effectiveFrameRatio);
  const collageMeta = getCollageRatioMeta(effectiveCollageRatio);
  const isFixedCollage = Boolean(
    effectiveCollageRatio && effectiveCollageRatio !== 'auto' && collageMeta.cssValue
  );
  const isWideCollage = effectiveCollageRatio === '16:9';
  const isDarkTheme = activeLayout === 'filmstrip' || activeLayout === 'contact';
  const isTwin = activeLayout === 'twin';
  const cleanTitle = (stripTitle || '').trim();
  const hasTitle = Boolean((isBoothMode ? true : showTitle) && cleanTitle);

  const hasFrameOverlay = Boolean(frameOverlayUrl && holeRect);
  const effectiveSlotRatio = hasFrameOverlay
    ? holeRect.natRatio || frameMeta.ratio * (holeRect.h / holeRect.w)
    : frameMeta.ratio;

  const outerExpandScale = hasFrameOverlay ? Math.min(1.36, Math.max(1.16, 1 / holeRect.w)) : 1;
  const baseCardMaxW = isWideCollage ? 460 : isBoothMode ? 360 : 410;
  const cardMaxW = Math.round(baseCardMaxW * outerExpandScale);

  const useHorizontalGrid =
    isWideCollage && poseCount >= 2 && activeLayout !== 'cinema' && activeLayout !== 'hero3';

  useEffect(() => {
    if (!isFixedCollage) {
      setCellDims(null);
      return;
    }

    const computeCells = () => {
      const el = gridViewportRef.current;
      if (!el) return;
      const availW = el.clientWidth;
      const availH = el.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      if (poseCount === 1 && activeLayout === 'cinema') {
        const gap = 8;
        const cRatio = hasFrameOverlay ? effectiveSlotRatio : Math.max(frameMeta.ratio, 1.15);
        const maxH = (availH - gap) / 2;
        const w = Math.floor(Math.min(availW, maxH * cRatio));
        const h = Math.floor(w / cRatio);
        setCellDims({ w, h, gridW: w });
        return;
      }

      if (useHorizontalGrid) {
        const cols = poseCount === 4 ? 4 : poseCount * 2;
        const rows = poseCount === 4 ? 2 : 1;
        const gap = 8;
        const maxW = (availW - gap * (cols - 1)) / cols;
        const maxH = (availH - gap * (rows - 1)) / rows;
        const w = Math.floor(Math.min(maxW, maxH * effectiveSlotRatio));
        const h = Math.floor(w / effectiveSlotRatio);
        setCellDims({ w, h, gridW: w * cols + gap * (cols - 1) });
        return;
      }

      if (poseCount === 2 && activeLayout === 'staggered') {
        const gap = 10;
        const maxW = (availW - gap) / 2;
        const maxH = (availH - gap) / 2.22;
        const w = Math.floor(Math.min(maxW, maxH * effectiveSlotRatio));
        const h = Math.floor(w / effectiveSlotRatio);
        setCellDims({ w, h, gridW: w * 2 + gap });
        return;
      }

      if (poseCount === 3 && activeLayout === 'hero3') {
        const colGap = 10;
        const subGap = 6;
        const innerGap = 8;
        const maxColW = (availW - colGap) / 2;
        const maxColH = availH - innerGap;
        const colWFromH =
          (maxColH + subGap / (2 * effectiveSlotRatio)) * ((2 * effectiveSlotRatio) / 3);
        const w = Math.floor(Math.min(maxColW, colWFromH));
        const h = Math.floor(w / effectiveSlotRatio);
        setCellDims({ w, h, gridW: w * 2 + colGap });
        return;
      }

      const gap = isTwin ? 24 : activeLayout === 'postcard' ? 14 : 10;
      const contactExtra = activeLayout === 'contact' ? 14 : 0;
      const maxW = (availW - gap) / 2;
      const maxH = (availH - gap * (poseCount - 1) - contactExtra * poseCount) / poseCount;
      const w = Math.floor(Math.min(maxW, maxH * effectiveSlotRatio));
      const h = Math.floor(w / effectiveSlotRatio);
      setCellDims({ w, h, gridW: w * 2 + gap });
    };

    computeCells();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(computeCells);
    if (gridViewportRef.current) ro.observe(gridViewportRef.current);
    return () => ro.disconnect();
  }, [
    isFixedCollage,
    effectiveCollageRatio,
    effectiveFrameRatio,
    frameMeta.ratio,
    effectiveSlotRatio,
    hasFrameOverlay,
    holeRect,
    poseCount,
    activeLayout,
    useHorizontalGrid,
    isTwin,
    showTitle,
    stripTitle,
    captionMode,
    leftNote,
    rightNote,
    songLyric,
  ]);

  const innerWindowStyle = hasFrameOverlay
    ? {
        position: 'absolute',
        left: `${holeRect.x * 100}%`,
        top: `${holeRect.y * 100}%`,
        width: `${holeRect.w * 100}%`,
        height: `${holeRect.h * 100}%`,
      }
    : undefined;

  const renderSlot = (dataRole, index, { overrideBaseRatio = null, topTag = null } = {}) => {
    const photo = dataRole === 'left' ? leftPhotos[index] : rightPhotos[index];
    const slotFilter = isBoothMode
      ? 'color'
      : dataRole === 'left'
        ? leftFilters?.[index] || globalFilter || 'bw'
        : rightFilters?.[index] || globalFilter || 'bw';
    const filterClass = getFilterCssClass(slotFilter);
    const slotCaption = isBoothMode
      ? null
      : dataRole === 'left'
        ? leftCaptions?.[index]
        : rightCaptions?.[index];
    const captionText = (slotCaption?.text || '').trim();
    const captionPos = slotCaption?.position || 'below';
    const isMyColumn = activeRole === dataRole;
    const isSelected = isBoothMode && isMyColumn && activeSlot === index;
    const isCustomizeSelected =
      !isBoothMode &&
      ((selectedCaptionTarget?.role === dataRole && selectedCaptionTarget?.index === index) ||
        (selectedFilterTarget?.role === dataRole && selectedFilterTarget?.index === index));
    const isRetakingThis = isBoothMode && isMyColumn && retakingSlot === index;

    const slotRatioNum = hasFrameOverlay
      ? effectiveSlotRatio
      : overrideBaseRatio || effectiveSlotRatio;
    const aspectValue = `${slotRatioNum.toFixed(4)}`;

    const renderOverlayCaption = () => {
      if (!captionText || captionPos === 'above' || captionPos === 'below') return null;
      const posClass =
        captionPos === 'overlay-top'
          ? 'top-2 items-start'
          : captionPos === 'overlay-center'
            ? 'inset-y-0 items-center'
            : 'bottom-2 items-end';
      return (
        <div className={`pointer-events-none absolute inset-x-2 z-20 flex justify-center ${posClass}`}>
          <span className="font-editorial line-clamp-2 max-w-full rounded-full bg-[#181615]/75 px-2.5 py-0.5 text-center text-[11px] leading-tight text-white italic shadow-xs backdrop-blur-xs">
            {captionText}
          </span>
        </div>
      );
    };

    return (
      <div key={`${dataRole}-${index}`} className="flex w-full flex-col">
        {captionText && captionPos === 'above' && (
          <p
            className={`font-editorial mb-1 line-clamp-2 text-center text-[11px] leading-tight italic ${
              isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#2c2927]'
            }`}
          >
            {captionText}
          </p>
        )}

        <div
          onClick={() => {
            if (isBoothMode && isMyColumn && !isAutoRunning) {
              onSelectSlot?.(index);
            } else if (!isBoothMode) {
              if (onSelectPhotoSlot) {
                onSelectPhotoSlot({ role: dataRole, index });
              } else {
                onSelectCaptionTarget?.({ role: dataRole, index });
              }
            }
          }}
          style={{ aspectRatio: aspectValue }}
          className={`group relative w-full transition-shadow duration-200 ${
            hasFrameOverlay
              ? 'overflow-visible bg-transparent'
              : isDarkTheme
                ? 'overflow-hidden rounded-sm bg-[#24201e]'
                : 'overflow-hidden rounded-sm bg-[#efeae4]'
          } ${(isBoothMode && isMyColumn) || (!isBoothMode && (onSelectPhotoSlot || onSelectCaptionTarget)) ? 'cursor-pointer' : 'cursor-default'} ${
            isSelected || isCustomizeSelected
              ? 'ring-2 ring-[#181615] ring-offset-2 ring-offset-white'
              : ''
          }`}
        >
        {topTag && (
          <span className="font-mono-meta pointer-events-none absolute top-1.5 left-1.5 z-20 rounded bg-black/65 px-1.5 py-0.5 text-[7px] tracking-widest text-white/90 uppercase">
            {topTag}
          </span>
        )}

        {photo ? (
          <>
            <div
              style={innerWindowStyle}
              className={innerWindowStyle ? 'overflow-hidden' : 'relative h-full w-full'}
            >
              <img
                src={photo}
                alt={`${isMyColumn ? 'You' : 'Partner'} pose ${index + 1}`}
                className={`h-full w-full object-cover ${filterClass}`}
              />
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

            {!isBoothMode && onSelectCaptionTarget && (
              <button
                type="button"
                title="Add or edit caption on this photo"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCaptionTarget({ role: dataRole, index });
                }}
                className={`absolute top-1.5 right-1.5 z-25 inline-flex h-6 w-6 items-center justify-center rounded-full shadow-xs transition ${
                  captionText || isCustomizeSelected
                    ? 'bg-[#181615] text-white opacity-95'
                    : 'bg-white/90 text-[#181615] opacity-0 group-hover:opacity-100'
                }`}
              >
                <MessageSquareText className="h-3 w-3" />
              </button>
            )}

            {isBoothMode && isMyColumn && !isAutoRunning && (
              <div
                className={`absolute inset-0 z-25 flex flex-col items-center justify-center gap-1.5 bg-black/45 transition-opacity duration-150 ${
                  isSelected || isRetakingThis
                    ? 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                    : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                {isRetakingThis ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCancelRetake?.();
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#181615] shadow-xs"
                  >
                    <X className="h-3 w-3" />
                    Keep
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartRetake?.(index);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#181615] shadow-xs"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retake
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => triggerSlotUpload(e, dataRole, index)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/50 bg-black/75 px-2.5 py-1 text-[10px] font-medium text-white"
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="relative flex h-full w-full flex-col items-center justify-center p-1.5 text-center">
            <div
              style={innerWindowStyle}
              className={
                innerWindowStyle
                  ? isDarkTheme
                    ? 'bg-[#24201e]'
                    : 'bg-[#efeae4]'
                  : 'hidden'
              }
            />
            {hasFrameOverlay && (
              <img
                src={frameOverlayUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
              />
            )}

            {renderOverlayCaption()}

            {!isBoothMode && onSelectCaptionTarget && (
              <button
                type="button"
                title="Add or edit caption on this photo"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCaptionTarget({ role: dataRole, index });
                }}
                className={`absolute top-1.5 right-1.5 z-25 inline-flex h-6 w-6 items-center justify-center rounded-full shadow-xs transition ${
                  captionText || isCustomizeSelected
                    ? 'bg-[#181615] text-white opacity-95'
                    : 'bg-white/90 text-[#181615] opacity-0 group-hover:opacity-100'
                }`}
              >
                <MessageSquareText className="h-3 w-3" />
              </button>
            )}
            <span
              className={`font-mono-meta relative z-20 text-[10px] font-medium tracking-[0.16em] ${
                isDarkTheme
                  ? 'text-white/40'
                  : isSelected
                    ? 'text-[#181615]'
                    : 'text-[#9b928a]'
              }`}
            >
              {isSelected ? 'NEXT' : `0${index + 1}`}
            </span>
            <span
              className={`relative z-20 mt-0.5 text-[9px] ${
                isDarkTheme ? 'text-white/30' : 'text-[#9b928a]'
              }`}
            >
              {isMyColumn ? (city1 || 'You') : (city2 || 'Them')}
            </span>

            {isBoothMode && isMyColumn && !isAutoRunning && (
              <button
                type="button"
                onClick={(e) => triggerSlotUpload(e, dataRole, index)}
                title="Upload photo here"
                className="relative z-20 mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#181615]/15 bg-white/90 px-2 py-0.5 text-[9px] font-medium text-[#4a4541] transition hover:border-[#181615] hover:text-[#181615] active:scale-95"
              >
                <Upload className="h-2.5 w-2.5" />
                Upload
              </button>
            )}
          </div>
        )}
        </div>

        {captionText && captionPos === 'below' && (
          <p
            className={`font-editorial mt-1 line-clamp-2 text-center text-[11px] leading-tight italic ${
              isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#2c2927]'
            }`}
          >
            {captionText}
          </p>
        )}
      </div>
    );
  };

  const renderGridByLayout = () => {
    const rows = Array.from({ length: poseCount }, (_, i) => i);
    const wrapperStyle =
      isFixedCollage && cellDims?.gridW
        ? { width: `${cellDims.gridW}px`, maxWidth: '100%' }
        : { width: '100%' };

    if (poseCount === 1 && activeLayout === 'cinema') {
      const cinemaBaseRatio = effectiveFrameRatio === '16:9' ? 16 / 9 : 16 / 10;
      return (
        <div style={wrapperStyle} className="space-y-2.5">
          {renderSlot(leftSlotRole, 0, {
            overrideBaseRatio: cinemaBaseRatio,
            topTag: (city1 || 'YOU').toUpperCase(),
          })}
          {renderSlot(rightSlotRole, 0, {
            overrideBaseRatio: cinemaBaseRatio,
            topTag: (city2 || 'THEM').toUpperCase(),
          })}
        </div>
      );
    }

    if (useHorizontalGrid) {
      if (poseCount === 4) {
        return (
          <div style={wrapperStyle} className="grid grid-cols-4 gap-2">
            {[0, 1].map((idx) => renderSlot(leftSlotRole, idx))}
            {[0, 1].map((idx) => renderSlot(rightSlotRole, idx))}
            {[2, 3].map((idx) => renderSlot(leftSlotRole, idx))}
            {[2, 3].map((idx) => renderSlot(rightSlotRole, idx))}
          </div>
        );
      }
      return (
        <div
          style={{
            ...wrapperStyle,
            gridTemplateColumns: `repeat(${poseCount * 2}, minmax(0, 1fr))`,
          }}
          className="grid gap-2"
        >
          {rows.map((idx) => renderSlot(leftSlotRole, idx))}
          {rows.map((idx) => renderSlot(rightSlotRole, idx))}
        </div>
      );
    }

    if (poseCount === 2 && activeLayout === 'square') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-1.5">
          {rows.map((r) => (
            <React.Fragment key={r}>
              {renderSlot(leftSlotRole, r)}
              {renderSlot(rightSlotRole, r)}
            </React.Fragment>
          ))}
        </div>
      );
    }

    if (poseCount === 2 && activeLayout === 'staggered') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-2.5 pb-3">
          <div className="space-y-2.5">{rows.map((r) => renderSlot(leftSlotRole, r))}</div>
          <div className="mt-5 space-y-2.5">{rows.map((r) => renderSlot(rightSlotRole, r))}</div>
        </div>
      );
    }

    if (poseCount === 3 && activeLayout === 'hero3') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-2.5">
          <div className="space-y-2">
            {renderSlot(leftSlotRole, 0)}
            <div className="grid grid-cols-2 gap-1.5">
              {renderSlot(leftSlotRole, 1)}
              {renderSlot(leftSlotRole, 2)}
            </div>
          </div>
          <div className="space-y-2">
            {renderSlot(rightSlotRole, 0)}
            <div className="grid grid-cols-2 gap-1.5">
              {renderSlot(rightSlotRole, 1)}
              {renderSlot(rightSlotRole, 2)}
            </div>
          </div>
        </div>
      );
    }

    if (isTwin) {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-3">
          <div
            className={`space-y-2 ${
              hasFrameOverlay
                ? 'bg-transparent p-0'
                : 'bg-white p-2.5 shadow-sm ring-1 ring-black/6'
            }`}
          >
            {rows.map((r) => renderSlot(leftSlotRole, r))}
          </div>
          <div
            className={`space-y-2 ${
              hasFrameOverlay
                ? 'bg-transparent p-0'
                : 'bg-white p-2.5 shadow-sm ring-1 ring-black/6'
            }`}
          >
            {rows.map((r) => renderSlot(rightSlotRole, r))}
          </div>
        </div>
      );
    }

    if (activeLayout === 'contact') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-x-2.5 gap-y-2">
          {rows.map((r) => (
            <React.Fragment key={r}>
              <div>
                <p className="font-mono-meta mb-0.5 text-[8px] tracking-widest text-[#9a938d]">
                  0{r + 1}A
                </p>
                {renderSlot(leftSlotRole, r)}
              </div>
              <div>
                <p className="font-mono-meta mb-0.5 text-[8px] tracking-widest text-[#9a938d]">
                  0{r + 1}B
                </p>
                {renderSlot(rightSlotRole, r)}
              </div>
            </React.Fragment>
          ))}
        </div>
      );
    }

    return (
      <div
        style={wrapperStyle}
        className={`grid grid-cols-2 ${activeLayout === 'postcard' ? 'gap-3.5' : 'gap-2'}`}
      >
        {rows.map((r) => (
          <React.Fragment key={r}>
            {renderSlot(leftSlotRole, r)}
            {renderSlot(rightSlotRole, r)}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const paperBgClass = isDarkTheme
    ? 'border-[#2c2826] bg-[#181615] text-[#f5f2f0]'
    : isTwin
      ? 'border-transparent bg-transparent text-[#181615] shadow-none'
      : 'border-[#e6e0da] bg-white text-[#181615]';

  const padClass = isTwin
    ? 'p-0'
    : isWideCollage
      ? 'px-5 pt-3.5 pb-3.5'
      : isDarkTheme
        ? 'px-6 pt-5 pb-6'
        : activeLayout === 'postcard'
          ? 'px-7 pt-7 pb-8'
          : 'px-3.5 pt-3.5 pb-4 sm:px-5 sm:pt-5 sm:pb-6';

  const myNote = leftSlotRole === 'left' ? leftNote : rightNote;
  const theirNote = leftSlotRole === 'left' ? rightNote : leftNote;

  return (
    <div className="flex flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={batchInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleBatchUpload}
      />

      <div
        style={{
          maxWidth: `${cardMaxW}px`,
          ...(isFixedCollage ? { aspectRatio: collageMeta.cssValue } : {}),
        }}
        className={`${isTwin ? '' : 'strip-shadow'} relative w-full rounded-xl border ${paperBgClass} ${padClass} ${
          isFixedCollage ? 'flex flex-col justify-between overflow-hidden' : ''
        }`}
      >
        {activeLayout === 'filmstrip' && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 left-1.5 flex flex-col justify-between"
            >
              {Array.from({ length: isWideCollage ? 6 : 12 }).map((_, i) => (
                <span key={i} className="h-2.5 w-1.5 rounded-[1px] bg-[#f5f2f0]/85" />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 right-1.5 flex flex-col justify-between"
            >
              {Array.from({ length: isWideCollage ? 6 : 12 }).map((_, i) => (
                <span key={i} className="h-2.5 w-1.5 rounded-[1px] bg-[#f5f2f0]/85" />
              ))}
            </div>
          </>
        )}

        {!isTwin && (
          <div
            className={`font-mono-meta mb-2 grid shrink-0 grid-cols-2 gap-2.5 text-[9px] tracking-[0.22em] uppercase ${
              isDarkTheme ? 'text-[#a39c96]' : 'text-[#7e7771]'
            }`}
          >
            <span className="truncate">{city1 || 'YOU'}</span>
            <span className="truncate text-right">{city2 || 'THEM'}</span>
          </div>
        )}

        <div
          ref={gridViewportRef}
          className={
            isFixedCollage ? 'my-1 flex min-h-0 flex-1 items-center justify-center' : 'w-full'
          }
        >
          {renderGridByLayout()}
        </div>

        {!isTwin && !isBoothMode && (
          <div
            className={`shrink-0 border-t text-center ${isWideCollage ? 'mt-2 pt-2' : 'mt-3.5 pt-3'} ${
              isDarkTheme ? 'border-white/15' : 'border-[#ebe6e2]'
            }`}
          >
            {hasTitle && (
              <p
                className={`font-editorial font-medium tracking-[0.14em] ${
                  isWideCollage ? 'text-lg' : 'text-xl'
                } ${isDarkTheme ? 'text-[#f5f2f0]' : 'text-[#181615]'}`}
              >
                {cleanTitle}
              </p>
            )}
            <p
              className={`font-mono-meta ${hasTitle ? 'mt-0.5' : ''} text-[7px] tracking-[0.2em] uppercase ${
                isDarkTheme ? 'text-[#a69f99]' : 'text-[#7c756f]'
              }`}
            >
              {poseCount === 1 ? '1 POSE' : `${poseCount} POSES`} · {(city1 || 'YOU').toUpperCase()} ↔{' '}
              {(city2 || 'THEM').toUpperCase()} · {dateLabel}
            </p>

            {captionMode === 'dual' ? (
              <div
                className={`mt-1.5 grid grid-cols-2 divide-x text-center ${
                  isDarkTheme ? 'divide-white/15' : 'divide-[#e6e0db]'
                }`}
              >
                <div className="px-2">
                  <p
                    className={`font-editorial line-clamp-1 text-[13px] italic ${
                      isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#35312e]'
                    }`}
                  >
                    {myNote?.trim() ? `“${myNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
                  </p>
                </div>
                <div className="px-2">
                  <p
                    className={`font-editorial line-clamp-1 text-[13px] italic ${
                      isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#35312e]'
                    }`}
                  >
                    {theirNote?.trim() ? `“${theirNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
                  </p>
                </div>
              </div>
            ) : (
              songLyric?.trim() && (
                <p
                  className={`font-editorial mt-1 line-clamp-1 text-[13px] italic ${
                    isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#35312e]'
                  }`}
                >
                  “{songLyric.replace(/^["“]|["”]$/g, '')}”
                </p>
              )
            )}
          </div>
        )}
      </div>

      {/* Minimal Secondary Controls in Booth Mode (No filters/borders/layouts) */}
      {isBoothMode && !isAutoRunning && (
        <div
          style={{ maxWidth: `${cardMaxW}px` }}
          className="mt-3 flex w-full items-center justify-center gap-2"
        >
          <button
            type="button"
            disabled={cameraStatus !== 'ready'}
            onClick={onSingleShot}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#3c3734] shadow-2xs transition hover:border-[#181615] hover:text-[#181615] active:scale-95 disabled:opacity-40"
          >
            <Camera className="h-3.5 w-3.5" />
            Snap Pose {activeSlot + 1}
          </button>

          <button
            type="button"
            onClick={() => batchInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#181615]/15 bg-white px-3.5 py-1.5 text-xs font-medium text-[#3c3734] shadow-2xs transition hover:border-[#181615] hover:text-[#181615] active:scale-95"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Upload Pics
          </button>
        </div>
      )}
    </div>
  );
}
