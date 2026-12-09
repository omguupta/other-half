// Canvas image capture, upload normalization, filters, layouts, and high-res PNG export

const FRAME_W = 720;
const FRAME_H = 900; // Classic 4:5 editorial portrait frame

export const FILM_FILTERS = [
  { id: 'bw', label: 'B&W Film', shortLabel: 'B&W', cssClass: 'filter-bw' },
  { id: 'color', label: 'Original', shortLabel: 'ORIG', cssClass: 'filter-color' },
  { id: 'vintage', label: 'Vintage', shortLabel: 'VINT', cssClass: 'filter-vintage' },
  { id: 'kodak', label: 'Kodak Gold', shortLabel: 'GOLD', cssClass: 'filter-kodak' },
  { id: 'cool', label: 'Cool Film', shortLabel: 'COOL', cssClass: 'filter-cool' },
  { id: 'noir', label: 'Noir', shortLabel: 'NOIR', cssClass: 'filter-noir' },
];

export const LAYOUTS_BY_COUNT = {
  1: [
    { id: 'split', label: 'Side-by-Side', desc: 'Classic 2-frame diptych' },
    { id: 'cinema', label: 'Cinema Stack', desc: 'Wide over/under frames' },
    { id: 'postcard', label: 'Gallery Mat', desc: 'Wide archival border' },
  ],
  2: [
    { id: 'booth2x2', label: 'Classic 2×2', desc: '4:5 portrait grid' },
    { id: 'square', label: 'Square Grid', desc: '1:1 medium-format frames' },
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

/**
 * Draws an image/video source center-cropped (cover) into target rectangle.
 */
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

  return canvas.toDataURL('image/jpeg', 0.85);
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
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function compressForSupabase(dataUrl, options = {}) {
  const { width = 480, height = 600, quality = 0.75 } =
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

    if (dataUrl.length < 65000 && dataUrl.startsWith('data:image/jpeg')) {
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

/**
 * Applies any of the 6 film grades directly to a frame's canvas pixels.
 */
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
      // Soft sepia + lifted creamy blacks
      const sr = r * 0.89 + g * 0.18 + b * 0.05 + 10;
      const sg = r * 0.08 + g * 0.88 + b * 0.06 + 6;
      const sb = r * 0.04 + g * 0.12 + b * 0.76 + 2;
      r = clamp255((sr - 128) * 1.06 + 128 + grain);
      g = clamp255((sg - 128) * 1.05 + 128 + grain);
      b = clamp255((sb - 128) * 1.03 + 128 + grain);
    } else if (filterId === 'kodak') {
      const grain = (Math.random() - 0.5) * 6;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Warm golden boost + rich saturation
      r = lum + (r - lum) * 1.28 + 10;
      g = lum + (g - lum) * 1.24 + 4;
      b = lum + (b - lum) * 1.18 - 10;
      r = clamp255((r - 128) * 1.12 + 129 + grain);
      g = clamp255((g - 128) * 1.1 + 128 + grain);
      b = clamp255((b - 128) * 1.08 + 126 + grain);
    } else if (filterId === 'cool') {
      const grain = (Math.random() - 0.5) * 6;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Desaturated cool cyan/slate tone
      r = lum + (r - lum) * 0.84 - 5;
      g = lum + (g - lum) * 0.88 + 2;
      b = lum + (b - lum) * 0.94 + 11;
      r = clamp255((r - 128) * 1.1 + 128 + grain);
      g = clamp255((g - 128) * 1.1 + 128 + grain);
      b = clamp255((b - 128) * 1.1 + 128 + grain);
    } else {
      // 'color' (Original film balance)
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

/**
 * Renders the photobooth strip to a high-resolution PNG matching the chosen pose count, layout, and per-photo filters.
 */
export async function exportStripPng({
  leftPhotos,
  rightPhotos,
  leftFilters = ['bw', 'bw', 'bw', 'bw'],
  rightFilters = ['bw', 'bw', 'bw', 'bw'],
  globalFilter = 'bw',
  poseCount = 4,
  layoutId = 'strip4x2',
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

  const stripW = 1640;
  const marginX = layout === 'postcard' ? 136 : 96;
  const headerTopH = 74;
  const marginTop = 64 + headerTopH;
  const contentW = stripW - marginX * 2;
  const colGap = layout === 'postcard' ? 56 : isTwin ? 64 : 36;
  const rowGap = layout === 'contact' ? 52 : 36;
  const colW = Math.floor((contentW - colGap) / 2);

  // Build list of frame placements: { role, idx, x, y, w, h, label }
  const frames = [];
  let gridH = 0;

  if (count === 1 && layout === 'cinema') {
    const cellW = contentW;
    const cellH = Math.round(cellW * 0.6);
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
      y: marginTop + cellH + 44,
      w: cellW,
      h: cellH,
      label: (city2 || 'PERSON 2').toUpperCase(),
    });
    gridH = cellH * 2 + 44;
  } else if (count === 2 && layout === 'square') {
    const cellH = colW;
    for (let r = 0; r < 2; r++) {
      frames.push({ role: 'left', idx: r, x: marginX, y: marginTop + r * (cellH + rowGap), w: colW, h: cellH });
      frames.push({ role: 'right', idx: r, x: marginX + colW + colGap, y: marginTop + r * (cellH + rowGap), w: colW, h: cellH });
    }
    gridH = cellH * 2 + rowGap;
  } else if (count === 2 && layout === 'staggered') {
    const cellH = Math.round(colW * 1.25);
    const offset = 110;
    for (let r = 0; r < 2; r++) {
      frames.push({ role: 'left', idx: r, x: marginX, y: marginTop + r * (cellH + rowGap), w: colW, h: cellH });
      frames.push({ role: 'right', idx: r, x: marginX + colW + colGap, y: marginTop + offset + r * (cellH + rowGap), w: colW, h: cellH });
    }
    gridH = offset + cellH * 2 + rowGap;
  } else if (count === 3 && layout === 'hero3') {
    const heroH = Math.round(colW * 1.25);
    const subGap = 20;
    const subW = Math.floor((colW - subGap) / 2);
    const subH = Math.round(subW * 1.08);
    // Hero row (idx 0)
    frames.push({ role: 'left', idx: 0, x: marginX, y: marginTop, w: colW, h: heroH });
    frames.push({ role: 'right', idx: 0, x: marginX + colW + colGap, y: marginTop, w: colW, h: heroH });
    // Bottom duo (idx 1, 2)
    const subY = marginTop + heroH + 24;
    frames.push({ role: 'left', idx: 1, x: marginX, y: subY, w: subW, h: subH });
    frames.push({ role: 'left', idx: 2, x: marginX + subW + subGap, y: subY, w: subW, h: subH });
    frames.push({ role: 'right', idx: 1, x: marginX + colW + colGap, y: subY, w: subW, h: subH });
    frames.push({ role: 'right', idx: 2, x: marginX + colW + colGap + subW + subGap, y: subY, w: subW, h: subH });
    gridH = heroH + 24 + subH;
  } else {
    // Standard 2-column rows (1x2, 2x2, 3x2, 4x2, filmstrip, twin, contact)
    const cellH = Math.round(colW * 1.25);
    for (let r = 0; r < count; r++) {
      const y = marginTop + r * (cellH + rowGap);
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
    gridH = cellH * count + rowGap * (count - 1);
  }

  const footerH = 380;
  const stripH = marginTop + gridH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = stripW;
  canvas.height = stripH;
  const ctx = canvas.getContext('2d');

  // Background paper
  if (isDarkTheme) {
    ctx.fillStyle = layout === 'filmstrip' ? '#171514' : '#141312';
    ctx.fillRect(0, 0, stripW, stripH);
  } else if (isTwin) {
    ctx.fillStyle = '#ece7e2';
    ctx.fillRect(0, 0, stripW, stripH);
    // Two separate white paper strips
    const pad = 28;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(marginX - pad, 44, colW + pad * 2, marginTop - 44 + gridH + 34);
    ctx.fillRect(marginX + colW + colGap - pad, 44, colW + pad * 2, marginTop - 44 + gridH + 34);
    // Dashed cut line down center
    ctx.save();
    ctx.strokeStyle = '#b8b0a8';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(stripW / 2, 44);
    ctx.lineTo(stripW / 2, marginTop + gridH + 34);
    ctx.stroke();
    ctx.restore();
    // Shared bottom editorial card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(marginX - pad, marginTop + gridH + 54, contentW + pad * 2, footerH - 86);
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
    for (let sy = 42; sy < stripH - 42; sy += 76) {
      ctx.beginPath();
      ctx.roundRect(30, sy, 26, 38, 6);
      ctx.roundRect(stripW - 56, sy, 26, 38, 6);
      ctx.fill();
    }
  }

  // Top City 1 / City 2 micro-header
  const c1 = (city1 || 'CITY 01').trim().toUpperCase();
  const c2 = (city2 || 'CITY 02').trim().toUpperCase();
  ctx.fillStyle = isDarkTheme ? '#a39c96' : '#7e7771';
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(c1, marginX, 106);
  ctx.textAlign = 'right';
  ctx.fillText(c2, stripW - marginX, 106);

  // Render every frame
  for (const frame of frames) {
    const photoSrc = frame.role === 'left' ? leftPhotos[frame.idx] : rightPhotos[frame.idx];
    const filterId =
      frame.role === 'left'
        ? leftFilters?.[frame.idx] || globalFilter || 'bw'
        : rightFilters?.[frame.idx] || globalFilter || 'bw';

    if (frame.label) {
      ctx.fillStyle = isDarkTheme ? '#9a938d' : '#7c756f';
      ctx.font = '500 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(frame.label, frame.x, frame.y - 12);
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
  const footerStartY = marginTop + gridH + (isTwin ? 124 : 74);

  if (!isTwin) {
    ctx.strokeStyle = isDarkTheme ? 'rgba(255,255,255,0.14)' : '#e6e0db';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, marginTop + gridH + 34);
    ctx.lineTo(stripW - marginX, marginTop + gridH + 34);
    ctx.stroke();
  }

  ctx.fillStyle = isDarkTheme ? '#f5f2f0' : '#171514';
  ctx.textAlign = 'center';
  ctx.font = '500 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('OTHER HALF', stripW / 2, footerStartY + 34);

  ctx.fillStyle = isDarkTheme ? '#a69f99' : '#6f6964';
  ctx.font = '500 24px "IBM Plex Mono", monospace';
  const poseWord = count === 1 ? '1 POSE' : `${count} POSES`;
  ctx.fillText(
    `${poseWord}  ·  ${c1}  ↔  ${c2}  ·  ${dateLabel || ''}`,
    stripW / 2,
    footerStartY + 96
  );

  const lyricText = (songLyric || '').trim();
  if (lyricText) {
    ctx.fillStyle = isDarkTheme ? '#e8e2dd' : '#2c2927';
    ctx.font = 'italic 400 36px "Cormorant Garamond", Georgia, serif';
    const quoted = lyricText.startsWith('“') ? lyricText : `“${lyricText}”`;
    const maxLineW = stripW - marginX * 2 - 80;
    if (ctx.measureText(quoted).width <= maxLineW) {
      ctx.fillText(quoted, stripW / 2, footerStartY + 166);
    } else {
      const words = quoted.split(' ');
      let line1 = '';
      let line2 = '';
      for (const word of words) {
        if (ctx.measureText(line1 + ' ' + word).width <= maxLineW && !line2) {
          line1 = line1 ? `${line1} ${word}` : word;
        } else {
          line2 = line2 ? `${line2} ${word}` : word;
        }
      }
      ctx.fillText(line1, stripW / 2, footerStartY + 154);
      ctx.fillText(line2, stripW / 2, footerStartY + 198);
    }
  }

  if (songTitle && songTitle.trim()) {
    ctx.fillStyle = isDarkTheme ? '#9a938d' : '#8b847e';
    ctx.font = '400 21px "IBM Plex Mono", monospace';
    ctx.fillText(`♪  ${songTitle.trim().toUpperCase()}`, stripW / 2, footerStartY + 252);
  }

  return canvas.toDataURL('image/png');
}
