import React, { useRef } from 'react';
import { Camera, RotateCcw, Upload } from 'lucide-react';

export function PhotoStrip({
  leftPhotos,
  rightPhotos,
  activeRole,
  activeSlot,
  onSelectSlot,
  onUploadSingleSlot,
  onRetakeSlot,
  filterMode,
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

  const filterClass = filterMode === 'bw' ? 'filter-bw' : 'filter-color';

  const renderSlot = (role, index, photo) => {
    const isMyColumn = activeRole === role;
    const isSelected = activeRole === role && activeSlot === index;

    return (
      <div
        key={`${role}-${index}`}
        onClick={() => {
          if (isMyColumn) {
            onSelectSlot(index);
          }
        }}
        className={`group relative aspect-[4/5] w-full overflow-hidden bg-[#f1edea] transition-all duration-300 ${
          isMyColumn ? 'cursor-pointer' : 'cursor-default'
        } ${
          isSelected
            ? 'ring-2 ring-[#171514] ring-offset-2 ring-offset-white'
            : 'ring-1 ring-[#171514]/10'
        }`}
      >
        {photo ? (
          <>
            <img
              src={photo}
              alt={`${role === 'left' ? 'Person 1' : 'Person 2'} pose ${index + 1}`}
              className={`h-full w-full object-cover transition-all duration-500 ${filterClass}`}
            />

            {/* Subtle hover actions for retake / replace */}
            {isMyColumn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#171514]/55 opacity-0 backdrop-blur-[1px] transition-opacity duration-200 group-hover:opacity-100">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRetakeSlot(index);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-medium tracking-wide text-[#171514] shadow-sm transition hover:bg-[#f5f2f0]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={(e) => triggerSlotUpload(e, role, index)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-[#171514]/60 px-3 py-1 text-[10px] font-medium tracking-wide text-white transition hover:bg-[#171514]"
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
              </div>
            )}

            {/* Corner pose indicator */}
            <span className="font-mono-meta pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-[#171514]/55 px-1.5 py-0.5 text-[9px] tracking-widest text-white/90 opacity-0 transition-opacity group-hover:opacity-100">
              0{index + 1}
            </span>
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
            <span className="font-mono-meta text-[10px] tracking-[0.2em] text-[#9b948e]">
              0{index + 1}
            </span>
            {isMyColumn ? (
              <div className="mt-1.5 flex flex-col items-center gap-1.5">
                <span className="text-[10px] font-medium tracking-wider text-[#6e6761] uppercase">
                  {isSelected ? 'Ready' : 'Click to aim'}
                </span>
                <div className="flex items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100">
                  <Camera className="h-3 w-3 text-[#7a736d]" />
                  <button
                    type="button"
                    onClick={(e) => triggerSlotUpload(e, role, index)}
                    title="Upload photo to this frame"
                    className="font-mono-meta rounded border border-[#171514]/15 bg-white/80 px-1.5 py-0.5 text-[9px] text-[#45403c] hover:border-[#171514]/40 hover:bg-white"
                  >
                    Upload
                  </button>
                </div>
              </div>
            ) : (
              <span className="mt-1 text-[10px] tracking-wide text-[#aba49e]">
                {role === 'left' ? 'Person 1' : 'Partner'}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Archival White-Bordered 4x2 Photobooth Strip */}
      <div className="strip-shadow relative w-full max-w-[390px] border border-[#e7e1dc] bg-white px-5 pt-5 pb-6 sm:px-6 sm:pt-6 sm:pb-7">
        {/* Top micro-column labels inside white border */}
        <div className="font-mono-meta mb-2.5 grid grid-cols-2 gap-2.5 text-[9px] tracking-[0.22em] text-[#7e7771] uppercase">
          <div className="flex items-center justify-between">
            <span className="truncate">{city1 || 'CITY 01'}</span>
            {activeRole === 'left' && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#171514]" title="Active column" />
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="truncate">{city2 || 'CITY 02'}</span>
            {activeRole === 'right' && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#171514]" title="Active column" />
            )}
          </div>
        </div>

        {/* 4-row x 2-column grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((rowIndex) => (
            <React.Fragment key={rowIndex}>
              {renderSlot('left', rowIndex, leftPhotos[rowIndex])}
              {renderSlot('right', rowIndex, rightPhotos[rowIndex])}
            </React.Fragment>
          ))}
        </div>

        {/* Classic Editorial Strip Footer */}
        <div className="mt-5 border-t border-[#ebe6e2] pt-4 text-center">
          <p className="font-editorial text-2xl font-medium tracking-[0.14em] text-[#171514]">
            OTHER HALF
          </p>
          <p className="font-mono-meta mt-1 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            4 POSES · {(city1 || 'CITY 1').toUpperCase()} ↔ {(city2 || 'CITY 2').toUpperCase()} ·{' '}
            {dateLabel}
          </p>
          {songLyric?.trim() && (
            <p className="font-editorial mt-2.5 line-clamp-2 text-[15px] leading-snug text-[#35312e] italic">
              “{songLyric.replace(/^["“]|["”]$/g, '')}”
            </p>
          )}
          {songTitle?.trim() && (
            <p className="font-mono-meta mt-1.5 text-[9px] tracking-[0.15em] text-[#98918b] uppercase">
              ♪ {songTitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
