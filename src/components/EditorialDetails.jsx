import React from 'react';
import { ArrowLeftRight, Disc3, MapPin, Sparkles } from 'lucide-react';

const LYRIC_PROMPTS = [
  {
    title: 'Mitski — My Love Mine All Mine',
    lyric: 'Nothing in the world belongs to me, but my love mine, all mine',
  },
  {
    title: 'Cigarettes After Sex — Apocalypse',
    lyric: 'Your lips, my lips, apocalypse — miles apart under the same moon',
  },
  {
    title: 'Frank Ocean — Pink + White',
    lyric: 'If you could see my thoughts, you would see our faces side by side',
  },
  {
    title: 'The 1975 — About You',
    lyric: 'Do you think I have forgotten about you across every time zone',
  },
  {
    title: 'Clairo — Bags',
    lyric: 'Every second counts when I am waiting for your half of the frame',
  },
];

export function EditorialDetails({
  city1,
  city2,
  onChangeCity1,
  onChangeCity2,
  songTitle,
  songLyric,
  onChangeSongTitle,
  onChangeSongLyric,
  filterMode,
  onChangeFilterMode,
}) {
  const cycleLyric = () => {
    const idx = LYRIC_PROMPTS.findIndex((item) => item.lyric === songLyric);
    const next = LYRIC_PROMPTS[(idx + 1) % LYRIC_PROMPTS.length];
    onChangeSongTitle(next.title);
    onChangeSongLyric(next.lyric);
  };

  return (
    <section className="border-b border-[#171514]/12 pb-6">
      {/* Signature Editorial Headline + Film Mode Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono-meta text-[10px] tracking-[0.26em] text-[#7c756f] uppercase">
            4 POSES · 1 SONG · 2 CITIES
          </p>
          <h1 className="font-editorial mt-1.5 text-3xl leading-[1.05] font-normal tracking-tight text-[#171514] sm:text-4xl">
            Two halves, one frame.
          </h1>
        </div>

        {/* High-Contrast B&W / Color Toggle */}
        <div
          role="group"
          aria-label="Film filter mode"
          className="inline-flex rounded-full border border-[#171514]/15 bg-white/75 p-1 shadow-xs"
        >
          <button
            type="button"
            onClick={() => onChangeFilterMode('bw')}
            className={`font-mono-meta rounded-full px-3.5 py-1.5 text-[10px] tracking-[0.16em] uppercase transition ${
              filterMode === 'bw'
                ? 'bg-[#171514] text-[#f5f2f0]'
                : 'text-[#6c6560] hover:text-[#171514]'
            }`}
          >
            B&amp;W Film
          </button>
          <button
            type="button"
            onClick={() => onChangeFilterMode('color')}
            className={`font-mono-meta rounded-full px-3.5 py-1.5 text-[10px] tracking-[0.16em] uppercase transition ${
              filterMode === 'color'
                ? 'bg-[#171514] text-[#f5f2f0]'
                : 'text-[#6c6560] hover:text-[#171514]'
            }`}
          >
            Color
          </button>
        </div>
      </div>

      {/* Editable 2 Cities */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <label className="block">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <MapPin className="h-2.5 w-2.5" />
            Person 1 City
          </span>
          <input
            type="text"
            value={city1}
            onChange={(e) => onChangeCity1(e.target.value)}
            placeholder="NEW YORK"
            maxLength={24}
            className="font-mono-meta mt-1 w-full border-b border-[#171514]/20 bg-transparent pb-1.5 text-xs tracking-[0.16em] text-[#171514] uppercase placeholder:text-[#b2aba5] focus:border-[#171514] focus:outline-none"
          />
        </label>

        <div className="hidden pb-2 text-[#9b948e] sm:flex">
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </div>

        <label className="block">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <MapPin className="h-2.5 w-2.5" />
            Person 2 City
          </span>
          <input
            type="text"
            value={city2}
            onChange={(e) => onChangeCity2(e.target.value)}
            placeholder="SEOUL"
            maxLength={24}
            className="font-mono-meta mt-1 w-full border-b border-[#171514]/20 bg-transparent pb-1.5 text-xs tracking-[0.16em] text-[#171514] uppercase placeholder:text-[#b2aba5] focus:border-[#171514] focus:outline-none"
          />
        </label>
      </div>

      {/* Editable Song Title & Lyrics */}
      <div className="mt-5 rounded-xl border border-[#171514]/10 bg-white/60 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-meta flex items-center gap-1.5 text-[9px] tracking-[0.2em] text-[#7c756f] uppercase">
            <Disc3 className="h-3 w-3" />
            Our Song &amp; Lyric
          </span>
          <button
            type="button"
            onClick={cycleLyric}
            className="font-mono-meta inline-flex items-center gap-1 text-[9px] tracking-[0.16em] text-[#6d6660] uppercase transition hover:text-[#171514]"
          >
            <Sparkles className="h-2.5 w-2.5" />
            Inspire me
          </button>
        </div>

        <textarea
          rows={2}
          value={songLyric}
          onChange={(e) => onChangeSongLyric(e.target.value)}
          placeholder="Write a lyric that reminds you of them..."
          maxLength={140}
          className="font-editorial mt-2 w-full resize-none bg-transparent text-xl leading-snug text-[#171514] italic placeholder:text-[#b2aba5] focus:outline-none"
        />

        <input
          type="text"
          value={songTitle}
          onChange={(e) => onChangeSongTitle(e.target.value)}
          placeholder="ARTIST — SONG TITLE"
          maxLength={60}
          className="font-mono-meta mt-1 w-full border-t border-[#171514]/10 bg-transparent pt-2 text-[11px] tracking-[0.14em] text-[#59534e] uppercase placeholder:text-[#b2aba5] focus:outline-none"
        />
      </div>
    </section>
  );
}
