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

export const DEFAULT_FRAME_HOLE = { x: 0.08, y: 0.07, w: 0.84, h: 0.76 };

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

// Measures the transparent cutout window (normalized 0..1) so the outer frame wraps outside the full-size camera area
export function detectFrameHoleRect(url) {
  if (!url) return Promise.resolve(null);
  if (HOLE_CACHE.has(url)) return Promise.resolve(HOLE_CACHE.get(url));

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 120;
        const h = 150;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let found = false;

        const startX = Math.floor(w * 0.04);
        const endX = Math.ceil(w * 0.96);
        const startY = Math.floor(h * 0.04);
        const endY = Math.ceil(h * 0.96);

        for (let y = startY; y < endY; y++) {
          for (let x = startX; x < endX; x++) {
            const alpha = data[(y * w + x) * 4 + 3];
            if (alpha < 35) {
              found = true;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (!found) {
          HOLE_CACHE.set(url, DEFAULT_FRAME_HOLE);
          resolve(DEFAULT_FRAME_HOLE);
          return;
        }

        const padX = 0.015;
        const padY = 0.015;
        let rx = Math.max(0.02, minX / w - padX);
        let ry = Math.max(0.02, minY / h - padY);
        let rw = Math.min(1 - rx - 0.02, (maxX - minX + 1) / w + padX * 2);
        let rh = Math.min(1 - ry - 0.02, (maxY - minY + 1) / h + padY * 2);

        // Clamp hole bounds so outer border stays proportional and never shrinks the camera viewport
        if (rw < 0.62 || rh < 0.58) {
          HOLE_CACHE.set(url, DEFAULT_FRAME_HOLE);
          resolve(DEFAULT_FRAME_HOLE);
          return;
        }

        rx = Math.min(rx, 0.19);
        ry = Math.min(ry, 0.18);
        rw = Math.max(0.62, Math.min(rw, 1 - rx - 0.02));
        rh = Math.max(0.58, Math.min(rh, 1 - ry - 0.02));

        const rect = { x: rx, y: ry, w: rw, h: rh };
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
