import { supabase } from '../lib/supabase';
import { compressForSupabase } from './imageProcessing';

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

function mapRowToSession(row) {
  if (!row) return null;
  return {
    code: normalizeCode(row.code),
    leftPhotos: Array.isArray(row.left_photos) ? row.left_photos : [null, null, null, null],
    rightPhotos: Array.isArray(row.right_photos) ? row.right_photos : [null, null, null, null],
    city1: row.city1 ?? 'NEW YORK',
    city2: row.city2 ?? 'SEOUL',
    songTitle: row.song_title ?? 'Mitski — My Love Mine All Mine',
    songLyric:
      row.song_lyric ?? 'Nothing in the world belongs to me, but my love mine, all mine',
    filterMode: row.filter_mode ?? 'bw',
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

  const payload = {
    code: clean,
    left_photos: compressedLeft,
    right_photos: compressedRight,
    city1: sessionState.city1 ?? 'NEW YORK',
    city2: sessionState.city2 ?? 'SEOUL',
    song_title: sessionState.songTitle ?? '',
    song_lyric: sessionState.songLyric ?? '',
    filter_mode: sessionState.filterMode ?? 'bw',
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
