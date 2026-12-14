import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clapperboard,
  Disc3,
  Film,
  Frame,
  LayoutGrid,
  MessageSquareText,
  Palette,
  Sparkles,
  Type,
  Users,
} from 'lucide-react';
import {
  CAPTION_POSITIONS,
  COLLAGE_RATIOS,
  FILM_FILTERS,
  FRAME_RATIOS,
  LAYOUTS_BY_COUNT,
  getFilterCssClass,
  getFilterShortLabel,
} from '../utils/imageProcessing';
import { FRAME_CATEGORIES, FRAME_THEMES } from '../utils/frameThemes';
import { computeReelTimeline, resolveReelDimensions } from '../utils/reelGenerator';
import { ReelStudio } from './ReelStudio';

export const SONG_PRESETS = [
  {
    id: 'last-christmas',
    title: 'Wham! — Last Christmas',
    lyric: 'Once bitten and twice shy, I keep my distance but you still catch my eye',
    cues: [
      'ONCE BITTEN',
      'AND TWICE SHY',
      'I KEEP MY DISTANCE',
      'BUT U STILL CATCH MY EYE',
      'TELL ME BABY',
      'WELL ITS BEEN A YR',
    ],
  },
  {
    id: 'mitski',
    title: 'Mitski — My Love Mine All Mine',
    lyric: 'Nothing in the world belongs to me, but my love mine, all mine',
    cues: [
      'NOTHING IN THE WORLD',
      'BELONGS TO ME',
      'BUT MY LOVE MINE',
      'ALL MINE',
    ],
  },
  {
    id: 'apocalypse',
    title: 'Cigarettes After Sex — Apocalypse',
    lyric: 'Your lips, my lips, apocalypse — miles apart under the same moon',
    cues: [
      'YOUR LIPS',
      'MY LIPS',
      'APOCALYPSE',
      'UNDER THE SAME MOON',
    ],
  },
  {
    id: 'about-you',
    title: 'The 1975 — About You',
    lyric: 'Do you think I have forgotten about you across every time zone',
    cues: [
      'DO YOU THINK',
      'I HAVE FORGOTTEN',
      'ABOUT YOU',
      'ACROSS EVERY TIME ZONE',
    ],
  },
];

const FILTER_SWATCHES = {
  bw: 'bg-gradient-to-br from-neutral-200 via-neutral-500 to-neutral-900',
  kodak: 'bg-gradient-to-br from-amber-200 via-amber-400 to-orange-600',
  vintage: 'bg-gradient-to-br from-stone-200 via-amber-200 to-stone-500',
  noir: 'bg-gradient-to-br from-zinc-400 via-zinc-800 to-black',
  cool: 'bg-gradient-to-br from-sky-200 via-slate-400 to-indigo-800',
  color: 'bg-gradient-to-br from-rose-300 via-amber-200 to-sky-300',
};

const TABS = [
  { id: 'filters', label: 'Filters', icon: Palette },
  { id: 'layout', label: 'Layout', icon: LayoutGrid },
  { id: 'borders', label: 'Borders', icon: Frame },
  { id: 'captions', label: 'Photo Captions', icon: MessageSquareText },
  { id: 'text', label: 'Names & Notes', icon: Type },
  { id: 'reel', label: 'Reel Video', icon: Film },
];

export function EditorialDetails({
  activeRole = 'left',
  onSwitchRole,
  poseCount,
  onChangePoseCount,
  layoutId,
  onChangeLayoutId,
  frameRatio,
  onChangeFrameRatio,
  collageRatio,
  onChangeCollageRatio,
  frameThemeValue,
  frameTheme: frameThemeProp,
  onChangeFrameTheme,
  showTitle,
  onChangeShowTitle,
  stripTitle,
  onChangeStripTitle,
  captionMode,
  onChangeCaptionMode,
  leftNote,
  rightNote,
  onChangeLeftNote,
  onChangeRightNote,
  city1,
  city2,
  onChangeCity1,
  onChangeCity2,
  songTitle,
  songLyric,
  onChangeSongTitle,
  onChangeSongLyric,
  globalFilter,
  onApplyGlobalFilter,
  onChangeGlobalFilter,
  onChangeSlotFilter,
  leftPhotos = [],
  rightPhotos = [],
  leftFilters = [],
  rightFilters = [],
  leftCaptions = [],
  rightCaptions = [],
  onChangeSlotCaption,
  selectedCaptionTarget,
  onSelectCaptionTarget,
  selectedFilterTarget,
  onSelectFilterTarget,
  couplePairs = [],
  onChangeCouplePairs,
  onResetCouplePairs,
  reelRatio = '4:5',
  onChangeReelRatio,
  directionMode = 'random',
  onChangeDirectionMode,
  customPattern = 'UDRL',
  onChangeCustomPattern,
  dateLabel = '',
  onNotify,
  tabSwitchSignal = 0,
  openTabSignal,
}) {
  const frameTheme = frameThemeValue || frameThemeProp || 'none';
  const applyFilter = onApplyGlobalFilter || onChangeGlobalFilter;
  const [activeTab, setActiveTab] = useState(() => openTabSignal?.tab || 'filters');
  const [filterScope, setFilterScope] = useState('all'); // 'all' | 'individual'
  const [selectedCategory, setSelectedCategory] = useState(
    () => FRAME_CATEGORIES[0]?.id || 'minimalist'
  );

  useEffect(() => {
    if (frameTheme && frameTheme !== 'none' && frameTheme.includes('/')) {
      const cat = frameTheme.split('/')[0];
      if (FRAME_CATEGORIES.some((c) => c.id === cat)) {
        setSelectedCategory(cat);
      }
    }
  }, [frameTheme]);

  // Jump to Photo Captions tab whenever user taps the caption icon on a photo
  useEffect(() => {
    if (tabSwitchSignal > 0) {
      setActiveTab('captions');
    }
  }, [tabSwitchSignal]);

  // Honor explicit tab-focus signals (e.g., "Create Video Reel" from Screen 3)
  useEffect(() => {
    if (openTabSignal?.tab) {
      setActiveTab(openTabSignal.tab);
    }
  }, [openTabSignal]);

  // If user taps a photo on the strip while on Filters tab, switch to individual mode smoothly
  useEffect(() => {
    if (selectedFilterTarget && activeTab === 'filters' && selectedFilterTarget.fromStripTap) {
      setFilterScope('individual');
    }
  }, [selectedFilterTarget, activeTab]);

  const reelSummary = useMemo(() => {
    const tl = computeReelTimeline(couplePairs);
    const dims = resolveReelDimensions(reelRatio, frameRatio, couplePairs);
    return { totalDuration: tl.totalDuration, ratioLabel: dims.label };
  }, [couplePairs, reelRatio, frameRatio]);

  const availableLayouts = LAYOUTS_BY_COUNT[poseCount] || LAYOUTS_BY_COUNT[4];
  const visibleThemes = FRAME_THEMES.filter((t) => t.category === selectedCategory);

  const currentSongCues = useMemo(() => {
    const preset = SONG_PRESETS.find((s) => s.title === songTitle);
    if (preset) return preset.cues;
    if (!songLyric?.trim()) return [];
    const words = songLyric.trim().split(/\s+/);
    const lines = [];
    for (let i = 0; i < words.length; i += 4) {
      lines.push(words.slice(i, i + 4).join(' '));
    }
    return lines.slice(0, 6);
  }, [songTitle, songLyric]);

  const targetRole = selectedCaptionTarget?.role || (activeRole === 'right' ? 'right' : 'left');
  const targetIndex = Math.min(poseCount - 1, selectedCaptionTarget?.index ?? 0);
  const currentSlotCaption =
    (targetRole === 'left' ? leftCaptions?.[targetIndex] : rightCaptions?.[targetIndex]) || {
      text: '',
      position: 'below',
    };

  const leftVisualRole = activeRole === 'right' ? 'right' : 'left';
  const rightVisualRole = activeRole === 'right' ? 'left' : 'right';

  const filterTargetRole = selectedFilterTarget?.role || leftVisualRole;
  const filterTargetIndex = Math.min(poseCount - 1, selectedFilterTarget?.index ?? 0);
  const currentFilterForTarget =
    filterTargetRole === 'left'
      ? leftFilters?.[filterTargetIndex] || globalFilter || 'bw'
      : rightFilters?.[filterTargetIndex] || globalFilter || 'bw';

  return (
    <div className="w-full space-y-3.5">
      {/* Prominent Video Reel Studio Banner at Top of Screen 4 */}
      <button
        type="button"
        onClick={() => setActiveTab('reel')}
        className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.98] sm:p-4 ${
          activeTab === 'reel'
            ? 'border-[#181615] bg-[#181615] text-white shadow-md'
            : 'border-[#181615]/20 bg-gradient-to-r from-[#181615] to-[#2c2724] text-white shadow-sm hover:-translate-y-0.5 hover:shadow-md'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/20 text-amber-200">
            <Clapperboard className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-tight">Video Reel Studio</span>
              <span className="rounded-full bg-amber-300/20 px-2 py-0.5 text-[9px] font-bold tracking-wider text-amber-200 uppercase">
                {reelSummary.totalDuration.toFixed(1)}s · {reelSummary.ratioLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-white/75">
              {activeTab === 'reel'
                ? 'Editing couple pairs, aspect ratio & animated slide transitions'
                : 'Turn your couple pairs into an animated video reel →'}
            </p>
          </div>
        </div>
        <span className="font-mono-meta shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase">
          {activeTab === 'reel' ? 'Open' : 'Create ✨'}
        </span>
      </button>

      {/* Clean Horizontal Pill Tabs (Mobile & Desktop friendly) */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                active
                  ? 'bg-[#181615] text-white shadow-sm'
                  : 'border border-[#181615]/12 bg-white text-[#4a4541] hover:border-[#181615]/35 hover:text-[#181615]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      {activeTab === 'reel' ? (
        <div key="tab-reel" className="animate-stage-in">
          <ReelStudio
            poseCount={poseCount}
            frameRatio={frameRatio}
            reelRatio={reelRatio}
            onChangeReelRatio={onChangeReelRatio}
            leftPhotos={leftPhotos}
            rightPhotos={rightPhotos}
            leftFilters={leftFilters}
            rightFilters={rightFilters}
            leftCaptions={leftCaptions}
            rightCaptions={rightCaptions}
            globalFilter={globalFilter}
            frameTheme={frameTheme}
            city1={city1}
            city2={city2}
            stripTitle={stripTitle}
            showTitle={showTitle}
            dateLabel={dateLabel}
            layoutId={layoutId}
            songLyric={songLyric}
            songCues={currentSongCues}
            couplePairs={couplePairs}
            onChangeCouplePairs={onChangeCouplePairs}
            onResetCouplePairs={onResetCouplePairs}
            directionMode={directionMode}
            onChangeDirectionMode={onChangeDirectionMode}
            customPattern={customPattern}
            onChangeCustomPattern={onChangeCustomPattern}
            onNotify={onNotify}
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-[#181615]/10 bg-white p-4 shadow-xs sm:p-5">
          {/* TAB 1: FILM FILTERS (All Photos vs Per Photo Individual) */}
          {activeTab === 'filters' && (
            <div key="tab-filters" className="animate-stage-in space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#181615]">Pick a Film Look</h3>
                  <p className="text-xs text-[#6c6560]">
                    {filterScope === 'all'
                      ? 'Apply one tone to every photo on your strip.'
                      : 'Tap any photo below (or on the strip) to give it its own filter.'}
                  </p>
                </div>

                <div className="inline-flex rounded-full bg-[#f4f0ec] p-0.5">
                  <button
                    type="button"
                    onClick={() => setFilterScope('all')}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      filterScope === 'all' ? 'bg-[#181615] text-white' : 'text-[#5c5651]'
                    }`}
                  >
                    All Photos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterScope('individual')}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      filterScope === 'individual' ? 'bg-[#181615] text-white' : 'text-[#5c5651]'
                    }`}
                  >
                    Per Photo (Individual)
                  </button>
                </div>
              </div>

              {filterScope === 'individual' && (
                <div className="rounded-xl border border-[#181615]/10 bg-[#faf8f6] p-3">
                  <p className="mb-2 text-[11px] font-semibold text-[#4a4541]">
                    Editing{' '}
                    {filterTargetRole === leftVisualRole ? city1 || 'YOU' : city2 || 'THEM'} ·
                    Pose {filterTargetIndex + 1}
                  </p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {[leftVisualRole, rightVisualRole].map((roleKey) =>
                      Array.from({ length: poseCount }, (_, idx) => {
                        const photoSrc = roleKey === 'left' ? leftPhotos[idx] : rightPhotos[idx];
                        const slotFilterId =
                          roleKey === 'left'
                            ? leftFilters?.[idx] || globalFilter || 'bw'
                            : rightFilters?.[idx] || globalFilter || 'bw';
                        const selected =
                          filterTargetRole === roleKey && filterTargetIndex === idx;
                        const sideLabel =
                          roleKey === leftVisualRole ? city1 || 'YOU' : city2 || 'THEM';
                        return (
                          <button
                            key={`filt-${roleKey}-${idx}`}
                            type="button"
                            onClick={() =>
                              onSelectFilterTarget?.({ role: roleKey, index: idx })
                            }
                            className={`relative aspect-[4/5] cursor-pointer overflow-hidden rounded-xl border transition active:scale-95 ${
                              selected
                                ? 'border-[#181615] ring-2 ring-[#181615]'
                                : 'border-[#181615]/12 opacity-85 hover:opacity-100'
                            }`}
                          >
                            {photoSrc ? (
                              <img
                                src={photoSrc}
                                alt={`${sideLabel} ${idx + 1}`}
                                className={`h-full w-full object-cover ${getFilterCssClass(
                                  slotFilterId
                                )}`}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-[#ece6e0] text-[10px] font-semibold text-[#7c756f]">
                                0{idx + 1}
                              </div>
                            )}
                            <span className="font-mono-meta absolute top-1 left-1 rounded bg-black/70 px-1 py-0.5 text-[7px] font-bold text-white uppercase">
                              {getFilterShortLabel(slotFilterId)}
                            </span>
                            <span className="absolute right-0 bottom-0 left-0 truncate bg-black/65 px-1 py-0.5 text-[8px] font-semibold text-white">
                              {sideLabel.slice(0, 5)} {idx + 1}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FILM_FILTERS.map((f) => {
                  const active =
                    filterScope === 'all'
                      ? globalFilter === f.id
                      : currentFilterForTarget === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        if (filterScope === 'all') {
                          applyFilter?.(f.id);
                        } else {
                          onChangeSlotFilter?.(filterTargetRole, filterTargetIndex, f.id);
                        }
                      }}
                      className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition active:scale-95 ${
                        active
                          ? 'border-[#181615] bg-[#181615] text-white shadow-sm'
                          : 'border-[#181615]/12 bg-[#faf8f6] text-[#181615] hover:border-[#181615]/40'
                      }`}
                    >
                      <span
                        className={`h-6 w-6 shrink-0 rounded-full ring-1 ring-black/15 ${
                          FILTER_SWATCHES[f.id] || 'bg-neutral-400'
                        }`}
                      />
                      <span className="truncate text-xs font-semibold">{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: LAYOUT & SHAPE */}
          {activeTab === 'layout' && (
            <div key="tab-layout" className="animate-stage-in space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#181615]">Strip Style</h3>
                <p className="text-xs text-[#6c6560]">
                  Choose how your poses are arranged on the strip.
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {availableLayouts.map((item) => {
                    const active = layoutId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeLayoutId?.(item.id)}
                        className={`flex min-h-[48px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 text-left transition active:scale-95 ${
                          active
                            ? 'border-[#181615] bg-[#181615] text-white shadow-sm'
                            : 'border-[#181615]/12 bg-[#faf8f6] text-[#181615] hover:border-[#181615]/40'
                        }`}
                      >
                        <span className="text-xs font-semibold">{item.label}</span>
                        <span
                          className={`text-[10px] ${active ? 'text-white/70' : 'text-[#6c6560]'}`}
                        >
                          {item.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#181615]/8 pt-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#181615]">How Many Poses?</span>
                  <span className="text-[11px] text-[#6c6560]">{poseCount * 2} photos total</span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((count) => {
                    const selected = poseCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => onChangePoseCount?.(count)}
                        className={`min-h-[42px] cursor-pointer rounded-xl text-xs font-semibold transition active:scale-95 ${
                          selected
                            ? 'bg-[#181615] text-white'
                            : 'bg-[#f4f0ec] text-[#4a4541] hover:bg-[#eae4de]'
                        }`}
                      >
                        {count} {count === 1 ? 'Pose' : 'Poses'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[#181615]/8 pt-3.5 sm:grid-cols-2">
                <div>
                  <span className="text-xs font-semibold text-[#181615]">Photo Shape</span>
                  <div className="mt-1.5 grid grid-cols-5 gap-1">
                    {FRAME_RATIOS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onChangeFrameRatio?.(r.id)}
                        className={`min-h-[36px] cursor-pointer rounded-lg text-[11px] font-medium transition active:scale-95 ${
                          frameRatio === r.id
                            ? 'bg-[#181615] text-white'
                            : 'bg-[#f4f0ec] text-[#5c5651] hover:bg-[#eae4de]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold text-[#181615]">Download Size</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 sm:grid-cols-6">
                    {COLLAGE_RATIOS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onChangeCollageRatio?.(r.id)}
                        className={`min-h-[36px] cursor-pointer rounded-lg text-[11px] font-medium transition active:scale-95 ${
                          collageRatio === r.id
                            ? 'bg-[#181615] text-white'
                            : 'bg-[#f4f0ec] text-[#5c5651] hover:bg-[#eae4de]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FRAME BORDERS */}
          {activeTab === 'borders' && (
            <div key="tab-borders" className="animate-stage-in space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#181615]">Cute Frame Borders</h3>
                  <p className="text-xs text-[#6c6560]">
                    Pick a sticker or Polaroid frame for every photo.
                  </p>
                </div>
                {frameTheme !== 'none' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                    <Sparkles className="h-3 w-3" />
                    Applied
                  </span>
                )}
              </div>

              {FRAME_CATEGORIES.length > 0 ? (
                <>
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => onChangeFrameTheme?.('none')}
                      className={`min-h-[36px] shrink-0 cursor-pointer rounded-full px-3 text-xs font-medium transition active:scale-95 ${
                        frameTheme === 'none'
                          ? 'bg-[#181615] text-white'
                          : 'bg-[#f4f0ec] text-[#5c5651] hover:bg-[#eae4de]'
                      }`}
                    >
                      Clean (No Border)
                    </button>
                    {FRAME_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`min-h-[36px] shrink-0 cursor-pointer rounded-full px-3 text-xs font-medium transition active:scale-95 ${
                          selectedCategory === cat.id
                            ? 'bg-[#181615] text-white'
                            : 'bg-[#f4f0ec] text-[#5c5651] hover:bg-[#eae4de]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {visibleThemes.length > 0 ? (
                    <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                      {visibleThemes.map((item) => {
                        const selected = frameTheme === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onChangeFrameTheme?.(selected ? 'none' : item.id)}
                            className={`group relative aspect-[4/5] cursor-pointer overflow-hidden rounded-xl border bg-[#262220] p-1.5 transition active:scale-95 ${
                              selected
                                ? 'border-[#181615] ring-2 ring-[#181615]'
                                : 'border-black/15 hover:border-[#181615]/60'
                            }`}
                          >
                            <div className="relative h-full w-full">
                              <div className="absolute inset-[10%] rounded-[2px] bg-gradient-to-b from-[#554e49] to-[#36312e]" />
                              <img
                                src={item.url}
                                alt={item.label}
                                loading="lazy"
                                className="relative z-10 h-full w-full object-contain drop-shadow-xs"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-[#faf8f6] py-6 text-center text-xs text-[#6c6560]">
                      No frames in this pack yet — try another pack above!
                    </p>
                  )}
                </>
              ) : (
                <p className="rounded-xl bg-[#faf8f6] py-6 text-center text-xs text-[#6c6560]">
                  Clean classic border active.
                </p>
              )}
            </div>
          )}

          {/* TAB 4: PER-PHOTO CAPTIONS & LYRICS */}
          {activeTab === 'captions' && (
            <div key="tab-captions" className="animate-stage-in space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#181615]">Per-Photo Captions &amp; Lyrics</h3>
                <p className="text-xs text-[#6c6560]">
                  Tap any photo below (or on the strip preview) to write text and place it above,
                  on, or below that photo.
                </p>
              </div>

              {/* Photo Slot Picker */}
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {[leftVisualRole, rightVisualRole].map((roleKey) =>
                  Array.from({ length: poseCount }, (_, idx) => {
                    const photoSrc = roleKey === 'left' ? leftPhotos[idx] : rightPhotos[idx];
                    const cap =
                      roleKey === 'left' ? leftCaptions?.[idx] : rightCaptions?.[idx];
                    const hasCap = Boolean((cap?.text || '').trim());
                    const selected = targetRole === roleKey && targetIndex === idx;
                    const sideLabel = roleKey === leftVisualRole ? city1 || 'YOU' : city2 || 'THEM';
                    return (
                      <button
                        key={`${roleKey}-${idx}`}
                        type="button"
                        onClick={() => onSelectCaptionTarget?.({ role: roleKey, index: idx })}
                        className={`relative aspect-[4/5] cursor-pointer overflow-hidden rounded-xl border transition active:scale-95 ${
                          selected
                            ? 'border-[#181615] ring-2 ring-[#181615]'
                            : 'border-[#181615]/12 opacity-80 hover:opacity-100'
                        }`}
                      >
                        {photoSrc ? (
                          <img
                            src={photoSrc}
                            alt={`${sideLabel} ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#f4f0ec] text-[10px] font-semibold text-[#7c756f]">
                            0{idx + 1}
                          </div>
                        )}
                        {hasCap && (
                          <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
                        )}
                        <span className="absolute right-0 bottom-0 left-0 truncate bg-black/65 px-1 py-0.5 text-[8px] font-semibold text-white">
                          {sideLabel.slice(0, 5)} {idx + 1}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Caption Text & 5 Placement Pills */}
              <div className="space-y-3 rounded-xl border border-[#181615]/10 bg-[#faf8f6] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#181615]">
                    Editing{' '}
                    {targetRole === leftVisualRole ? city1 || 'YOU' : city2 || 'THEM'} · Pose{' '}
                    {targetIndex + 1}
                  </span>
                  {currentSlotCaption.text?.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSlotCaption?.(targetRole, targetIndex, {
                          ...currentSlotCaption,
                          text: '',
                        })
                      }
                      className="cursor-pointer text-[11px] font-medium text-rose-700 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={currentSlotCaption.text || ''}
                  onChange={(e) =>
                    onChangeSlotCaption?.(targetRole, targetIndex, {
                      ...currentSlotCaption,
                      text: e.target.value,
                    })
                  }
                  maxLength={64}
                  placeholder="Type a cute caption or lyric line for this photo..."
                  className="font-editorial w-full rounded-xl border border-[#181615]/15 bg-white px-3 py-2 text-base italic focus:border-[#181615] focus:outline-none"
                />

                {/* 5 Placement Pills */}
                <div>
                  <span className="text-[11px] font-semibold text-[#4a4541]">Placement</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {CAPTION_POSITIONS.map((pos) => {
                      const active = (currentSlotCaption.position || 'below') === pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() =>
                            onChangeSlotCaption?.(targetRole, targetIndex, {
                              ...currentSlotCaption,
                              position: pos.id,
                            })
                          }
                          className={`min-h-[36px] cursor-pointer rounded-lg text-[11px] font-semibold transition active:scale-95 ${
                            active
                              ? 'bg-[#181615] text-white'
                              : 'border border-[#181615]/12 bg-white text-[#4a4541] hover:border-[#181615]'
                          }`}
                        >
                          {pos.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* One-Tap Song Lyric Line Insertion */}
                {currentSongCues.length > 0 && (
                  <div className="border-t border-[#181615]/8 pt-2.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6c6560]">
                      <Disc3 className="h-3 w-3" />
                      Tap to insert lyric from {songTitle || 'song'}:
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {currentSongCues.map((line, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            onChangeSlotCaption?.(targetRole, targetIndex, {
                              ...currentSlotCaption,
                              text: line,
                            })
                          }
                          className="cursor-pointer rounded-full border border-[#181615]/12 bg-white px-2.5 py-1 text-[10px] font-medium text-[#3c3734] transition hover:border-[#181615] active:scale-95"
                        >
                          + {line}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: NAMES, HEADING & NOTES */}
          {activeTab === 'text' && (
            <div key="tab-text" className="animate-stage-in space-y-4">
              {/* Your Names */}
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-[#181615]">Your Name / City</span>
                  <input
                    type="text"
                    value={city1}
                    onChange={(e) => onChangeCity1?.(e.target.value)}
                    maxLength={20}
                    placeholder="YOU"
                    className="mt-1 w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-xs font-medium uppercase focus:border-[#181615] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#181615]">Their Name / City</span>
                  <input
                    type="text"
                    value={city2}
                    onChange={(e) => onChangeCity2?.(e.target.value)}
                    maxLength={20}
                    placeholder="THEM"
                    className="mt-1 w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-xs font-medium uppercase focus:border-[#181615] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>

              {/* Strip Heading */}
              <div className="border-t border-[#181615]/8 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#181615]">Strip Title</span>
                  <button
                    type="button"
                    onClick={() => onChangeShowTitle?.(!showTitle)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition ${
                      showTitle ? 'bg-[#181615] text-white' : 'bg-[#f4f0ec] text-[#5c5651]'
                    }`}
                  >
                    {showTitle ? 'Showing' : 'Hidden'}
                  </button>
                </div>
                {showTitle && (
                  <input
                    type="text"
                    value={stripTitle}
                    onChange={(e) => onChangeStripTitle?.(e.target.value)}
                    maxLength={24}
                    placeholder="OTHER HALF"
                    className="font-editorial mt-2 w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-lg font-medium tracking-[0.08em] focus:border-[#181615] focus:bg-white focus:outline-none"
                  />
                )}
              </div>

              {/* Note or Song Lyric */}
              <div className="border-t border-[#181615]/8 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#181615]">Bottom Note</span>
                  <div className="inline-flex rounded-full bg-[#f4f0ec] p-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeCaptionMode?.('single')}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition ${
                        captionMode === 'single' ? 'bg-[#181615] text-white' : 'text-[#5c5651]'
                      }`}
                    >
                      One Quote
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeCaptionMode?.('dual')}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition ${
                        captionMode === 'dual' ? 'bg-[#181615] text-white' : 'text-[#5c5651]'
                      }`}
                    >
                      Two Notes
                    </button>
                  </div>
                </div>

                {captionMode === 'dual' ? (
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={leftNote}
                      onChange={(e) => onChangeLeftNote?.(e.target.value)}
                      placeholder="Note from left side..."
                      maxLength={80}
                      className="font-editorial w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-base italic focus:border-[#181615] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      value={rightNote}
                      onChange={(e) => onChangeRightNote?.(e.target.value)}
                      placeholder="Note from right side..."
                      maxLength={80}
                      className="font-editorial w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-base italic focus:border-[#181615] focus:bg-white focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    <input
                      type="text"
                      value={songLyric}
                      onChange={(e) => onChangeSongLyric?.(e.target.value)}
                      placeholder="Write a sweet caption or lyric..."
                      maxLength={120}
                      className="font-editorial w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-base italic focus:border-[#181615] focus:bg-white focus:outline-none"
                    />
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6c6560]">
                        <Disc3 className="h-3 w-3" />
                        Or pick a song lyric:
                      </span>
                      <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {SONG_PRESETS.map((song) => {
                          const active = songTitle === song.title;
                          return (
                            <button
                              key={song.id}
                              type="button"
                              onClick={() => {
                                onChangeSongTitle?.(song.title);
                                onChangeSongLyric?.(song.lyric);
                              }}
                              className={`flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-[11px] font-medium transition active:scale-95 ${
                                active
                                  ? 'border-[#181615] bg-[#181615] text-white'
                                  : 'border-[#181615]/10 bg-[#faf8f6] text-[#3c3734] hover:border-[#181615]/35'
                              }`}
                            >
                              <span className="truncate">♪ {song.title}</span>
                              {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Swap Left/Right Preview */}
              {onSwitchRole && (
                <div className="flex items-center justify-between border-t border-[#181615]/8 pt-3">
                  <span className="text-xs text-[#6c6560]">Switch which side is yours</span>
                  <button
                    type="button"
                    onClick={() => onSwitchRole?.(activeRole === 'left' ? 'right' : 'left')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#181615]/15 bg-[#faf8f6] px-3 py-1.5 text-xs font-medium text-[#181615] transition hover:border-[#181615] active:scale-95"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Swap Sides
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
