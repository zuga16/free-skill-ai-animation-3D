# skillmantap — Cartoon Audio Short Kit (Offline-Ready)

Paket lengkap untuk mengubah ide cerita + rekaman voiceover menjadi video kartun vertikal **1080×1920 @ 30 fps** dengan karakter 2D *bean-head* bergaris tinta ungu di dalam dunia 3D *toon-shaded* yang dilukis, lengkap dengan musik latar dan SFX yang terkunci di **−6 dB (50%)** terhadap suara narator.

## Fitur Utama di Paket Ini
- **Tanpa Playwright & tanpa internet:** Menggunakan `kit/tools/cdp_render.js` (`node ws` + `/usr/bin/chromium` lewat `file://` dan SwiftShader WebGL).
- **Kompatibel Node 18+:** Sudah menyertakan `kit/engine/toon.js` hasil konversi `toon.ts` + karakter Yunani kuno (`greekFront`, mahkota, kipas palem, efek keringat & kilau).
- **Render cepat paralel:** Render internal `540×960` @ `15 fps` (2 worker Chromium paralel) lalu *upscale* `lanczos` ke `1080×1920 @ 30 fps` via `ffmpeg`.
- **Audio level lock:** `mix.py` mengunci musik tepat di **−6,0 dB (50%)** *gated RMS* dan SFX dengan batas puncak `0.7×` puncak suara narator.

## Struktur Folder
- `SKILL.md` — Instruksi alur kerja lengkap (ide → naskah → timing → render → QA).
- `kit/engine/` — Renderer Three.js, shader tinta & DOF, karakter `toon.js`/`roman.js`, `motion.js`, `paint.js`.
- `kit/example/damocles/` — Contoh proyek jadi **Pedang Damocles** (`story.js`, `audio.py`, `script.txt`).
- `kit/tools/` — `cdp_render.js`, `timing.py`, `sheet.py`, `mix.py`, `finish.sh`, `setup.sh`.
- `kit/vendor/` — `three.module.js` (r160, MIT) dan `toon.ts` (MIT).

## Cara Pakai Cepat
1. Salin `kit/engine/*`, `kit/vendor/three.module.js`, `kit/example/damocles/story.js` ke folder proyek `web/`.
2. Jalankan timing suara: `python3 kit/tools/timing.py voice.wav script.txt --out work`
3. Sesuaikan `web/story.js` dan `audio.py` dengan hasil `work/phrases.json`.
4. Cek visual 1 frame per shot: `node kit/tools/cdp_render.js stills/look "80,235,..." 1 0.90 && python3 kit/tools/sheet.py stills/look stills/sheet.jpg 4`
5. Buat & mix audio: `python3 audio.py && python3 kit/tools/mix.py voice.wav music.wav sfx.wav`
6. Render penuh (2 worker paralel):
   ```bash
   RESUME=1 node kit/tools/cdp_render.js frames "0-930" 2 0.92 &
   RESUME=1 node kit/tools/cdp_render.js frames "932-1860" 2 0.92 &
   wait
   ```
7. Encode ke MP4 1080×1920 @ 30 fps dengan `ffmpeg` (`-vf "scale=1080:1920:flags=lanczos,fps=30"`).
