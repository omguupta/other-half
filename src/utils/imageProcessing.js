// Canvas image capture, upload normalization, filters, layouts, frame & collage ratios, frame themes, and high-res PNG export
import {
  DEFAULT_FRAME_HOLE,
  detectFrameHoleRect,
  getFrameOverlayUrl,
} from './frameThemes';

const FRAME_W = 640;
const FRAME_H = 800;

export const FILM_FILTERS = [
  { id: 'bw', label: 'B&W Film', shortLabel: 'B&W', cssClass: 'filter-bw' },
  { id: 'color', label: 'Original', shortLabel: 'ORIG', cssClass: 'filter-color' },
  { id: 'vintage', label: 'Vintage', shortLabel: 'VINT', cssClass: 'filter-vintage' },
  { id: 'kodak', label: 'Kodak Gold', shortLabel: 'GOLD', cssClass: 'filter-kodak' },
  { id: 'cool', label: 'Cool Film', shortLabel: 'COOL', cssClass: 'filter-cool' },
  { id: 'noir', label: 'Noir', shortLabel: 'NOIR', cssClass: 'filter-noir' },
];

export const FRAME_RATIOS = [
  { id: '4:5', label: '4:5', desc: 'Portrait', cssAspect: 'aspect-[4/5]', cssValue: '4 / 5', ratio: 4 / 5 },
  { id: '1:1', label: '1:1', desc: 'Square', cssAspect: 'aspect-square', cssValue: '1 / 1', ratio: 1 },
  { id: '3:4', label: '3:4', desc: 'Classic', cssAspect: 'aspect-[3/4]', cssValue: '3 / 4', ratio: 3 / 4 },
  { id: '9:16', label: '9:16', desc: 'Tall', cssAspect: 'aspect-[9/16]', cssValue: '9 / 16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', desc: 'Wide', cssAspect: 'aspect-video', cssValue: '16 / 9', ratio: 16 / 9 },
];

export const COLLAGE_RATIOS = [
  { id: 'auto', label: 'Auto', desc: 'Fit Strip', cssAspect: '', cssValue: '', ratio: null },
  { id: '9:16', label: '9:16', desc: 'Story / Reel', cssAspect: 'aspect-[9/16]', cssValue: '9 / 16', ratio: 9 / 16 },
  { id: '4:5', label: '4:5', desc: 'IG Post', cssAspect: 'aspect-[4/5]', cssValue: '4 / 5', ratio: 4 / 5 },
  { id: '1:1', label: '1:1', desc: 'Square', cssAspect: 'aspect-square', cssValue: '1 / 1', ratio: 1 },
  { id: '2:3', label: '2:3', desc: 'Print 4×6', cssAspect: 'aspect-[2/3]', cssValue: '2 / 3', ratio: 2 / 3 },
  { id: '16:9', label: '16:9', desc: 'Landscape', cssAspect: 'aspect-video', cssValue: '16 / 9', ratio: 16 / 9 },
];

export const LAYOUTS_BY_COUNT = {
  1: [
    { id: 'split', label: 'Side-by-Side', desc: 'Classic 2-frame diptych' },
    { id: 'cinema', label: 'Cinema Stack', desc: 'Over/under stacked frames' },
    { id: 'postcard', label: 'Gallery Mat', desc: 'Wide archival border' },
  ],
  2: [
    { id: 'booth2x2', label: 'Classic 2×2', desc: 'Balanced 2-row grid' },
    { id: 'square', label: 'Tight Grid', desc: 'Minimal gap grid' },
    { id: 'staggered', label: 'Staggered', desc: 'Offset editorial columns' },
  ],
  3: [
    { id: 'strip3x2', label: 'Classic 3×2', desc: 'Traditional 6-shot strip' },
    { id: 'filmstrip', label: '35mm Film', desc: 'Perforated dark negative' },
    { id: 'hero3', label: 'Hero + Duo', desc: 'Large top + 2 mini frames' },
  ],
  4: [
    { id: 'strip4x2', label: 'Classic 4×2', desc: 'Signature 8-shot strip' },
    { id: 'twin', label: 'Twin Strips', desc: 'Two split vertical strips' },
    { id: 'contact', label: 'Contact Sheet', desc: 'Darkroom proof sheet' },
  ],
};

export function getFrameRatioMeta(frameRatioId) {
  return FRAME_RATIOS.find((r) => r.id === frameRatioId) || FRAME_RATIOS[0];
}

export function getCollageRatioMeta(collageRatioId) {
  return COLLAGE_RATIOS.find((r) => r.id === collageRatioId) || COLLAGE_RATIOS[0];
}

export function getFilterCssClass(filterId) {
  return FILM_FILTERS.find((f) => f.id === filterId)?.cssClass || 'filter-bw';
}

export function getFilterShortLabel(filterId) {
  return FILM_FILTERS.find((f) => f.id === filterId)?.shortLabel || 'B&W';
}

export function getNextFilterId(currentId) {
  const idx = FILM_FILTERS.findIndex((f) => f.id === currentId);
  return FILM_FILTERS[(idx + 1) % FILM_FILTERS.length].id;
}

export function getDefaultLayoutForCount(count) {
  const list = LAYOUTS_BY_COUNT[count] || LAYOUTS_BY_COUNT[4];
  return list[0].id;
}

export const CAPTION_POSITIONS = [
  { id: 'above', label: 'Above' },
  { id: 'overlay-top', label: 'On Top' },
  { id: 'overlay-center', label: 'Center' },
  { id: 'overlay-bottom', label: 'On Bottom' },
  { id: 'below', label: 'Below' },
];

export function createDefaultCaptions() {
  return Array.from({ length: 4 }, () => ({ text: '', position: 'below' }));
}

export function drawCover(ctx, source, srcW, srcH, dx, dy, dW, dH, mirror = false) {
  const srcRatio = srcW / srcH;
  const dstRatio = dW / dH;

  let sx = 0;
  let sy = 0;
  let sW = srcW;
  let sH = srcH;

  if (srcRatio > dstRatio) {
    sW = srcH * dstRatio;
    sx = (srcW - sW) / 2;
  } else {
    sH = srcW / dstRatio;
    sy = (srcH - sH) / 2;
  }

  ctx.save();
  if (mirror) {
    ctx.translate(dx + dW, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, sW, sH, 0, 0, dW, dH);
  } else {
    ctx.drawImage(source, sx, sy, sW, sH, dx, dy, dW, dH);
  }
  ctx.restore();
}

export function captureVideoFrame(videoEl, { mirror = true } = {}) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
    throw new Error('Camera feed is not ready yet.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d');

  drawCover(
    ctx,
    videoEl,
    videoEl.videoWidth,
    videoEl.videoHeight,
    0,
    0,
    FRAME_W,
    FRAME_H,
    mirror
  );

  return canvas.toDataURL('image/jpeg', 0.82);
}

export function processUploadedImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = FRAME_W;
        canvas.height = FRAME_H;
        const ctx = canvas.getContext('2d');
        drawCover(
          ctx,
          img,
          img.naturalWidth,
          img.naturalHeight,
          0,
          0,
          FRAME_W,
          FRAME_H,
          false
        );
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const supabaseCompressionCache = new Map();

export function compressForSupabase(dataUrl, options = {}) {
  const { width = 540, height = 675, quality = 0.72 } =
    typeof options === 'object' && options !== null ? options : {};

  return new Promise((resolve) => {
    if (
      !dataUrl ||
      typeof dataUrl !== 'string' ||
      !dataUrl.startsWith('data:image/') ||
      dataUrl.length < 200
    ) {
      resolve(null);
      return;
    }

    if (dataUrl.length < 115000 && dataUrl.startsWith('data:image/jpeg')) {
      resolve(dataUrl);
      return;
    }

    const cacheKey = `${dataUrl.length}:${dataUrl.slice(-48)}`;
    if (supabaseCompressionCache.has(cacheKey)) {
      resolve(supabaseCompressionCache.get(cacheKey));
      return;
    }

    const img = new Image();
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        resolve(dataUrl);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      drawCover(ctx, img, img.naturalWidth, img.naturalHeight, 0, 0, width, height, false);
      const compressed = canvas.toDataURL('image/jpeg', quality);
      const result =
        compressed && compressed.startsWith('data:image/') && compressed.length > 200
          ? compressed
          : dataUrl;
      supabaseCompressionCache.set(cacheKey, result);
      resolve(result);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src || src === 'data:,') {
      reject(new Error('Empty image source'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export function applyFilmGrade(ctx, x, y, w, h, filterId = 'bw') {
  const imageData = ctx.getImageData(x, y, w, h);
  const d = imageData.data;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (filterId === 'bw') {
      let lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lum = ((lum / 255 - 0.5) * 1.32 + 0.52) * 255;
      const grain = (Math.random() - 0.5) * 8;
      const val = clamp255(lum + grain);
      r = g = b = val;
    } else if (filterId === 'noir') {
      let lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lum = ((lum / 255 - 0.5) * 1.62 + 0.47) * 255;
      const grain = (Math.random() - 0.5) * 10;
      const val = clamp255(lum + grain);
      r = g = b = val;
    } else if (filterId === 'vintage') {
      const grain = (Math.random() - 0.5) * 7;
      const sr = r * 0.89 + g * 0.18 + b * 0.05 + 10;
      const sg = r * 0.08 + g * 0.88 + b * 0.06 + 6;
      const sb = r * 0.04 + g * 0.12 + b * 0.76 + 2;
      r = clamp255((sr - 128) * 1.06 + 128 + grain);
      g = clamp255((sg - 128) * 1.05 + 128 + grain);
      b = clamp255((sb - 128) * 1.03 + 128 + grain);
    } else if (filterId === 'kodak') {
      const grain = (Math.random() - 0.5) * 6;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * 1.28 + 10;
      g = lum + (g - lum) * 1.24 + 4;
      b = lum + (b - lum) * 1.18 - 10;
      r = clamp255((r - 128) * 1.12 + 129 + grain);
      g = clamp255((g - 128) * 1.1 + 128 + grain);
      b = clamp255((b - 128) * 1.08 + 126 + grain);
    } else if (filterId === 'cool') {
      const grain = (Math.random() - 0.5) * 6;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * 0.84 - 5;
      g = lum + (g - lum) * 0.88 + 2;
      b = lum + (b - lum) * 0.94 + 11;
      r = clamp255((r - 128) * 1.1 + 128 + grain);
      g = clamp255((g - 128) * 1.1 + 128 + grain);
      b = clamp255((b - 128) * 1.1 + 128 + grain);
    } else {
      const grain = (Math.random() - 0.5) * 5;
      r = clamp255((r - 128) * 1.05 + 129 + grain);
      g = clamp255((g - 128) * 1.04 + 128 + grain);
      b = clamp255((b - 128) * 1.04 + 126 + grain);
    }

    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }

  ctx.putImageData(imageData, x, y);
}

export function wrapTextLines(ctx, text, maxWidth, maxLines = 3) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function drawPhotoCaption(
  ctx,
  caption,
  x,
  y,
  w,
  h,
  { isDarkTheme = false, fontSize = 24 } = {}
) {
  const text = (caption?.text || '').trim();
  if (!text) return;

  const pos = caption?.position || 'below';
  ctx.save();
  ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxLineW = Math.max(80, w - 28);
  const lines = wrapTextLines(ctx, text, maxLineW, 2);
  const lineH = Math.round(fontSize * 1.18);
  const totalTextH = lines.length * lineH;

  if (pos === 'above' || pos === 'below') {
    ctx.fillStyle = isDarkTheme ? '#e8e2dd' : '#2c2927';
    const baseY =
      pos === 'above'
        ? y - 14 - ((lines.length - 1) * lineH) / 2
        : y + h + 16 + ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, i) => {
      const ly = baseY + (i - (lines.length - 1) / 2) * lineH;
      ctx.fillText(line, x + w / 2, ly);
    });
    ctx.restore();
    return;
  }

  // Overlay inside photo with high-contrast frosted dark pill
  const widestLine = lines.reduce(
    (max, line) => Math.max(max, ctx.measureText(line).width),
    0
  );
  const padX = Math.round(fontSize * 0.7);
  const padY = Math.round(fontSize * 0.36);
  const pillW = Math.min(w - 20, widestLine + padX * 2);
  const pillH = totalTextH + padY * 2;
  const pillX = x + (w - pillW) / 2;

  let pillY;
  if (pos === 'overlay-top') {
    pillY = y + 14;
  } else if (pos === 'overlay-center') {
    pillY = y + (h - pillH) / 2;
  } else {
    pillY = y + h - pillH - 14;
  }

  ctx.fillStyle = 'rgba(24, 22, 21, 0.68)';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, Math.min(18, pillH / 2));
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  lines.forEach((line, i) => {
    const ly = pillY + padY + lineH * (i + 0.5);
    ctx.fillText(line, x + w / 2, ly);
  });
  ctx.restore();
}

export async function exportStripPng({
  leftPhotos,
  rightPhotos,
  leftFilters = ['bw', 'bw', 'bw', 'bw'],
  rightFilters = ['bw', 'bw', 'bw', 'bw'],
  leftCaptions = [],
  rightCaptions = [],
  globalFilter = 'bw',
  poseCount = 4,
  layoutId = 'strip4x2',
  frameRatio = '4:5',
  collageRatio = 'auto',
  frameTheme = 'none',
  showTitle = true,
  stripTitle = 'OTHER HALF',
  captionMode = 'single',
  leftNote = '',
  rightNote = '',
  city1,
  city2,
  songTitle,
  songLyric,
  dateLabel,
}) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const count = Math.max(1, Math.min(4, Number(poseCount) || 4));
  const layout = layoutId || getDefaultLayoutForCount(count);
  const frameMeta = getFrameRatioMeta(frameRatio);
  const isDarkTheme = layout === 'filmstrip' || layout === 'contact';
  const isTwin = layout === 'twin';
  const isFixedCollage = Boolean(collageRatio && collageRatio !== 'auto');
  const isWideCollage = collageRatio === '16:9';
  const cleanTitle = (stripTitle || '').trim();
  const hasTitle = Boolean(showTitle && cleanTitle);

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

  const effectiveRatio = overlayImg
    ? hole.natRatio || frameMeta.ratio * (hole.h / hole.w)
    : frameMeta.ratio;

  const RATIO_DIMS = {
    '9:16': { w: 1440, h: 2560 },
    '4:5': { w: 1440, h: 1800 },
    '1:1': { w: 1600, h: 1600 },
    '2:3': { w: 1440, h: 2160 },
    '16:9': { w: 1920, h: 1080 },
  };

  const targetDims = isFixedCollage ? RATIO_DIMS[collageRatio] : null;
  const outW = targetDims
    ? targetDims.w
    : overlayImg
      ? Math.round(1640 / Math.max(0.68, hole.w))
      : 1640;

  const marginX = layout === 'postcard' ? 128 : isTwin ? 84 : 88;
  const headerH = isWideCollage ? 96 : 118;
  const titleDrop = hasTitle ? 0 : isWideCollage ? 46 : 64;
  const baseFooterH = isWideCollage
    ? captionMode === 'dual'
      ? 250
      : 220
    : captionMode === 'dual'
      ? 390
      : 340;
  const footerH = Math.max(140, baseFooterH - titleDrop);

  const allActiveCaptions = [
    ...(leftCaptions || []).slice(0, count),
    ...(rightCaptions || []).slice(0, count),
  ];
  const hasOuterCaptions = allActiveCaptions.some(
    (c) => (c?.text || '').trim() && (c.position === 'above' || c.position === 'below')
  );

  const availW = outW - marginX * 2;
  const colGap = layout === 'postcard' ? 48 : isTwin ? 56 : layout === 'square' ? 18 : 30;
  const baseRowGap = layout === 'contact' ? 44 : layout === 'square' ? 18 : 28;
  const rowGap = hasOuterCaptions ? baseRowGap + 38 : baseRowGap;

  const useHorizontalGrid = isWideCollage && count >= 2 && layout !== 'cinema' && layout !== 'hero3';
  const cols = useHorizontalGrid ? (count === 4 ? 4 : count * 2) : 2;
  const rowsCount = useHorizontalGrid ? (count === 4 ? 2 : 1) : count;

  let availH = 0;
  if (targetDims) {
    availH = Math.max(320, targetDims.h - headerH - footerH);
  } else {
    const baseColW = Math.floor((availW - colGap) / 2);
    const baseCellH = Math.round(baseColW / effectiveRatio);
    const outerPad = hasOuterCaptions ? 46 : 0;
    if (count === 1 && layout === 'cinema') {
      const cRatio = overlayImg ? effectiveRatio : Math.max(frameMeta.ratio, 1.15);
      availH = Math.round(availW / cRatio) * 2 + 36 + outerPad;
    } else if (count === 2 && layout === 'staggered') {
      availH = Math.round(baseCellH * 0.22) + baseCellH * 2 + rowGap + outerPad;
    } else if (count === 3 && layout === 'hero3') {
      const subW = Math.floor((baseColW - 20) / 2);
      availH = baseCellH + 24 + Math.round(subW / effectiveRatio) + outerPad;
    } else {
      const contactExtra = layout === 'contact' ? 26 * count : 0;
      availH = baseCellH * count + rowGap * (count - 1) + contactExtra + outerPad;
    }
  }

  const outH = targetDims ? targetDims.h : headerH + availH + footerH;
  const frames = [];

  if (count === 1 && layout === 'cinema') {
    const stackGap = 32;
    const cRatio = overlayImg ? effectiveRatio : Math.max(frameMeta.ratio, 1.15);
    const maxH = Math.floor((availH - stackGap) / 2);
    const maxW = availW;
    const cellW = Math.min(maxW, Math.round(maxH * cRatio));
    const cellH = Math.round(cellW / cRatio);
    const totalGridH = cellH * 2 + stackGap;
    const startX = marginX + Math.floor((availW - cellW) / 2);
    const startY = headerH + Math.floor((availH - totalGridH) / 2);
    frames.push({
      role: 'left',
      idx: 0,
      x: startX,
      y: startY,
      w: cellW,
      h: cellH,
      label: (city1 || 'PERSON 1').toUpperCase(),
    });
    frames.push({
      role: 'right',
      idx: 0,
      x: startX,
      y: startY + cellH + stackGap,
      w: cellW,
      h: cellH,
      label: (city2 || 'PERSON 2').toUpperCase(),
    });
  } else if (useHorizontalGrid) {
    const gapX = 24;
    const gapY = 22;
    const maxCellW = Math.floor((availW - gapX * (cols - 1)) / cols);
    const maxCellH = Math.floor((availH - gapY * (rowsCount - 1)) / rowsCount);
    const cellW = Math.min(maxCellW, Math.round(maxCellH * effectiveRatio));
    const cellH = Math.round(cellW / effectiveRatio);
    const totalW = cellW * cols + gapX * (cols - 1);
    const totalH = cellH * rowsCount + gapY * (rowsCount - 1);
    const startX = marginX + Math.floor((availW - totalW) / 2);
    const startY = headerH + Math.floor((availH - totalH) / 2);

    if (count === 4) {
      for (let idx = 0; idx < 4; idx++) {
        const r = Math.floor(idx / 2);
        const cOffset = idx % 2;
        frames.push({
          role: 'left',
          idx,
          x: startX + cOffset * (cellW + gapX),
          y: startY + r * (cellH + gapY),
          w: cellW,
          h: cellH,
        });
        frames.push({
          role: 'right',
          idx,
          x: startX + (2 + cOffset) * (cellW + gapX),
          y: startY + r * (cellH + gapY),
          w: cellW,
          h: cellH,
        });
      }
    } else {
      for (let idx = 0; idx < count; idx++) {
        frames.push({
          role: 'left',
          idx,
          x: startX + idx * (cellW + gapX),
          y: startY,
          w: cellW,
          h: cellH,
        });
        frames.push({
          role: 'right',
          idx,
          x: startX + (count + idx) * (cellW + gapX),
          y: startY,
          w: cellW,
          h: cellH,
        });
      }
    }
  } else if (count === 2 && layout === 'staggered') {
    const maxCellW = Math.floor((availW - colGap) / 2);
    const maxCellH = Math.floor((availH - rowGap) / 2.22);
    const cellW = Math.min(maxCellW, Math.round(maxCellH * effectiveRatio));
    const cellH = Math.round(cellW / effectiveRatio);
    const offset = Math.round(cellH * 0.2);
    const totalW = cellW * 2 + colGap;
    const totalH = offset + cellH * 2 + rowGap;
    const startX = marginX + Math.floor((availW - totalW) / 2);
    const startY = headerH + Math.floor((availH - totalH) / 2);

    for (let r = 0; r < 2; r++) {
      frames.push({
        role: 'left',
        idx: r,
        x: startX,
        y: startY + r * (cellH + rowGap),
        w: cellW,
        h: cellH,
      });
      frames.push({
        role: 'right',
        idx: r,
        x: startX + cellW + colGap,
        y: startY + offset + r * (cellH + rowGap),
        w: cellW,
        h: cellH,
      });
    }
  } else if (count === 3 && layout === 'hero3') {
    const subGap = 18;
    const innerGap = 20;
    const maxColW = Math.floor((availW - colGap) / 2);
    const maxColH = availH - innerGap;
    const colWFromH = Math.floor(
      (maxColH + subGap / (2 * effectiveRatio)) * ((2 * effectiveRatio) / 3)
    );
    const colW = Math.min(maxColW, colWFromH);
    const heroH = Math.round(colW / effectiveRatio);
    const subW = Math.floor((colW - subGap) / 2);
    const subH = Math.round(subW / effectiveRatio);
    const totalW = colW * 2 + colGap;
    const totalH = heroH + innerGap + subH;
    const startX = marginX + Math.floor((availW - totalW) / 2);
    const startY = headerH + Math.floor((availH - totalH) / 2);

    frames.push({ role: 'left', idx: 0, x: startX, y: startY, w: colW, h: heroH });
    frames.push({ role: 'right', idx: 0, x: startX + colW + colGap, y: startY, w: colW, h: heroH });
    const subY = startY + heroH + innerGap;
    frames.push({ role: 'left', idx: 1, x: startX, y: subY, w: subW, h: subH });
    frames.push({ role: 'left', idx: 2, x: startX + subW + subGap, y: subY, w: subW, h: subH });
    frames.push({ role: 'right', idx: 1, x: startX + colW + colGap, y: subY, w: subW, h: subH });
    frames.push({
      role: 'right',
      idx: 2,
      x: startX + colW + colGap + subW + subGap,
      y: subY,
      w: subW,
      h: subH,
    });
  } else {
    const contactExtra = layout === 'contact' ? 24 : 0;
    const maxCellW = Math.floor((availW - colGap) / 2);
    const maxCellH = Math.floor((availH - rowGap * (count - 1) - contactExtra * count) / count);
    const cellW = Math.min(maxCellW, Math.round(maxCellH * effectiveRatio));
    const cellH = Math.round(cellW / effectiveRatio);
    const totalW = cellW * 2 + colGap;
    const totalH = cellH * count + rowGap * (count - 1) + contactExtra * count;
    const startX = marginX + Math.floor((availW - totalW) / 2);
    const startY = headerH + Math.floor((availH - totalH) / 2);

    for (let r = 0; r < count; r++) {
      const y = startY + contactExtra + r * (cellH + rowGap + contactExtra);
      frames.push({
        role: 'left',
        idx: r,
        x: startX,
        y,
        w: cellW,
        h: cellH,
        label: layout === 'contact' ? `0${r + 1}A` : undefined,
      });
      frames.push({
        role: 'right',
        idx: r,
        x: startX + cellW + colGap,
        y,
        w: cellW,
        h: cellH,
        label: layout === 'contact' ? `0${r + 1}B` : undefined,
      });
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  const paperBg = isDarkTheme
    ? layout === 'filmstrip'
      ? '#171514'
      : '#141312'
    : isTwin
      ? '#ece7e2'
      : '#ffffff';

  ctx.fillStyle = paperBg;
  ctx.fillRect(0, 0, outW, outH);

  if (isTwin && frames.length >= 2) {
    const leftFrames = frames.filter((f) => f.role === 'left');
    const rightFrames = frames.filter((f) => f.role === 'right');
    const pad = 20;
    const lMinX = Math.min(...leftFrames.map((f) => f.x)) - pad;
    const lMaxX = Math.max(...leftFrames.map((f) => f.x + f.w)) + pad;
    const rMinX = Math.min(...rightFrames.map((f) => f.x)) - pad;
    const rMaxX = Math.max(...rightFrames.map((f) => f.x + f.w)) + pad;
    const topY = Math.min(...frames.map((f) => f.y)) - pad;
    const botY = Math.max(...frames.map((f) => f.y + f.h)) + pad;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lMinX, topY, lMaxX - lMinX, botY - topY);
    ctx.fillRect(rMinX, topY, rMaxX - rMinX, botY - topY);

    ctx.save();
    ctx.strokeStyle = '#b8b0a8';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(outW / 2, topY);
    ctx.lineTo(outW / 2, botY);
    ctx.stroke();
    ctx.restore();
  } else if (!isDarkTheme) {
    ctx.strokeStyle = '#e8e3df';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, outW - 4, outH - 4);
  }

  if (layout === 'filmstrip') {
    ctx.fillStyle = '#f5f2f0';
    for (let sy = 36; sy < outH - 36; sy += 72) {
      ctx.beginPath();
      ctx.roundRect(22, sy, 20, 32, 5);
      ctx.roundRect(outW - 42, sy, 20, 32, 5);
      ctx.fill();
    }
  }

  const c1 = (city1 || 'CITY 01').trim().toUpperCase();
  const c2 = (city2 || 'CITY 02').trim().toUpperCase();
  ctx.fillStyle = isDarkTheme ? '#a39c96' : '#7e7771';
  ctx.font = '500 21px "IBM Plex Mono", monospace';
  const headerY = isWideCollage ? 62 : 82;
  ctx.textAlign = 'left';
  ctx.fillText(c1, marginX, headerY);
  ctx.textAlign = 'right';
  ctx.fillText(c2, outW - marginX, headerY);

  for (const frame of frames) {
    const photoSrc = frame.role === 'left' ? leftPhotos[frame.idx] : rightPhotos[frame.idx];
    const filterId =
      frame.role === 'left'
        ? leftFilters?.[frame.idx] || globalFilter || 'bw'
        : rightFilters?.[frame.idx] || globalFilter || 'bw';

    if (frame.label) {
      ctx.fillStyle = isDarkTheme ? '#9a938d' : '#7c756f';
      ctx.font = '500 17px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(frame.label, frame.x, frame.y - 8);
    }

    const px = overlayImg ? Math.round(frame.x + frame.w * hole.x) : frame.x;
    const py = overlayImg ? Math.round(frame.y + frame.h * hole.y) : frame.y;
    const pw = overlayImg ? Math.round(frame.w * hole.w) : frame.w;
    const ph = overlayImg ? Math.round(frame.h * hole.h) : frame.h;

    if (photoSrc) {
      try {
        const img = await loadImage(photoSrc);
        drawCover(ctx, img, img.naturalWidth, img.naturalHeight, px, py, pw, ph, false);
        applyFilmGrade(ctx, px, py, pw, ph, filterId);
      } catch {
        ctx.fillStyle = isDarkTheme ? '#262321' : '#ece7e3';
        ctx.fillRect(px, py, pw, ph);
      }
    } else {
      ctx.fillStyle = isDarkTheme ? '#221f1d' : '#f3efec';
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = isDarkTheme ? '#7c756f' : '#9a938d';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`POSE 0${frame.idx + 1}`, px + pw / 2, py + ph / 2);
    }

    if (overlayImg) {
      ctx.drawImage(overlayImg, frame.x, frame.y, frame.w, frame.h);
    } else {
      ctx.strokeStyle = isDarkTheme ? 'rgba(255, 255, 255, 0.14)' : 'rgba(23, 21, 20, 0.08)';
      ctx.lineWidth = 2;
      ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
    }

    const slotCaption =
      frame.role === 'left' ? leftCaptions?.[frame.idx] : rightCaptions?.[frame.idx];
    if (slotCaption?.text?.trim()) {
      drawPhotoCaption(ctx, slotCaption, frame.x, frame.y, frame.w, frame.h, {
        isDarkTheme,
        fontSize: Math.max(20, Math.round(frame.w * 0.044)),
      });
    }
  }

  const ruleY = outH - footerH + 14;
  ctx.strokeStyle = isDarkTheme ? 'rgba(255,255,255,0.14)' : '#e6e0db';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, ruleY);
  ctx.lineTo(outW - marginX, ruleY);
  ctx.stroke();

  let cursorY = ruleY + (isWideCollage ? 34 : 42);
  ctx.textAlign = 'center';

  if (hasTitle) {
    ctx.fillStyle = isDarkTheme ? '#f5f2f0' : '#171514';
    ctx.font = `500 ${isWideCollage ? 46 : 60}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(cleanTitle, outW / 2, cursorY + (isWideCollage ? 16 : 26));
    cursorY += isWideCollage ? 52 : 78;
  } else {
    cursorY += isWideCollage ? 10 : 16;
  }

  ctx.fillStyle = isDarkTheme ? '#a69f99' : '#6f6964';
  ctx.font = `500 ${isWideCollage ? 18 : 22}px "IBM Plex Mono", monospace`;
  const poseWord = count === 1 ? '1 POSE' : `${count} POSES`;
  ctx.fillText(
    `${poseWord}  ·  ${c1}  ↔  ${c2}  ·  ${dateLabel || ''}`,
    outW / 2,
    cursorY
  );

  if (captionMode === 'dual') {
    const halfMaxW = availW / 2 - 48;
    const leftCenterX = marginX + availW * 0.25;
    const rightCenterX = marginX + availW * 0.75;
    const notesTopY = cursorY + (isWideCollage ? 24 : 30);

    ctx.strokeStyle = isDarkTheme ? 'rgba(255,255,255,0.14)' : '#e6e0db';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(outW / 2, notesTopY - 8);
    ctx.lineTo(outW / 2, notesTopY + (isWideCollage ? 80 : 124));
    ctx.stroke();

    ctx.fillStyle = isDarkTheme ? '#e8e2dd' : '#2c2927';
    ctx.font = `italic 400 ${isWideCollage ? 27 : 32}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';

    const cleanL = (leftNote || '').trim();
    const cleanR = (rightNote || '').trim();
    const maxNoteLines = isWideCollage ? 2 : 3;
    const lineStep = isWideCollage ? 30 : 38;

    if (cleanL) {
      const qL = cleanL.startsWith('“') ? cleanL : `“${cleanL}”`;
      const linesL = wrapTextLines(ctx, qL, halfMaxW, maxNoteLines);
      linesL.forEach((line, idx) => {
        ctx.fillText(line, leftCenterX, notesTopY + 18 + idx * lineStep);
      });
    }

    if (cleanR) {
      const qR = cleanR.startsWith('“') ? cleanR : `“${cleanR}”`;
      const linesR = wrapTextLines(ctx, qR, halfMaxW, maxNoteLines);
      linesR.forEach((line, idx) => {
        ctx.fillText(line, rightCenterX, notesTopY + 18 + idx * lineStep);
      });
    }

    ctx.fillStyle = isDarkTheme ? '#9a938d' : '#8b847e';
    ctx.font = `500 ${isWideCollage ? 15 : 18}px "IBM Plex Mono", monospace`;
    const attrY = notesTopY + (isWideCollage ? 88 : 142);
    ctx.fillText(`— ${c1}`, leftCenterX, attrY);
    ctx.fillText(`— ${c2}`, rightCenterX, attrY);
  } else {
    const lyricText = (songLyric || '').trim();
    const lyricY = cursorY + (isWideCollage ? 42 : 60);
    if (lyricText) {
      ctx.fillStyle = isDarkTheme ? '#e8e2dd' : '#2c2927';
      ctx.font = `italic 400 ${isWideCollage ? 28 : 34}px "Cormorant Garamond", Georgia, serif`;
      const quoted = lyricText.startsWith('“') ? lyricText : `“${lyricText}”`;
      const maxLineW = outW - marginX * 2 - 80;
      const lines = wrapTextLines(ctx, quoted, maxLineW, isWideCollage ? 1 : 2);
      if (lines.length === 1) {
        ctx.fillText(lines[0], outW / 2, lyricY);
      } else {
        ctx.fillText(lines[0], outW / 2, lyricY - 10);
        ctx.fillText(lines[1], outW / 2, lyricY + 30);
      }
    }

    if (songTitle && songTitle.trim()) {
      ctx.fillStyle = isDarkTheme ? '#9a938d' : '#8b847e';
      ctx.font = `400 ${isWideCollage ? 16 : 19}px "IBM Plex Mono", monospace`;
      ctx.fillText(
        `♪  ${songTitle.trim().toUpperCase()}`,
        outW / 2,
        cursorY + (isWideCollage ? 80 : 138)
      );
    }
  }

  return canvas.toDataURL('image/png');
}
