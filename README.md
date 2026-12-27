# TapBloom

English · [简体中文](README.zh-CN.md)

TapBloom is an original browser rhythm toy: click, drag, touch or press letter keys to trigger synthesized Web Audio notes and kinetic Canvas visuals. No borrowed samples or external artwork are included.

## 60-second walkthrough: from silence to a loop

After opening the local Vite address:

1. Click **Start audio** to allow this page's AudioContext to start. Press individual letters such as Q, W or E (the key strip covers QWERTYUIOP / ASDFGHJKL / ZXCVBNM), or tap the stage. Expect original synthesized notes and corresponding visuals.
2. Scale offers Pentatonic, Lydian, Minor and Chromatic. The Tempo slider covers 72–156 BPM. Change these and observe the feedback.
3. Click Record pattern, play a few notes of your own, then stop recording. Play recording loops the current pattern; Clear resets the stage and recording.
4. If silent, check Start audio, whether the tab is muted and media volume; on touch devices start with a user gesture. Reloading may lose the pattern because it is not stored as an audio file.

Try a short rhythm of your own; no imported song or audio is required.

## Play

- Select **Start audio** once to enable the browser AudioContext, then interact with the stage or note-key strip.
- Switch among four scales, adjust tempo, enable or disable the ambient bed and drifting auto-notes.
- Record a pattern, stop recording and loop it with Playback. Clear resets the visuals and recording. Patterns live in the current page session; this is not an audio-file recorder or music production DAW.
- Responsive Canvas rendering supports desktop and touch devices. A modern browser with Web Audio and Canvas is required; mobile browsers can require an initial user gesture before audio starts.

## Development

Install dependencies and run the Vite development server.

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

The build outputs `dist/`. Use a Node.js version supported by the repository’s Vite release. The project has no backend service.

## Cloudflare Pages

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: repository root

The included [wrangler.toml](wrangler.toml) declares the Pages output directory for Wrangler-based workflows.

## Source layout

- [index.html](index.html) — canvas, audio tools and note strip.
- [src/app.js](src/app.js) — audio graphs, interactions, pattern playback and visuals.
- [src/styles.css](src/styles.css) — layout and responsive controls.

## License

No standalone LICENSE was found; confirm authorization before redistribution. Vite, Lucide and other dependencies retain their own licenses.
