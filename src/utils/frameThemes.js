// Auto-discovers all transparent PNG/WebP frames placed inside src/assets/themes/<category>/

const themeModules = import.meta.glob('../assets/themes/*/*.{png,PNG,webp,WEBP}', {
  eager: true,
  import: 'default',
});

const CATEGORY_LABELS = {
  minimalist: 'Minimalist',
  nonchalant: 'Nonchalant',
  taamjhaam: 'Taamjhaam',
  coquette: 'Coquette',
};

const CATEGORY_ORDER = ['minimalist', 'nonchalant', 'taamjhaam', 'coquette'];

function formatCategoryLabel(slug) {
  if (CATEGORY_LABELS[slug]) return CATEGORY_LABELS[slug];
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const builtFrames = Object.entries(themeModules)
  .map(([path, url]) => {
    const match = path.match(/\/themes\/([^/]+)\/([^/]+)$/);
    if (!match) return null;
    const category = match[1].toLowerCase();
    const filename = match[2];
    const id = `${category}/${filename}`;
    const label = filename
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .toUpperCase();

    return {
      id,
      category,
      categoryLabel: formatCategoryLabel(category),
      label,
      url,
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.id.localeCompare(b.id));

const URL_BY_ID = new Map(builtFrames.map((item) => [item.id, item.url]));
const HOLE_CACHE = new Map();

export const DEFAULT_FRAME_HOLE = { x: 0.09, y: 0.07, w: 0.82, h: 0.72, natRatio: 0.78 };

export const FRAME_THEMES = builtFrames;

export const FRAME_CATEGORIES = (() => {
  const present = new Set(builtFrames.map((f) => f.category));
  const ordered = [
    ...CATEGORY_ORDER.filter((c) => present.has(c)),
    ...[...present].filter((c) => !CATEGORY_ORDER.includes(c)).sort(),
  ];

  return ordered.map((slug) => ({
    id: slug,
    label: formatCategoryLabel(slug),
    count: builtFrames.filter((f) => f.category === slug).length,
  }));
})();

export function getFrameOverlayUrl(frameThemeId) {
  if (!frameThemeId || frameThemeId === 'none') return null;
  return URL_BY_ID.get(frameThemeId) || null;
}

// Flood-fills strictly from the center cutout so outer transparent margins never trick the detector
export function detectFrameHoleRect(url) {
  if (!url) return Promise.resolve(null);
  if (HOLE_CACHE.has(url)) return Promise.resolve(HOLE_CACHE.get(url));

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth || 600;
        const natH = img.naturalHeight || 750;
        const natRatio = natW / natH;

        const w = 160;
        const h = Math.max(80, Math.min(320, Math.round(w / natRatio)));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        const isTransparent = (px, py) => data[(py * w + px) * 4 + 3] < 45;

        // Locate starting transparent pixel near the center photo window
        let startX = Math.floor(w * 0.5);
        let startY = Math.floor(h * 0.44);
        if (!isTransparent(startX, startY)) {
          let foundSeed = false;
          for (let radius = 1; radius <= 22 && !foundSeed; radius++) {
            for (let dy = -radius; dy <= radius && !foundSeed; dy++) {
              for (let dx = -radius; dx <= radius; dx++) {
                const nx = startX + dx;
                const ny = startY + dy;
                if (nx >= 0 && nx < w && ny >= 0 && ny < h && isTransparent(nx, ny)) {
                  startX = nx;
                  startY = ny;
                  foundSeed = true;
                  break;
                }
              }
            }
          }
          if (!foundSeed) {
            const fallback = { ...DEFAULT_FRAME_HOLE, natRatio };
            HOLE_CACHE.set(url, fallback);
            resolve(fallback);
            return;
          }
        }

        // BFS flood-fill connected transparent region from center
        const visited = new Uint8Array(w * h);
        const queueX = new Int32Array(w * h);
        const queueY = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        visited[startY * w + startX] = 1;
        queueX[tail] = startX;
        queueY[tail] = startY;
        tail++;

        let minX = startX;
        let maxX = startX;
        let minY = startY;
        let maxY = startY;

        while (head < tail) {
          const x = queueX[head];
          const y = queueY[head];
          head++;

          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const neighbors = [
            [x - 1, y],
            [x + 1, y],
            [x, y - 1],
            [x, y + 1],
          ];
          for (let i = 0; i < 4; i++) {
            const nx = neighbors[i][0];
            const ny = neighbors[i][1];
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const idx = ny * w + nx;
            if (!visited[idx] && isTransparent(nx, ny)) {
              visited[idx] = 1;
              queueX[tail] = nx;
              queueY[tail] = ny;
              tail++;
            }
          }
        }

        // If the frame is an open corner-sticker overlay (flood-fill reached all outer edges), keep generous border margin
        const leakedToOuterEdge = minX <= 1 && maxX >= w - 2 && minY <= 1 && maxY >= h - 2;
        if (leakedToOuterEdge) {
          const openRect = { x: 0.06, y: 0.06, w: 0.88, h: 0.88, natRatio };
          HOLE_CACHE.set(url, openRect);
          resolve(openRect);
          return;
        }

        // Add subtle 1% bleed so photo edges tuck neatly under the polaroid inner border
        const rx = Math.max(0.02, minX / w - 0.01);
        const ry = Math.max(0.02, minY / h - 0.01);
        const rw = Math.min(0.96 - rx, (maxX - minX + 1) / w + 0.02);
        const rh = Math.min(0.96 - ry, (maxY - minY + 1) / h + 0.02);

        const rect =
          rw >= 0.3 && rh >= 0.3
            ? { x: rx, y: ry, w: rw, h: rh, natRatio }
            : { ...DEFAULT_FRAME_HOLE, natRatio };

        HOLE_CACHE.set(url, rect);
        resolve(rect);
      } catch {
        HOLE_CACHE.set(url, DEFAULT_FRAME_HOLE);
        resolve(DEFAULT_FRAME_HOLE);
      }
    };
    img.onerror = () => resolve(DEFAULT_FRAME_HOLE);
    img.src = url;
  });
}
