# Other Half

A real-time, two-device virtual photobooth built for the people who feel like your other half — whether that’s your partner, sibling, best friend, or family. Share an invite link, strike synchronized poses together to a shared soundtrack, and download a matching editorial photo strip from anywhere.

**Live Booth:** [omguupta.github.io/other-half](https://omguupta.github.io/other-half/)

---

## Built For Every Bond

- **Love & Long-Distance:** Capture shared moments across cities or time zones with dual custom notes and song lyrics.
- **Siblings & Family:** Hop into a booth from different rooms or different homes and print a classic keepsake strip together.
- **Best Friends:** Match poses side-by-side in real time with live camera previews and film filters.

## Features

- **Two-Device Session Sync:** Instant invite links and room codes (`OH-XXXX`) powered by Supabase Realtime with column-isolated updates so neither person overwrites the other's shots.
- **Live Camera Feed & Co-Capture:** Peer-to-peer WebRTC camera preview (`YOU` and `THEM`) with wall-clock synchronized `3-2-1` countdowns and kinetic lyric cues.
- **Editorial Strip Layouts:** Switch between `1×1` up to `4×2` strips, `35mm Film`, `Contact Sheet`, `Staggered`, and `Twin Strips` formats.
- **Film Grades & Custom Framing:** 6 film tones (`B&W Film`, `Kodak Gold`, `Vintage`, `Noir`, `Cool Film`, `Original`), custom city/name labels, dual notes, and Polaroid frame overlays.
- **Animated Dispenser & PNG Export:** Physical booth dispenser printout animation and client-side high-resolution PNG export.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Realtime & Signaling:** Supabase (Postgres Realtime + Broadcast Channels), WebRTC
- **Image Rendering:** HTML5 Canvas API
- **Deployment:** GitHub Pages via GitHub Actions

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone [https://github.com/omguupta/other-half.git](https://github.com/omguupta/other-half.git)
   cd other-half
   npm install
