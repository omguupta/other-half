import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Crop,
  Disc3,
  Layers,
  MapPin,
  Maximize2,
  MessageSquareQuote,
  Palette,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  COLLAGE_RATIOS,
  FILM_FILTERS,
  FRAME_RATIOS,
  LAYOUTS_BY_COUNT,
} from '../utils/imageProcessing';
import { FRAME_CATEGORIES, FRAME_THEMES } from '../utils/frameThemes';

const LYRIC_PROMPTS = [
  {
    title: 'Mitski — My Love Mine All Mine',
    lyric: 'Nothing in the world belongs to me, but my love mine, all mine',
  },
  {
    title: 'Cigarettes After Sex — Apocalypse',
    lyric: 'Your lips, my lips, apocalypse — miles apart under the same moon',
  },
  {
    title: 'Frank Ocean — Pink + White',
    lyric: 'If you could see my thoughts, you would see our faces side by side',
  },
  {
    title: 'The 1975 — About You',
    lyric: 'Do you think I have forgotten about you across every time zone',
  },
  {
    title: 'Clairo — Bags',
    lyric: 'Every second counts when I am waiting for your half of the frame',
  },
];

export function EditorialDetails({
  activeRole,
  poseCount,
  onChangePoseCount,
  layoutId,
  onChangeLayoutId,
  frameRatio,
  onChangeFrameRatio,
  collageRatio,
  onChangeCollageRatio,
  frameTheme,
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
}) {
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

  const cycleLyric = () => {
    const idx = LYRIC_PROMPTS.findIndex((item) => item.lyric === songLyric);
    const next = LYRIC_PROMPTS[(idx + 1) % LYRIC_PROMPTS.length];
    onChangeSongTitle(next.title);
    onChangeSongLyric(next.lyric);
  };

  const availableLayouts = LAYOUTS_BY_COUNT[poseCount] || LAYOUTS_BY_COUNT[4];
  const isPerson1 = activeRole === 'left';
  const visibleThemes = FRAME_THEMES.filter((t) => t.category === selectedCategory);

  return (
    <section className="border-b border-[#171514]/12 pb-6">
      {/* Signature Editorial Headline */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono-meta text-[10px] tracking-[0.26em] text-[#7c756f] uppercase">
            {poseCount === 1 ? '1 POSE' : `${poseCount} POSES`} ·{' '}
            {captionMode === 'dual' ? '2 NOTES' : '1 SONG'} · 2 CITIES
          </p>
          <h1 className="font-editorial mt-1.5 text-3xl leading-[1.05] font-normal tracking-tight text-[#171514] sm:text-4xl">
            Two halves, one frame.
          </h1>
        </div>
      </div>

      {/* Studio Controls: Pose Count, Layout, Single Photo Ratio, Overall Collage Ratio & Title */}
      <div className="mt-5 rounded-xl border border-[#171514]/12 bg-white/65 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <Layers className="h-3 w-3" />
            Frames &amp; Strip Layout
          </span>
          <span className="font-mono-meta text-[9px] tracking-[0.14em] text-[#8b847e] uppercase">
            {isPerson1 ? 'Person 1 Controls' : 'Set by Person 1'}
          </span>
        </div>

        {/* 1-1 / 2-2 / 3-3 / 4-4 Selector */}
        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((count) => {
            const selected = poseCount === count;
            return (
              <button
                key={count}
                type="button"
                disabled={!isPerson1}
                onClick={() => onChangePoseCount(count)}
                className={`font-mono-meta rounded-lg py-2 text-[11px] font-medium tracking-[0.16em] uppercase transition ${
                  selected
                    ? 'bg-[#171514] text-[#f5f2f0] shadow-xs'
                    : 'border border-[#171514]/12 bg-white/80 text-[#5c5651] hover:border-[#171514]/40 hover:text-[#171514]'
                } disabled:cursor-default disabled:opacity-75`}
              >
                {count}–{count}
              </button>
            );
          })}
        </div>

        {/* 3 Layouts for selected Pose Count */}
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {availableLayouts.map((item) => {
            const active = layoutId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!isPerson1}
                onClick={() => onChangeLayoutId(item.id)}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  active
                    ? 'border-[#171514] bg-[#171514] text-[#f5f2f0]'
                    : 'border-[#171514]/12 bg-white/80 text-[#171514] hover:border-[#171514]/40'
                } disabled:cursor-default disabled:opacity-75`}
              >
                <p className="font-mono-meta text-[10px] font-medium tracking-[0.14em] uppercase">
                  {item.label}
                </p>
                <p
                  className={`mt-0.5 text-[10px] leading-tight ${
                    active ? 'text-[#d6cfc9]' : 'text-[#7c756f]'
                  }`}
                >
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Aesthetic Polaroid & Scrapbook Frame Themes (Auto-loaded by Category) */}
        <div className="mt-3.5 border-t border-[#171514]/10 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
              <Sparkles className="h-3 w-3" />
              Aesthetic Frame Pack
            </span>
            <span className="font-mono-meta text-[9px] tracking-[0.12em] text-[#8b847e] uppercase">
              {FRAME_THEMES.length > 0 ? `${FRAME_THEMES.length} Frames Ready` : 'Classic Border'}
            </span>
          </div>

          {FRAME_CATEGORIES.length > 0 ? (
            <>
              {/* Category Tabs: Minimalist, Nonchalant, Taamjhaam, Coquette */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeFrameTheme('none')}
                  className={`font-mono-meta rounded-full px-3 py-1 text-[9px] tracking-[0.14em] uppercase transition ${
                    frameTheme === 'none'
                      ? 'bg-[#171514] text-[#f5f2f0]'
                      : 'border border-[#171514]/15 bg-white/80 text-[#5c5651] hover:border-[#171514]/40'
                  } disabled:cursor-default`}
                >
                  None
                </button>
                {FRAME_CATEGORIES.map((cat) => {
                  const activeCat = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`font-mono-meta rounded-full px-3 py-1 text-[9px] tracking-[0.14em] uppercase transition ${
                        activeCat
                          ? 'bg-[#171514] text-[#f5f2f0]'
                          : 'border border-[#171514]/15 bg-white/80 text-[#5c5651] hover:border-[#171514]/40 hover:text-[#171514]'
                      }`}
                    >
                      {cat.label} ({cat.count})
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Visual Frame Thumbnail Grid */}
              <div className="mt-2.5 grid max-h-52 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-5">
                {visibleThemes.map((item) => {
                  const selected = frameTheme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!isPerson1}
                      onClick={() => onChangeFrameTheme(selected ? 'none' : item.id)}
                      title={item.label}
                      className={`group relative aspect-[4/5] overflow-hidden rounded-lg border bg-[#ebe6e2] p-1 transition ${
                        selected
                          ? 'border-[#171514] ring-2 ring-[#171514]'
                          : 'border-[#171514]/12 hover:border-[#171514]/45'
                      } disabled:cursor-default`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="mt-1.5 text-[10px] leading-relaxed text-[#7c756f]">
              Upload your <span className="font-mono-meta">assets/themes/</span> folder to GitHub{' '}
              <span className="font-mono-meta">src/</span> to unlock Minimalist, Nonchalant,
              Taamjhaam &amp; Coquette frames automatically.
            </p>
          )}
        </div>

        {/* 1) Individual Photo Frame Dimensions */}
        <div className="mt-3.5 border-t border-[#171514]/10 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
              <Crop className="h-3 w-3" />
              Single Photo Ratio (Each Frame)
            </span>
            <span className="font-mono-meta text-[9px] tracking-[0.12em] text-[#8b847e] uppercase">
              {FRAME_RATIOS.find((r) => r.id === frameRatio)?.desc || 'Portrait'}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {FRAME_RATIOS.map((ratio) => {
              const active = frameRatio === ratio.id;
              return (
                <button
                  key={ratio.id}
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeFrameRatio(ratio.id)}
                  className={`font-mono-meta rounded-lg px-2 py-1.5 text-center text-[10px] tracking-[0.12em] uppercase transition ${
                    active
                      ? 'bg-[#171514] text-[#f5f2f0]'
                      : 'border border-[#171514]/12 bg-white/80 text-[#5c5651] hover:border-[#171514]/40 hover:text-[#171514]'
                  } disabled:cursor-default disabled:opacity-75`}
                >
                  {ratio.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2) Overall Collage Dimensions */}
        <div className="mt-3.5 border-t border-[#171514]/10 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
              <Maximize2 className="h-3 w-3" />
              Overall Collage Dimensions
            </span>
            <span className="font-mono-meta text-[9px] tracking-[0.12em] text-[#8b847e] uppercase">
              {COLLAGE_RATIOS.find((r) => r.id === collageRatio)?.desc || 'Fit Strip'}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {COLLAGE_RATIOS.map((ratio) => {
              const active = collageRatio === ratio.id;
              return (
                <button
                  key={ratio.id}
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeCollageRatio(ratio.id)}
                  className={`font-mono-meta rounded-lg px-2 py-1.5 text-center text-[10px] tracking-[0.12em] uppercase transition ${
                    active
                      ? 'bg-[#171514] text-[#f5f2f0]'
                      : 'border border-[#171514]/12 bg-white/80 text-[#5c5651] hover:border-[#171514]/40 hover:text-[#171514]'
                  } disabled:cursor-default disabled:opacity-75`}
                >
                  {ratio.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3) Collage Title Toggle & Custom Text */}
        <div className="mt-3.5 border-t border-[#171514]/10 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
              <Type className="h-3 w-3" />
              Collage Heading
            </span>

            <div className="inline-flex rounded-full border border-[#171514]/15 bg-[#f5f2f0] p-0.5">
              <button
                type="button"
                disabled={!isPerson1}
                onClick={() => onChangeShowTitle(true)}
                className={`font-mono-meta rounded-full px-2.5 py-0.5 text-[9px] tracking-[0.12em] uppercase transition ${
                  showTitle
                    ? 'bg-[#171514] text-[#f5f2f0]'
                    : 'text-[#6c6560] hover:text-[#171514]'
                } disabled:cursor-default`}
              >
                Show Title
              </button>
              <button
                type="button"
                disabled={!isPerson1}
                onClick={() => onChangeShowTitle(false)}
                className={`font-mono-meta rounded-full px-2.5 py-0.5 text-[9px] tracking-[0.12em] uppercase transition ${
                  !showTitle
                    ? 'bg-[#171514] text-[#f5f2f0]'
                    : 'text-[#6c6560] hover:text-[#171514]'
                } disabled:cursor-default`}
              >
                Hide Title
              </button>
            </div>
          </div>

          {showTitle && (
            <input
              type="text"
              disabled={!isPerson1}
              value={stripTitle}
              onChange={(e) => onChangeStripTitle(e.target.value)}
              placeholder="CUSTOM COLLAGE TITLE..."
              maxLength={28}
              className="font-editorial mt-2 w-full border-b border-[#171514]/20 bg-transparent pb-1 text-lg tracking-[0.12em] text-[#171514] placeholder:text-[#b2aba5] focus:border-[#171514] focus:outline-none disabled:opacity-75"
            />
          )}
        </div>
      </div>

      {/* 6 Film Filters */}
      <div className="mt-4 rounded-xl border border-[#171514]/12 bg-white/65 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <Palette className="h-3 w-3" />
            Film Filter (Apply to All)
          </span>
          <span className="font-mono-meta text-[9px] tracking-[0.12em] text-[#8b847e] uppercase">
            Tap filter tag on any photo to customize individually
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {FILM_FILTERS.map((f) => {
            const active = globalFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onApplyGlobalFilter(f.id)}
                className={`font-mono-meta rounded-full px-3 py-1.5 text-[10px] tracking-[0.14em] uppercase transition ${
                  active
                    ? 'bg-[#171514] text-[#f5f2f0]'
                    : 'border border-[#171514]/15 bg-white/85 text-[#5c5651] hover:border-[#171514]/45 hover:text-[#171514]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Editable 2 Cities */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <label className="block">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <MapPin className="h-2.5 w-2.5" />
            Person 1 City
          </span>
          <input
            type="text"
            value={city1}
            onChange={(e) => onChangeCity1(e.target.value)}
            placeholder="NEW YORK"
            maxLength={24}
            className="font-mono-meta mt-1 w-full border-b border-[#171514]/20 bg-transparent pb-1.5 text-xs tracking-[0.16em] text-[#171514] uppercase placeholder:text-[#b2aba5] focus:border-[#171514] focus:outline-none"
          />
        </label>

        <div className="hidden pb-2 text-[#9b948e] sm:flex">
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </div>

        <label className="block">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <MapPin className="h-2.5 w-2.5" />
            Person 2 City
          </span>
          <input
            type="text"
            value={city2}
            onChange={(e) => onChangeCity2(e.target.value)}
            placeholder="SEOUL"
            maxLength={24}
            className="font-mono-meta mt-1 w-full border-b border-[#171514]/20 bg-transparent pb-1.5 text-xs tracking-[0.16em] text-[#171514] uppercase placeholder:text-[#b2aba5] focus:border-[#171514] focus:outline-none"
          />
        </label>
      </div>

      {/* Caption Mode: 1 Shared Song/Lyric OR 2 Separate His & Hers Notes */}
      <div className="mt-5 rounded-xl border border-[#171514]/10 bg-white/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            {captionMode === 'dual' ? (
              <MessageSquareQuote className="h-3 w-3" />
            ) : (
              <Disc3 className="h-3 w-3" />
            )}
            {captionMode === 'dual' ? 'His & Hers Notes' : 'Our Song & Lyric'}
          </span>

          <div className="inline-flex rounded-full border border-[#171514]/15 bg-[#f5f2f0] p-0.5">
            <button
              type="button"
              disabled={!isPerson1}
              onClick={() => onChangeCaptionMode('single')}
              className={`font-mono-meta rounded-full px-2.5 py-1 text-[9px] tracking-[0.12em] uppercase transition ${
                captionMode === 'single'
                  ? 'bg-[#171514] text-[#f5f2f0]'
                  : 'text-[#6c6560] hover:text-[#171514]'
              } disabled:cursor-default`}
            >
              1 Shared Lyric
            </button>
            <button
              type="button"
              disabled={!isPerson1}
              onClick={() => onChangeCaptionMode('dual')}
              className={`font-mono-meta rounded-full px-2.5 py-1 text-[9px] tracking-[0.12em] uppercase transition ${
                captionMode === 'dual'
                  ? 'bg-[#171514] text-[#f5f2f0]'
                  : 'text-[#6c6560] hover:text-[#171514]'
              } disabled:cursor-default`}
            >
              2 Separate Notes
            </button>
          </div>
        </div>

        {captionMode === 'dual' ? (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`rounded-lg border p-3 transition ${
                activeRole === 'left'
                  ? 'border-[#171514]/35 bg-white'
                  : 'border-[#171514]/10 bg-white/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-meta text-[9px] tracking-[0.16em] text-[#7c756f] uppercase">
                  Person 1 ({city1 || 'Left'})
                </span>
                {activeRole === 'left' && (
                  <span className="font-mono-meta text-[8px] tracking-wider text-[#171514] uppercase">
                    Your Note
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                value={leftNote}
                disabled={activeRole !== 'left'}
                onChange={(e) => onChangeLeftNote(e.target.value)}
                placeholder="Write what goes under your photos..."
                maxLength={90}
                className="font-editorial mt-1.5 w-full resize-none bg-transparent text-lg leading-snug text-[#171514] italic placeholder:text-[#b2aba5] focus:outline-none disabled:opacity-80"
              />
            </div>

            <div
              className={`rounded-lg border p-3 transition ${
                activeRole === 'right'
                  ? 'border-[#171514]/35 bg-white'
                  : 'border-[#171514]/10 bg-white/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-meta text-[9px] tracking-[0.16em] text-[#7c756f] uppercase">
                  Partner 2 ({city2 || 'Right'})
                </span>
                {activeRole === 'right' && (
                  <span className="font-mono-meta text-[8px] tracking-wider text-[#171514] uppercase">
                    Your Note
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                value={rightNote}
                disabled={activeRole !== 'right'}
                onChange={(e) => onChangeRightNote(e.target.value)}
                placeholder="Partner writes under their photos..."
                maxLength={90}
                className="font-editorial mt-1.5 w-full resize-none bg-transparent text-lg leading-snug text-[#171514] italic placeholder:text-[#b2aba5] focus:outline-none disabled:opacity-80"
              />
            </div>
          </div>
        ) : (
          <>
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={cycleLyric}
                className="font-mono-meta inline-flex items-center gap-1 text-[9px] tracking-[0.16em] text-[#6d6660] uppercase transition hover:text-[#171514]"
              >
                <Sparkles className="h-2.5 w-2.5" />
                Inspire me
              </button>
            </div>

            <textarea
              rows={2}
              value={songLyric}
              onChange={(e) => onChangeSongLyric(e.target.value)}
              placeholder="Write a lyric that reminds you of them..."
              maxLength={140}
              className="font-editorial mt-1 w-full resize-none bg-transparent text-xl leading-snug text-[#171514] italic placeholder:text-[#b2aba5] focus:outline-none"
            />

            <input
              type="text"
              value={songTitle}
              onChange={(e) => onChangeSongTitle(e.target.value)}
              placeholder="ARTIST — SONG TITLE"
              maxLength={60}
              className="font-mono-meta mt-1 w-full border-t border-[#171514]/10 bg-transparent pt-2 text-[11px] tracking-[0.14em] text-[#59534e] uppercase placeholder:text-[#b2aba5] focus:outline-none"
            />
          </>
        )}
      </div>
    </section>
  );
}
