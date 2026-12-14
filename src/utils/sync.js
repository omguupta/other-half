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
    leftFilters: Array.isArray(row.left_filters) ? row.left_filters : ['bw', 'bw', 'bw', 'bw'],
    rightFilters: Array.isArray(row.right_filters) ? row.right_filters : ['bw', 'bw', 'bw', 'bw'],
    globalFilter: row.global_filter ?? row.filter_mode ?? 'bw',
    poseCount: row.pose_count ?? 4,
    layoutId: row.layout_id ?? 'strip4x2',
    frameRatio: row.frame_ratio ?? '4:5',
    collageRatio: row.collage_ratio ?? 'auto',
    frameTheme: row.frame_theme ?? 'none',
    showTitle: row.show_title !== undefined ? Boolean(row.show_title) : true,
    stripTitle: row.strip_title ?? 'OTHER HALF',
    captionMode: row.caption_mode ?? 'single',
    leftNote: row.left_note ?? '',
    rightNote: row.right_note ?? '',
    city1: row.city1 ?? 'YOU',
    city2: row.city2 ?? 'THEM',
    songTitle: row.song_title ?? 'Wham! — Last Christmas',
    songLyric:
      row.song_lyric ??
      'Once bitten and twice shy, I keep my distance but you still catch my eye',
    dateLabel: row.date_label ?? '',
    updatedAt: row.updated_at,
  };
}

export function formatSupabaseError(error) {
  if (!error) return '';
  if (error.code === 'PGRST205' || error.code === '42P01') {
    return 'Supabase table "public.sessions" not found — run supabase-schema.sql in Supabase SQL Editor.';
  }
  if (error.code === '42501') {
    return `Permission denied on "public.sessions" (42501): ${error.message}`;
  }
  return `Supabase sync failed${error.code ? ` (${error.code})` : ''}: ${error.message}`;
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

export async function saveSessionToSupabase(code, sessionState, writerRole = 'both') {
  const clean = normalizeCode(code);
  if (!clean) return { error: new Error('Missing session code') };

  // Ensure row exists without overwriting partner's existing photos
  await supabase
    .from('sessions')
    .upsert({ code: clean }, { onConflict: 'code', ignoreDuplicates: true });

  const nowIso = new Date().toISOString();

  if (writerRole === 'left') {
    const compressedLeft = await Promise.all(
      (sessionState.leftPhotos || [null, null, null, null]).map(compressForSupabase)
    );
    const { error } = await supabase
      .from('sessions')
      .update({
        left_photos: compressedLeft,
        city1: sessionState.city1 ?? 'YOU',
        city2: sessionState.city2 ?? 'THEM',
        song_title: sessionState.songTitle ?? '',
        song_lyric: sessionState.songLyric ?? '',
        filter_mode: sessionState.globalFilter ?? 'bw',
        date_label: sessionState.dateLabel ?? '',
        updated_at: nowIso,
      })
      .eq('code', clean);
    return { error };
  }

  if (writerRole === 'right') {
    const compressedRight = await Promise.all(
      (sessionState.rightPhotos || [null, null, null, null]).map(compressForSupabase)
    );
    const { error } = await supabase
      .from('sessions')
      .update({
        right_photos: compressedRight,
        updated_at: nowIso,
      })
      .eq('code', clean);
    return { error };
  }

  const [compressedLeft, compressedRight] = await Promise.all([
    Promise.all((sessionState.leftPhotos || [null, null, null, null]).map(compressForSupabase)),
    Promise.all((sessionState.rightPhotos || [null, null, null, null]).map(compressForSupabase)),
  ]);

  const { error } = await supabase
    .from('sessions')
    .update({
      left_photos: compressedLeft,
      right_photos: compressedRight,
      city1: sessionState.city1 ?? 'YOU',
      city2: sessionState.city2 ?? 'THEM',
      song_title: sessionState.songTitle ?? '',
      song_lyric: sessionState.songLyric ?? '',
      filter_mode: sessionState.globalFilter ?? 'bw',
      date_label: sessionState.dateLabel ?? '',
      updated_at: nowIso,
    })
    .eq('code', clean);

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

export function createCoCaptureBackupChannel(code, onCoCapture) {
  const clean = normalizeCode(code);
  if (!clean) {
    return {
      sendBackupCoCapture: async () => false,
      destroy: () => {},
    };
  }

  let destroyed = false;
  const channel = supabase
    .channel(`co-capture-backup:${clean}`, {
      config: {
        broadcast: { self: false },
      },
    })
    .on('broadcast', { event: 'co-capture' }, ({ payload }) => {
      if (!destroyed && payload) {
        onCoCapture?.(payload);
      }
    })
    .subscribe();

  return {
    sendBackupCoCapture: async (payload) => {
      if (destroyed) return false;
      try {
        await channel.send({
          type: 'broadcast',
          event: 'co-capture',
          payload,
        });
        return true;
      } catch {
        return false;
      }
    },
    destroy: () => {
      destroyed = true;
      supabase.removeChannel(channel);
    },
  };
}
