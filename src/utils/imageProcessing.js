// Canvas image capture, upload normalization, and high-res 4x2 strip PNG export

const FRAME_W = 720;
const FRAME_H = 900; // Classic 4:5 editorial portrait frame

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

/**
 * Captures the current webcam video element into a clean 4:5 color JPEG data URL.
 * Storing color allows non-destructive toggling between B&W and Color later.
 */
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

  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Normalizes an uploaded image File into a 4:5 (720x900) color JPEG data URL.
 */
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
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses a photo data URL to ~480x600 JPEG (q=0.72) so all 8 frames
 * fit comfortably inside a Supabase `sessions` row while staying sharp.
 */
export function compressForSupabase(dataUrl, width = 480, height = 600, quality = 0.72) {
  return new Promise((resolve) => {
    if (!dataUrl) {
      resolve(null);
      return;
    }
    // Avoid re-compressing frames that are already compact
    if (dataUrl.length < 55000 && dataUrl.startsWith('data:image/jpeg')) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      drawCover(ctx, img, img.naturalWidth, img.naturalHeight, 0, 0, width, height, false);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Applies high-contrast film B&W or warm film color grading directly on canvas pixels
 * so PNG export is 100% consistent across Safari, Chrome, and Firefox.
 */
function applyFilmGrade(ctx, x, y, w, h, filterMode) {
  const imageData = ctx.getImageData(x, y, w, h);
  const d = imageData.data;

  if (filterMode === 'bw') {
    for (let i = 0; i < d.length; i += 4) {
      // Classic panchromatic luminance weights
      let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Subtle brightness lift + high-contrast film S-curve
      lum = ((lum / 255 - 0.5) * 1.32 + 0.52) * 255;
      // Add ultra-fine archival grain
      const grain = (Math.random() - 0.5) * 8;
      const val = Math.max(0, Math.min(255, lum + grain));
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
  } else {
    for (let i = 0; i < d.length; i += 4) {
      const grain = (Math.random() - 0.5) * 5;
      d[i] = Math.max(0, Math.min(255, (d[i] - 128) * 1.05 + 129 + grain));
      d[i + 1] = Math.max(0, Math.min(255, (d[i + 1] - 128) * 1.04 + 128 + grain));
      d[i + 2] = Math.max(0, Math.min(255, (d[i + 2] - 128) * 1.04 + 126 + grain));
    }
  }

  ctx.putImageData(imageData, x, y);
}

/**
 * Renders the completed 4x2 photobooth strip to a high-resolution PNG data URL.
 */
export async function exportStripPng({
  leftPhotos,
  rightPhotos,
  city1,
  city2,
  songTitle,
  songLyric,
  dateLabel,
  filterMode,
}) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // High-res print-grade dimensions (approx 1640 x 2620 px)
  const marginX = 96;
  const marginTop = 96;
  const colGap = 36;
  const rowGap = 36;
  const cellW = 706;
  const cellH = 882; // 4:5 ratio

  const stripW = marginX * 2 + cellW * 2 + colGap; // 1640
  const gridH = cellH * 4 + rowGap * 3;
  const footerH = 380;
  const stripH = marginTop + gridH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = stripW;
  canvas.height = stripH;
  const ctx = canvas.getContext('2d');

  // Classic crisp archival white photobooth paper
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, stripW, stripH);

  // Hairline outer edge for definition
  ctx.strokeStyle = '#e8e3df';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, stripW - 4, stripH - 4);

  const columns = [leftPhotos, rightPhotos];

  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 4; row++) {
      const dx = marginX + col * (cellW + colGap);
      const dy = marginTop + row * (cellH + rowGap);
      const photoSrc = columns[col][row];

      if (photoSrc) {
        try {
          const img = await loadImage(photoSrc);
          drawCover(ctx, img, img.naturalWidth, img.naturalHeight, dx, dy, cellW, cellH, false);
          applyFilmGrade(ctx, dx, dy, cellW, cellH, filterMode);
        } catch {
          ctx.fillStyle = '#ece7e3';
          ctx.fillRect(dx, dy, cellW, cellH);
        }
      } else {
        // Minimal editorial placeholder if a frame wasn't taken
        ctx.fillStyle = '#f3efec';
        ctx.fillRect(dx, dy, cellW, cellH);
        ctx.fillStyle = '#9a938d';
        ctx.font = '500 24px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`POSE 0${row + 1}`, dx + cellW / 2, dy + cellH / 2);
      }

      // Subtle inner frame hairline
      ctx.strokeStyle = 'rgba(23, 21, 20, 0.08)';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx, dy, cellW, cellH);
    }
  }

  // Editorial footer inside white strip border
  const footerStartY = marginTop + gridH + 74;

  // Hairline rule
  ctx.strokeStyle = '#e6e0db';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, marginTop + gridH + 34);
  ctx.lineTo(stripW - marginX, marginTop + gridH + 34);
  ctx.stroke();

  // Brand title
  ctx.fillStyle = '#171514';
  ctx.textAlign = 'center';
  ctx.font = '500 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('OTHER HALF', stripW / 2, footerStartY + 34);

  // 4 POSES · 1 SONG · 2 CITIES
  const c1 = (city1 || 'CITY ONE').trim().toUpperCase();
  const c2 = (city2 || 'CITY TWO').trim().toUpperCase();
  ctx.fillStyle = '#6f6964';
  ctx.font = '500 24px "IBM Plex Mono", monospace';
  ctx.fillText(
    `4 POSES  ·  ${c1}  ↔  ${c2}  ·  ${dateLabel || ''}`,
    stripW / 2,
    footerStartY + 96
  );

  // Song lyric quote
  const lyricText = (songLyric || '').trim();
  if (lyricText) {
    ctx.fillStyle = '#2c2927';
    ctx.font = 'italic 400 36px "Cormorant Garamond", Georgia, serif';
    const quoted = lyricText.startsWith('“') ? lyricText : `“${lyricText}”`;
    // Simple two-line wrap if long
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

  // Song title / artist caption
  if (songTitle && songTitle.trim()) {
    ctx.fillStyle = '#8b847e';
    ctx.font = '400 21px "IBM Plex Mono", monospace';
    ctx.fillText(`♪  ${songTitle.trim().toUpperCase()}`, stripW / 2, footerStartY + 252);
  }

  return canvas.toDataURL('image/png');
}
