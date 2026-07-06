# TapBloom

TapBloom is an original browser rhythm toy inspired by the spirit of playful tap instruments: click, drag, touch, or press letter keys to trigger generative Web Audio notes and kinetic canvas visuals.

## Features

- No borrowed samples or external art assets; sounds are synthesized in the browser.
- Pointer, touch, and keyboard note input.
- Ambient bed, drifting auto-notes, tempo control, scale selector, recording, and loop playback.
- Responsive canvas visuals built for desktop and mobile.
- Vite build output that can deploy directly to Cloudflare Pages.

## Local development

```bash
npm install
npm run dev
```

## Cloudflare Pages

Use these settings when creating the Pages project:

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: repository root

The included `wrangler.toml` also declares the Pages output directory for Wrangler-based workflows.
