import {
  applyFilmGrade,
  drawCover,
  drawPhotoCaption,
  getFrameRatioMeta,
  loadImage,
  wrapTextLines,
} from './imageProcessing';
import {
  DEFAULT_FRAME_HOLE,
  detectFrameHoleRect,
  getFrameOverlayUrl,
} from './frameThemes';

export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1350;
export const REEL_FPS = 30;
export const SLIDE_TRANSITION_SEC = 0.55;

export const REEL_ASPECT_RATIOS = [
  { id: 'auto', label: 'Auto', desc: 'Match Frame', width: null, height: null },
  { id: '9:16', label: '9:16', desc: 'Story / Reels', width: 1080, height: 1920 },
  { id: '4:5', label: '4:5', desc: 'Portrait Feed', width: 1080, height: 1350 },
  { id: '1:1', label: '1:1', desc: 'Square', width: 1080, height: 1080 },
  { id: '3:4', label: '3:4', desc: 'Classic', width: 1080, height: 1440 },
  { id: '16:9', label: '16:9', desc: 'Landscape', width: 1920, height: 1080 },
];

export function resolveReelDimensions(
  reelRatio = '4:5',
  frameRatio = '4:5',
  couplePairs = []
) {
  const chosen = REEL_ASPECT_RATIOS.find((r) => r.id === reelRatio);
  if (chosen && chosen.id !== 'auto' && chosen.width && chosen.height) {
    return { id: chosen.id, label: chosen.label, width: chosen.width, height: chosen.height };
  }

  // Auto mode: match selected frameRatio & pair arrangement
  const hasStacked = (couplePairs || []).some((p) => p?.layout === 'stacked');
  let targetId = '4:5';
  if (frameRatio === '1:1') {
    targetId = hasStacked ? '4:5' : '1:1';
  } else if (frameRatio === '16:9') {
    targetId = hasStacked ? '4:5' : '16:9';
  } else if (frameRatio === '9:16') {
    targetId = '9:16';
  } else if (frameRatio === '3:4') {
    targetId = '3:4';
  } else {
    targetId = hasStacked ? '9:16' : '4:5';
  }

  const matched =
    REEL_ASPECT_RATIOS.find((r) => r.id === targetId) || REEL_ASPECT_RATIOS[2];
  return {
    id: matched.id,
    label: matched.label,
    width: matched.width,
    height: matched.height,
  };
}

export function buildDefaultCouplePairs(poseCount = 4) {
  const count = Math.max(1, Math.min(4, Number(poseCount) || 4));
  return Array.from({ length: count }, (_, idx) => ({
    id: `pair-${idx + 1}`,
    photoA: { role: 'left', index: idx },
    photoB: { role: 'right', index: idx },
    layout: 'side-by-side',
    duration: 3.0,
    caption: '',
  }));
}

export function resolveTransitionDirections(pairCount, mode = 'random', customPattern = 'UDRL') {
  const transitionsNeeded = Math.max(0, pairCount - 1);
  if (transitionsNeeded === 0) return [];

  const dirs = ['U', 'D', 'L', 'R'];
  if (mode === 'custom') {
    const clean = (customPattern || '')
      .toUpperCase()
      .replace(/[^UDLR]/g, '');
    const pattern = clean || 'UDRL';
    return Array.from(
      { length: transitionsNeeded },
      (_, i) => pattern[i % pattern.length]
    );
  }

  const out = [];
  for (let i = 0; i < transitionsNeeded; i++) {
    const prev = i > 0 ? out[i - 1] : null;
    const pool = prev ? dirs.filter((d) => d !== prev) : dirs;
    out.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return out;
}

export function computeReelTimeline(couplePairs) {
  const pairs = couplePairs?.length ? couplePairs : buildDefaultCouplePairs(1);
  const segments = [];
  let cursor = 0;

  for (let i = 0; i < pairs.length; i++) {
    const dur = Math.max(1, Math.min(10, Number(pairs[i].duration) || 3));
    segments.push({
      pairIndex: i,
      pair: pairs[i],
      start: cursor,
      end: cursor + dur,
      duration: dur,
    });
    cursor += dur;
  }

  return {
    segments,
    totalDuration: cursor,
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

async function bakeFilteredPhotoCanvas(photoSrc, filterId, targetW, targetH) {
  const img = await loadImage(photoSrc);
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  drawCover(ctx, img, img.naturalWidth, img.naturalHeight, 0, 0, targetW, targetH, false);
  applyFilmGrade(ctx, 0, 0, targetW, targetH, filterId);
  return canvas;
}

export async function prepareReelAssets({
  leftPhotos = [],
  rightPhotos = [],
  leftFilters = ['bw', 'bw', 'bw', 'bw'],
  rightFilters = ['bw', 'bw', 'bw', 'bw'],
  globalFilter = 'bw',
  frameTheme = 'none',
  couplePairs = [],
}) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  let overlayImg = null;
  let hole = DEFAULT_FRAME_HOLE;
  const overlayUrl = getFrameOverlayUrl(frameTheme);
  if (overlayUrl) {
    try {
      const [loadedOverlay, detectedHole] = await Promise.all([
        loadImage(overlayUrl),
        detectFrameHoleRect(overlayUrl),
      ]);
      overlayImg = loadedOverlay;
      if (detectedHole) hole = detectedHole;
    } catch {
      overlayImg = null;
    }
  }

  const bakedMap = new Map();
  const needed = [];
  for (const pair of couplePairs) {
    if (pair?.photoA) needed.push(pair.photoA);
    if (pair?.photoB) needed.push(pair.photoB);
  }

  await Promise.all(
    needed.map(async (ref) => {
      const filterId =
        ref.role === 'left'
          ? leftFilters?.[ref.index] || globalFilter || 'bw'
          : rightFilters?.[ref.index] || globalFilter || 'bw';
      const key = `${ref.role}:${ref.index}:${filterId}`;
      if (bakedMap.has(key)) return;
      const src = ref.role === 'left' ? leftPhotos[ref.index] : rightPhotos[ref.index];
      if (!src) {
        bakedMap.set(key, null);
        return;
      }
      try {
        const baked = await bakeFilteredPhotoCanvas(src, filterId, 640, 800);
        bakedMap.set(key, baked);
      } catch {
        bakedMap.set(key, null);
      }
    })
  );

  return {
    bakedMap,
    overlayImg,
    hole,
  };
}

function drawSlotBox(
  ctx,
  bakedCanvas,
  overlayImg,
  hole,
  caption,
  x,
  y,
  w,
  h,
  zoomScale,
  isDarkTheme,
  fallbackLabel
) {
  const px = overlayImg ? Math.round(x + w * hole.x) : x;
  const py = overlayImg ? Math.round(y + h * hole.y) : y;
  const pw = overlayImg ? Math.round(w * hole.w) : w;
  const ph = overlayImg ? Math.round(h * hole.h) : h;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, overlayImg ? 4 : 16);
  ctx.clip();

  if (bakedCanvas) {
    const zW = pw * zoomScale;
    const zH = ph * zoomScale;
    const zX = px - (zW - pw) / 2;
    const zY = py - (zH - ph) / 2;
    drawCover(ctx, bakedCanvas, bakedCanvas.width, bakedCanvas.height, zX, zY, zW, zH, false);
  } else {
    ctx.fillStyle = isDarkTheme ? '#262321' : '#ece7e3';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = isDarkTheme ? '#8b847e' : '#7c756f';
    ctx.font = '500 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackLabel || 'PHOTO', px + pw / 2, py + ph / 2);
  }
  ctx.restore();

  if (overlayImg) {
    ctx.drawImage(overlayImg, x, y, w, h);
  } else {
    ctx.save();
    ctx.strokeStyle = isDarkTheme ? 'rgba(255, 255, 255, 0.16)' : 'rgba(24, 22, 21, 0.1)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.stroke();
    ctx.restore();
  }

  if (caption?.text?.trim()) {
    drawPhotoCaption(ctx, caption, x, y, w, h, {
      isDarkTheme,
      fontSize: Math.max(20, Math.min(34, Math.round(w * 0.062))),
    });
  }
}

function drawPairSlide(
  ctx,
  {
    pair,
    assets,
    leftFilters,
    rightFilters,
    globalFilter,
    leftCaptions,
    rightCaptions,
    frameRatio,
    city1,
    city2,
    isDarkTheme,
    zoomProgress,
    offsetX = 0,
    offsetY = 0,
    alpha = 1,
    width = REEL_WIDTH,
    height = REEL_HEIGHT,
  }
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(offsetX, offsetY);

  const isWide = width > height;
  const zoomScale = 1 + 0.045 * zoomProgress;
  const cardX = isWide ? 84 : 64;
  const cardW = width - cardX * 2;
  const cardY = isWide ? 104 : 132;
  const cardH = height - (isWide ? 226 : 290);

  ctx.fillStyle = isDarkTheme ? '#1e1b19' : '#ffffff';
  ctx.shadowColor = 'rgba(24, 22, 21, 0.14)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  const pad = isWide ? 34 : 42;
  const innerX = cardX + pad;
  const innerW = cardW - pad * 2;
  const pairCaption = (pair.caption || '').trim();
  const captionSpace = pairCaption ? (isWide ? 72 : 84) : 16;
  const innerY = cardY + pad;
  const innerH = cardH - pad * 2 - captionSpace;

  const filterA =
    pair.photoA.role === 'left'
      ? leftFilters?.[pair.photoA.index] || globalFilter || 'bw'
      : rightFilters?.[pair.photoA.index] || globalFilter || 'bw';
  const filterB =
    pair.photoB.role === 'left'
      ? leftFilters?.[pair.photoB.index] || globalFilter || 'bw'
      : rightFilters?.[pair.photoB.index] || globalFilter || 'bw';

  const photoACanvas =
    assets.bakedMap.get(`${pair.photoA.role}:${pair.photoA.index}:${filterA}`) || null;
  const photoBCanvas =
    assets.bakedMap.get(`${pair.photoB.role}:${pair.photoB.index}:${filterB}`) || null;

  const captionA =
    pair.photoA.role === 'left'
      ? leftCaptions?.[pair.photoA.index]
      : rightCaptions?.[pair.photoA.index];
  const captionB =
    pair.photoB.role === 'left'
      ? leftCaptions?.[pair.photoB.index]
      : rightCaptions?.[pair.photoB.index];

  const hasOuterA =
    (captionA?.text || '').trim() &&
    (captionA.position === 'above' || captionA.position === 'below');
  const hasOuterB =
    (captionB?.text || '').trim() &&
    (captionB.position === 'above' || captionB.position === 'below');
  const outerPad = hasOuterA || hasOuterB ? 42 : 0;

  const frameMeta = getFrameRatioMeta(frameRatio);
  const slotRatio = assets.overlayImg
    ? assets.hole.natRatio || frameMeta.ratio * (assets.hole.h / assets.hole.w)
    : frameMeta.ratio;

  if (pair.layout === 'stacked') {
    const gapY = outerPad ? 54 : 24;
    const maxCellH = Math.floor((innerH - outerPad * 2 - gapY) / 2);
    const maxCellW = innerW;
    const cellW = Math.min(maxCellW, Math.round(maxCellH * slotRatio));
    const cellH = Math.round(cellW / slotRatio);
    const totalH = cellH * 2 + gapY;
    const startX = innerX + Math.floor((innerW - cellW) / 2);
    const topY = innerY + Math.floor((innerH - totalH) / 2);

    drawSlotBox(
      ctx,
      photoACanvas,
      assets.overlayImg,
      assets.hole,
      captionA,
      startX,
      topY,
      cellW,
      cellH,
      zoomScale,
      isDarkTheme,
      (city1 || 'YOU').toUpperCase()
    );
    drawSlotBox(
      ctx,
      photoBCanvas,
      assets.overlayImg,
      assets.hole,
      captionB,
      startX,
      topY + cellH + gapY,
      cellW,
      cellH,
      zoomScale,
      isDarkTheme,
      (city2 || 'THEM').toUpperCase()
    );
  } else {
    const gapX = isWide ? 36 : 28;
    const maxCellW = Math.floor((innerW - gapX) / 2);
    const maxCellH = Math.floor(innerH - outerPad * 2);
    const cellW = Math.min(maxCellW, Math.round(maxCellH * slotRatio));
    const cellH = Math.round(cellW / slotRatio);
    const totalPairW = cellW * 2 + gapX;
    const startX = innerX + Math.floor((innerW - totalPairW) / 2);
    const startY = innerY + Math.floor((innerH - cellH) / 2);

    drawSlotBox(
      ctx,
      photoACanvas,
      assets.overlayImg,
      assets.hole,
      captionA,
      startX,
      startY,
      cellW,
      cellH,
      zoomScale,
      isDarkTheme,
      (city1 || 'YOU').toUpperCase()
    );
    drawSlotBox(
      ctx,
      photoBCanvas,
      assets.overlayImg,
      assets.hole,
      captionB,
      startX + cellW + gapX,
      startY,
      cellW,
      cellH,
      zoomScale,
      isDarkTheme,
      (city2 || 'THEM').toUpperCase()
    );
  }

  if (pairCaption) {
    ctx.fillStyle = isDarkTheme ? '#f5f2f0' : '#181615';
    ctx.font = `italic 500 ${isWide ? 32 : 36}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const quoted = pairCaption.startsWith('“') ? pairCaption : `“${pairCaption}”`;
    const lines = wrapTextLines(ctx, quoted, innerW - 32, 2);
    const baseY = cardY + cardH - (lines.length === 2 ? 58 : 44);
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, baseY + idx * 36);
    });
  }

  ctx.restore();
}

export function renderReelFrameAtTime(
  ctx,
  {
    timeSec,
    timeline,
    directions,
    assets,
    leftFilters = [],
    rightFilters = [],
    globalFilter = 'bw',
    leftCaptions = [],
    rightCaptions = [],
    frameRatio = '4:5',
    city1 = 'YOU',
    city2 = 'THEM',
    stripTitle = 'OTHER HALF',
    showTitle = true,
    dateLabel = '',
    layoutId = 'strip4x2',
    width = REEL_WIDTH,
    height = REEL_HEIGHT,
  }
) {
  const isDarkTheme = layoutId === 'filmstrip' || layoutId === 'contact';
  const isWide = width > height;
  const { segments, totalDuration } = timeline;
  const clampedT = Math.max(0, Math.min(totalDuration - 0.0001, timeSec));

  ctx.fillStyle = isDarkTheme ? '#141211' : '#f6f2ed';
  ctx.fillRect(0, 0, width, height);

  // Subtle top editorial bar
  const headerY = isWide ? 58 : 74;
  const sideMargin = isWide ? 88 : 68;
  ctx.fillStyle = isDarkTheme ? '#a39c96' : '#7c756f';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText((city1 || 'YOU').toUpperCase(), sideMargin, headerY);
  ctx.textAlign = 'right';
  ctx.fillText((city2 || 'THEM').toUpperCase(), width - sideMargin, headerY);

  if (showTitle && (stripTitle || '').trim()) {
    ctx.fillStyle = isDarkTheme ? '#f5f2f0' : '#181615';
    ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(stripTitle.trim(), width / 2, headerY);
  }

  let segIdx = segments.findIndex((s) => clampedT >= s.start && clampedT < s.end);
  if (segIdx === -1) segIdx = segments.length - 1;
  const current = segments[segIdx];
  const localT = clampedT - current.start;
  const zoomProgress = Math.min(1, localT / Math.max(0.5, current.duration));

  const hasNext = segIdx < segments.length - 1;
  const transDur = hasNext ? Math.min(SLIDE_TRANSITION_SEC, current.duration * 0.45) : 0;
  const transStart = current.end - transDur;

  if (hasNext && clampedT >= transStart) {
    const rawP = (clampedT - transStart) / Math.max(0.001, transDur);
    const p = easeInOutCubic(Math.max(0, Math.min(1, rawP)));
    const dir = directions[segIdx] || 'L';

    let outX = 0;
    let outY = 0;
    let inX = 0;
    let inY = 0;

    if (dir === 'U') {
      outY = -height * p;
      inY = height * (1 - p);
    } else if (dir === 'D') {
      outY = height * p;
      inY = -height * (1 - p);
    } else if (dir === 'L') {
      outX = -width * p;
      inX = width * (1 - p);
    } else {
      outX = width * p;
      inX = -width * (1 - p);
    }

    drawPairSlide(ctx, {
      pair: current.pair,
      assets,
      leftFilters,
      rightFilters,
      globalFilter,
      leftCaptions,
      rightCaptions,
      frameRatio,
      city1,
      city2,
      isDarkTheme,
      zoomProgress,
      offsetX: outX,
      offsetY: outY,
      alpha: 1 - p * 0.15,
      width,
      height,
    });

    const nextSeg = segments[segIdx + 1];
    drawPairSlide(ctx, {
      pair: nextSeg.pair,
      assets,
      leftFilters,
      rightFilters,
      globalFilter,
      leftCaptions,
      rightCaptions,
      frameRatio,
      city1,
      city2,
      isDarkTheme,
      zoomProgress: 0,
      offsetX: inX,
      offsetY: inY,
      alpha: 0.85 + p * 0.15,
      width,
      height,
    });
  } else {
    drawPairSlide(ctx, {
      pair: current.pair,
      assets,
      leftFilters,
      rightFilters,
      globalFilter,
      leftCaptions,
      rightCaptions,
      frameRatio,
      city1,
      city2,
      isDarkTheme,
      zoomProgress,
      width,
      height,
    });
  }

  // Footer strip metadata & slide progress dots
  ctx.fillStyle = isDarkTheme ? '#a39c96' : '#7c756f';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${(city1 || 'YOU').toUpperCase()}  ↔  ${(city2 || 'THEM').toUpperCase()}${
      dateLabel ? `  ·  ${dateLabel}` : ''
    }`,
    width / 2,
    height - (isWide ? 74 : 94)
  );

  if (segments.length > 1) {
    const dotGap = 20;
    const totalDotsW = (segments.length - 1) * dotGap;
    const startDotX = width / 2 - totalDotsW / 2;
    for (let i = 0; i < segments.length; i++) {
      const active = i === segIdx;
      ctx.fillStyle = active
        ? isDarkTheme
          ? '#f5f2f0'
          : '#181615'
        : isDarkTheme
          ? 'rgba(255,255,255,0.22)'
          : 'rgba(24,22,21,0.2)';
      ctx.beginPath();
      ctx.arc(startDotX + i * dotGap, height - (isWide ? 38 : 52), active ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    activePairIndex: segIdx,
    activeDirection: hasNext ? directions[segIdx] || 'L' : null,
  };
}

export function pickSupportedVideoMimeType() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // Check next candidate
    }
  }
  return '';
}

export async function generateAndDownloadReel({
  couplePairs,
  reelRatio = '4:5',
  frameRatio = '4:5',
  directionMode = 'random',
  customPattern = 'UDRL',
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
  onProgress,
}) {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }

  const dims = resolveReelDimensions(reelRatio, frameRatio, couplePairs);

  const assets = await prepareReelAssets({
    leftPhotos,
    rightPhotos,
    leftFilters,
    rightFilters,
    globalFilter,
    frameTheme,
    couplePairs,
  });

  const timeline = computeReelTimeline(couplePairs);
  const directions = resolveTransitionDirections(
    timeline.segments.length,
    directionMode,
    customPattern
  );

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');

  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Canvas video capture is not supported in this browser.');
  }

  const mimeType = pickSupportedVideoMimeType();
  const stream = canvas.captureStream(REEL_FPS);
  const recorderOptions = mimeType
    ? { mimeType, videoBitsPerSecond: 6_000_000 }
    : { videoBitsPerSecond: 6_000_000 };

  const chunks = [];
  const recorder = new MediaRecorder(stream, recorderOptions);
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const stoppedPromise = new Promise((resolve, reject) => {
    recorder.onerror = (err) => reject(err?.error || new Error('Recording failed.'));
    recorder.onstop = () => resolve();
  });

  const commonParams = {
    timeline,
    directions,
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
  };

  renderReelFrameAtTime(ctx, { timeSec: 0, ...commonParams });
  recorder.start(200);
  onProgress?.(0.02);

  const totalMs = Math.max(1000, Math.round(timeline.totalDuration * 1000));
  const startWall = performance.now();

  await new Promise((resolve) => {
    const tick = () => {
      const elapsedMs = performance.now() - startWall;
      const elapsedSec = Math.min(timeline.totalDuration, elapsedMs / 1000);

      renderReelFrameAtTime(ctx, { timeSec: elapsedSec, ...commonParams });
      onProgress?.(Math.min(0.96, Math.max(0.02, elapsedMs / totalMs)));

      if (elapsedMs >= totalMs) {
        resolve();
        return;
      }
      setTimeout(tick, Math.round(1000 / REEL_FPS));
    };
    tick();
  });

  await new Promise((r) => setTimeout(r, 120));
  recorder.stop();
  await stoppedPromise;
  stream.getTracks().forEach((t) => t.stop());

  const finalType = recorder.mimeType || mimeType || 'video/webm';
  const isMp4 = finalType.toLowerCase().includes('mp4');
  const ext = isMp4 ? 'mp4' : 'webm';
  const filename = `other-half-reel-${dims.id.replace(':', 'x')}.${ext}`;
  const blob = new Blob(chunks, { type: finalType });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  onProgress?.(1);

  return { filename, mimeType: finalType, durationSec: timeline.totalDuration };
}
