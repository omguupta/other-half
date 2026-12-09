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
