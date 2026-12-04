# Khabardar — Flood early warning over SMS (design)

SOFTCOM '27, GIKI — Theme 1: Jugaad 2.0. Approved 2026-12-05 01:05. Deadline 09:00.

## Problem and users
Flash floods on the Swat River (2022, 2025) reach villages and tourists with little or no warning.
Mobile data fails first; SMS on 2G keeps working and is store-and-forward.

| User | Device | What they do |
|---|---|---|
| Nigraan (observer) | keypad phone, upstream bridge | reads painted marks 1–5 on a pillar, texts `PANI 4` |
| Resident / hotel / tourist | any phone | `JOIN MINGORA`, receives warning, replies `SAFE` or `MADAD 5` |
| Imam | any phone | `IMAM MINGORA`, receives a loudspeaker announcement to read |
| Coordinator (PDMA / Rescue 1122) | laptop | dashboard: approve alerts, all-clear, rescue list |

## SMS commands (case-insensitive; first word decides)
| Command | Synonyms | Effect |
|---|---|---|
| `JOIN <place>` | SHAMIL, REG | subscribe as resident of place |
| `IMAM <place>` | MASJID | subscribe as imam of place |
| `PANI <1-5> [place]` | OBA, WATER, LEVEL | river reading; trusted only from a registered observer |
| `SAFE` | MEHFOOZ, MAHFOOZ, KHAIR, THEEK | mark sender safe |
| `MADAD [people] [note]` | HELP, MARASTA, BACHAO, SOS | rescue request |
| `STOP` | BAND | unsubscribe |
| anything else | | help text |

Place names match aliases in `data/river.json` (case-insensitive, tolerant of 1–2 typos).
Phone numbers normalise to `+92…`; simulator numbers start with `SIM-`.

## Decision rules
- River = ordered places with km from Kalam: Kalam 0, Bahrain 35, Madyan 45, Khwazakhela 70,
  Charbagh 85, Mingora 100, Barikot 118, Chakdara 140 (approximate).
- Levels: 1–2 normal, 3 watch, 4 warning, 5 danger.
- Trusted reading ≥ 3 opens an event (`watch`). Trusted 4 → `pending` (coordinator must approve).
  Trusted 5, or trusted ≥ 4 at two different places → alert sends automatically.
- Untrusted readings are logged and shown as unverified; they never trigger SMS.
- Front = most downstream place with a trusted reading ≥ 4 (first time it hit ≥ 4).
- Wave speed: measured from the two most downstream ≥ 4 places, (Δkm / Δt), accepted if 2–80 km/h;
  otherwise default 20 km/h, labelled "estimate".
- ETA(place) = front time + (km(place) − km(front)) / speed. Front place itself = "ABHI" (now).
- Alert goes to every place with km ≥ front km not yet alerted, nearest first, imams first within a place.
- All-clear goes to every alerted place and closes the event.
- Every single-part SMS is GSM-7 (Roman Urdu, ASCII) and ≤ 160 chars. Imam announcement may be 2 parts.

## Architecture
```
keypad phones --SMS--> spare Android phone (SMS Gateway for Android, local server)
                           | USB: adb forward tcp:8080, adb reverse tcp:3000
                           v
            Laptop: Node 24 server (no npm deps) --SSE--> dashboard (browser)
            parser -> engine -> outbound queue -> gateway (android | simulator)
```
- `src/parser.js` text → command. `src/engine.js` state machine above (pure, injected clock).
- `src/messages.js` SMS templates + length guard. `src/store.js` state + debounced JSON persistence.
- `src/gateway.js` outbound queue (~1.2 s spacing for Android), Android HTTP client, simulator delivery.
- `server.js` static files, `/api/*` JSON endpoints, `/api/stream` SSE, webhook `/api/sms/incoming`.
- Clock with demo speed factor (×1 / ×60) so countdowns and measured speed play out on stage.
- Simulator: virtual phones on the dashboard; same pipeline as real SMS. Stage fallback.

## Dashboard
Header (name, gateway status, "Internet: not needed" badge, demo-speed toggle, big "Text JOIN MINGORA to …"
banner); vertical river with per-place level, subscriber/safe/help counts and ETA countdown; animated
surge front; alert card (status, Send alert, All clear); rescue list (MADAD, mark rescued); live SMS feed;
simulator drawer with persona phones and one-click demo scenario; reset.

## Upgrades (only after core works end-to-end)
1. 3D valley view (Three.js, vendored locally) with flood front moving downstream.
2. QR handoff: dashboard shows QR of open rescue requests; volunteer scans offline.
3. Optional BYOK situation report: with the coordinator's own API key (kept in localStorage), turn the
   event log into a PDMA sitrep (English + Urdu). Never in the warning path.

## Testing
`node --test` on parser, engine (policy, speed, ETA, routing), messages (length ≤ 160).
Browser check of the dashboard via simulator. Real phone end-to-end once the gateway is connected.

## Risks
Gateway app fails → simulator. Android "app is sending many SMS" prompt → tap Always allow.
Carrier spam filters → keep demo to a few dozen SMS. Pashto strings → user verifies wording.

## Out of scope
Smartphone app for villagers, login, map tiles, multiple rivers, cloud deploy, cell broadcast.
