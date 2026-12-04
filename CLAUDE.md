# Bijli Guard — SOFTCOM '27 GIKI hackathon (Theme 1: Jugaad 2.0, deadline 09:00, 2026-12-05)

SMS service that warns households before they cross the 200-unit protected-tariff limit and catches
over-billing. Design: `docs/superpowers/specs/2026-12-05-bijli-guard-design.md` (architecture from the
earlier Khabardar spec; flood idea dropped at 01:20 as "too common").

## Rules
- Node 24, **zero npm runtime dependencies**. Built-in `http`, `fs`, `node:test`. Works with Wi-Fi off.
- Front-end: vanilla HTML/CSS/JS in `public/`, no CDNs.
- SMS: Roman Urdu, GSM-7 safe, ≤ 160 chars (tested in `test/messages.test.js`).
- Tariff numbers live only in `data/tariff.json` (NEPRA 2026, energy charge only).
- Port **3001** (3000 is taken by the user's VPN service). Preview config name: `bijli-guard`.
- SMS gateway: "SMS Gateway for Android" (capcom6) local server over USB — `npm run phone` does
  `adb forward tcp:8080`, `adb reverse tcp:3001` and registers the webhook (HTTPS required except 127.0.0.1).
- `gateway.local.json` holds the app password: gitignored, the user fills it in; never print it.
- Commit after each working milestone.

## Commands
- `npm start` — server on http://localhost:3001 (simulator unless gateway.local.json says android)
- `npm test` — unit tests
- `npm run phone` — connect the Android gateway over USB
