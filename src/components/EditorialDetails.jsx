import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crop,
  Disc3,
  MapPin,
  Maximize2,
  MessageSquareQuote,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Type,
  Users,
} from 'lucide-react';
import {
  COLLAGE_RATIOS,
  FILM_FILTERS,
  FRAME_RATIOS,
  LAYOUTS_BY_COUNT,
} from '../utils/imageProcessing';
import { FRAME_CATEGORIES, FRAME_THEMES } from '../utils/frameThemes';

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

export function EditorialDetails({
  isCapturingLive = false,
  activeLyricCue = '',
  activeRole,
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
  const frameTheme = frameThemeValue || 'none';
  const [selectedCategory, setSelectedCategory] = useState(
    () => FRAME_CATEGORIES[0]?.id || 'minimalist'
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (frameTheme && frameTheme !== 'none' && frameTheme.includes('/')) {
      const cat = frameTheme.split('/')[0];
      if (FRAME_CATEGORIES.some((c) => c.id === cat)) {
        setSelectedCategory(cat);
      }
    }
  }, [frameTheme]);

  const availableLayouts = LAYOUTS_BY_COUNT[poseCount] || LAYOUTS_BY_COUNT[4];
  const isPerson1 = activeRole === 'left';
  const visibleThemes = FRAME_THEMES.filter((t) => t.category === selectedCategory);

  if (isCapturingLive) {
    return (
      <div className="flex min-h-[220px] flex-col justify-center lg:min-h-[460px] lg:pl-6">
        <p className="font-mono-meta text-[9px] tracking-[0.22em] text-[#8b847e] uppercase">
          ♪ {songTitle || 'NOW PLAYING'}
        </p>
        <p
          key={activeLyricCue}
          className="animate-lyric-in mt-3 text-3xl leading-[1.08] font-black tracking-tight text-[#181615] uppercase sm:text-4xl"
        >
          {activeLyricCue || 'STRIKE A POSE'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#181615]/10 bg-white/85 p-4 backdrop-blur-xs">
        {/* 1. Pose Count & Strip Style */}
        <div className="flex items-center justify-between">
          <span className="font-mono-meta text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            Booth Format
          </span>
          <span className="font-mono-meta text-[9px] text-[#8b847e] uppercase">
            {poseCount * 2} Poses Total
          </span>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((count) => {
            const selected = poseCount === count;
            return (
              <button
                key={count}
                type="button"
                disabled={!isPerson1}
                onClick={() => onChangePoseCount(count)}
                className={`font-mono-meta rounded-lg py-1.5 text-[10px] font-medium tracking-[0.14em] uppercase transition ${
                  selected
                    ? 'bg-[#181615] text-white'
                    : 'bg-[#f4f0ec] text-[#5c5651] hover:bg-[#eae4de] hover:text-[#181615]'
                } disabled:cursor-default`}
              >
                {count}–{count}
              </button>
            );
          })}
        </div>

        {/* Layout Selector Pills */}
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {availableLayouts.map((item) => {
            const active = layoutId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!isPerson1}
                onClick={() => onChangeLayoutId(item.id)}
                className={`font-mono-meta truncate rounded-lg border px-2 py-1.5 text-[9px] tracking-[0.1em] uppercase transition ${
                  active
                    ? 'border-[#181615] bg-[#181615] text-white'
                    : 'border-[#181615]/10 bg-white text-[#4a4541] hover:border-[#181615]/35'
                } disabled:cursor-default`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* 2. Film Look */}
        <div className="mt-4 border-t border-[#181615]/8 pt-3.5">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <Palette className="h-3 w-3" />
            Film Tone
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FILM_FILTERS.map((f) => {
              const active = globalFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onApplyGlobalFilter(f.id)}
                  className={`font-mono-meta rounded-full px-2.5 py-1 text-[9px] tracking-[0.12em] uppercase transition ${
                    active
                      ? 'bg-[#181615] text-white'
                      : 'bg-[#f4f0ec] text-[#5c5651] hover:bg-[#eae4de] hover:text-[#181615]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Booth Soundtrack */}
        <div className="mt-4 border-t border-[#181615]/8 pt-3.5">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <Disc3 className="h-3 w-3" />
            Booth Soundtrack
          </span>
          <div className="mt-2 grid grid-cols-1 gap-1.5">
            {SONG_PRESETS.map((song) => {
              const active = songTitle === song.title;
              return (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => {
                    onChangeSongTitle(song.title);
                    onChangeSongLyric(song.lyric);
                  }}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                    active
                      ? 'border-[#181615] bg-[#181615] text-white'
                      : 'border-[#181615]/10 bg-[#faf8f6] text-[#3c3734] hover:border-[#181615]/35'
                  }`}
                >
                  <span className="font-mono-meta truncate text-[9px] tracking-[0.1em] uppercase">
                    ♪ {song.title}
                  </span>
                  {active && <Check className="h-3 w-3 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Polaroid Frame Border & Customizer Drawer */}
        <div className="mt-4 border-t border-[#181615]/8 pt-3">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="font-mono-meta flex w-full items-center justify-between rounded-lg bg-[#f4f0ec] px-3 py-2 text-[9px] tracking-[0.16em] text-[#3c3734] uppercase transition hover:bg-[#eae4de]"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3 w-3" />
              Customize Frames, Cities &amp; Notes
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                drawerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {drawerOpen && (
            <div className="animate-stage-in mt-3 space-y-4 pt-1">
              {/* Role Preview Switcher */}
              <div className="flex items-center justify-between rounded-lg bg-[#faf8f6] px-3 py-2">
                <span className="font-mono-meta text-[9px] tracking-[0.14em] text-[#7c756f] uppercase">
                  Active Side
                </span>
                <button
                  type="button"
                  onClick={() => onSwitchRole(activeRole === 'left' ? 'right' : 'left')}
                  className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[9px] tracking-wider text-[#181615] uppercase shadow-2xs ring-1 ring-black/10"
                >
                  <Users className="h-2.5 w-2.5" />
                  {activeRole === 'left' ? 'You (Left) → Switch P2' : 'Partner (Right) → Switch P1'}
                </button>
              </div>

              {/* Aesthetic Polaroid Frame Pack with High-Contrast Preview Tiles */}
              {FRAME_CATEGORIES.length > 0 && (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#7c756f] uppercase">
                      <Sparkles className="h-3 w-3" />
                      Polaroid Frame Border
                    </span>
                    {frameTheme !== 'none' && (
                      <span className="font-mono-meta text-[8px] text-[#2f5e3b] uppercase">
                        Live on strip
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <button
                      type="button"
                      disabled={!isPerson1}
                      onClick={() => onChangeFrameTheme('none')}
                      className={`font-mono-meta rounded-full px-2.5 py-1 text-[8px] uppercase ${
                        frameTheme === 'none'
                          ? 'bg-[#181615] text-white'
                          : 'bg-[#f4f0ec] text-[#5c5651]'
                      }`}
                    >
                      None
                    </button>
                    {FRAME_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`font-mono-meta rounded-full px-2.5 py-1 text-[8px] uppercase ${
                          selectedCategory === cat.id
                            ? 'bg-[#181615] text-white'
                            : 'bg-[#f4f0ec] text-[#5c5651]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* High-contrast darkroom preview cards so white polaroid borders & stars stand out clearly */}
                  <div className="mt-2 grid max-h-44 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                    {visibleThemes.map((item) => {
                      const selected = frameTheme === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!isPerson1}
                          onClick={() => onChangeFrameTheme(selected ? 'none' : item.id)}
                          className={`group relative aspect-[4/5] overflow-hidden rounded-lg border bg-[#262220] p-1.5 transition ${
                            selected
                              ? 'border-[#181615] ring-2 ring-[#181615]'
                              : 'border-black/15 hover:border-[#181615]/60'
                          }`}
                        >
                          <div className="relative h-full w-full">
                            {/* Subtle mock portrait backdrop inside the cutout window */}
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
                </div>
              )}

              {/* Cities */}
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-mono-meta flex items-center gap-1 text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                    <MapPin className="h-2.5 w-2.5" />
                    City 1
                  </span>
                  <input
                    type="text"
                    value={city1}
                    onChange={(e) => onChangeCity1(e.target.value)}
                    maxLength={20}
                    className="font-mono-meta mt-1 w-full border-b border-[#181615]/20 bg-transparent pb-1 text-[10px] tracking-[0.14em] uppercase focus:border-[#181615] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-mono-meta flex items-center gap-1 text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                    <MapPin className="h-2.5 w-2.5" />
                    City 2
                  </span>
                  <input
                    type="text"
                    value={city2}
                    onChange={(e) => onChangeCity2(e.target.value)}
                    maxLength={20}
                    className="font-mono-meta mt-1 w-full border-b border-[#181615]/20 bg-transparent pb-1 text-[10px] tracking-[0.14em] uppercase focus:border-[#181615] focus:outline-none"
                  />
                </label>
              </div>

              {/* Caption Mode & Custom Text */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-meta flex items-center gap-1 text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                    <MessageSquareQuote className="h-2.5 w-2.5" />
                    Strip Caption
                  </span>
                  <div className="inline-flex rounded-full bg-[#f4f0ec] p-0.5">
                    <button
                      type="button"
                      disabled={!isPerson1}
                      onClick={() => onChangeCaptionMode('single')}
                      className={`font-mono-meta rounded-full px-2 py-0.5 text-[8px] uppercase ${
                        captionMode === 'single' ? 'bg-[#181615] text-white' : 'text-[#6c6560]'
                      }`}
                    >
                      Lyric
                    </button>
                    <button
                      type="button"
                      disabled={!isPerson1}
                      onClick={() => onChangeCaptionMode('dual')}
                      className={`font-mono-meta rounded-full px-2 py-0.5 text-[8px] uppercase ${
                        captionMode === 'dual' ? 'bg-[#181615] text-white' : 'text-[#6c6560]'
                      }`}
                    >
                      2 Notes
                    </button>
                  </div>
                </div>

                {captionMode === 'dual' ? (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={leftNote}
                      disabled={activeRole !== 'left'}
                      onChange={(e) => onChangeLeftNote(e.target.value)}
                      placeholder="Person 1 note..."
                      maxLength={80}
                      className="font-editorial w-full border-b border-[#181615]/15 bg-transparent pb-1 text-base italic focus:border-[#181615] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={rightNote}
                      disabled={activeRole !== 'right'}
                      onChange={(e) => onChangeRightNote(e.target.value)}
                      placeholder="Partner 2 note..."
                      maxLength={80}
                      className="font-editorial w-full border-b border-[#181615]/15 bg-transparent pb-1 text-base italic focus:border-[#181615] focus:outline-none"
                    />
                  </div>
                ) : (
                  <input
                    type="text"
                    value={songLyric}
                    onChange={(e) => onChangeSongLyric(e.target.value)}
                    placeholder="Custom lyric..."
                    maxLength={120}
                    className="font-editorial mt-2 w-full border-b border-[#181615]/15 bg-transparent pb-1 text-base italic focus:border-[#181615] focus:outline-none"
                  />
                )}
              </div>

              {/* Strip Heading Toggle */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-meta flex items-center gap-1 text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                    <Type className="h-2.5 w-2.5" />
                    Heading
                  </span>
                  <button
                    type="button"
                    disabled={!isPerson1}
                    onClick={() => onChangeShowTitle(!showTitle)}
                    className="font-mono-meta rounded-full bg-[#f4f0ec] px-2.5 py-0.5 text-[8px] uppercase"
                  >
                    {showTitle ? 'Showing' : 'Hidden'}
                  </button>
                </div>
                {showTitle && (
                  <input
                    type="text"
                    disabled={!isPerson1}
                    value={stripTitle}
                    onChange={(e) => onChangeStripTitle(e.target.value)}
                    maxLength={24}
                    className="font-editorial mt-1.5 w-full border-b border-[#181615]/15 bg-transparent pb-1 text-base tracking-[0.12em] focus:border-[#181615] focus:outline-none"
                  />
                )}
              </div>

              {/* Frame & Collage Ratios */}
              <div className="space-y-2">
                <div>
                  <span className="font-mono-meta flex items-center gap-1 text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                    <Crop className="h-2.5 w-2.5" />
                    Frame Shape
                  </span>
                  <div className="mt-1 grid grid-cols-5 gap-1">
                    {FRAME_RATIOS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!isPerson1}
                        onClick={() => onChangeFrameRatio(r.id)}
                        className={`font-mono-meta rounded py-1 text-[8px] uppercase ${
                          frameRatio === r.id ? 'bg-[#181615] text-white' : 'bg-[#f4f0ec] text-[#5c5651]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-mono-meta flex items-center gap-1 text-[8px] tracking-[0.16em] text-[#7c756f] uppercase">
                    <Maximize2 className="h-2.5 w-2.5" />
                    Export Ratio
                  </span>
                  <div className="mt-1 grid grid-cols-6 gap-1">
                    {COLLAGE_RATIOS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!isPerson1}
                        onClick={() => onChangeCollageRatio(r.id)}
                        className={`font-mono-meta rounded py-1 text-[8px] uppercase ${
                          collageRatio === r.id ? 'bg-[#181615] text-white' : 'bg-[#f4f0ec] text-[#5c5651]'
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
        </div>
      </div>
    </div>
  );
}
