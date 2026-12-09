import React, { useRef } from 'react';
import { Camera, RotateCcw, Upload } from 'lucide-react';
import {
  ASPECT_RATIOS,
  FILM_FILTERS,
  getDefaultLayoutForCount,
  getFilterCssClass,
  getFilterShortLabel,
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
  aspectRatio = 'auto',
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
  const isDarkTheme = activeLayout === 'filmstrip' || activeLayout === 'contact';
  const isTwin = activeLayout === 'twin';
  const myFilters = activeRole === 'left' ? leftFilters : rightFilters;
  const activeSlotFilter = myFilters?.[activeSlot] || globalFilter || 'bw';
  const ratioMeta = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];
  const isFixedRatio = Boolean(aspectRatio && aspectRatio !== 'auto' && ratioMeta.cssAspect);
  const isWide = aspectRatio === '16:9';

  const renderSlot = (role, index, { aspectClass = 'aspect-[4/5]', topTag = null } = {}) => {
    const photo = role === 'left' ? leftPhotos[index] : rightPhotos[index];
    const slotFilter =
      role === 'left'
        ? leftFilters?.[index] || globalFilter || 'bw'
        : rightFilters?.[index] || globalFilter || 'bw';
    const filterClass = getFilterCssClass(slotFilter);
    const isMyColumn = activeRole === role;
    const isSelected = activeRole === role && activeSlot === index;

    // When a fixed overall aspect ratio is active, slots stretch (h-full min-h-0) to fill the entire card
    const sizingClass = isFixedRatio ? 'h-full min-h-0 w-full' : `${aspectClass} w-full`;

    return (
      <div
        key={`${role}-${index}`}
        onClick={() => {
          if (isMyColumn) {
            onSelectSlot(index);
          }
        }}
        className={`group relative ${sizingClass} overflow-hidden transition-all duration-300 ${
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
          <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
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
                  className={`text-[10px] font-medium tracking-wider uppercase ${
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
                    className={`font-mono-meta rounded border px-1.5 py-0.5 text-[9px] transition ${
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
              <span className="mt-1 text-[10px] tracking-wide text-[#9a938d]">
                {role === 'left' ? 'Person 1' : 'Partner'}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderGridByLayout = () => {
    const rows = Array.from({ length: poseCount }, (_, i) => i);
    const rowStyle = isFixedRatio ? { gridTemplateRows: `repeat(${poseCount}, minmax(0, 1fr))` } : undefined;
    const fillHeight = isFixedRatio ? 'h-full min-h-0' : '';

    if (poseCount === 1 && activeLayout === 'cinema') {
      return (
        <div
          className={`grid grid-cols-1 ${isWide ? 'gap-2' : 'gap-3'} ${fillHeight}`}
          style={isFixedRatio ? { gridTemplateRows: 'repeat(2, minmax(0, 1fr))' } : undefined}
        >
          {renderSlot('left', 0, {
            aspectClass: 'aspect-[16/10]',
            topTag: (city1 || 'PERSON 1').toUpperCase(),
          })}
          {renderSlot('right', 0, {
            aspectClass: 'aspect-[16/10]',
            topTag: (city2 || 'PERSON 2').toUpperCase(),
          })}
        </div>
      );
    }

    if (poseCount === 2 && activeLayout === 'square') {
      return (
        <div className={`grid grid-cols-2 gap-2.5 ${fillHeight}`} style={rowStyle}>
          {rows.map((r) => (
            <React.Fragment key={r}>
              {renderSlot('left', r, { aspectClass: 'aspect-square' })}
              {renderSlot('right', r, { aspectClass: 'aspect-square' })}
            </React.Fragment>
          ))}
        </div>
      );
    }

    if (poseCount === 2 && activeLayout === 'staggered') {
      return (
        <div className={`grid grid-cols-2 gap-2.5 ${isFixedRatio ? 'h-full min-h-0 pb-1' : 'pb-4'}`}>
          <div className={`grid gap-2.5 ${fillHeight}`} style={rowStyle}>
            {rows.map((r) => renderSlot('left', r, { aspectClass: 'aspect-[4/5]' }))}
          </div>
          <div className={`${isWide ? 'mt-3' : 'mt-6'} grid gap-2.5 ${fillHeight}`} style={rowStyle}>
            {rows.map((r) => renderSlot('right', r, { aspectClass: 'aspect-[4/5]' }))}
          </div>
        </div>
      );
    }

    if (poseCount === 3 && activeLayout === 'hero3') {
      const heroRowStyle = isFixedRatio ? { gridTemplateRows: '1.35fr 1fr' } : undefined;
      return (
        <div className={`grid grid-cols-2 gap-2.5 ${fillHeight}`}>
          <div className={`grid gap-2 ${fillHeight}`} style={heroRowStyle}>
            {renderSlot('left', 0, { aspectClass: 'aspect-[4/5]' })}
            <div className={`grid grid-cols-2 gap-1.5 ${fillHeight}`}>
              {renderSlot('left', 1, { aspectClass: 'aspect-square' })}
              {renderSlot('left', 2, { aspectClass: 'aspect-square' })}
            </div>
          </div>
          <div className={`grid gap-2 ${fillHeight}`} style={heroRowStyle}>
            {renderSlot('right', 0, { aspectClass: 'aspect-[4/5]' })}
            <div className={`grid grid-cols-2 gap-1.5 ${fillHeight}`}>
              {renderSlot('right', 1, { aspectClass: 'aspect-square' })}
              {renderSlot('right', 2, { aspectClass: 'aspect-square' })}
            </div>
          </div>
        </div>
      );
    }

    if (isTwin) {
      return (
        <div className={`relative grid grid-cols-2 gap-4 ${fillHeight}`}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-l border-dashed border-[#171514]/25"
          />
          <div className={`grid gap-2 bg-white p-2 shadow-xs ring-1 ring-[#171514]/8 ${fillHeight}`} style={rowStyle}>
            {rows.map((r) => renderSlot('left', r, { aspectClass: 'aspect-[4/5]' }))}
          </div>
          <div className={`grid gap-2 bg-white p-2 shadow-xs ring-1 ring-[#171514]/8 ${fillHeight}`} style={rowStyle}>
            {rows.map((r) => renderSlot('right', r, { aspectClass: 'aspect-[4/5]' }))}
          </div>
        </div>
      );
    }

    if (activeLayout === 'contact') {
      return (
        <div className={`grid grid-cols-2 gap-x-2.5 gap-y-2 ${fillHeight}`} style={rowStyle}>
          {rows.map((r) => (
            <React.Fragment key={r}>
              <div className={isFixedRatio ? 'flex min-h-0 flex-col' : ''}>
                <p className="font-mono-meta mb-0.5 shrink-0 text-[8px] tracking-widest text-[#9a938d]">
                  0{r + 1}A
                </p>
                <div className={isFixedRatio ? 'min-h-0 flex-1' : ''}>
                  {renderSlot('left', r, { aspectClass: 'aspect-[4/5]' })}
                </div>
              </div>
              <div className={isFixedRatio ? 'flex min-h-0 flex-col' : ''}>
                <p className="font-mono-meta mb-0.5 shrink-0 text-[8px] tracking-widest text-[#9a938d]">
                  0{r + 1}B
                </p>
                <div className={isFixedRatio ? 'min-h-0 flex-1' : ''}>
                  {renderSlot('right', r, { aspectClass: 'aspect-[4/5]' })}
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
      );
    }

    return (
      <div
        className={`grid grid-cols-2 ${activeLayout === 'postcard' ? 'gap-3.5' : 'gap-2.5'} ${fillHeight}`}
        style={rowStyle}
      >
        {rows.map((r) => (
          <React.Fragment key={r}>
            {renderSlot('left', r, { aspectClass: 'aspect-[4/5]' })}
            {renderSlot('right', r, { aspectClass: 'aspect-[4/5]' })}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const containerStyle = isDarkTheme
    ? `border-[#2c2826] bg-[#171514] text-[#f5f2f0] ${isWide ? 'px-5 pt-3.5 pb-4' : 'px-6 pt-5 pb-6'}`
    : isTwin
      ? `border-[#dfd9d3] bg-[#efeae5] text-[#171514] ${isWide ? 'px-4 pt-3.5 pb-4' : 'px-4 pt-5 pb-6'}`
      : activeLayout === 'postcard'
        ? `border-[#e7e1dc] bg-white text-[#171514] ${isWide ? 'px-6 pt-4 pb-4' : 'px-7 pt-7 pb-8'}`
        : `border-[#e7e1dc] bg-white text-[#171514] ${isWide ? 'px-5 pt-3.5 pb-4' : 'px-5 pt-5 pb-6 sm:px-6 sm:pt-6 sm:pb-7'}`;

  return (
    <div className="flex flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Full-Bleed Photobooth Strip shaped directly to chosen Aspect Ratio */}
      <div
        className={`strip-shadow relative w-full ${
          isWide ? 'max-w-[440px]' : 'max-w-[390px]'
        } border transition-all ${containerStyle} ${
          isFixedRatio ? `${ratioMeta.cssAspect} flex flex-col justify-between overflow-hidden` : ''
        }`}
      >
        {/* 35mm Filmstrip Sprocket Holes */}
        {activeLayout === 'filmstrip' && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 left-1.5 flex flex-col justify-between"
            >
              {Array.from({ length: isWide ? 7 : 12 }).map((_, i) => (
                <span key={i} className="h-2.5 w-1.5 rounded-[1px] bg-[#f5f2f0]/85" />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 right-1.5 flex flex-col justify-between"
            >
              {Array.from({ length: isWide ? 7 : 12 }).map((_, i) => (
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

        {/* Dynamic Layout Frame Grid (expands to fill full strip height) */}
        <div className={isFixedRatio ? 'min-h-0 flex-1' : ''}>{renderGridByLayout()}</div>

        {/* Classic Editorial Strip Footer */}
        <div
          className={`shrink-0 border-t text-center ${isWide ? 'mt-2.5 pt-2' : 'mt-4 pt-3.5'} ${
            isDarkTheme
              ? 'border-white/15'
              : isTwin
                ? 'border-[#171514]/10 bg-white px-3 pb-2.5 shadow-xs'
                : 'border-[#ebe6e2]'
          }`}
        >
          <p
            className={`font-editorial font-medium tracking-[0.14em] ${
              isWide ? 'text-lg' : 'text-2xl'
            } ${isDarkTheme ? 'text-[#f5f2f0]' : 'text-[#171514]'}`}
          >
            OTHER HALF
          </p>
          <p
            className={`font-mono-meta mt-0.5 text-[8px] tracking-[0.2em] uppercase ${
              isDarkTheme ? 'text-[#a69f99]' : 'text-[#7c756f]'
            }`}
          >
            {poseCount === 1 ? '1 POSE' : `${poseCount} POSES`} · {(city1 || 'CITY 1').toUpperCase()} ↔{' '}
            {(city2 || 'CITY 2').toUpperCase()} · {dateLabel}
          </p>

          {captionMode === 'dual' ? (
            <div
              className={`mt-2 grid grid-cols-2 divide-x text-center ${
                isDarkTheme ? 'divide-white/15' : 'divide-[#e6e0db]'
              }`}
            >
              <div className="px-2">
                <p
                  className={`font-editorial ${isWide ? 'line-clamp-1 text-[12px]' : 'line-clamp-2 text-[14px]'} leading-snug italic ${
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
                  className={`font-editorial ${isWide ? 'line-clamp-1 text-[12px]' : 'line-clamp-2 text-[14px]'} leading-snug italic ${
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
                  className={`font-editorial ${isWide ? 'mt-1 line-clamp-1 text-[13px]' : 'mt-2 line-clamp-2 text-[15px]'} leading-snug italic ${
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
          isWide ? 'max-w-[440px]' : 'max-w-[390px]'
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
