import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  FlipHorizontal2,
  Grid,
  Heart,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Square,
  Upload,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  FILM_FILTERS,
  getCollageRatioMeta,
  getDefaultLayoutForCount,
  getFilterCssClass,
  getFilterShortLabel,
  getFrameRatioMeta,
  getNextFilterId,
} from '../utils/imageProcessing';
import {
  DEFAULT_FRAME_HOLE,
  detectFrameHoleRect,
  getFrameOverlayUrl,
} from '../utils/frameThemes';

export function PhotoStrip({
  leftPhotos,
  rightPhotos,
  leftFilters,
  rightFilters,
  globalFilter,
  onChangeSlotFilter,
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
  videoRef,
  streamRef,
  remoteStream,
  partnerOnline = false,
  rtcStatus = 'waiting',
  cameraStatus,
  cameraError,
  mirrorCamera,
  onToggleMirror,
  soundEnabled,
  onToggleSound,
  countdown,
  isAutoRunning,
  onToggleCamera,
  onStartCamera,
  onAutoSession,
  onSingleShot,
  onCoCaptureSingle,
  onCancelCapture,
  city1,
  city2,
  songTitle,
  songLyric,
  dateLabel,
}) {
  const fileInputRef = useRef(null);
  const batchInputRef = useRef(null);
  const pendingUploadTarget = useRef({ role: 'left', index: 0 });
  const gridViewportRef = useRef(null);
  const [cellDims, setCellDims] = useState(null);
  const [showAlignGrid, setShowAlignGrid] = useState(true);
  const [showPartnerGhost, setShowPartnerGhost] = useState(false);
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

  const attachVideoRef = useCallback(
    (el) => {
      if (videoRef) {
        videoRef.current = el;
      }
      if (el && streamRef?.current) {
        if (el.srcObject !== streamRef.current) {
          el.srcObject = streamRef.current;
        }
        el.play().catch(() => {});
      }
    },
    [videoRef, streamRef]
  );

  const attachRemoteVideoRef = useCallback(
    (el) => {
      if (el && remoteStream) {
        if (el.srcObject !== remoteStream) {
          el.srcObject = remoteStream;
        }
        el.play().catch(() => {});
      }
    },
    [remoteStream]
  );

  const triggerSlotUpload = (e, role, index) => {
    e.stopPropagation();
    pendingUploadTarget.current = { role, index };
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const { role, index } = pendingUploadTarget.current;
      onUploadSingleSlot(role, index, file);
    }
    e.target.value = '';
  };

  const handleBatchUpload = (e) => {
    const files = Array.from(e.target.files || []).slice(0, poseCount);
    if (files.length > 0) {
      onUploadMultiple(files);
    }
    e.target.value = '';
  };

  const activeLayout = layoutId || getDefaultLayoutForCount(poseCount);
  const frameMeta = getFrameRatioMeta(frameRatio);
  const collageMeta = getCollageRatioMeta(collageRatio);
  const isFixedCollage = Boolean(collageRatio && collageRatio !== 'auto' && collageMeta.cssValue);
  const isWideCollage = collageRatio === '16:9';
  const isDarkTheme = activeLayout === 'filmstrip' || activeLayout === 'contact';
  const isTwin = activeLayout === 'twin';
  const myPhotos = activeRole === 'left' ? leftPhotos : rightPhotos;
  const partnerPhotos = activeRole === 'left' ? rightPhotos : leftPhotos;
  const myFilters = activeRole === 'left' ? leftFilters : rightFilters;
  const activeSlotFilter = myFilters?.[activeSlot] || globalFilter || 'bw';
  const cleanTitle = (stripTitle || '').trim();
  const hasTitle = Boolean(showTitle && cleanTitle);

  const hasFrameOverlay = Boolean(frameOverlayUrl && holeRect);
  const outerExpandScale = hasFrameOverlay ? Math.min(1.26, 1 / holeRect.w) : 1;
  const effectiveSlotRatio = hasFrameOverlay
    ? frameMeta.ratio * (holeRect.h / holeRect.w)
    : frameMeta.ratio;

  const baseCardMaxW = isWideCollage ? 440 : 390;
  const cardMaxW = Math.round(baseCardMaxW * outerExpandScale);

  const slotIndices = Array.from({ length: poseCount }, (_, i) => i);
  const filledCount = slotIndices.filter((i) => Boolean(myPhotos[i])).length;
  const activePartnerRefPhoto = partnerPhotos?.[activeSlot] || null;

  const partnerLiveSlotIndex = (() => {
    if (!remoteStream) return -1;
    if (!partnerPhotos?.[activeSlot]) return activeSlot;
    return slotIndices.find((i) => !partnerPhotos?.[i]) ?? -1;
  })();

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
        const baseCinemaRatio = Math.max(frameMeta.ratio, 1.15);
        const cRatio = hasFrameOverlay
          ? baseCinemaRatio * (holeRect.h / holeRect.w)
          : baseCinemaRatio;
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
    collageRatio,
    frameRatio,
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

  const renderSlot = (role, index, { overrideBaseRatio = null, topTag = null } = {}) => {
    const photo = role === 'left' ? leftPhotos[index] : rightPhotos[index];
    const slotFilter =
      role === 'left'
        ? leftFilters?.[index] || globalFilter || 'bw'
        : rightFilters?.[index] || globalFilter || 'bw';
    const filterClass = getFilterCssClass(slotFilter);
    const isMyColumn = activeRole === role;
    const isSelected = activeRole === role && activeSlot === index;
    const isLiveCameraSlot = isMyColumn && activeSlot === index && (!photo || retakingSlot === index);
    const isPartnerLiveSlot =
      !isMyColumn && !photo && Boolean(remoteStream) && partnerLiveSlotIndex === index;

    const slotRatioNum = overrideBaseRatio
      ? hasFrameOverlay
        ? overrideBaseRatio * (holeRect.h / holeRect.w)
        : overrideBaseRatio
      : effectiveSlotRatio;
    const aspectValue = `${slotRatioNum.toFixed(4)}`;
    const ghostPhotoForSlot = partnerPhotos?.[index] || null;

    return (
      <div
        key={`${role}-${index}`}
        onClick={() => {
          if (isMyColumn && !isAutoRunning) {
            onSelectSlot(index);
          }
        }}
        style={{ aspectRatio: aspectValue }}
        className={`group relative w-full overflow-hidden rounded-lg transition-all duration-300 ${
          hasFrameOverlay
            ? 'bg-transparent'
            : isLiveCameraSlot || isPartnerLiveSlot
              ? 'bg-[#211917]'
              : isDarkTheme
                ? 'bg-[#251f1d]'
                : 'bg-[#f6efec]'
        } ${isMyColumn ? 'cursor-pointer' : 'cursor-default'} ${
          isSelected
            ? isDarkTheme
              ? 'ring-2 ring-[#f7e8e6] ring-offset-2 ring-offset-[#191514]'
              : 'ring-2 ring-[#8b2635] ring-offset-2 ring-offset-[#fffdf9]'
            : hasFrameOverlay
              ? ''
              : isDarkTheme
                ? 'ring-1 ring-white/15'
                : 'ring-1 ring-[#8b2635]/12'
        }`}
      >
        {topTag && !isLiveCameraSlot && !isPartnerLiveSlot && (
          <span className="font-mono-meta pointer-events-none absolute top-1.5 left-1.5 z-20 rounded-full bg-[#241b18]/65 px-2 py-0.5 text-[8px] tracking-widest text-white/90 uppercase">
            {topTag}
          </span>
        )}

        {isLiveCameraSlot ? (
          <div className="relative h-full w-full">
            <div
              style={innerWindowStyle}
              className={
                innerWindowStyle ? 'overflow-hidden bg-[#211917]' : 'relative h-full w-full'
              }
            >
              <video
                ref={attachVideoRef}
                playsInline
                muted
                className={`h-full w-full object-cover transition-all duration-300 ${filterClass} ${
                  mirrorCamera ? '-scale-x-100' : ''
                } ${cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'}`}
              />

              {cameraStatus === 'ready' && showPartnerGhost && ghostPhotoForSlot && (
                <img
                  src={ghostPhotoForSlot}
                  alt="Partner pose guide"
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-screen transition-opacity ${filterClass}`}
                />
              )}

              {cameraStatus === 'ready' && showAlignGrid && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/25" />
                  <div className="absolute inset-x-0 top-[36%] flex items-center justify-end border-t border-dashed border-white/40 pr-1">
                    <span className="font-mono-meta rounded bg-black/45 px-1 text-[6px] tracking-wider text-white/80 uppercase">
                      Eyes
                    </span>
                  </div>
                  <div className="absolute inset-x-0 top-[72%] border-t border-dashed border-white/25" />
                </div>
              )}

              <div className="absolute top-1.5 left-1.5 z-20 flex items-center gap-1">
                <span className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-[#241b18]/70 px-2 py-0.5 text-[7px] tracking-widest text-white uppercase backdrop-blur-xs">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      cameraStatus === 'ready' ? 'animate-pulse bg-rose-400' : 'bg-[#9a8c87]'
                    }`}
                  />
                  0{index + 1} YOU
                </span>
                {retakingSlot === index && photo && (
                  <button
                    type="button"
                    title="Cancel retake and keep previous photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCancelRetake();
                    }}
                    className="font-mono-meta inline-flex items-center gap-0.5 rounded-full bg-white/95 px-2 py-0.5 text-[7px] font-medium tracking-wider text-[#241b18] uppercase shadow-xs hover:bg-white"
                  >
                    <X className="h-2.5 w-2.5" />
                    Keep
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCamera();
                }}
                title={
                  cameraStatus === 'ready' || cameraStatus === 'initializing'
                    ? 'Turn camera off'
                    : 'Turn camera on'
                }
                className="font-mono-meta absolute top-1.5 right-1.5 z-20 inline-flex items-center gap-1 rounded-full bg-[#241b18]/70 px-1.5 py-0.5 text-[7px] tracking-wider text-white uppercase backdrop-blur-xs hover:bg-[#241b18]"
              >
                {cameraStatus === 'ready' || cameraStatus === 'initializing' ? (
                  <Video className="h-2.5 w-2.5 text-emerald-400" />
                ) : (
                  <VideoOff className="h-2.5 w-2.5 text-[#c7b9b4]" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => triggerSlotUpload(e, role, index)}
                title="Upload photo into this frame"
                className="font-mono-meta absolute bottom-1.5 left-1.5 z-20 inline-flex items-center gap-1 rounded-full bg-[#241b18]/70 px-2 py-0.5 text-[7px] tracking-wider text-white/90 uppercase backdrop-blur-xs hover:bg-[#241b18]"
              >
                <Upload className="h-2.5 w-2.5" />
                Upload
              </button>

              <button
                type="button"
                title="Tap to cycle filter"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeSlotFilter(role, index, getNextFilterId(slotFilter));
                }}
                className="font-mono-meta absolute right-1.5 bottom-1.5 z-20 rounded-full bg-[#241b18]/75 px-2 py-0.5 text-[7px] tracking-wider text-white uppercase hover:bg-[#241b18]"
              >
                {getFilterShortLabel(slotFilter)}
              </button>

              {countdown !== null && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#241b18]/40 backdrop-blur-[1px]">
                  <span
                    key={countdown}
                    className="font-editorial animate-countdown text-5xl font-normal text-white drop-shadow-md sm:text-6xl"
                  >
                    {countdown}
                  </span>
                </div>
              )}

              {cameraStatus !== 'ready' && (
                <div className="absolute inset-0 z-15 flex flex-col items-center justify-center bg-[#211917]/85 p-2 text-center text-[#f4ebe7]">
                  {cameraStatus === 'off' ? (
                    <>
                      <VideoOff className="mb-1 h-4 w-4 text-[#b3a39e]" />
                      <p className="text-[9px] text-[#e2d6d1]">Camera off</p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartCamera();
                        }}
                        className="font-mono-meta mt-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[8px] tracking-wider text-white uppercase hover:bg-white/20"
                      >
                        Turn On
                      </button>
                    </>
                  ) : (
                    <>
                      <Camera className="mb-1 h-4 w-4 text-[#c7b9b4]" />
                      <p className="line-clamp-2 text-[9px] leading-tight text-[#e2d6d1]">
                        {cameraStatus === 'initializing'
                          ? 'Starting cam...'
                          : cameraError || 'No camera'}
                      </p>
                      {cameraStatus === 'error' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartCamera();
                          }}
                          className="font-mono-meta mt-1.5 inline-flex items-center gap-1 rounded-full border border-white/25 px-2.5 py-0.5 text-[8px] tracking-wider text-white uppercase hover:bg-white/10"
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          Retry
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {hasFrameOverlay && (
              <img
                src={frameOverlayUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill"
              />
            )}
          </div>
        ) : isPartnerLiveSlot ? (
          <div className="relative h-full w-full">
            <div
              style={innerWindowStyle}
              className={
                innerWindowStyle ? 'overflow-hidden bg-[#211917]' : 'relative h-full w-full'
              }
            >
              <video
                ref={attachRemoteVideoRef}
                playsInline
                muted
                className={`h-full w-full -scale-x-100 object-cover transition-all duration-300 ${filterClass}`}
              />

              <div className="absolute top-1.5 left-1.5 z-20 flex items-center gap-1">
                <span className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-emerald-950/80 px-2 py-0.5 text-[7px] tracking-widest text-emerald-200 uppercase backdrop-blur-xs">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  0{index + 1} PARTNER
                </span>
              </div>

              {countdown !== null && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#241b18]/40 backdrop-blur-[1px]">
                  <span
                    key={countdown}
                    className="font-editorial animate-countdown text-5xl font-normal text-white drop-shadow-md sm:text-6xl"
                  >
                    {countdown}
                  </span>
                </div>
              )}
            </div>

            {hasFrameOverlay && (
              <img
                src={frameOverlayUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill"
              />
            )}
          </div>
        ) : photo ? (
          <>
            <div
              style={innerWindowStyle}
              className={innerWindowStyle ? 'overflow-hidden' : 'relative h-full w-full'}
            >
              <img
                src={photo}
                alt={`${role === 'left' ? 'Person 1' : 'Person 2'} pose ${index + 1}`}
                className={`h-full w-full object-cover transition-all duration-500 ${filterClass}`}
              />

              <span className="font-mono-meta pointer-events-none absolute bottom-1.5 left-1.5 z-20 rounded-full bg-[#241b18]/60 px-2 py-0.5 text-[8px] tracking-widest text-white/90">
                0{index + 1}
              </span>

              {isMyColumn ? (
                <button
                  type="button"
                  title="Click to cycle filter for this photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSlot(index);
                    onChangeSlotFilter(role, index, getNextFilterId(slotFilter));
                  }}
                  className="font-mono-meta absolute right-1.5 bottom-1.5 z-20 rounded-full bg-[#241b18]/75 px-2 py-0.5 text-[8px] tracking-wider text-white uppercase transition hover:bg-[#241b18]"
                >
                  {getFilterShortLabel(slotFilter)}
                </button>
              ) : (
                <span className="font-mono-meta pointer-events-none absolute right-1.5 bottom-1.5 z-20 rounded-full bg-[#241b18]/55 px-2 py-0.5 text-[8px] tracking-wider text-white/85 uppercase">
                  {getFilterShortLabel(slotFilter)}
                </span>
              )}
            </div>

            {hasFrameOverlay && (
              <img
                src={frameOverlayUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill"
              />
            )}

            {isMyColumn && (
              <div
                className={`absolute inset-0 z-25 flex flex-col items-center justify-center gap-1.5 bg-[#241b18]/45 backdrop-blur-[1px] transition-opacity duration-200 ${
                  isSelected
                    ? 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                    : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartRetake(index);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[9px] font-medium tracking-wide text-[#241b18] shadow-sm transition hover:bg-[#fbf6f2]"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={(e) => triggerSlotUpload(e, role, index)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/50 bg-[#241b18]/75 px-2.5 py-1 text-[9px] font-medium tracking-wide text-white transition hover:bg-[#241b18]"
                >
                  <Upload className="h-2.5 w-2.5" />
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
                    ? 'bg-[#251f1d]'
                    : 'bg-[#f6efec]'
                  : 'hidden'
              }
            />
            {hasFrameOverlay && (
              <img
                src={frameOverlayUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill"
              />
            )}
            <span
              className={`font-mono-meta relative z-20 text-[10px] tracking-[0.2em] ${
                isDarkTheme ? 'text-[#9a8c87]' : 'text-[#a6928c]'
              }`}
            >
              0{index + 1}
            </span>
            {isMyColumn ? (
              <div className="relative z-20 mt-1 flex flex-col items-center gap-1">
                <span
                  className={`text-[9px] font-medium tracking-wider uppercase ${
                    isDarkTheme ? 'text-[#cfc1bc]' : 'text-[#7a6863]'
                  }`}
                >
                  Your Pose
                </span>
                <button
                  type="button"
                  onClick={(e) => triggerSlotUpload(e, role, index)}
                  title="Upload photo to this frame"
                  className={`font-mono-meta rounded-full border px-2 py-0.5 text-[8px] transition ${
                    isDarkTheme
                      ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                      : 'border-[#8b2635]/20 bg-white/90 text-[#6d242f] hover:border-[#8b2635]/45 hover:bg-white'
                  }`}
                >
                  Upload
                </button>
              </div>
            ) : (
              <span className="relative z-20 mt-1 text-[9px] tracking-wide text-[#a6928c]">
                Partner
              </span>
            )}
          </div>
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
      const cinemaBaseRatio = frameRatio === '16:9' ? 16 / 9 : 16 / 10;
      return (
        <div style={wrapperStyle} className="space-y-2.5">
          {renderSlot('left', 0, {
            overrideBaseRatio: cinemaBaseRatio,
            topTag: (city1 || 'PERSON 1').toUpperCase(),
          })}
          {renderSlot('right', 0, {
            overrideBaseRatio: cinemaBaseRatio,
            topTag: (city2 || 'PERSON 2').toUpperCase(),
          })}
        </div>
      );
    }

    if (useHorizontalGrid) {
      if (poseCount === 4) {
        return (
          <div style={wrapperStyle} className="grid grid-cols-4 gap-2">
            {[0, 1].map((idx) => renderSlot('left', idx))}
            {[0, 1].map((idx) => renderSlot('right', idx))}
            {[2, 3].map((idx) => renderSlot('left', idx))}
            {[2, 3].map((idx) => renderSlot('right', idx))}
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
          {rows.map((idx) => renderSlot('left', idx))}
          {rows.map((idx) => renderSlot('right', idx))}
        </div>
      );
    }

    if (poseCount === 2 && activeLayout === 'square') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-1.5">
          {rows.map((r) => (
            <React.Fragment key={r}>
              {renderSlot('left', r)}
              {renderSlot('right', r)}
            </React.Fragment>
          ))}
        </div>
      );
    }

    if (poseCount === 2 && activeLayout === 'staggered') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-2.5 pb-3">
          <div className="space-y-2.5">
            {rows.map((r) => renderSlot('left', r))}
          </div>
          <div className="mt-5 space-y-2.5">
            {rows.map((r) => renderSlot('right', r))}
          </div>
        </div>
      );
    }

    if (poseCount === 3 && activeLayout === 'hero3') {
      return (
        <div style={wrapperStyle} className="grid grid-cols-2 gap-2.5">
          <div className="space-y-2">
            {renderSlot('left', 0)}
            <div className="grid grid-cols-2 gap-1.5">
              {renderSlot('left', 1)}
              {renderSlot('left', 2)}
            </div>
          </div>
          <div className="space-y-2">
            {renderSlot('right', 0)}
            <div className="grid grid-cols-2 gap-1.5">
              {renderSlot('right', 1)}
              {renderSlot('right', 2)}
            </div>
          </div>
        </div>
      );
    }

    if (isTwin) {
      return (
        <div style={wrapperStyle} className="relative grid grid-cols-2 gap-3.5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-l border-dashed border-[#8b2635]/30"
          />
          <div className="space-y-2 rounded-xl bg-white p-1.5 shadow-xs ring-1 ring-[#8b2635]/10">
            {rows.map((r) => renderSlot('left', r))}
          </div>
          <div className="space-y-2 rounded-xl bg-white p-1.5 shadow-xs ring-1 ring-[#8b2635]/10">
            {rows.map((r) => renderSlot('right', r))}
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
                <p className="font-mono-meta mb-0.5 text-[8px] tracking-widest text-[#9a8c87]">
                  0{r + 1}A
                </p>
                {renderSlot('left', r)}
              </div>
              <div>
                <p className="font-mono-meta mb-0.5 text-[8px] tracking-widest text-[#9a8c87]">
                  0{r + 1}B
                </p>
                {renderSlot('right', r)}
              </div>
            </React.Fragment>
          ))}
        </div>
      );
    }

    return (
      <div
        style={wrapperStyle}
        className={`grid grid-cols-2 ${activeLayout === 'postcard' ? 'gap-3.5' : 'gap-2.5'}`}
      >
        {rows.map((r) => (
          <React.Fragment key={r}>
            {renderSlot('left', r)}
            {renderSlot('right', r)}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const paperBgClass = isDarkTheme
    ? 'border-[#332926] bg-[#191514] text-[#f5f2f0]'
    : isTwin
      ? 'border-[#e6d7d4] bg-[#f7ecea] text-[#241b18]'
      : 'border-[#eadbd7] bg-[#fffdf9] text-[#241b18]';

  const padClass = isWideCollage
    ? 'px-5 pt-3.5 pb-3.5'
    : isDarkTheme
      ? 'px-6 pt-5 pb-6'
      : isTwin
        ? 'px-4 pt-5 pb-6'
        : activeLayout === 'postcard'
          ? 'px-7 pt-7 pb-8'
          : 'px-5 pt-5 pb-6 sm:px-6 sm:pt-6 sm:pb-7';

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
        className={`strip-shadow relative w-full rounded-2xl border transition-all duration-300 ${paperBgClass} ${padClass} ${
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

        <div
          className={`font-mono-meta mb-2 grid shrink-0 grid-cols-2 gap-2.5 text-[9px] tracking-[0.22em] uppercase ${
            isDarkTheme ? 'text-[#b3a39e]' : 'text-[#8c7872]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="truncate">{city1 || 'CITY 01'}</span>
            {(activeRole === 'left' || (activeRole === 'right' && remoteStream)) && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeRole === 'left'
                    ? isDarkTheme
                      ? 'bg-[#f7e8e6]'
                      : 'bg-[#8b2635]'
                    : 'animate-pulse bg-emerald-500'
                }`}
                title={activeRole === 'left' ? 'Your column' : 'Partner live video'}
              />
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="truncate">{city2 || 'CITY 02'}</span>
            {(activeRole === 'right' || (activeRole === 'left' && remoteStream)) && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeRole === 'right'
                    ? isDarkTheme
                      ? 'bg-[#f7e8e6]'
                      : 'bg-[#8b2635]'
                    : 'animate-pulse bg-emerald-500'
                }`}
                title={activeRole === 'right' ? 'Your column' : 'Partner live video'}
              />
            )}
          </div>
        </div>

        <div
          ref={gridViewportRef}
          className={
            isFixedCollage ? 'my-1 flex min-h-0 flex-1 items-center justify-center' : 'w-full'
          }
        >
          {renderGridByLayout()}
        </div>

        <div
          className={`shrink-0 border-t text-center ${isWideCollage ? 'mt-2 pt-2' : 'mt-4 pt-3.5'} ${
            isDarkTheme
              ? 'border-white/15'
              : isTwin
                ? 'rounded-xl border-[#8b2635]/12 bg-white px-3 pb-2.5 shadow-2xs'
                : 'border-[#efe1de]'
          }`}
        >
          {hasTitle && (
            <p
              className={`font-editorial font-medium tracking-[0.14em] ${
                isWideCollage ? 'text-lg' : 'text-2xl'
              } ${isDarkTheme ? 'text-[#f5f2f0]' : 'text-[#241b18]'}`}
            >
              {cleanTitle}
            </p>
          )}
          <p
            className={`font-mono-meta ${hasTitle ? 'mt-0.5' : ''} text-[8px] tracking-[0.2em] uppercase ${
              isDarkTheme ? 'text-[#b3a39e]' : 'text-[#8c7872]'
            }`}
          >
            {poseCount === 1 ? '1 POSE' : `${poseCount} POSES`} · {(city1 || 'CITY 1').toUpperCase()} ♥{' '}
            {(city2 || 'CITY 2').toUpperCase()} · {dateLabel}
          </p>

          {captionMode === 'dual' ? (
            <div
              className={`mt-2 grid grid-cols-2 divide-x pt-0.5 text-center ${
                isDarkTheme ? 'divide-white/15' : 'divide-[#efe1de]'
              }`}
            >
              <div className="px-2">
                <p
                  className={`font-editorial ${isWideCollage ? 'line-clamp-1 text-[12px]' : 'line-clamp-2 text-[14px]'} leading-snug italic ${
                    isDarkTheme ? 'text-[#ede3df]' : 'text-[#3d2f2b]'
                  }`}
                >
                  {leftNote?.trim() ? `“${leftNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
                </p>
                <p className="font-mono-meta mt-0.5 text-[7px] tracking-[0.15em] text-[#a38e88] uppercase">
                  — {city1 || 'P1'}
                </p>
              </div>
              <div className="px-2">
                <p
                  className={`font-editorial ${isWideCollage ? 'line-clamp-1 text-[12px]' : 'line-clamp-2 text-[14px]'} leading-snug italic ${
                    isDarkTheme ? 'text-[#ede3df]' : 'text-[#3d2f2b]'
                  }`}
                >
                  {rightNote?.trim() ? `“${rightNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
                </p>
                <p className="font-mono-meta mt-0.5 text-[7px] tracking-[0.15em] text-[#a38e88] uppercase">
                  — {city2 || 'P2'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {songLyric?.trim() && (
                <p
                  className={`font-editorial ${isWideCollage ? 'mt-1 line-clamp-1 text-[13px]' : 'mt-2 line-clamp-2 text-[15px]'} leading-snug italic ${
                    isDarkTheme ? 'text-[#ede3df]' : 'text-[#3d2f2b]'
                  }`}
                >
                  “{songLyric.replace(/^["“]|["”]$/g, '')}”
                </p>
              )}
              {songTitle?.trim() && (
                <p className="font-mono-meta mt-1 text-[8px] tracking-[0.15em] text-[#a38e88] uppercase">
                  ♪ {songTitle}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Cute Floating Camera Shutter Pill Bar */}
      <div
        style={{ maxWidth: `${cardMaxW}px` }}
        className="ticket-card mt-3.5 w-full rounded-2xl border border-[#8b2635]/12 bg-white/90 p-3 backdrop-blur-xs"
      >
        {isAutoRunning ? (
          <button
            type="button"
            onClick={onCancelCapture}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8b2635] px-4 py-2.5 text-[11px] font-medium tracking-[0.14em] text-white uppercase transition hover:bg-[#731e2b]"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop Countdown
          </button>
        ) : (
          <div className="space-y-2">
            {partnerOnline && (
              <button
                type="button"
                disabled={cameraStatus !== 'ready'}
                onClick={onCoCaptureSingle}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8b2635] px-4 py-2.5 text-[10px] font-medium tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#731e2b] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Heart className="h-3.5 w-3.5 animate-pulse fill-current" />
                Snap Together Both Cams · 0{activeSlot + 1} (3s)
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={cameraStatus !== 'ready'}
                onClick={onSingleShot}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[#241b18] px-3.5 py-2.5 text-[10px] font-medium tracking-[0.12em] text-[#fbf6f2] uppercase transition hover:bg-[#3a2d28] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Camera className="h-3.5 w-3.5" />
                Snap Pose 0{activeSlot + 1}
              </button>

              <button
                type="button"
                disabled={cameraStatus !== 'ready'}
                onClick={onAutoSession}
                className="flex items-center justify-center gap-1.5 rounded-full border border-[#8b2635]/25 bg-[#fdf6f5] px-3.5 py-2.5 text-[10px] font-medium tracking-[0.12em] text-[#8b2635] uppercase transition hover:border-[#8b2635] hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {filledCount === 0
                  ? `Auto ${poseCount}-Pose`
                  : filledCount < poseCount
                    ? `Fill Left (${poseCount - filledCount})`
                    : `Retake All ${poseCount}`}
              </button>
            </div>
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#241b18]/8 pt-2.5">
          <button
            type="button"
            onClick={() => setShowAlignGrid((v) => !v)}
            title="Show eye-level guide lines"
            className={`font-mono-meta inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] tracking-wider uppercase transition ${
              showAlignGrid
                ? 'bg-[#241b18] text-[#fbf6f2]'
                : 'bg-[#f8f1ee] text-[#6d5d58] hover:text-[#241b18]'
            }`}
          >
            <Grid className="h-3 w-3" />
            Guide
          </button>

          <button
            type="button"
            disabled={!activePartnerRefPhoto}
            onClick={() => setShowPartnerGhost((v) => !v)}
            title={
              activePartnerRefPhoto
                ? 'Overlay partner pose transparently to match distance'
                : 'Available once partner takes Pose 0' + (activeSlot + 1)
            }
            className={`font-mono-meta inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] tracking-wider uppercase transition disabled:opacity-35 ${
              showPartnerGhost && activePartnerRefPhoto
                ? 'bg-[#8b2635] text-white'
                : 'bg-[#f8f1ee] text-[#6d5d58] hover:text-[#241b18]'
            }`}
          >
            <Eye className="h-3 w-3" />
            Ghost
          </button>

          <button
            type="button"
            onClick={onToggleMirror}
            className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-[#f8f1ee] px-2.5 py-1 text-[9px] tracking-wider text-[#6d5d58] uppercase hover:text-[#241b18]"
          >
            <FlipHorizontal2 className="h-3 w-3" />
            {mirrorCamera ? 'Mirror' : 'Raw'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title="Toggle shutter sound"
            className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-[#f8f1ee] px-2 py-1 text-[9px] text-[#6d5d58] uppercase hover:text-[#241b18]"
          >
            {soundEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
          </button>

          <button
            type="button"
            disabled={isAutoRunning}
            onClick={() => batchInputRef.current?.click()}
            title="Upload photos from gallery"
            className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-[#f8f1ee] px-2.5 py-1 text-[9px] tracking-wider text-[#6d5d58] uppercase hover:text-[#241b18] disabled:opacity-40"
          >
            <ImagePlus className="h-3 w-3" />
            Gallery
          </button>
        </div>

        {/* Compact Per-Pose Filter Strip */}
        <div className="mt-2.5 border-t border-[#241b18]/8 pt-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono-meta text-[8px] tracking-[0.16em] text-[#8c7872] uppercase">
              Pose 0{activeSlot + 1} Filter
            </span>
            <span className="font-mono-meta text-[8px] tracking-[0.14em] text-[#8b2635] uppercase">
              {FILM_FILTERS.find((f) => f.id === activeSlotFilter)?.label}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-6 gap-1">
            {FILM_FILTERS.map((f) => {
              const active = activeSlotFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onChangeSlotFilter(activeRole, activeSlot, f.id)}
                  className={`font-mono-meta rounded-lg py-1 text-[8px] tracking-wider uppercase transition ${
                    active
                      ? 'bg-[#8b2635] text-white'
                      : 'bg-[#f8f1ee] text-[#6d5d58] hover:bg-[#efdfdc] hover:text-[#241b18]'
                  }`}
                >
                  {f.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
