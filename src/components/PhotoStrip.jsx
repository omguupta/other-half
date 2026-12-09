import React, { useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, Upload } from 'lucide-react';
import {
  FILM_FILTERS,
  getCollageRatioMeta,
  getDefaultLayoutForCount,
  getFilterCssClass,
  getFilterShortLabel,
  getFrameRatioMeta,
  getNextFilterId,
} from '../utils/imageProcessing';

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
  showTitle = true,
  stripTitle = 'OTHER HALF',
  captionMode = 'single',
  leftNote = '',
  rightNote = '',
  activeRole,
  activeSlot,
  onSelectSlot,
  onUploadSingleSlot,
  onRetakeSlot,
  city1,
  city2,
  songTitle,
  songLyric,
  dateLabel,
}) {
  const fileInputRef = useRef(null);
  const pendingUploadTarget = useRef({ role: 'left', index: 0 });
  const gridViewportRef = useRef(null);
  const [cellDims, setCellDims] = useState(null);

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

  const activeLayout = layoutId || getDefaultLayoutForCount(poseCount);
  const frameMeta = getFrameRatioMeta(frameRatio);
  const collageMeta = getCollageRatioMeta(collageRatio);
  const isFixedCollage = Boolean(collageRatio && collageRatio !== 'auto' && collageMeta.cssValue);
  const isWideCollage = collageRatio === '16:9';
  const isDarkTheme = activeLayout === 'filmstrip' || activeLayout === 'contact';
  const isTwin = activeLayout === 'twin';
  const myFilters = activeRole === 'left' ? leftFilters : rightFilters;
  const activeSlotFilter = myFilters?.[activeSlot] || globalFilter || 'bw';
  const cleanTitle = (stripTitle || '').trim();
  const hasTitle = Boolean(showTitle && cleanTitle);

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
        const cRatio = Math.max(frameMeta.ratio, 1.15);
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
        const w = Math.floor(Math.min(maxW, maxH * frameMeta.ratio));
        const h = Math.floor(w / frameMeta.ratio);
        setCellDims({ w, h, gridW: w * cols + gap * (cols - 1) });
        return;
      }

      if (poseCount === 2 && activeLayout === 'staggered') {
        const gap = 10;
        const maxW = (availW - gap) / 2;
        const maxH = (availH - gap) / 2.22;
        const w = Math.floor(Math.min(maxW, maxH * frameMeta.ratio));
        const h = Math.floor(w / frameMeta.ratio);
        setCellDims({ w, h, gridW: w * 2 + gap });
        return;
      }

      if (poseCount === 3 && activeLayout === 'hero3') {
        const colGap = 10;
        const subGap = 6;
        const innerGap = 8;
        const maxColW = (availW - colGap) / 2;
        const maxColH = availH - innerGap;
        const colWFromH = (maxColH + subGap / (2 * frameMeta.ratio)) * ((2 * frameMeta.ratio) / 3);
        const w = Math.floor(Math.min(maxColW, colWFromH));
        const h = Math.floor(w / frameMeta.ratio);
        setCellDims({ w, h, gridW: w * 2 + colGap });
        return;
      }

      const gap = isTwin ? 24 : activeLayout === 'postcard' ? 14 : 10;
      const contactExtra = activeLayout === 'contact' ? 14 : 0;
      const maxW = (availW - gap) / 2;
      const maxH = (availH - gap * (poseCount - 1) - contactExtra * poseCount) / poseCount;
      const w = Math.floor(Math.min(maxW, maxH * frameMeta.ratio));
      const h = Math.floor(w / frameMeta.ratio);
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

  const renderSlot = (role, index, { overrideAspectValue = null, topTag = null } = {}) => {
    const photo = role === 'left' ? leftPhotos[index] : rightPhotos[index];
    const slotFilter =
      role === 'left'
        ? leftFilters?.[index] || globalFilter || 'bw'
        : rightFilters?.[index] || globalFilter || 'bw';
    const filterClass = getFilterCssClass(slotFilter);
    const isMyColumn = activeRole === role;
    const isSelected = activeRole === role && activeSlot === index;
    const aspectValue = overrideAspectValue || frameMeta.cssValue;

    return (
      <div
        key={`${role}-${index}`}
        onClick={() => {
          if (isMyColumn) {
            onSelectSlot(index);
          }
        }}
        style={{ aspectRatio: aspectValue }}
        className={`group relative w-full overflow-hidden transition-all duration-300 ${
          isDarkTheme ? 'bg-[#221f1d]' : 'bg-[#f1edea]'
        } ${isMyColumn ? 'cursor-pointer' : 'cursor-default'} ${
          isSelected
            ? isDarkTheme
              ? 'ring-2 ring-[#f5f2f0] ring-offset-2 ring-offset-[#171514]'
              : 'ring-2 ring-[#171514] ring-offset-2 ring-offset-white'
            : isDarkTheme
              ? 'ring-1 ring-white/15'
              : 'ring-1 ring-[#171514]/10'
        }`}
      >
        {topTag && (
          <span className="font-mono-meta pointer-events-none absolute top-1.5 left-1.5 z-10 rounded bg-[#171514]/65 px-1.5 py-0.5 text-[8px] tracking-widest text-white/90 uppercase">
            {topTag}
          </span>
        )}

        {photo ? (
          <>
            <img
              src={photo}
              alt={`${role === 'left' ? 'Person 1' : 'Person 2'} pose ${index + 1}`}
              className={`h-full w-full object-cover transition-all duration-500 ${filterClass}`}
            />

            {isMyColumn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#171514]/55 opacity-0 backdrop-blur-[1px] transition-opacity duration-200 group-hover:opacity-100">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRetakeSlot(index);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[10px] font-medium tracking-wide text-[#171514] shadow-sm transition hover:bg-[#f5f2f0]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={(e) => triggerSlotUpload(e, role, index)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-[#171514]/70 px-3 py-1 text-[10px] font-medium tracking-wide text-white transition hover:bg-[#171514]"
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
              </div>
            )}

            <span className="font-mono-meta pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-[#171514]/60 px-1.5 py-0.5 text-[8px] tracking-widest text-white/90">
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
                className="font-mono-meta absolute right-1.5 bottom-1.5 z-10 rounded bg-[#171514]/75 px-1.5 py-0.5 text-[8px] tracking-wider text-white uppercase transition hover:bg-[#171514]"
              >
                {getFilterShortLabel(slotFilter)}
              </button>
            ) : (
              <span className="font-mono-meta pointer-events-none absolute right-1.5 bottom-1.5 rounded bg-[#171514]/55 px-1.5 py-0.5 text-[8px] tracking-wider text-white/85 uppercase">
                {getFilterShortLabel(slotFilter)}
              </span>
            )}
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-1.5 text-center">
            <span
              className={`font-mono-meta text-[10px] tracking-[0.2em] ${
                isDarkTheme ? 'text-[#8e8781]' : 'text-[#9b948e]'
              }`}
            >
              0{index + 1}
            </span>
            {isMyColumn ? (
              <div className="mt-1 flex flex-col items-center gap-1">
                <span
                  className={`text-[9px] font-medium tracking-wider uppercase ${
                    isDarkTheme ? 'text-[#c2bbb5]' : 'text-[#6e6761]'
                  }`}
                >
                  {isSelected ? 'Ready' : 'Aim'}
                </span>
                <div className="flex items-center gap-1 opacity-85 transition-opacity group-hover:opacity-100">
                  <Camera className="h-3 w-3 text-[#7a736d]" />
                  <button
                    type="button"
                    onClick={(e) => triggerSlotUpload(e, role, index)}
                    title="Upload photo to this frame"
                    className={`font-mono-meta rounded border px-1.5 py-0.5 text-[8px] transition ${
                      isDarkTheme
                        ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                        : 'border-[#171514]/15 bg-white/80 text-[#45403c] hover:border-[#171514]/40 hover:bg-white'
                    }`}
                  >
                    Upload
                  </button>
                </div>
              </div>
            ) : (
              <span className="mt-1 text-[9px] tracking-wide text-[#9a938d]">
                {role === 'left' ? 'P1' : 'P2'}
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
      const cinemaAspect = frameRatio === '16:9' ? '16 / 9' : '16 / 10';
      return (
        <div style={wrapperStyle} className="space-y-2.5">
          {renderSlot('left', 0, {
            overrideAspectValue: cinemaAspect,
            topTag: (city1 || 'PERSON 1').toUpperCase(),
          })}
          {renderSlot('right', 0, {
            overrideAspectValue: cinemaAspect,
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
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-l border-dashed border-[#171514]/25"
          />
          <div className="space-y-2 bg-white p-1.5 shadow-xs ring-1 ring-[#171514]/8">
            {rows.map((r) => renderSlot('left', r))}
          </div>
          <div className="space-y-2 bg-white p-1.5 shadow-xs ring-1 ring-[#171514]/8">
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
                <p className="font-mono-meta mb-0.5 text-[8px] tracking-widest text-[#9a938d]">
                  0{r + 1}A
                </p>
                {renderSlot('left', r)}
              </div>
              <div>
                <p className="font-mono-meta mb-0.5 text-[8px] tracking-widest text-[#9a938d]">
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
    ? 'border-[#2c2826] bg-[#171514] text-[#f5f2f0]'
    : isTwin
      ? 'border-[#dfd9d3] bg-[#efeae5] text-[#171514]'
      : 'border-[#e7e1dc] bg-white text-[#171514]';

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

      {/* Overall Collage Card shaped directly via `style={{ aspectRatio }}` */}
      <div
        style={isFixedCollage ? { aspectRatio: collageMeta.cssValue } : undefined}
        className={`strip-shadow relative w-full ${
          isWideCollage ? 'max-w-[440px]' : 'max-w-[390px]'
        } border transition-all duration-300 ${paperBgClass} ${padClass} ${
          isFixedCollage ? 'flex flex-col justify-between overflow-hidden' : ''
        }`}
      >
        {/* 35mm Filmstrip Sprocket Holes */}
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

        {/* Top micro-column labels */}
        <div
          className={`font-mono-meta mb-2 grid shrink-0 grid-cols-2 gap-2.5 text-[9px] tracking-[0.22em] uppercase ${
            isDarkTheme ? 'text-[#a39c96]' : 'text-[#7e7771]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="truncate">{city1 || 'CITY 01'}</span>
            {activeRole === 'left' && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${isDarkTheme ? 'bg-[#f5f2f0]' : 'bg-[#171514]'}`}
                title="Active column"
              />
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="truncate">{city2 || 'CITY 02'}</span>
            {activeRole === 'right' && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${isDarkTheme ? 'bg-[#f5f2f0]' : 'bg-[#171514]'}`}
                title="Active column"
              />
            )}
          </div>
        </div>

        {/* Center Grid Area */}
        <div
          ref={gridViewportRef}
          className={
            isFixedCollage ? 'my-1 flex min-h-0 flex-1 items-center justify-center' : 'w-full'
          }
        >
          {renderGridByLayout()}
        </div>

        {/* Classic Editorial Strip Footer */}
        <div
          className={`shrink-0 border-t text-center ${isWideCollage ? 'mt-2 pt-2' : 'mt-4 pt-3.5'} ${
            isDarkTheme
              ? 'border-white/15'
              : isTwin
                ? 'border-[#171514]/10 bg-white px-3 pb-2.5 shadow-xs'
                : 'border-[#ebe6e2]'
          }`}
        >
          {hasTitle && (
            <p
              className={`font-editorial font-medium tracking-[0.14em] ${
                isWideCollage ? 'text-lg' : 'text-2xl'
              } ${isDarkTheme ? 'text-[#f5f2f0]' : 'text-[#171514]'}`}
            >
              {cleanTitle}
            </p>
          )}
          <p
            className={`font-mono-meta ${hasTitle ? 'mt-0.5' : ''} text-[8px] tracking-[0.2em] uppercase ${
              isDarkTheme ? 'text-[#a69f99]' : 'text-[#7c756f]'
            }`}
          >
            {poseCount === 1 ? '1 POSE' : `${poseCount} POSES`} · {(city1 || 'CITY 1').toUpperCase()} ↔{' '}
            {(city2 || 'CITY 2').toUpperCase()} · {dateLabel}
          </p>

          {captionMode === 'dual' ? (
            <div
              className={`mt-2 grid grid-cols-2 divide-x pt-0.5 text-center ${
                isDarkTheme ? 'divide-white/15' : 'divide-[#e6e0db]'
              }`}
            >
              <div className="px-2">
                <p
                  className={`font-editorial ${isWideCollage ? 'line-clamp-1 text-[12px]' : 'line-clamp-2 text-[14px]'} leading-snug italic ${
                    isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#35312e]'
                  }`}
                >
                  {leftNote?.trim() ? `“${leftNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
                </p>
                <p className="font-mono-meta mt-0.5 text-[7px] tracking-[0.15em] text-[#98918b] uppercase">
                  — {city1 || 'P1'}
                </p>
              </div>
              <div className="px-2">
                <p
                  className={`font-editorial ${isWideCollage ? 'line-clamp-1 text-[12px]' : 'line-clamp-2 text-[14px]'} leading-snug italic ${
                    isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#35312e]'
                  }`}
                >
                  {rightNote?.trim() ? `“${rightNote.replace(/^["“]|["”]$/g, '')}”` : '—'}
                </p>
                <p className="font-mono-meta mt-0.5 text-[7px] tracking-[0.15em] text-[#98918b] uppercase">
                  — {city2 || 'P2'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {songLyric?.trim() && (
                <p
                  className={`font-editorial ${isWideCollage ? 'mt-1 line-clamp-1 text-[13px]' : 'mt-2 line-clamp-2 text-[15px]'} leading-snug italic ${
                    isDarkTheme ? 'text-[#e8e2dd]' : 'text-[#35312e]'
                  }`}
                >
                  “{songLyric.replace(/^["“]|["”]$/g, '')}”
                </p>
              )}
              {songTitle?.trim() && (
                <p className="font-mono-meta mt-1 text-[8px] tracking-[0.15em] text-[#98918b] uppercase">
                  ♪ {songTitle}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Individual Frame Filter Picker Bar */}
      <div
        className={`mt-3.5 w-full ${
          isWideCollage ? 'max-w-[440px]' : 'max-w-[390px]'
        } rounded-xl border border-[#171514]/12 bg-white/75 px-3.5 py-2.5`}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono-meta text-[9px] tracking-[0.18em] text-[#6d6660] uppercase">
            Pose 0{activeSlot + 1} Filter ({activeRole === 'left' ? 'P1' : 'P2'})
          </span>
          <span className="font-mono-meta text-[9px] tracking-[0.14em] text-[#171514] uppercase">
            {FILM_FILTERS.find((f) => f.id === activeSlotFilter)?.label}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-6 gap-1">
          {FILM_FILTERS.map((f) => {
            const active = activeSlotFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeSlotFilter(activeRole, activeSlot, f.id)}
                className={`font-mono-meta rounded py-1 text-[8px] tracking-wider uppercase transition ${
                  active
                    ? 'bg-[#171514] text-[#f5f2f0]'
                    : 'bg-[#f5f2f0] text-[#5c5651] hover:bg-[#e8e2dd] hover:text-[#171514]'
                }`}
              >
                {f.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
