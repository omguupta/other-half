import { supabase } from '../lib/supabase';
import { compressForSupabase, getDefaultLayoutForCount } from './imageProcessing';

export function generateSessionCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `OH-${suffix}`;
}

export function normalizeCode(raw) {
  return (raw || '').trim().toUpperCase();
}

export function getIncomingSessionCode() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('session') || params.get('code');
  return normalizeCode(code);
}

export function buildShareableUrl(code) {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const url = new URL(normalizedBase, window.location.origin);
  url.searchParams.set('session', normalizeCode(code));
  return url.toString();
}

function parseStudioMeta(rawFilterMode) {
  const fallback = {
    globalFilter: 'bw',
    leftFilters: ['bw', 'bw', 'bw', 'bw'],
    rightFilters: ['bw', 'bw', 'bw', 'bw'],
    poseCount: 4,
    layoutId: 'strip4x2',
    frameRatio: '4:5',
    collageRatio: 'auto',
    frameTheme: 'none',
    showTitle: true,
    stripTitle: 'OTHER HALF',
    captionMode: 'single',
    leftNote: 'Thinking of you from miles away',
    rightNote: 'Counting days until we meet',
  };

  if (!rawFilterMode || typeof rawFilterMode !== 'string') {
    return fallback;
  }

  if (rawFilterMode.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawFilterMode);
      const count = Math.max(1, Math.min(4, Number(parsed.poseCount) || 4));
      const g = parsed.globalFilter || 'bw';
      return {
        globalFilter: g,
        leftFilters: Array.isArray(parsed.leftFilters) ? parsed.leftFilters : [g, g, g, g],
        rightFilters: Array.isArray(parsed.rightFilters) ? parsed.rightFilters : [g, g, g, g],
        poseCount: count,
        layoutId: parsed.layoutId || getDefaultLayoutForCount(count),
        frameRatio: parsed.frameRatio || '4:5',
        collageRatio: parsed.collageRatio || parsed.aspectRatio || 'auto',
        frameTheme: parsed.frameTheme || 'none',
        showTitle: parsed.showTitle !== undefined ? Boolean(parsed.showTitle) : true,
        stripTitle: parsed.stripTitle !== undefined ? parsed.stripTitle : 'OTHER HALF',
        captionMode: parsed.captionMode === 'dual' ? 'dual' : 'single',
        leftNote: parsed.leftNote ?? fallback.leftNote,
        rightNote: parsed.rightNote ?? fallback.rightNote,
      };
    } catch {
      return fallback;
    }
  }

  return {
    ...fallback,
    globalFilter: rawFilterMode,
    leftFilters: [rawFilterMode, rawFilterMode, rawFilterMode, rawFilterMode],
    rightFilters: [rawFilterMode, rawFilterMode, rawFilterMode, rawFilterMode],
  };
}

function mapRowToSession(row) {
  if (!row) return null;
  const meta = parseStudioMeta(row.filter_mode);
  return {
    code: normalizeCode(row.code),
    leftPhotos: Array.isArray(row.left_photos) ? row.left_photos : [null, null, null, null],
    rightPhotos: Array.isArray(row.right_photos) ? row.right_photos : [null, null, null, null],
    city1: row.city1 ?? 'NEW YORK',
    city2: row.city2 ?? 'SEOUL',
    songTitle: row.song_title ?? 'Mitski — My Love Mine All Mine',
    songLyric:
      row.song_lyric ?? 'Nothing in the world belongs to me, but my love mine, all mine',
    globalFilter: meta.globalFilter,
    leftFilters: meta.leftFilters,
    rightFilters: meta.rightFilters,
    poseCount: meta.poseCount,
    layoutId: meta.layoutId,
    frameRatio: meta.frameRatio,
    collageRatio: meta.collageRatio,
    frameTheme: meta.frameTheme,
    showTitle: meta.showTitle,
    stripTitle: meta.stripTitle,
    captionMode: meta.captionMode,
    leftNote: meta.leftNote,
    rightNote: meta.rightNote,
    dateLabel: row.date_label ?? '',
    updatedAt: row.updated_at,
  };
}

export async function loadSessionFromSupabase(code) {
  const clean = normalizeCode(code);
  if (!clean) return { session: null, error: null };

  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('code', clean)
    .maybeSingle();

  if (error) {
    return { session: null, error };
  }
  return { session: mapRowToSession(data), error: null };
}

export async function saveSessionToSupabase(code, sessionState) {
  const clean = normalizeCode(code);
  if (!clean) return { error: new Error('Missing session code') };

  const [compressedLeft, compressedRight] = await Promise.all([
    Promise.all((sessionState.leftPhotos || [null, null, null, null]).map(compressForSupabase)),
    Promise.all((sessionState.rightPhotos || [null, null, null, null]).map(compressForSupabase)),
  ]);

  const packedMeta = JSON.stringify({
    v: 6,
    globalFilter: sessionState.globalFilter ?? 'bw',
    leftFilters: sessionState.leftFilters ?? ['bw', 'bw', 'bw', 'bw'],
    rightFilters: sessionState.rightFilters ?? ['bw', 'bw', 'bw', 'bw'],
    poseCount: sessionState.poseCount ?? 4,
    layoutId: sessionState.layoutId ?? 'strip4x2',
    frameRatio: sessionState.frameRatio ?? '4:5',
    collageRatio: sessionState.collageRatio ?? 'auto',
    frameTheme: sessionState.frameTheme ?? 'none',
    showTitle: sessionState.showTitle ?? true,
    stripTitle: sessionState.stripTitle ?? 'OTHER HALF',
    captionMode: sessionState.captionMode ?? 'single',
    leftNote: sessionState.leftNote ?? '',
    rightNote: sessionState.rightNote ?? '',
  });

  const payload = {
    code: clean,
    left_photos: compressedLeft,
    right_photos: compressedRight,
    city1: sessionState.city1 ?? 'NEW YORK',
    city2: sessionState.city2 ?? 'SEOUL',
    song_title: sessionState.songTitle ?? '',
    song_lyric: sessionState.songLyric ?? '',
    filter_mode: packedMeta,
    date_label: sessionState.dateLabel ?? '',
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('sessions').upsert(payload, { onConflict: 'code' });
  return { error };
}

export function subscribeToSession(code, onRemoteUpdate) {
  const clean = normalizeCode(code);
  if (!clean) return () => {};

  const channel = supabase
    .channel(`session:${clean}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sessions',
        filter: `code=eq.${clean}`,
      },
      (payload) => {
        if (payload?.new) {
          onRemoteUpdate(mapRowToSession(payload.new));
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
