const supabaseCompressionCache = new Map();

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
