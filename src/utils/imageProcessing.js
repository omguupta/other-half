// Canvas image capture, upload normalization, filters, layouts, frame & collage ratios, and high-res PNG export

const FRAME_W = 960;
const FRAME_H = 1280;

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

function drawCover(ctx, source, srcW, srcH, dx, dy, dW, dH, mirror = false) {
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

  return canvas.toDataURL('image/jpeg', 0.86);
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
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function compressForSupabase(dataUrl, options = {}) {
  const { width = 540, height = 720, quality = 0.74 } =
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

    if (dataUrl.length < 75000 && dataUrl.startsWith('data:image/jpeg')) {
      resolve(dataUrl);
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
      if (compressed && compressed.startsWith('data:image/') && compressed.length > 200) {
        resolve(compressed);
      } else {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function loadImage(src) {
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

function applyFilmGrade(ctx, x, y, w, h, filterId = 'bw') {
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

function wrapTextLines(ctx, text, maxWidth, maxLines = 3) {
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

export async function exportStripPng({
  leftPhotos,
  rightPhotos,
  leftFilters = ['bw', 'bw', 'bw', 'bw'],
  rightFilters = ['bw', 'bw', 'bw', 'bw'],
  globalFilter = 'bw',
  poseCount = 4,
  layoutId = 'strip4x2',
  frameRatio = '4:5',
  collageRatio = 'auto',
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

  const RATIO_DIMS = {
    '9:16': { w: 1440, h: 2560 },
    '4:5': { w: 1440, h: 1800 },
    '1:1': { w: 1600, h: 1600 },
    '2:3': { w: 1440, h: 2160 },
    '16:9': { w: 1920, h: 1080 },
  };

  const targetDims = isFixedCollage ? RATIO_DIMS[collageRatio] : null;
  const outW = targetDims ? targetDims.w : 1640;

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

  const availW = outW - marginX * 2;
  const colGap = layout === 'postcard' ? 48 : isTwin ? 56 : layout === 'square' ? 18 : 30;
  const rowGap = layout === 'contact' ? 44 : layout === 'square' ? 18 : 28;

  const useHorizontalGrid = isWideCollage && count >= 2 && layout !== 'cinema' && layout !== 'hero3';
  const cols = useHorizontalGrid ? (count === 4 ? 4 : count * 2) : 2;
  const rowsCount = useHorizontalGrid ? (count === 4 ? 2 : 1) : count;

  let availH = 0;
  if (targetDims) {
    availH = Math.max(320, targetDims.h - headerH - footerH);
  } else {
    const baseColW = Math.floor((availW - colGap) / 2);
    const baseCellH = Math.round(baseColW / frameMeta.ratio);
    if (count === 1 && layout === 'cinema') {
      const cRatio = Math.max(frameMeta.ratio, 1.15);
      availH = Math.round(availW / cRatio) * 2 + 36;
    } else if
