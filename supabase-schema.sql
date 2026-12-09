-- Run this SQL in your Supabase Dashboard -> SQL Editor

create table if not exists public.sessions (
  code text primary key,
  left_photos jsonb not null default '[null, null, null, null]'::jsonb,
  right_photos jsonb not null default '[null, null, null, null]'::jsonb,
  city1 text not null default 'NEW YORK',
  city2 text not null default 'SEOUL',
  song_title text not null default 'Mitski — My Love Mine All Mine',
  song_lyric text not null default 'Nothing in the world belongs to me, but my love mine, all mine',
  filter_mode text not null default 'bw',
  date_label text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sessions enable row level security;

create policy "Allow public read access"
  on public.sessions
  for select
  to anon, authenticated
  using (true);

create policy "Allow public insert access"
  on public.sessions
  for insert
  to anon, authenticated
  with check (true);

create policy "Allow public update access"
  on public.sessions
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- Enable live two-device updates via Supabase Realtime
alter publication supabase_realtime add table public.sessions;
