# Khabardar — SOFTCOM '27 GIKI hackathon (deadline 09:00, 2026-12-05)

Flood early warning over SMS. Design: `docs/superpowers/specs/2026-12-05-khabardar-design.md`.
Plan + progress checklist: `docs/superpowers/plans/2026-12-05-khabardar.md` (tick tasks as they land).

## Rules
- Node 24, **zero npm runtime dependencies** (venue internet is unreliable). Built-in `http`, `fs`, `node:test`.
- Front-end: vanilla HTML/CSS/JS in `public/`, no CDNs. Third-party browser libs (upgrades only) are
  copied into `public/vendor/` so the app works fully offline.
- Must work with laptop Wi-Fi off. The SMS gateway is an Android phone over USB (adb forward/reverse).
- SMS text: Roman Urdu/Pashto, ASCII only, ≤ 160 chars per single-part message (tested).
- Keep files small and focused; pure logic lives in `src/engine.js`, `src/parser.js`, `src/messages.js`.
- Commit after each working milestone.

## Commands
- `npm start` — server on http://localhost:3000 (simulator gateway by default)
- `npm test` — unit tests
- `npm run phone` — adb forward/reverse + register webhook (needs `gateway.local.json`, gitignored)
