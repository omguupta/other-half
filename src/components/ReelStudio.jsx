import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clapperboard,
  Columns2,
  Delete,
  Download,
  Film,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Rows2,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  REEL_ASPECT_RATIOS,
  buildDefaultCouplePairs,
  computeReelTimeline,
  generateAndDownloadReel,
  prepareReelAssets,
  renderReelFrameAtTime,
  resolveReelDimensions,
  resolveTransitionDirections,
} from '../utils/reelGenerator';
import { getFilterCssClass } from '../utils/imageProcessing';

const DIR_BUTTONS = [
  { id: 'U', label: 'Up', icon: ArrowUp },
  { id: 'D', label: 'Down', icon: ArrowDown },
  { id: 'L', label: 'Left', icon: ArrowLeft },
  { id: 'R', label: 'Right', icon: ArrowRight },
];

export function ReelStudio({
  poseCount = 4,
  frameRatio = '4:5',
  reelRatio = '4:5',
  onChangeReelRatio,
  leftPhotos = [],
  rightPhotos = [],
  leftFilters = [],
  rightFilters = [],
  leftCaptions = [],
  rightCaptions = [],
  globalFilter = 'bw',
  frameTheme = 'none',
  city1 = 'YOU',
  city2 = 'THEM',
  stripTitle = 'OTHER HALF',
  showTitle = true,
  dateLabel = '',
  layoutId = 'strip4x2',
  songLyric = '',
  songCues = [],
  couplePairs = [],
  onChangeCouplePairs,
  onResetCouplePairs,
  directionMode = 'random',
  onChangeDirectionMode,
  customPattern = 'UDRL',
  onChangeCustomPattern,
  onNotify,
}) {
  const previewCanvasRef = useRef(null);
  const assetsRef = useRef(null);
  const rafRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playTimeSec, setPlayTimeSec] = useState(0);
  const [activePreviewPairIdx, setActivePreviewPairIdx] = useState(0);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [editingPairIdx, setEditingPairIdx] = useState(0);

  const pairs = couplePairs.length > 0 ? couplePairs : buildDefaultCouplePairs(poseCount);
  const timeline = useMemo(() => computeReelTimeline(pairs), [pairs]);

  const dims = useMemo(
    () => resolveReelDimensions(reelRatio, frameRatio, pairs),
    [reelRatio, frameRatio, pairs]
  );

  const resolvedDirections = useMemo(
    () => resolveTransitionDirections(pairs.length, directionMode, customPattern),
    [pairs.length, directionMode, customPattern]
  );

  const allSlots = useMemo(() => {
    const items = [];
    for (let i = 0; i < 4; i++) {
      if (leftPhotos[i] || i < poseCount) {
        items.push({
          role: 'left',
          index: i,
          label: `${(city1 || 'YOU').slice(0, 6)} ${i + 1}`,
          src: leftPhotos[i],
          filterId: leftFilters?.[i] || globalFilter || 'bw',
        });
      }
    }
    for (let i = 0; i < 4; i++) {
      if (rightPhotos[i] || i < poseCount) {
        items.push({
          role: 'right',
          index: i,
          label: `${(city2 || 'THEM').slice(0, 6)} ${i + 1}`,
          src: rightPhotos[i],
          filterId: rightFilters?.[i] || globalFilter || 'bw',
        });
      }
    }
    return items;
  }, [leftPhotos, rightPhotos, leftFilters, rightFilters, globalFilter, poseCount, city1, city2]);

  useEffect(() => {
    let active = true;
    prepareReelAssets({
      leftPhotos,
      rightPhotos,
      leftFilters,
      rightFilters,
      globalFilter,
      frameTheme,
      couplePairs: pairs,
    }).then((assets) => {
      if (!active) return;
      assetsRef.current = assets;
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const info = renderReelFrameAtTime(ctx, {
          timeSec: playTimeSec,
          timeline,
          directions: resolvedDirections,
          assets,
          leftFilters,
          rightFilters,
          globalFilter,
          leftCaptions,
          rightCaptions,
          frameRatio,
          city1,
          city2,
          stripTitle,
          showTitle,
          dateLabel,
          layoutId,
          width: dims.width,
          height: dims.height,
        });
        setActivePreviewPairIdx(info.activePairIndex);
      }
    });
    return () => {
      active = false;
    };
  }, [
    leftPhotos,
    rightPhotos,
    leftFilters,
    rightFilters,
    globalFilter,
    frameTheme,
    pairs,
    leftCaptions,
    rightCaptions,
    frameRatio,
    city1,
    city2,
    stripTitle,
    showTitle,
    dateLabel,
    layoutId,
    timeline,
    resolvedDirections,
    playTimeSec,
    dims.width,
    dims.height,
  ]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    let lastWall = performance.now();
    let currentT = playTimeSec >= timeline.totalDuration - 0.05 ? 0 : playTimeSec;

    const loop = (now) => {
      const dt = (now - lastWall) / 1000;
      lastWall = now;
      currentT += dt;

      if (currentT >= timeline.totalDuration) {
        currentT = 0;
      }

      setPlayTimeSec(currentT);
      const canvas = previewCanvasRef.current;
      if (canvas && assetsRef.current) {
        const ctx = canvas.getContext('2d');
        const info = renderReelFrameAtTime(ctx, {
          timeSec: currentT,
          timeline,
          directions: resolvedDirections,
          assets: assetsRef.current,
          leftFilters,
          rightFilters,
          globalFilter,
          leftCaptions,
          rightCaptions,
          frameRatio,
          city1,
          city2,
          stripTitle,
          showTitle,
          dateLabel,
          layoutId,
          width: dims.width,
          height: dims.height,
        });
        setActivePreviewPairIdx(info.activePairIndex);
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    isPlaying,
    timeline,
    resolvedDirections,
    leftFilters,
    rightFilters,
    globalFilter,
    leftCaptions,
    rightCaptions,
    frameRatio,
    city1,
    city2,
    stripTitle,
    showTitle,
    dateLabel,
    layoutId,
    dims.width,
    dims.height,
  ]);

  const updatePair = (idx, patch) => {
    const next = pairs.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChangeCouplePairs?.(next);
  };

  const handleAddPair = () => {
    const nextIdx = pairs.length % Math.max(1, poseCount);
    const next = [
      ...pairs,
      {
        id: `pair-${Date.now()}`,
        photoA: { role: 'left', index: nextIdx },
        photoB: { role: 'right', index: nextIdx },
        layout: 'side-by-side',
        duration: 3.0,
        caption: '',
      },
    ];
    onChangeCouplePairs?.(next);
    setEditingPairIdx(next.length - 1);
  };

  const handleRemovePair = (idx) => {
    if (pairs.length <= 1) return;
    const next = pairs.filter((_, i) => i !== idx);
    onChangeCouplePairs?.(next);
    setEditingPairIdx((prev) => Math.max(0, Math.min(prev, next.length - 1)));
  };

  const handleExportVideo = async () => {
    if (isExportingVideo) return;
    setIsPlaying(false);
    setIsExportingVideo(true);
    setExportProgress(0.01);

    try {
      const result = await generateAndDownloadReel({
        couplePairs: pairs,
        reelRatio,
        frameRatio,
        directionMode,
        customPattern,
        leftPhotos,
        rightPhotos,
        leftFilters,
        rightFilters,
        leftCaptions,
        rightCaptions,
        globalFilter,
        frameTheme,
        city1,
        city2,
        stripTitle,
        showTitle,
        dateLabel,
        layoutId,
        onProgress: (p) => setExportProgress(p),
      });
      onNotify?.(`Video reel downloaded (${result.filename})!`);
    } catch (err) {
      onNotify?.(err?.message || 'Could not generate video in this browser.');
    } finally {
      setIsExportingVideo(false);
    }
  };

  const lyricSuggestions = useMemo(() => {
    const list = [...(songCues || [])];
    if (songLyric?.trim() && !list.includes(songLyric.trim())) {
      list.push(songLyric.trim());
    }
    return list.slice(0, 6);
  }, [songCues, songLyric]);

  const activePair = pairs[Math.min(editingPairIdx, pairs.length - 1)] || pairs[0];
  const safePairIdx = Math.min(editingPairIdx, pairs.length - 1);

  const previewMaxWidth =
    dims.id === '9:16'
      ? '210px'
      : dims.id === '16:9'
        ? '380px'
        : dims.id === '1:1'
          ? '280px'
          : '250px';

  return (
    <div className="space-y-4">
      {/* 1. Interactive Reel Video Preview, Aspect Ratio & Export Hero Card */}
      <div className="rounded-2xl border-2 border-[#181615]/15 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-base font-black text-[#181615]">
              <Clapperboard className="h-4 w-4" />
              Video Reel Studio
            </h3>
            <p className="text-xs text-[#6c6560]">
              {pairs.length} {pairs.length === 1 ? 'pair' : 'pairs'} ·{' '}
              {timeline.totalDuration.toFixed(1)}s · {dims.width}×{dims.height} ({dims.label})
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#181615] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#312d2b] active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              {isPlaying ? 'Pause' : 'Preview Reel'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPlayTimeSec(0);
              }}
              title="Restart preview"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#181615]/15 bg-[#faf8f6] text-[#4a4541] transition hover:border-[#181615] active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Video Aspect Ratio Selector */}
        <div className="mb-4 rounded-xl border border-[#181615]/10 bg-[#faf8f6] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#181615]">Video Aspect Ratio</span>
            <span className="font-mono-meta text-[10px] text-[#6c6560]">
              {dims.width}×{dims.height}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {REEL_ASPECT_RATIOS.map((ratioOpt) => {
              const active = reelRatio === ratioOpt.id;
              return (
                <button
                  key={ratioOpt.id}
                  type="button"
                  onClick={() => onChangeReelRatio?.(ratioOpt.id)}
                  className={`flex min-h-[42px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1 transition active:scale-95 ${
                    active
                      ? 'border-[#181615] bg-[#181615] text-white shadow-xs'
                      : 'border-[#181615]/10 bg-white text-[#3c3734] hover:border-[#181615]/40'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">{ratioOpt.label}</span>
                  <span
                    className={`text-[9px] leading-tight ${
                      active ? 'text-white/75' : 'text-[#7c756f]'
                    }`}
                  >
                    {ratioOpt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Aspect-Ratio-Matched Canvas Preview */}
        <div
          style={{ maxWidth: previewMaxWidth, aspectRatio: `${dims.width} / ${dims.height}` }}
          className="mx-auto w-full overflow-hidden rounded-2xl border border-[#181615]/15 bg-[#efeae4] shadow-md transition-all duration-300"
        >
          <canvas
            ref={previewCanvasRef}
            width={dims.width}
            height={dims.height}
            className="block h-full w-full"
          />
        </div>

        {/* Scrubber & Slide Status */}
        <div className="mt-3 space-y-1.5">
          <input
            type="range"
            min={0}
            max={Math.max(0.1, timeline.totalDuration - 0.02)}
            step={0.05}
            value={Math.min(playTimeSec, Math.max(0.1, timeline.totalDuration - 0.02))}
            onChange={(e) => {
              setIsPlaying(false);
              setPlayTimeSec(Number(e.target.value));
            }}
            className="w-full accent-[#181615]"
          />
          <div className="font-mono-meta flex items-center justify-between text-[10px] text-[#6c6560]">
            <span>
              Pair {activePreviewPairIdx + 1} of {pairs.length} (
              {(pairs[activePreviewPairIdx]?.duration || 3).toFixed(1)}s)
            </span>
            <span>
              {playTimeSec.toFixed(1)}s / {timeline.totalDuration.toFixed(1)}s
            </span>
          </div>
        </div>

        {/* Highlighted Main Generate & Download Video Reel Button */}
        <div className="mt-4">
          <button
            type="button"
            disabled={isExportingVideo}
            onClick={handleExportVideo}
            className="btn-sheen flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[#181615] px-5 py-3 text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#2a2624] hover:shadow-xl active:scale-[0.98] disabled:opacity-60"
          >
            <span className="flex items-center gap-2.5 text-left">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-300/20 text-amber-200">
                {isExportingVideo ? (
                  <Film className="h-4 w-4 animate-pulse" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </span>
              <span>
                <span className="block text-sm font-black tracking-tight">
                  {isExportingVideo
                    ? `Rendering Video Reel... ${Math.round(exportProgress * 100)}%`
                    : 'Generate & Download Video Reel'}
                </span>
                <span className="block text-[11px] text-white/70">
                  {isExportingVideo
                    ? 'Encoding smooth 30fps slides'
                    : 'Save animated video to your phone or laptop'}
                </span>
              </span>
            </span>

            <span className="font-mono-meta shrink-0 rounded-full bg-amber-200/20 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-amber-200 uppercase">
              {timeline.totalDuration.toFixed(1)}s · {dims.label} REEL
            </span>
          </button>

          {isExportingVideo && (
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#ece6e0]">
              <div
                className="h-full bg-[#181615] transition-all duration-150"
                style={{ width: `${Math.round(exportProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 2. Slide Transition Directions (Random vs Custom U/D/L/R Pattern) */}
      <div className="rounded-2xl border border-[#181615]/10 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#181615]">Slide Transitions</h3>
            <p className="text-[11px] text-[#6c6560]">
              Pick how each couple pair slides into the next.
            </p>
          </div>
          <div className="inline-flex rounded-full bg-[#f4f0ec] p-0.5">
            <button
              type="button"
              onClick={() => onChangeDirectionMode?.('random')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                directionMode === 'random' ? 'bg-[#181615] text-white' : 'text-[#5c5651]'
              }`}
            >
              <Shuffle className="h-3 w-3" />
              Random
            </button>
            <button
              type="button"
              onClick={() => onChangeDirectionMode?.('custom')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                directionMode === 'custom' ? 'bg-[#181615] text-white' : 'text-[#5c5651]'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              Custom Pattern
            </button>
          </div>
        </div>

        {directionMode === 'custom' ? (
          <div className="mt-3 space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customPattern}
                onChange={(e) =>
                  onChangeCustomPattern?.(
                    e.target.value.toUpperCase().replace(/[^UDLR]/g, '').slice(0, 12)
                  )
                }
                placeholder="UDRL"
                className="font-mono-meta w-full rounded-xl border border-[#181615]/15 bg-[#faf8f6] px-3 py-2 text-xs font-bold tracking-[0.22em] text-[#181615] uppercase focus:border-[#181615] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  onChangeCustomPattern?.((customPattern || '').slice(0, -1))
                }
                title="Backspace"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#181615]/15 bg-[#faf8f6] text-[#4a4541] hover:border-[#181615]"
              >
                <Delete className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {DIR_BUTTONS.map((d) => {
                const Icon = d.icon;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      onChangeCustomPattern?.(`${(customPattern || '').slice(0, 11)}${d.id}`)
                    }
                    className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#181615]/12 bg-[#faf8f6] text-xs font-bold text-[#181615] transition hover:border-[#181615] active:scale-95"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {d.id} ({d.label})
                  </button>
                );
              })}
            </div>

            {resolvedDirections.length > 0 && (
              <p className="font-mono-meta text-[10px] text-[#6c6560]">
                Sequence: {resolvedDirections.map((d, i) => `P${i + 1}→P${i + 2}:${d}`).join(' · ')}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-2.5 rounded-xl bg-[#faf8f6] px-3 py-2 text-[11px] text-[#5c5651]">
            Automatically mixes Up, Down, Left &amp; Right slides without repeating the same
            direction twice in a row.
          </p>
        )}
      </div>

      {/* 3. Matching Couple-Pair Builder */}
      <div className="rounded-2xl border border-[#181615]/10 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#181615]">Couple Pairs</h3>
            <p className="text-[11px] text-[#6c6560]">
              Group any 2 photos into a slide and set each pair&apos;s layout &amp; seconds.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onResetCouplePairs}
              className="cursor-pointer rounded-full border border-[#181615]/15 px-2.5 py-1 text-[11px] font-medium text-[#5c5651] hover:border-[#181615] hover:text-[#181615]"
            >
              Auto-Match
            </button>
            <button
              type="button"
              onClick={handleAddPair}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#181615] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#312d2b]"
            >
              <Plus className="h-3 w-3" />
              Add Pair
            </button>
          </div>
        </div>

        {/* Pair Tabs */}
        <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          {pairs.map((p, idx) => {
            const active = idx === safePairIdx;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setEditingPairIdx(idx)}
                className={`shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? 'bg-[#181615] text-white'
                    : 'bg-[#f4f0ec] text-[#4a4541] hover:bg-[#eae4de]'
                }`}
              >
                Pair {idx + 1} · {Number(p.duration || 3).toFixed(1)}s
              </button>
            );
          })}
        </div>

        {/* Active Pair Editor */}
        {activePair && (
          <div className="mt-3 space-y-3.5 rounded-xl border border-[#181615]/10 bg-[#faf8f6] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#181615]">
                Editing Pair {safePairIdx + 1}
              </span>
              {pairs.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemovePair(safePairIdx)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              )}
            </div>

            {/* Pick Photo A & Photo B */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { key: 'photoA', title: 'Photo A (Left / Top)' },
                { key: 'photoB', title: 'Photo B (Right / Bottom)' },
              ].map(({ key, title }) => {
                const selectedRef = activePair[key];
                return (
                  <div key={key}>
                    <span className="text-[11px] font-semibold text-[#4a4541]">{title}</span>
                    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                      {allSlots.map((slot) => {
                        const isSelected =
                          selectedRef.role === slot.role && selectedRef.index === slot.index;
                        return (
                          <button
                            key={`${key}-${slot.role}-${slot.index}`}
                            type="button"
                            onClick={() =>
                              updatePair(safePairIdx, {
                                [key]: { role: slot.role, index: slot.index },
                              })
                            }
                            className={`relative aspect-[4/5] cursor-pointer overflow-hidden rounded-lg border transition active:scale-95 ${
                              isSelected
                                ? 'border-[#181615] ring-2 ring-[#181615]'
                                : 'border-[#181615]/12 opacity-80 hover:opacity-100'
                            }`}
                          >
                            {slot.src ? (
                              <img
                                src={slot.src}
                                alt={slot.label}
                                className={`h-full w-full object-cover ${getFilterCssClass(
                                  slot.filterId
                                )}`}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-[#ece6e0] text-[9px] font-semibold text-[#7c756f]">
                                {slot.label}
                              </div>
                            )}
                            <span className="absolute right-0 bottom-0 left-0 bg-black/60 px-1 py-0.5 text-[8px] font-medium text-white">
                              {slot.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Arrangement + Independent Duration */}
            <div className="grid grid-cols-1 gap-3 border-t border-[#181615]/8 pt-3 sm:grid-cols-2">
              <div>
                <span className="text-[11px] font-semibold text-[#4a4541]">Pair Layout</span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePair(safePairIdx, { layout: 'side-by-side' })}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition ${
                      activePair.layout !== 'stacked'
                        ? 'border-[#181615] bg-[#181615] text-white'
                        : 'border-[#181615]/12 bg-white text-[#4a4541]'
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    Side-by-Side
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePair(safePairIdx, { layout: 'stacked' })}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition ${
                      activePair.layout === 'stacked'
                        ? 'border-[#181615] bg-[#181615] text-white'
                        : 'border-[#181615]/12 bg-white text-[#4a4541]'
                    }`}
                  >
                    <Rows2 className="h-3.5 w-3.5" />
                    Stacked
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#4a4541]">Slide Duration</span>
                  <span className="font-mono-meta text-xs font-bold text-[#181615]">
                    {Number(activePair.duration || 3).toFixed(1)}s
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updatePair(safePairIdx, {
                        duration: Math.max(1, Number(activePair.duration || 3) - 0.5),
                      })
                    }
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[#181615]/15 bg-white text-sm font-bold text-[#181615] active:scale-95"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    value={activePair.duration || 3}
                    onChange={(e) =>
                      updatePair(safePairIdx, { duration: Number(e.target.value) })
                    }
                    className="w-full accent-[#181615]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updatePair(safePairIdx, {
                        duration: Math.min(10, Number(activePair.duration || 3) + 0.5),
                      })
                    }
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-[#181615]/15 bg-white text-sm font-bold text-[#181615] active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Optional Shared Pair Caption */}
            <div className="border-t border-[#181615]/8 pt-3">
              <span className="text-[11px] font-semibold text-[#4a4541]">
                Pair Slide Caption (Optional)
              </span>
              <input
                type="text"
                value={activePair.caption || ''}
                onChange={(e) => updatePair(safePairIdx, { caption: e.target.value })}
                placeholder="Write a shared caption or lyric for this slide..."
                maxLength={100}
                className="font-editorial mt-1.5 w-full rounded-xl border border-[#181615]/15 bg-white px-3 py-2 text-base italic focus:border-[#181615] focus:outline-none"
              />
              {lyricSuggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {lyricSuggestions.map((cue, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => updatePair(safePairIdx, { caption: cue })}
                      className="cursor-pointer rounded-full border border-[#181615]/12 bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#4a4541] hover:border-[#181615] hover:text-[#181615]"
                    >
                      + {cue}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
