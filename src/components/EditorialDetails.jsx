import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Cloud,
  Crop,
  Disc3,
  Download,
  Heart,
  Layers,
  Link2,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquareQuote,
  Palette,
  Radio,
  RefreshCw,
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

const POSE_CARDS = [
  { count: 1, name: 'Sweetheart', tag: '1×1 Duo', desc: 'One big frame each' },
  { count: 2, name: 'Double Date', tag: '2×2 Grid', desc: 'Two playful poses' },
  { count: 3, name: 'Classic Strip', tag: '3×2 Strip', desc: 'Vintage booth classic' },
  { count: 4, name: 'Full Reel', tag: '4×2 Strip', desc: 'Four memories together' },
];

const STUDIO_STEPS = [
  { id: 1, short: 'Poses', title: 'How many moments?' },
  { id: 2, short: 'Vibe', title: 'Pick your film & frame' },
  { id: 3, short: 'Booth', title: 'Invite & pose together' },
  { id: 4, short: 'Note', title: 'Sign & keep forever' },
];

export function EditorialDetails({
  studioStep,
  onChangeStudioStep,
  activeRole,
  onSwitchRole,
  sessionCode,
  partnerOnline = false,
  rtcStatus = 'waiting',
  onReconnectLive,
  syncStatus,
  syncError,
  onCopyShareLink,
  onManualSync,
  leftCount,
  rightCount,
  onDownloadPng,
  isExporting,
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
  const [showRatioDrawer, setShowRatioDrawer] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  const handleCopyLinkClick = async () => {
    const ok = await onCopyShareLink();
    if (ok !== false) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleRefreshClick = async () => {
    if (!onManualSync || isRefreshing) return;
    setIsRefreshing(true);
    await onManualSync();
    if (partnerOnline && onReconnectLive) onReconnectLive();
    setTimeout(() => setIsRefreshing(false), 450);
  };

  const availableLayouts = LAYOUTS_BY_COUNT[poseCount] || LAYOUTS_BY_COUNT[4];
  const isPerson1 = activeRole === 'left';
  const visibleThemes = FRAME_THEMES.filter((t) => t.category === selectedCategory);
  const totalSlots = poseCount * 2;
  const totalCaptured = leftCount + rightCount;

  return (
    <div className="space-y-5">
      {/* Cute Interactive 4-Step Progress Bar */}
      <nav
        aria-label="Photobooth steps"
        className="ticket-card flex items-center justify-between gap-1.5 rounded-2xl border border-[#8b2635]/12 bg-white/80 p-1.5 backdrop-blur-xs"
      >
        {STUDIO_STEPS.map((step) => {
          const active = studioStep === step.id;
          const completed = studioStep > step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onChangeStudioStep(step.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-center transition-all duration-300 ${
                active
                  ? 'bg-[#8b2635] text-[#fffaf8] shadow-xs'
                  : completed
                    ? 'bg-[#f6eae8] text-[#6d242f] hover:bg-[#efdcd9]'
                    : 'text-[#7c6d68] hover:bg-[#f7f0ec] hover:text-[#241b18]'
              }`}
            >
              <span
                className={`font-mono-meta flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] ${
                  active
                    ? 'bg-white/20 text-white'
                    : completed
                      ? 'bg-[#8b2635]/15 text-[#8b2635]'
                      : 'bg-[#241b18]/8 text-[#7c6d68]'
                }`}
              >
                {completed ? <Check className="h-2.5 w-2.5" /> : step.id}
              </span>
              <span className="font-mono-meta text-[10px] font-medium tracking-[0.12em] uppercase">
                {step.short}
              </span>
            </button>
          );
        })}
      </nav>

      {/* STEP 1: POSE COUNT -> REVEALS MATCHING LAYOUTS */}
      {studioStep === 1 && (
        <section
          key="step-1"
          className="animate-step-in ticket-card rounded-3xl border border-[#8b2635]/12 bg-white/85 p-6 sm:p-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-[#8b2635] uppercase">
                <Heart className="h-3 w-3 fill-current" />
                Step 01 of 04
              </p>
              <h2 className="font-editorial mt-1 text-3xl leading-tight font-medium text-[#241b18]">
                How many poses for you two?
              </h2>
              <p className="mt-1 text-xs text-[#756762]">
                Pick a strip length first — your layout styles will appear right below.
              </p>
            </div>
            {!isPerson1 && (
              <span className="font-mono-meta rounded-full bg-[#f5e6e4] px-2.5 py-1 text-[9px] tracking-wider text-[#8b2635] uppercase">
                Chosen by P1
              </span>
            )}
          </div>

          {/* 4 Tactile Pose Cards */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {POSE_CARDS.map((card) => {
              const selected = poseCount === card.count;
              return (
                <button
                  key={card.count}
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangePoseCount(card.count)}
                  className={`group rounded-2xl border p-3.5 text-left transition-all duration-200 active:scale-[0.98] ${
                    selected
                      ? 'border-[#8b2635] bg-[#8b2635] text-[#fffaf8] shadow-sm'
                      : 'border-[#241b18]/10 bg-[#fdf9f7] text-[#241b18] hover:border-[#8b2635]/45 hover:bg-white'
                  } disabled:cursor-default`}
                >
                  <span
                    className={`font-mono-meta text-[9px] tracking-[0.16em] uppercase ${
                      selected ? 'text-[#f3d6d9]' : 'text-[#8b2635]'
                    }`}
                  >
                    {card.tag}
                  </span>
                  <p className="font-editorial mt-1 text-xl leading-none font-medium">
                    {card.name}
                  </p>
                  <p
                    className={`mt-1.5 text-[10px] leading-snug ${
                      selected ? 'text-[#f7e5e7]' : 'text-[#7c6e69]'
                    }`}
                  >
                    {card.desc}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Smoothly Revealed Layout Options for the Selected Pose Count */}
          <div
            key={`layouts-${poseCount}`}
            className="animate-step-in mt-6 border-t border-[#241b18]/8 pt-5"
          >
            <p className="font-mono-meta flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[#756762] uppercase">
              <Layers className="h-3 w-3 text-[#8b2635]" />
              Now pick your {poseCount}–{poseCount} strip style
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {availableLayouts.map((item) => {
                const active = layoutId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!isPerson1}
                    onClick={() => onChangeLayoutId(item.id)}
                    className={`rounded-2xl border p-3.5 text-left transition-all duration-200 active:scale-[0.98] ${
                      active
                        ? 'border-[#241b18] bg-[#241b18] text-[#fbf6f2] shadow-xs'
                        : 'border-[#241b18]/10 bg-[#fdf9f7] text-[#241b18] hover:border-[#241b18]/35 hover:bg-white'
                    } disabled:cursor-default`}
                  >
                    <p className="font-mono-meta text-[10px] font-medium tracking-[0.14em] uppercase">
                      {item.label}
                    </p>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        active ? 'text-[#d9cfc9]' : 'text-[#7c6e69]'
                      }`}
                    >
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => onChangeStudioStep(2)}
              className="inline-flex items-center gap-2 rounded-full bg-[#8b2635] px-6 py-3 text-xs font-medium tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#731e2b] active:scale-[0.98]"
            >
              Next: Pick Vibe &amp; Frame
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: FILM MOOD & AESTHETIC FRAME PACK */}
      {studioStep === 2 && (
        <section
          key="step-2"
          className="animate-step-in ticket-card rounded-3xl border border-[#8b2635]/12 bg-white/85 p-6 sm:p-7"
        >
          <div>
            <p className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-[#8b2635] uppercase">
              <Sparkles className="h-3 w-3" />
              Step 02 of 04
            </p>
            <h2 className="font-editorial mt-1 text-3xl leading-tight font-medium text-[#241b18]">
              Choose your vintage film &amp; frame
            </h2>
            <p className="mt-1 text-xs text-[#756762]">
              Watch the strip on the left transform live as you tap.
            </p>
          </div>

          {/* 1. Film Tone */}
          <div className="mt-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-meta flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[#756762] uppercase">
                <Palette className="h-3 w-3 text-[#8b2635]" />
                Film Tone
              </span>
              <span className="font-mono-meta text-[9px] tracking-[0.12em] text-[#8d7f7a] uppercase">
                Tap any photo tag to customize individually
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {FILM_FILTERS.map((f) => {
                const active = globalFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onApplyGlobalFilter(f.id)}
                    className={`font-mono-meta rounded-full px-3.5 py-2 text-[10px] tracking-[0.14em] uppercase transition active:scale-[0.97] ${
                      active
                        ? 'bg-[#241b18] text-[#fbf6f2] shadow-xs'
                        : 'border border-[#241b18]/12 bg-[#fdf9f7] text-[#5c4f4a] hover:border-[#8b2635]/45 hover:text-[#241b18]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Aesthetic Polaroid Frames */}
          <div className="mt-6 border-t border-[#241b18]/8 pt-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-meta flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[#756762] uppercase">
                <Heart className="h-3 w-3 text-[#8b2635]" />
                Polaroid Frame Border
              </span>
              {FRAME_THEMES.length > 0 && (
                <span className="font-mono-meta text-[9px] tracking-[0.12em] text-[#8d7f7a] uppercase">
                  {FRAME_THEMES.length} styles
                </span>
              )}
            </div>

            {FRAME_CATEGORIES.length > 0 ? (
              <>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={!isPerson1}
                    onClick={() => onChangeFrameTheme('none')}
                    className={`font-mono-meta rounded-full px-3 py-1.5 text-[9px] tracking-[0.14em] uppercase transition ${
                      frameTheme === 'none'
                        ? 'bg-[#8b2635] text-white'
                        : 'border border-[#241b18]/12 bg-[#fdf9f7] text-[#5c4f4a] hover:border-[#8b2635]/40'
                    }`}
                  >
                    Clean Classic
                  </button>
                  {FRAME_CATEGORIES.map((cat) => {
                    const activeCat = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`font-mono-meta rounded-full px-3 py-1.5 text-[9px] tracking-[0.14em] uppercase transition ${
                          activeCat
                            ? 'bg-[#241b18] text-[#fbf6f2]'
                            : 'border border-[#241b18]/12 bg-[#fdf9f7] text-[#5c4f4a] hover:border-[#241b18]/40'
                        }`}
                      >
                        {cat.label} ({cat.count})
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 grid max-h-48 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-5">
                  {visibleThemes.map((item) => {
                    const selected = frameTheme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!isPerson1}
                        onClick={() => onChangeFrameTheme(selected ? 'none' : item.id)}
                        title={item.label}
                        className={`aspect-[4/5] overflow-hidden rounded-xl border bg-[#f5ece8] p-1 transition ${
                          selected
                            ? 'border-[#8b2635] ring-2 ring-[#8b2635]'
                            : 'border-[#241b18]/10 hover:border-[#8b2635]/45'
                        }`}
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
              <p className="mt-2 rounded-2xl bg-[#fdf8f6] px-3.5 py-2.5 text-xs text-[#756762]">
                Classic archival border active. Add clean PNGs to{' '}
                <span className="font-mono-meta text-[11px]">src/assets/themes/</span> anytime for
                custom polaroid borders.
              </p>
            )}
          </div>

          {/* 3. Optional Collapsible Ratio Settings (Keeps UI clean until needed) */}
          <div className="mt-5 border-t border-[#241b18]/8 pt-4">
            <button
              type="button"
              onClick={() => setShowRatioDrawer((v) => !v)}
              className="font-mono-meta flex w-full items-center justify-between rounded-xl bg-[#fdf8f6] px-3.5 py-2.5 text-[10px] tracking-[0.15em] text-[#5c4f4a] uppercase transition hover:bg-[#f6ece8]"
            >
              <span>
                Customize Size &amp; Ratio ({frameRatio} ·{' '}
                {COLLAGE_RATIOS.find((r) => r.id === collageRatio)?.label || 'Auto'})
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showRatioDrawer ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showRatioDrawer && (
              <div className="animate-step-in mt-3 space-y-3.5 rounded-2xl border border-[#241b18]/8 bg-[#fdf9f7] p-3.5">
                <div>
                  <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#756762] uppercase">
                    <Crop className="h-3 w-3" />
                    Single Photo Shape
                  </span>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {FRAME_RATIOS.map((ratio) => {
                      const active = frameRatio === ratio.id;
                      return (
                        <button
                          key={ratio.id}
                          type="button"
                          disabled={!isPerson1}
                          onClick={() => onChangeFrameRatio(ratio.id)}
                          className={`font-mono-meta rounded-lg py-1.5 text-[10px] tracking-[0.1em] uppercase transition ${
                            active
                              ? 'bg-[#241b18] text-white'
                              : 'border border-[#241b18]/10 bg-white text-[#5c4f4a]'
                          }`}
                        >
                          {ratio.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#756762] uppercase">
                    <Maximize2 className="h-3 w-3" />
                    Export Dimensions (Story / Post / Auto)
                  </span>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {COLLAGE_RATIOS.map((ratio) => {
                      const active = collageRatio === ratio.id;
                      return (
                        <button
                          key={ratio.id}
                          type="button"
                          disabled={!isPerson1}
                          onClick={() => onChangeCollageRatio(ratio.id)}
                          className={`font-mono-meta rounded-lg py-1.5 text-[10px] tracking-[0.1em] uppercase transition ${
                            active
                              ? 'bg-[#241b18] text-white'
                              : 'border border-[#241b18]/10 bg-white text-[#5c4f4a]'
                          }`}
                        >
                          {ratio.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onChangeStudioStep(1)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#241b18]/15 px-4 py-2.5 text-xs font-medium text-[#5c4f4a] transition hover:border-[#241b18]/40 hover:text-[#241b18]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <button
              type="button"
              onClick={() => onChangeStudioStep(3)}
              className="inline-flex items-center gap-2 rounded-full bg-[#8b2635] px-6 py-3 text-xs font-medium tracking-[0.14em] text-white uppercase shadow-xs transition hover:bg-[#731e2b] active:scale-[0.98]"
            >
              Next: Invite &amp; Pose
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: INVITE PARTNER & LIVE CO-CAPTURE BOOTH */}
      {studioStep === 3 && (
        <section
          key="step-3"
          className="animate-step-in ticket-card rounded-3xl border border-[#8b2635]/12 bg-white/85 p-6 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-[#8b2635] uppercase">
                <Camera className="h-3 w-3" />
                Step 03 of 04
              </p>
              <h2 className="font-editorial mt-1 text-3xl leading-tight font-medium text-[#241b18]">
                {partnerOnline ? 'You’re both in the booth!' : 'Bring your other half in'}
              </h2>
            </div>

            <div className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.12em] uppercase">
              {syncStatus === 'saving' && (
                <span className="inline-flex items-center gap-1 text-[#756762]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving
                </span>
              )}
              {syncStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/8 px-2.5 py-1 text-[#245838]">
                  <Cloud className="h-3 w-3" />
                  Synced
                </span>
              )}
              {onManualSync && (
                <button
                  type="button"
                  onClick={handleRefreshClick}
                  title="Refresh strip & live video"
                  className="rounded-full border border-[#241b18]/12 bg-[#fdf9f7] p-1.5 text-[#5c4f4a] transition hover:border-[#8b2635]/45 hover:text-[#241b18]"
                >
                  <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
          </div>

          {syncError && (
            <p className="mt-3 rounded-xl border border-[#8b2635]/25 bg-[#8b2635]/8 px-3.5 py-2 text-xs text-[#731e2b]">
              {syncError}
            </p>
          )}

          {/* Perforated Couple Booth Ticket */}
          <div className="mt-5 rounded-2xl border border-dashed border-[#8b2635]/35 bg-[#fdf7f5] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono-meta text-[9px] tracking-[0.2em] text-[#8d7f7a] uppercase">
                  Private Room Pass
                </span>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    title="Tap to copy code"
                    className="font-mono-meta rounded-xl bg-[#241b18] px-3 py-1 text-sm font-medium tracking-[0.18em] text-[#fbf6f2] transition hover:bg-[#3a2d28]"
                  >
                    {copiedCode ? 'COPIED!' : sessionCode}
                  </button>
                  <span className="font-mono-meta text-[10px] tracking-[0.12em] text-[#756762] uppercase">
                    {totalCaptured}/{totalSlots} poses ready
                  </span>
                </div>
              </div>

              {partnerOnline ? (
                <span className="font-mono-meta inline-flex items-center gap-1.5 rounded-full bg-[#1f4d36] px-3 py-1.5 text-[9px] tracking-[0.14em] text-white uppercase">
                  <Radio className="h-3 w-3 animate-pulse" />
                  {rtcStatus === 'connected' ? 'Live Cam Connected' : 'Partner Online'}
                </span>
              ) : (
                <span className="font-mono-meta rounded-full bg-white px-3 py-1.5 text-[9px] tracking-[0.14em] text-[#7c6e69] uppercase">
                  Waiting for Partner
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleCopyLinkClick}
                className="flex items-center justify-center gap-2 rounded-full bg-[#8b2635] px-4 py-3 text-xs font-medium tracking-[0.12em] text-white uppercase shadow-xs transition hover:bg-[#731e2b] active:scale-[0.98]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Invite Link Copied!
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    Copy Partner Invite Link
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSwitchRole(activeRole === 'left' ? 'right' : 'left')}
                className="flex items-center justify-center gap-2 rounded-full border border-[#241b18]/20 bg-white px-4 py-3 text-xs font-medium tracking-[0.12em] text-[#241b18] uppercase transition hover:border-[#241b18]"
              >
                <Users className="h-3.5 w-3.5" />
                {activeRole === 'left' ? 'Test Partner Side (P2)' : 'Switch to P1 (Left)'}
              </button>
            </div>
          </div>

          {/* Simple Guided Posing Prompts */}
          <div className="mt-4 rounded-2xl bg-[#faf5f2] p-4 text-xs leading-relaxed text-[#5c4f4a]">
            <p className="font-mono-meta text-[9px] tracking-[0.18em] text-[#8b2635] uppercase">
              How to snap together
            </p>
            <ul className="mt-2 space-y-1.5">
              <li>
                • <strong>Live together:</strong> Once your partner opens the link, both live
                cameras appear side-by-side — hit <strong>Snap Together Both Cams</strong> to capture
                at the exact same moment.
              </li>
              <li>
                • <strong>Solo / async:</strong> Or snap your half now with{' '}
                <strong>Solo Snap</strong>, send the link, and let them fill their side whenever
                they’re free.
              </li>
            </ul>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onChangeStudioStep(2)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#241b18]/15 px-4 py-2.5 text-xs font-medium text-[#5c4f4a] transition hover:border-[#241b18]/40 hover:text-[#241b18]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <button
              type="button"
              onClick={() => onChangeStudioStep(4)}
              className="inline-flex items-center gap-2 rounded-full bg-[#241b18] px-6 py-3 text-xs font-medium tracking-[0.14em] text-[#fbf6f2] uppercase shadow-xs transition hover:bg-[#3a2d28] active:scale-[0.98]"
            >
              Next: Add Love Note &amp; Save
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 4: CITIES, LOVE NOTE / SONG LYRIC & HIGH-RES DOWNLOAD */}
      {studioStep === 4 && (
        <section
          key="step-4"
          className="animate-step-in ticket-card rounded-3xl border border-[#8b2635]/12 bg-white/85 p-6 sm:p-7"
        >
          <div>
            <p className="font-mono-meta inline-flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-[#8b2635] uppercase">
              <Heart className="h-3 w-3 fill-current" />
              Step 04 of 04
            </p>
            <h2 className="font-editorial mt-1 text-3xl leading-tight font-medium text-[#241b18]">
              Sign your strip &amp; keep it
            </h2>
            <p className="mt-1 text-xs text-[#756762]">
              Add your two cities, a song lyric or personal notes, and download your high-res strip.
            </p>
          </div>

          {/* Two Cities */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <label className="block rounded-2xl border border-[#241b18]/10 bg-[#fdf9f7] px-3.5 py-2.5">
              <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#8b2635] uppercase">
                <MapPin className="h-2.5 w-2.5" />
                Person 1 City
              </span>
              <input
                type="text"
                value={city1}
                onChange={(e) => onChangeCity1(e.target.value)}
                placeholder="NEW YORK"
                maxLength={24}
                className="font-mono-meta mt-1 w-full bg-transparent text-xs font-medium tracking-[0.16em] text-[#241b18] uppercase placeholder:text-[#b9aba6] focus:outline-none"
              />
            </label>

            <div className="hidden pb-3 text-[#8b2635]/60 sm:flex">
              <ArrowLeftRight className="h-4 w-4" />
            </div>

            <label className="block rounded-2xl border border-[#241b18]/10 bg-[#fdf9f7] px-3.5 py-2.5">
              <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#8b2635] uppercase">
                <MapPin className="h-2.5 w-2.5" />
                Person 2 City
              </span>
              <input
                type="text"
                value={city2}
                onChange={(e) => onChangeCity2(e.target.value)}
                placeholder="SEOUL"
                maxLength={24}
                className="font-mono-meta mt-1 w-full bg-transparent text-xs font-medium tracking-[0.16em] text-[#241b18] uppercase placeholder:text-[#b9aba6] focus:outline-none"
              />
            </label>
          </div>

          {/* Caption Mode: 1 Shared Lyric OR 2 Separate Love Notes */}
          <div className="mt-4 rounded-2xl border border-[#8b2635]/15 bg-[#fdf8f6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#8b2635] uppercase">
                {captionMode === 'dual' ? (
                  <MessageSquareQuote className="h-3 w-3" />
                ) : (
                  <Disc3 className="h-3 w-3" />
                )}
                {captionMode === 'dual' ? 'His & Hers Love Notes' : 'Our Song & Lyric'}
              </span>

              <div className="inline-flex rounded-full border border-[#241b18]/12 bg-white p-0.5">
                <button
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeCaptionMode('single')}
                  className={`font-mono-meta rounded-full px-2.5 py-1 text-[9px] tracking-[0.12em] uppercase transition ${
                    captionMode === 'single'
                      ? 'bg-[#8b2635] text-white'
                      : 'text-[#756762] hover:text-[#241b18]'
                  }`}
                >
                  1 Song Lyric
                </button>
                <button
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeCaptionMode('dual')}
                  className={`font-mono-meta rounded-full px-2.5 py-1 text-[9px] tracking-[0.12em] uppercase transition ${
                    captionMode === 'dual'
                      ? 'bg-[#8b2635] text-white'
                      : 'text-[#756762] hover:text-[#241b18]'
                  }`}
                >
                  2 Love Notes
                </button>
              </div>
            </div>

            {captionMode === 'dual' ? (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  className={`rounded-xl border p-3 transition ${
                    activeRole === 'left'
                      ? 'border-[#8b2635]/45 bg-white shadow-2xs'
                      : 'border-[#241b18]/8 bg-white/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-meta text-[9px] tracking-[0.14em] text-[#756762] uppercase">
                      {city1 || 'Person 1'}
                    </span>
                    {activeRole === 'left' && (
                      <span className="font-mono-meta text-[8px] tracking-wider text-[#8b2635] uppercase">
                        Your Note
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={leftNote}
                    disabled={activeRole !== 'left'}
                    onChange={(e) => onChangeLeftNote(e.target.value)}
                    placeholder="Write a sweet note under your half..."
                    maxLength={90}
                    className="font-editorial mt-1.5 w-full resize-none bg-transparent text-lg leading-snug text-[#241b18] italic placeholder:text-[#b9aba6] focus:outline-none disabled:opacity-80"
                  />
                </div>

                <div
                  className={`rounded-xl border p-3 transition ${
                    activeRole === 'right'
                      ? 'border-[#8b2635]/45 bg-white shadow-2xs'
                      : 'border-[#241b18]/8 bg-white/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-meta text-[9px] tracking-[0.14em] text-[#756762] uppercase">
                      {city2 || 'Person 2'}
                    </span>
                    {activeRole === 'right' && (
                      <span className="font-mono-meta text-[8px] tracking-wider text-[#8b2635] uppercase">
                        Your Note
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={rightNote}
                    disabled={activeRole !== 'right'}
                    onChange={(e) => onChangeRightNote(e.target.value)}
                    placeholder="Partner writes under their half..."
                    maxLength={90}
                    className="font-editorial mt-1.5 w-full resize-none bg-transparent text-lg leading-snug text-[#241b18] italic placeholder:text-[#b9aba6] focus:outline-none disabled:opacity-80"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={cycleLyric}
                    className="font-mono-meta inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[9px] tracking-[0.14em] text-[#8b2635] uppercase shadow-2xs transition hover:bg-[#f5e6e4]"
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    Shuffle lyric
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={songLyric}
                  onChange={(e) => onChangeSongLyric(e.target.value)}
                  placeholder="Write a lyric that reminds you of them..."
                  maxLength={140}
                  className="font-editorial mt-1 w-full resize-none bg-transparent text-xl leading-snug text-[#241b18] italic placeholder:text-[#b9aba6] focus:outline-none"
                />

                <input
                  type="text"
                  value={songTitle}
                  onChange={(e) => onChangeSongTitle(e.target.value)}
                  placeholder="ARTIST — SONG TITLE"
                  maxLength={60}
                  className="font-mono-meta mt-1 w-full border-t border-[#241b18]/10 bg-transparent pt-2 text-[11px] tracking-[0.14em] text-[#5c4f4a] uppercase placeholder:text-[#b9aba6] focus:outline-none"
                />
              </>
            )}
          </div>

          {/* Strip Title Toggle */}
          <div className="mt-4 rounded-2xl border border-[#241b18]/10 bg-[#fdf9f7] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.18em] text-[#756762] uppercase">
                <Type className="h-3 w-3 text-[#8b2635]" />
                Strip Heading
              </span>

              <div className="inline-flex rounded-full border border-[#241b18]/12 bg-white p-0.5">
                <button
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeShowTitle(true)}
                  className={`font-mono-meta rounded-full px-2.5 py-0.5 text-[9px] tracking-[0.12em] uppercase transition ${
                    showTitle ? 'bg-[#241b18] text-white' : 'text-[#756762]'
                  }`}
                >
                  Show
                </button>
                <button
                  type="button"
                  disabled={!isPerson1}
                  onClick={() => onChangeShowTitle(false)}
                  className={`font-mono-meta rounded-full px-2.5 py-0.5 text-[9px] tracking-[0.12em] uppercase transition ${
                    !showTitle ? 'bg-[#241b18] text-white' : 'text-[#756762]'
                  }`}
                >
                  Hide
                </button>
              </div>
            </div>

            {showTitle && (
              <input
                type="text"
                disabled={!isPerson1}
                value={stripTitle}
                onChange={(e) => onChangeStripTitle(e.target.value)}
                placeholder="OUR STRIP TITLE..."
                maxLength={28}
                className="font-editorial mt-2 w-full border-b border-[#241b18]/15 bg-transparent pb-1 text-lg tracking-[0.12em] text-[#241b18] placeholder:text-[#b9aba6] focus:border-[#8b2635] focus:outline-none"
              />
            )}
          </div>

          {/* Primary Celebratory Download CTA */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onChangeStudioStep(3)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#241b18]/15 px-4 py-3 text-xs font-medium text-[#5c4f4a] transition hover:border-[#241b18]/40 hover:text-[#241b18]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Booth
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onDownloadPng}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#8b2635] px-6 py-3.5 text-xs font-medium tracking-[0.15em] text-white uppercase shadow-sm transition hover:bg-[#731e2b] active:scale-[0.98] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {isExporting ? 'Developing Your Strip...' : 'Download High-Res Strip PNG'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
