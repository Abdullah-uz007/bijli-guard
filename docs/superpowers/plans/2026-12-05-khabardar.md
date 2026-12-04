# Khabardar Implementation Plan

> **For agentic workers:** execute inline (superpowers:executing-plans), task by task, ticking boxes.
> Hackathon deviation: steps give exact interfaces + test cases instead of full code listings;
> the committed tests are the code record. TDD still applies to Tasks 1–3.

**Goal:** SMS flood early-warning system for the Swat River that runs on a laptop + one Android phone, no internet.
**Architecture:** Node 24 server (no deps) with pure parser/engine modules, outbound SMS queue to an Android
gateway (or simulator), SSE-driven vanilla-JS dashboard.
**Tech Stack:** Node 24 (`http`, `fs`, `node:test`), vanilla HTML/CSS/JS, SMS Gateway for Android (local server).
**Spec:** `docs/superpowers/specs/2026-12-05-khabardar-design.md`

## Global Constraints
- Zero npm runtime dependencies; no CDN URLs; works with Wi-Fi off.
- SMS: ASCII Roman Urdu/Pashto; single-part ≤ 160 chars; imam announcement ≤ 306 chars (2 parts).
- Phones normalise to `+92XXXXXXXXXX`; simulator phones start with `SIM-`.
- Server port 3000. Android gateway reached at `http://127.0.0.1:8080` via `adb forward`.

## Shared data shapes
```
river = { river, defaultWaveSpeedKmh, places:[{id,name,km,aliases[]}], observers:[{phone,place,name}] }
cmd   = { cmd:'JOIN'|'IMAM'|'PANI'|'SAFE'|'MADAD'|'STOP'|'HELP', level?, place?, people?, note? }
state = { seq, subscribers:{[phone]:{place,role:'resident'|'imam',status:'none'|'safe'|'help',at}},
          observers:{[phone]:{place,name}}, readings:[{id,phone,place,level,at,trusted}],
          event:{status:'none'|'watch'|'pending'|'alert', openedAt, firstHigh:{[place]:at}, alerted:{[place]:at}},
          madad:[{id,phone,place,people,note,at,resolved}] }
outbound = { to, text, kind:'reply'|'alert'|'imam'|'clear' }
```

---

### Task 1: Parser — `src/parser.js`, `data/river.json`, `test/parser.test.js`
**Produces:** `normalizePhone(raw) → string`, `matchPlace(river, text) → place|null`, `parseSms(text, river) → cmd`
- [ ] Tests: `0300-1234567`, `923001234567`, `+92 300 1234567` → `+923001234567`; `SIM-A` unchanged.
- [ ] Tests: `matchPlace` finds `mingora`, `Fizagat`→Mingora, `mingra` (1 typo)→Mingora, `xyz`→null.
- [ ] Tests: `join mingora`→JOIN/mingora; `SHAMIL swat`→JOIN/mingora; `imam bahrain`→IMAM; `pani 4`→PANI level 4;
      `OBA 5 kalam`→PANI 5 kalam; `pani 9`→HELP; `safe`/`mehfooz`→SAFE; `madad 5 school ke paas`→MADAD people 5
      note "school ke paas"; `help`→MADAD; `stop`→STOP; `hello`→HELP; empty→HELP.
- [ ] Implement, `npm test` green, commit.

### Task 2: Messages — `src/messages.js`, `test/messages.test.js`
**Produces:** `msg.{joined, imamJoined, unknownPlace(river), readingAck, readingUnverified, safeAck, madadAck(id),
stopped, help, alert(placeName, etaMin), imamAnnouncement(placeName, etaMin), allClear(placeName)}`, `isAscii(text)`
- [ ] Tests: every template ASCII; single-part ≤ 160 with longest place name ("Khwazakhela") and eta 999;
      `alert(x, 0)` contains `ABHI`; imam ≤ 306 and contains Urdu + Pashto lines.
- [ ] Implement, test, commit.

### Task 3: Engine — `src/engine.js`, `test/engine.test.js`
**Consumes:** parser, messages. **Produces:** `createState(river)`, `handleSms(state, river, {from,text,at}) → outbound[]`,
`sendAlert(state, river, now) → outbound[]`, `allClear(state, river, now) → outbound[]`,
`speedInfo(state, river) → {kmh, measured}`, `computeEtas(state, river, now) → {[place]: etaMin}`,
`resolveMadad(state, id) → bool`, `addObserver(state, phone, place, name)`
- [ ] Tests: JOIN registers + reply; unknown place → unknownPlace reply; STOP removes.
- [ ] Tests: untrusted PANI 5 → reading trusted:false, no alert, unverified reply.
- [ ] Tests: observer PANI 3 → watch; PANI 4 → pending, no alert SMS; `sendAlert` then alerts places ≥ front km,
      nearest first, imam before residents, each place once.
- [ ] Tests: observer PANI 5 → auto alert. Two observers ≥ 4 at different places → auto alert.
- [ ] Tests: speed measured = Δkm/Δh between two most downstream firstHigh (Khwazakhela t0, Charbagh t0+30min → 30 km/h);
      single report → default 20, measured false; ETA Mingora from Charbagh front = 30 min; front place = 0.
- [ ] Tests: SAFE/MADAD update subscriber status; MADAD creates numbered request; resolveMadad.
- [ ] Tests: allClear messages every alerted place's subscribers, event back to none.
- [ ] Implement, test, commit.

### Task 4: Server, clock, store, gateway — `server.js`, `src/{clock,store,gateway}.js`, `package.json`
**Produces:** HTTP API on :3000 — `GET /api/state`, `GET /api/stream` (SSE `update` snapshot, `sim` {to,text}),
`POST /api/sms/incoming` (Android webhook; accepts `payload.message|text` + `payload.phoneNumber`),
`POST /api/sim/send {from,text}`, `/api/alert/send`, `/api/alert/clear`, `/api/madad/resolve {id}`,
`/api/observers {phone,place,name}`, `/api/clock {speed}`, `/api/reset`.
- clock: `createClock() → {now(), setSpeed(f), speed}` (rebases on change).
- store: `createStore(file, river) → {state, log, addLog(entry), save(), reset()}`, debounced JSON save, log capped 300.
- gateway: `createGateway(cfg, onSim) → {send(to,text) → Promise, mode, health()}`; `SIM-` → simulator immediately;
  else Android `POST {url}/message` basic auth, sequential queue, 1.2 s spacing, 2 retries; log status sent/failed.
- [ ] Smoke test with curl: sim JOIN → reply over SSE; PANI scenario → alerts in log. Commit.

### Task 5: Dashboard — `public/{index.html,style.css,app.js}`
- [ ] Header: name, gateway pill, "Internet: not needed" (navigator.onLine), demo speed toggle ×1/×60, number banner.
- [ ] Vertical river SVG: place nodes coloured by level, counts (residents/safe/help), ETA countdown, surge front.
- [ ] Alert card (status text, Send alert, All clear), rescue list (resolve), live SMS feed (in/out, status).
- [ ] Simulator drawer: persona phones (observers + residents), send box, per-phone inbox; "Run demo scenario"; reset.
- [ ] Browser check via simulator end-to-end. Commit.

### Task 6: Real phone — `scripts/phone.js`, `gateway.local.json` (gitignored)
- [ ] Verify SMS Gateway local API + webhook format from its docs.
- [ ] Script: `adb forward tcp:8080 tcp:8080`, `adb reverse tcp:3000 tcp:3000`, register webhook
      `http://127.0.0.1:3000/api/sms/incoming` for `sms:received`, print health.
- [ ] Real SMS end-to-end (phone texts itself / user's phone). Commit.

### Task 7: Upgrades (only if Tasks 1–6 done)
- [ ] 3D valley view (Three.js vendored into `public/vendor/`), surge front animation.
- [ ] QR handoff of open rescue requests (QR lib vendored).
- [ ] Optional BYOK sitrep button (key in localStorage, online only, never in warning path).

### Task 8: Stage
- [ ] Demo scenario rehearsal script, README, pitch deck, final commit.
