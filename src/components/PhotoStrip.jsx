import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  FlipHorizontal2,
  Grid,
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
  onSingleShot,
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
  const remoteVideoElRef = useRef(null);

  const [cellDims, setCellDims] = useState(null);
  const [showAlignGrid, setShowAlignGrid] = useState(true);
  const [showPartnerGhost, setShowPartnerGhost] = useState(false);
  const [holeRect, setHoleRect] = useState(null);

  const frameOverlayUrl = getFrameOverlayUrl(frameTheme);

  // Always show current user on the left ("YOU") and partner on the right ("THEM")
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
      remoteVideoElRef.current = el;
      if (el && remoteStream) {
        if (el.srcObject !== remoteStream) {
          el.srcObject = remoteStream;
        }
        el.play().catch(() => {});
      }
    },
    [remoteStream]
  );

  useEffect(() => {
    const el = remoteVideoElRef.current;
    if (!el) return;
    if (remoteStream) {
      if (el.srcObject !== remoteStream) {
        el.srcObject = remoteStream;
      }
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [remoteStream]);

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
  const partnerPhotos = activeRole === 'left' ? rightPhotos : leftPhotos;
  const cleanTitle = (stripTitle || '').trim();
  const hasTitle = Boolean(showTitle && cleanTitle);

  const hasFrameOverlay = Boolean(frameOverlayUrl && holeRect);
  const effectiveSlotRatio = hasFrameOverlay
    ? holeRect.natRatio || frameMeta.ratio * (holeRect.h / holeRect.w)
    : frameMeta.ratio;

  const outerExpandScale = hasFrameOverlay ? Math.min(1.36, Math.max(1.16, 1 / holeRect.w)) : 1;
  const baseCardMaxW = isWideCollage ? 460 : 410;
  const cardMaxW = Math.round(baseCardMaxW * outerExpandScale);

  const slotIndices = Array.from({ length: poseCount }, (_, i) => i);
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

  const renderSlot = (dataRole, index, { overrideBaseRatio = null, topTag = null } = {}) => {
    const photo = dataRole === 'left' ? leftPhotos[index] : rightPhotos[index];
    const slotFilter =
      dataRole === 'left'
        ? leftFilters?.[index] || globalFilter || 'bw'
        : rightFilters?.[index] || globalFilter || 'bw';
    const filterClass = getFilterCssClass(slotFilter);
    const isMyColumn = activeRole === dataRole;
    const isSelected = activeRole === dataRole && activeSlot === index;
    const isLiveCameraSlot = isMyColumn && activeSlot === index && (!photo || retakingSlot === index);
    const isPartnerLiveSlot =
      !isMyColumn && !photo && Boolean(remoteStream) && partnerLiveSlotIndex === index;

    const slotRatioNum = hasFrameOverlay
      ? effectiveSlotRatio
      : overrideBaseRatio || effectiveSlotRatio;
    const aspectValue = `${slotRatioNum.toFixed(4)}`;
    const ghostPhotoForSlot = partnerPhotos?.[index] || null;

    return (
      <div
        key={`${dataRole}-${index}`}
        onClick={() => {
          if (isMyColumn && !isAutoRunning) {
            onSelectSlot(index);
          }
        }}
        style={{ aspectRatio: aspectValue }}
        className={`group relative w-full transition-all duration-300 ${
          hasFrameOverlay
            ? 'overflow-visible bg-transparent'
            : isLiveCameraSlot || isPartnerLiveSlot
              ? 'overflow-hidden bg-[#181615]'
              : isDarkTheme
                ? 'overflow-hidden bg-[#24201e]'
                : 'overflow-hidden bg-[#efeae4]'
        } ${isMyColumn ? 'cursor-pointer' : 'cursor-default'} ${
          isSelected
            ? isDarkTheme
              ? 'ring-2 ring-white ring-offset-2 ring-offset-[#181615]'
              : 'ring-2 ring-[#181615] ring-offset-2 ring-offset-white'
            : ''
        }`}
      >
        {topTag && !isLiveCameraSlot && !isPartnerLiveSlot && (
          <span className="font-mono-meta pointer-events-none absolute top-1.5 left-1.5 z-20 rounded bg-black/65 px-1.5 py-0.5 text-[7px] tracking-widest text-white/90 uppercase">
            {topTag}
          </span>
        )}

        {isLiveCameraSlot ? (
          <div className="relative h-full w-full">
            <div
              style={innerWindowStyle}
              className={
                innerWindowStyle ? 'overflow-hidden bg-[#181615]' : 'relative h-full w-full'
              }
            >
              <video
                ref={attachVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(e) => e.currentTarget.play().catch(() => {})}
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
                  <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/20" />
                  <div className="absolute inset-x-0 top-[36%] border-t border-dashed border-white/30" />
                </div>
              )}

              <div className="absolute top-2 left-2 z-20 flex items-center gap-1">
                <span className="font-mono-meta inline-flex items-center gap-1 rounded bg-white/90 px-2 py-0.5 text-[8px] font-medium tracking-wider text-[#181615] lowercase shadow-2xs">
                  you
                </span>
                {retakingSlot === index && photo && (
                  <button
                    type="button"
                    title="Keep previous photo"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCancelRetake();
                    }}
                    className="font-mono-meta inline-flex items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[7px] text-white uppercase"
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
                title={cameraStatus === 'ready' ? 'Turn camera off' : 'Turn camera on'}
                className="absolute top-2 right-2 z-20 rounded bg-black/60 p-1 text-white/90 hover:bg-black"
              >
                {cameraStatus === 'ready' || cameraStatus === 'initializing' ? (
                  <Video className="h-2.5 w-2.5 text-emerald-400" />
                ) : (
                  <VideoOff className="h-2.5 w-2.5 text-white/60" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => triggerSlotUpload(e, dataRole, index)}
                title="Upload photo"
                className="font-mono-meta absolute bottom-1.5 left-1.5 z-20 inline-flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 text-[7px] tracking-wider text-white/90 uppercase hover:bg-black"
              >
                <Upload className="h-2.5 w-2.5" />
              </button>

              <button
                type="button"
                title="Cycle filter"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeSlotFilter(dataRole, index, getNextFilterId(slotFilter));
                }}
                className="font-mono-meta absolute right-1.5 bottom-1.5 z-20 rounded bg-black/70 px-1.5 py-0.5 text-[7px] tracking-wider text-white uppercase hover:bg-black"
              >
                {getFilterShortLabel(slotFilter)}
              </button>

              {countdown !== null && (
                <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/35">
                  <span
                    key={countdown}
                    className="font-editorial animate-countdown text-5xl font-normal text-white drop-shadow-md sm:text-6xl"
                  >
                    {countdown}
                  </span>
                </div>
              )}

              {cameraStatus !== 'ready' && (
                <div className="absolute inset-0 z-15 flex flex-col items-center justify-center bg-[#181615]/90 p-2 text-center text-white">
                  {cameraStatus === 'off' ? (
                    <>
                      <VideoOff className="mb-1 h-4 w-4 text-white/50" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartCamera();
                        }}
                        className="font-mono-meta mt-1 rounded-full border border-white/25 px-2.5 py-0.5 text-[8px] uppercase hover:bg-white/10"
                      >
                        Cam On
                      </button>
                    </>
                  ) : (
                    <>
                      <Camera className="mb-1 h-4 w-4 text-white/50" />
                      <p className="line-clamp-2 text-[9px] text-white/75">
                        {cameraStatus === 'initializing' ? 'Starting...' : cameraError || 'No cam'}
                      </p>
                      {cameraStatus === 'error' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartCamera();
                          }}
                          className="font-mono-meta mt-1 inline-flex items-center gap-1 rounded-full border border-white/25 px-2 py-0.5 text-[8px] uppercase"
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
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
              />
            )}
          </div>
        ) : isPartnerLiveSlot ? (
          <div className="relative h-full w-full">
            <div
              style={innerWindowStyle}
              className={
                innerWindowStyle ? 'overflow-hidden bg-[#181615]' : 'relative h-full w-full'
              }
            >
              <video
                ref={attachRemoteVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(e) => e.currentTarget.play().catch(() => {})}
                className={`h-full w-full -scale-x-100 object-cover transition-all duration-300 ${filterClass}`}
              />

              <div className="absolute top-2 left-2 z-20">
                <span className="font-mono-meta inline-flex items-center gap-1 rounded bg-white/90 px-2 py-0.5 text-[8px] font-medium tracking-wider text-[#181615] lowercase shadow-2xs">
                  them
                </span>
              </div>

              {countdown !== null && (
                <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/35">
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
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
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
                alt={`${isMyColumn ? 'You' : 'Partner'} pose ${index + 1}`}
                className={`h-full w-full object-cover transition-all duration-500 ${filterClass}`}
              />

              {isMyColumn ? (
                <button
                  type="button"
                  title="Tap to cycle filter"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSlot(index);
                    onChangeSlotFilter(dataRole, index, getNextFilterId(slotFilter));
                  }}
                  className="font-mono-meta absolute right-1.5 bottom-1.5 z-20 rounded bg-black/65 px-1.5 py-0.5 text-[7px] tracking-wider text-white uppercase opacity-0 transition group-hover:opacity-100"
                >
                  {getFilterShortLabel(slotFilter)}
                </button>
              ) : null}
            </div>

            {hasFrameOverlay && (
              <img
                src={frameOverlayUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
              />
            )}

            {isMyColumn && (
              <div
                className={`absolute inset-0 z-25 flex flex-col items-center justify-center gap-1.5 bg-black/45 backdrop-blur-[1px] transition-opacity duration-200 ${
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
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[9px] font-medium text-[#181615] shadow-xs"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={(e) => triggerSlotUpload(e, dataRole, index)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/50 bg-black/75 px-2.5 py-1 text-[9px] font-medium text-white"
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
            <span
              className={`font-mono-meta relative z-20 text-[9px] tracking-[0.2em] ${
                isDarkTheme ? 'text-white/40' : 'text-[#9b928a]'
              }`}
            >
              0{index + 1}
            </span>
            {!isMyColumn && (
              <span
                className={`font-mono-meta relative z-20 mt-0.5 text-[7px] tracking-widest uppercase ${
                  isDarkTheme ? 'text-white/30' : 'text-[#aba29a]'
                }`}
              >
                {city2 || 'THEM'}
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
          <div className="space-y-2.5">
            {rows.map((r) => renderSlot(leftSlotRole, r))}
          </div>
          <div className="mt-5 space-y-2.5">
            {rows.map((r) => renderSlot(rightSlotRole, r))}
          </div>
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
              hasFrameOverlay ? 'bg-transparent p-0' : 'bg-white p-2.5 shadow-sm ring-1 ring-black/6'
            }`}
          >
            {rows.map((r) => renderSlot(leftSlotRole, r))}
          </div>
          <div
            className={`space-y-2 ${
              hasFrameOverlay ? 'bg-transparent p-0' : 'bg-white p-2.5 shadow-sm ring-1 ring-black/6'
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
          : 'px-4 pt-4 pb-5 sm:px-5 sm:pt-5 sm:pb-6';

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
        className={`${isTwin ? '' : 'strip-shadow'} relative w-full border transition-all duration-300 ${paperBgClass} ${padClass} ${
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

        {!isTwin && (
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

      {/* Minimalist Camera Micro-Toolbar */}
      <div
        style={{ maxWidth: `${cardMaxW}px` }}
        className="mt-3 flex w-full flex-wrap items-center justify-between gap-1.5 rounded-full border border-[#181615]/10 bg-white/85 px-3 py-1.5 shadow-2xs backdrop-blur-xs"
      >
        {isAutoRunning ? (
          <button
            type="button"
            onClick={onCancelCapture}
            className="font-mono-meta mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#8c2d25] px-4 py-1 text-[9px] font-medium tracking-[0.14em] text-white uppercase"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            Stop Booth
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={cameraStatus !== 'ready'}
              onClick={onSingleShot}
              className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-[#181615] px-3 py-1 text-[9px] tracking-[0.12em] text-white uppercase transition hover:bg-[#312d2b] disabled:opacity-40"
            >
              <Camera className="h-2.5 w-2.5" />
              Snap 0{activeSlot + 1}
            </button>

            <button
              type="button"
              onClick={() => setShowAlignGrid((v) => !v)}
              title="Eye alignment guide"
              className={`font-mono-meta inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] uppercase transition ${
                showAlignGrid ? 'bg-[#181615]/10 text-[#181615]' : 'text-[#756f6a]'
              }`}
            >
              <Grid className="h-2.5 w-2.5" />
              Guide
            </button>

            <button
              type="button"
              disabled={!activePartnerRefPhoto}
              onClick={() => setShowPartnerGhost((v) => !v)}
              title="Partner pose ghost overlay"
              className={`font-mono-meta inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] uppercase transition disabled:opacity-30 ${
                showPartnerGhost && activePartnerRefPhoto
                  ? 'bg-[#181615] text-white'
                  : 'text-[#756f6a]'
              }`}
            >
              <Eye className="h-2.5 w-2.5" />
              Ghost
            </button>

            <button
              type="button"
              onClick={onToggleMirror}
              title="Flip camera horizontally"
              className="font-mono-meta inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] text-[#756f6a] uppercase hover:text-[#181615]"
            >
              <FlipHorizontal2 className="h-2.5 w-2.5" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute shutter' : 'Unmute shutter'}
              className="font-mono-meta inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] text-[#756f6a] uppercase hover:text-[#181615]"
            >
              {soundEnabled ? <Volume2 className="h-2.5 w-2.5" /> : <VolumeX className="h-2.5 w-2.5" />}
            </button>

            <button
              type="button"
              onClick={() => batchInputRef.current?.click()}
              title="Upload photos"
              className="font-mono-meta inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] text-[#756f6a] uppercase hover:text-[#181615]"
            >
              <ImagePlus className="h-2.5 w-2.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
