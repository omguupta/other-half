// Canvas image capture, upload normalization, filters, layouts, aspect ratios, and high-res PNG export

const FRAME_W = 960;
const FRAME_H = 1280; // High-res 3:4 sensor frame so tall (9:16) and wide crops stay sharp

export const FILM_FILTERS = [
  { id: 'bw', label: 'B&W Film', shortLabel: 'B&W', cssClass: 'filter-bw' },
  { id: 'color', label: 'Original', shortLabel: 'ORIG', cssClass: 'filter-color' },
  { id: 'vintage', label: 'Vintage', shortLabel: 'VINT', cssClass: 'filter-vintage' },
  { id: 'kodak', label: 'Kodak Gold', shortLabel: 'GOLD', cssClass: 'filter-kodak' },
  { id: 'cool', label: 'Cool Film', shortLabel: 'COOL', cssClass: 'filter-cool' },
  { id: 'noir', label: 'Noir', shortLabel: 'NOIR', cssClass: 'filter-noir' },
];

export const ASPECT_RATIOS = [
  { id: 'auto', label: 'Auto Strip', desc: 'Classic', cssAspect: '' },
  { id: '9:16', label: '9:16', desc: 'Story / Reel', cssAspect: 'aspect-[9/16]' },
  { id: '4:5', label: '4:5', desc: 'IG Portrait', cssAspect: 'aspect-[4/5]' },
  { id: '1:1', label: '1:1', desc: 'Square', cssAspect: 'aspect-square' },
  { id: '2:3', label: '2:3', desc: 'Print 4×6', cssAspect: 'aspect-[2/3]' },
  { id: '16:9', label: '16:9', desc: 'Wide', cssAspect: 'aspect-video' },
];

export const LAYOUTS_BY_COUNT = {
  1: [
    { id: 'split', label: 'Side-by-Side', desc: 'Classic 2-frame diptych' },
    { id: 'cinema', label: 'Cinema Stack', desc: 'Wide over/under frames' },
    { id: 'postcard', label: 'Gallery Mat', desc: 'Wide archival border' },
  ],
  2: [
    { id: 'booth2x2', label: 'Classic 2×2', desc: '2-row balanced grid' },
    { id: 'square', label: 'Square Grid', desc: 'Medium-format frames' },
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

/**
 * Renders the photobooth strip at the exact chosen aspect ratio,
 * scaling the photo frames themselves to fill the entire canvas cleanly.
 */
export async function exportStripPng({
  leftPhotos,
  rightPhotos,
  leftFilters = ['bw', 'bw', 'bw', 'bw'],
  rightFilters = ['bw', 'bw', 'bw', 'bw'],
  globalFilter = 'bw',
  poseCount = 4,
  layoutId = 'strip4x2',
  aspectRatio = 'auto',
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
  const isDarkTheme = layout === 'filmstrip' || layout === 'contact';
  const isTwin = layout === 'twin';
  const isFixedRatio = Boolean(aspectRatio && aspectRatio !== 'auto');
  const isWide = aspectRatio === '16:9';

  const RATIO_DIMS = {
    '9:16': { w: 1440, h: 2560 },
    '4:5': { w: 1440, h: 1800 },
    '1:1': { w: 1600, h: 1600 },
    '2:3': { w: 1440, h: 2160 },
    '16:9': { w: 1920, h: 1080 },
  };

  const targetDims = isFixedRatio ? RATIO_DIMS[aspectRatio] : null;
  const stripW = targetDims ? targetDims.w : 1640;

  const marginX =
    layout === 'postcard'
      ? isFixedRatio
        ? 112
        : 136
      : isTwin
        ? 84
        : isFixedRatio
          ? 76
          : 96;

  const marginTop = isWide ? 96 : 124;
  const footerH = isWide
    ? captionMode === 'dual'
      ? 265
      : 235
    : captionMode === 'dual'
      ? 400
      : 350;

  const contentW = stripW - marginX * 2;
  const colGap = layout === 'postcard' ? 48 : isTwin ? 58 : 30;
  const rowGap = layout === 'contact' ? (isWide ? 34 : 46) : isWide ? 22 : 30;
  const colW = Math.floor((contentW - colGap) / 2);

  // Compute gridH: either exact remaining height of the chosen aspect ratio, or natural 4:5 height
  let gridH = 0;
  if (targetDims) {
    gridH = Math.max(360, targetDims.h - marginTop - footerH);
  } else {
    const defaultCellH = Math.round(colW * 1.25);
    if (count === 1 && layout === 'cinema') {
      gridH = Math.round(contentW * 0.58) * 2 + 40;
    } else if (count === 2 && layout === 'square') {
      gridH = colW * 2 + rowGap;
    } else if (count === 2 && layout === 'staggered') {
      gridH = 100 + defaultCellH * 2 + rowGap;
    } else if (count === 3 && layout === 'hero3') {
      const subW = Math.floor((colW - 20) / 2);
      gridH = defaultCellH + 24 + Math.round(subW * 1.05);
    } else {
      gridH = defaultCellH * count + rowGap * (count - 1);
    }
  }

  const stripH = targetDims ? targetDims.h : marginTop + gridH + footerH;

  // Build frame rectangles so photos fill 100% of gridH
  const frames = [];

  if (count === 1 && layout === 'cinema') {
    const stackGap = isWide ? 24 : 36;
    const cellW = contentW;
    const cellH = Math.floor((gridH - stackGap) / 2);
    frames.push({
      role: 'left',
      idx: 0,
      x: marginX,
      y: marginTop,
      w: cellW,
      h: cellH,
      label: (city1 || 'PERSON 1').toUpperCase(),
    });
    frames.push({
      role: 'right',
      idx: 0,
      x: marginX,
      y: marginTop + cellH + stackGap,
      w: cellW,
      h: cellH,
      label: (city2 || 'PERSON 2').toUpperCase(),
    });
  } else if (count === 2 && layout === 'staggered') {
    const offset = isWide ? 44 : 96;
    const cellH = Math.floor((gridH - offset - rowGap) / 2);
    for (let r = 0; r < 2; r++) {
      frames.push({
        role: 'left',
        idx: r,
        x: marginX,
        y: marginTop + r * (cellH + rowGap),
        w: colW,
        h: cellH,
      });
      frames.push({
        role: 'right',
        idx: r,
        x: marginX + colW + colGap,
        y: marginTop + offset + r * (cellH + rowGap),
        w: colW,
        h: cellH,
      });
    }
  } else if (count === 3 && layout === 'hero3') {
    const subGap = 20;
    const subW = Math.floor((colW - subGap) / 2);
    const innerGap = isWide ? 18 : 24;
    const availH = gridH - innerGap;
    const heroH = Math.floor(availH * 0.58);
    const subH = availH - heroH;
    frames.push({ role: 'left', idx: 0, x: marginX, y: marginTop, w: colW, h: heroH });
    frames.push({ role: 'right', idx: 0, x: marginX + colW + colGap, y: marginTop, w: colW, h: heroH });
    const subY = marginTop + heroH + innerGap;
    frames.push({ role: 'left', idx: 1, x: marginX, y: subY, w: subW, h: subH });
    frames.push({ role: 'left', idx: 2, x: marginX + subW + subGap, y: subY, w: subW, h: subH });
    frames.push({ role: 'right', idx: 1, x: marginX + colW + colGap, y: subY, w: subW, h: subH });
    frames.push({
      role: 'right',
      idx: 2,
      x: marginX + colW + colGap + subW + subGap,
      y: subY,
      w: subW,
      h: subH,
    });
  } else {
    const contactTopOffset = layout === 'contact' ? 24 : 0;
    const cellH = Math.floor((gridH - rowGap * (count - 1) - contactTopOffset * count) / count);
    for (let r = 0; r < count; r++) {
      const y = marginTop + contactTopOffset + r * (cellH + rowGap + contactTopOffset);
      frames.push({
        role: 'left',
        idx: r,
        x: marginX,
        y,
        w: colW,
        h: cellH,
        label: layout === 'contact' ? `0${r + 1}A` : undefined,
      });
      frames.push({
        role: 'right',
        idx: r,
        x: marginX + colW + colGap,
        y,
        w: colW,
        h: cellH,
        label: layout === 'contact' ? `0${r + 1}B` : undefined,
      });
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = stripW;
  canvas.height = stripH;
  const ctx = canvas.getContext('2d');

  // Strip paper background (full bleed)
  if (isDarkTheme) {
    ctx.fillStyle = layout === 'filmstrip' ? '#171514' : '#141312';
    ctx.fillRect(0, 0, stripW, stripH);
  } else if (isTwin) {
    ctx.fillStyle = '#ece7e2';
    ctx.fillRect(0, 0, stripW, stripH);
    const pad = 24;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(marginX - pad, 36, colW + pad * 2, marginTop - 36 + gridH + 26);
    ctx.fillRect(marginX + colW + colGap - pad, 36, colW + pad * 2, marginTop - 36 + gridH + 26);
    ctx.save();
    ctx.strokeStyle = '#b8b0a8';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(stripW / 2, 36);
    ctx.lineTo(stripW / 2, marginTop + gridH + 26);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(marginX - pad, marginTop + gridH + 42, contentW + pad * 2, footerH - 68);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, stripW, stripH);
    ctx.strokeStyle = '#e8e3df';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, stripW - 4, stripH - 4);
  }

  // 35mm filmstrip sprocket holes
  if (layout === 'filmstrip') {
    ctx.fillStyle = '#f5f2f0';
    for (let sy = 38; sy < stripH - 38; sy += 74) {
      ctx.beginPath();
      ctx.roundRect(24, sy, 22, 34, 5);
      ctx.roundRect(stripW - 46, sy, 22, 34, 5);
      ctx.fill();
    }
  }

  // Top City 1 / City 2 micro-header
  const c1 = (city1 || 'CITY 01').trim().toUpperCase();
  const c2 = (city2 || 'CITY 02').trim().toUpperCase();
  ctx.fillStyle = isDarkTheme ? '#a39c96' : '#7e7771';
  ctx.font = '500 21px "IBM Plex Mono", monospace';
  const headerY = isWide ? 64 : 88;
  ctx.textAlign = 'left';
  ctx.fillText(c1, marginX, headerY);
  ctx.textAlign = 'right';
  ctx.fillText(c2, stripW - marginX, headerY);

  // Render every photo frame full-bleed into its calculated dimensions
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

    if (photoSrc) {
      try {
        const img = await loadImage(photoSrc);
        drawCover(ctx, img, img.naturalWidth, img.naturalHeight, frame.x, frame.y, frame.w, frame.h, false);
        applyFilmGrade(ctx, frame.x, frame.y, frame.w, frame.h, filterId);
      } catch {
        ctx.fillStyle = isDarkTheme ? '#262321' : '#ece7e3';
        ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
      }
    } else {
      ctx.fillStyle = isDarkTheme ? '#221f1d' : '#f3efec';
      ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
      ctx.fillStyle = isDarkTheme ? '#7c756f' : '#9a938d';
      ctx.font = '500 22px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`POSE 0${frame.idx + 1}`, frame.x + frame.w / 2, frame.y + frame.h / 2);
    }

    ctx.strokeStyle = isDarkTheme ? 'rgba(255, 255, 255, 0.14)' : 'rgba(23, 21, 20, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
  }

  // Editorial footer
  const ruleY = marginTop + gridH + (isWide ? 22 : 30);
  if (!isTwin) {
    ctx.strokeStyle = isDarkTheme ? 'rgba(255,255,255,0.14)' : '#e6e0db';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, ruleY);
    ctx.lineTo(stripW - marginX, ruleY);
    ctx.stroke();
  }

  const footerStartY = ruleY + (isWide ? 36 : 44);
  ctx.fillStyle = isDarkTheme ? '#f5f2f0' : '#171514';
  ctx.textAlign = 'center';
  ctx.font = `500 ${isWide ? 48 : 62}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText('OTHER HALF', stripW / 2, footerStartY + (isWide ? 16 : 26));

  ctx.fillStyle = isDarkTheme ? '#a69f99' : '#6f6964';
  ctx.font = `500 ${isWide ? 19 : 22}px "IBM Plex Mono", monospace`;
  const poseWord = count === 1 ? '1 POSE' : `${count} POSES`;
  ctx.fillText(
    `${poseWord}  ·  ${c1}  ↔  ${c2}  ·  ${dateLabel || ''}`,
    stripW / 2,
    footerStartY + (isWide ? 56 : 80)
  );

  if (captionMode === 'dual') {
    const halfMaxW = colW - 36;
    const leftCenterX = marginX + colW / 2;
    const rightCenterX = marginX + colW + colGap + colW / 2;
    const notesTopY = footerStartY + (isWide ? 82 : 112);

    ctx.strokeStyle = isDarkTheme ? 'rgba(255,255,255,0.14)' : '#e6e0db';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(stripW / 2, notesTopY - 10);
    ctx.lineTo(stripW / 2, notesTopY + (isWide ? 86 : 128));
    ctx.stroke();

    ctx.fillStyle = isDarkTheme ? '#e8e2dd' : '#2c2927';
    ctx.font = `italic 400 ${isWide ? 28 : 32}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';

    const cleanL = (leftNote || '').trim();
    const cleanR = (rightNote || '').trim();
    const maxNoteLines = isWide ? 2 : 3;
    const lineStep = isWide ? 32 : 38;

    if (cleanL) {
      const qL = cleanL.startsWith('“') ? cleanL : `“${cleanL}”`;
      const linesL = wrapTextLines(ctx, qL, halfMaxW, maxNoteLines);
      linesL.forEach((line, idx) => {
        ctx.fillText(line, leftCenterX, notesTopY + 20 + idx * lineStep);
      });
    }

    if (cleanR) {
      const qR = cleanR.startsWith('“') ? cleanR : `“${cleanR}”`;
      const linesR = wrapTextLines(ctx, qR, halfMaxW, maxNoteLines);
      linesR.forEach((line, idx) => {
        ctx.fillText(line, rightCenterX, notesTopY + 20 + idx * lineStep);
      });
    }

    ctx.fillStyle = isDarkTheme ? '#9a938d' : '#8b847e';
    ctx.font = `500 ${isWide ? 16 : 18}px "IBM Plex Mono", monospace`;
    const attrY = notesTopY + (isWide ? 94 : 144);
    ctx.fillText(`— ${c1}`, leftCenterX, attrY);
    ctx.fillText(`— ${c2}`, rightCenterX, attrY);
  } else {
    const lyricText = (songLyric || '').trim();
    const lyricY = footerStartY + (isWide ? 102 : 144);
    if (lyricText) {
      ctx.fillStyle = isDarkTheme ? '#e8e2dd' : '#2c2927';
      ctx.font = `italic 400 ${isWide ? 30 : 35}px "Cormorant Garamond", Georgia, serif`;
      const quoted = lyricText.startsWith('“') ? lyricText : `“${lyricText}”`;
      const maxLineW = stripW - marginX * 2 - 80;
      const lines = wrapTextLines(ctx, quoted, maxLineW, isWide ? 1 : 2);
      if (lines.length === 1) {
        ctx.fillText(lines[0], stripW / 2, lyricY);
      } else {
        ctx.fillText(lines[0], stripW / 2, lyricY - 10);
        ctx.fillText(lines[1], stripW / 2, lyricY + 32);
      }
    }

    if (songTitle && songTitle.trim()) {
      ctx.fillStyle = isDarkTheme ? '#9a938d' : '#8b847e';
      ctx.font = `400 ${isWide ? 17 : 20}px "IBM Plex Mono", monospace`;
      ctx.fillText(
        `♪  ${songTitle.trim().toUpperCase()}`,
        stripW / 2,
        footerStartY + (isWide ? 142 : 222)
      );
    }
  }

  return canvas.toDataURL('image/png');
}
