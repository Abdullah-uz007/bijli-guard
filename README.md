# ⚡ Bijli Guard

**One unit over 200 can cost a Pakistani family Rs 11,910. Bijli Guard texts them before it happens.**

SOFTCOM ’27 Hackathon, GIK Institute · Theme 1: **Jugaad 2.0**. Built by Abdullah (BS Computer Science, UET Peshawar).

**Live demo:** https://bijli-guard.onrender.com (free tier: the first visit after a quiet spell can take ~50 s to wake up).
Open **📱 SMS simulator** at the bottom and press **▶ Play demo story**, or text from a virtual phone.

---

## The problem

A household that uses **200 units or less in each of the previous six months** is a *protected* consumer and pays
much lower rates. Cross 200 **once** and it pays non-protected rates until it has six straight months at or under 200 again.

| 150 units a month | Energy charge |
|---|---|
| Protected (Rs 10.54 / 13.01 per unit) | **Rs 1,705** |
| Non-protected, after crossing 200 once (Rs 22.44 / 28.91 per unit) | **Rs 3,690** |
| Extra over the 6-month penalty | **Rs 11,910**, before taxes |

Families find out when the bill arrives, when nothing can be changed. Meter over-reading can push a careful home
over the line, and families keep no record to complain with.

Sources: NEPRA residential tariff 2026 as reported by Pakistan Observer and Express Tribune; protected-consumer rule as
clarified by K-Electric and reported by ARY News (Nov 2026: the government is debating raising the limit to 250).

## Who it is for

A low-income household close to the 200-unit line, with **a keypad phone, no data package and no smart meter**.
That is exactly the population the protected tariff exists for.

## How it works: plain SMS

| The family texts | Bijli Guard replies (Roman Urdu, one SMS) |
|---|---|
| `JOIN TOPI` | Registered; asks for the last bill’s reading |
| `START 4378 12` | Cycle starts at reading 4378, taken on the 12th |
| `METER 4521` (weekly) | Units so far, projected month, bill estimate, daily unit budget. If heading over: **KHATRA!** with the 6-month rupee penalty |
| `BILL 230` (when the bill comes) | Compares with the family’s own readings. Over by more than 10 units or 8 %: **SHAK** with the excess, rupee difference and a complaint reference (PESCO 118) |
| `HISAAB` | Last 6 bills and protected status |
| `STOP` | Unsubscribe |

The coordinator’s dashboard shows **the 200-unit cliff** (every home by projected units, grouped by area), homes at
risk and the rupees at stake, over-billing evidence by area, a households table and the live SMS feed.

## Why it is Jugaad

```
any phone --SMS--> spare Android phone (open-source "SMS Gateway for Android")
                         |  USB cable: adb forward 8080, adb reverse 3001
                         v
              laptop: Node.js server, zero npm dependencies  --live-->  dashboard
```

- **Works with the internet switched off.** Everything runs on the laptop and the phone’s GSM connection.
- **No cloud bill, no app to install, no smart meter.** The family reads the meter it already has.
- **Rule changes are one number.** Limit, penalty months, cycle length and slab rates live in `data/tariff.json`.

## Run it

Needs Node.js 22 or newer. No `npm install` is needed; there are no dependencies.

```powershell
npm start        # http://localhost:3001  (simulator mode unless gateway.local.json says android)
npm test         # 22 unit tests: parser, SMS length, tariff maths, household engine
```

In the dashboard, open **📱 SMS simulator** at the bottom: load 24 demo homes, play the 60-second demo story, or
text from virtual phones.

### Connect a real phone

1. Install the APK of **SMS Gateway for Android** from github.com/capcom6/android-sms-gateway/releases.
2. Enable USB debugging, plug the phone in, accept the prompt. In the app, turn on **Local Server** and tap Start.
3. Copy `gateway.local.example.json` to `gateway.local.json` and fill in the password shown in the app and the
   SIM’s number (it appears on the dashboard banner). This file is gitignored.
4. `npm run phone`: sets up the USB tunnels and registers the incoming-SMS webhook. Then restart `npm start`.

The webhook goes to `http://127.0.0.1:3001` through `adb reverse`, because the app only allows plain HTTP to 127.0.0.1.

### Deploy (hosted demo)

`render.yaml` deploys a free Render web service (`node server.js`, demo homes pre-loaded). For real SMS on the hosted
build, switch the app to its cloud mode, set `GATEWAY=cloud`, `GATEWAY_USER`, `GATEWAY_PASS`, `WEBHOOK_KEY`,
`ADMIN_KEY` and `PUBLIC_NUMBER` in Render, then run `node scripts/webhook.js https://<your-deployment>`.
On a hosted build, phone numbers are masked server-side, the simulator can only text `SIM-…` phones, and
reset/seed/reminder actions need the admin key.

Full details: [docs/TECHNICAL.md](docs/TECHNICAL.md).

## Attribution

SMS transport: **SMS Gateway for Android** by capcom6 (open source, github.com/capcom6/android-sms-gateway), used
unmodified. Tariff figures: NEPRA 2026 residential tariff (via Pakistan Observer, The Express Tribune). Protected
rule: K-Electric clarification (via ARY News).

## Project layout

| Path | What it does |
|---|---|
| `src/parser.js` | SMS text → command; phone number normalisation |
| `src/engine.js` | Household logic: cycle, projection, risk, over-billing check, protected status |
| `src/tariff.js`, `data/tariff.json` | Slab-by-slab bill estimate and the 6-month penalty |
| `src/messages.js` | Every SMS text, GSM-7 safe and ≤ 160 characters (tested) |
| `src/gateway.js` | Outbound SMS queue to the Android gateway, simulator delivery |
| `src/store.js`, `src/clock.js`, `src/seed.js` | Persistence, demo clock, demo homes |
| `server.js` | HTTP API, live updates (SSE), static dashboard |
| `public/` | Dashboard (vanilla HTML/CSS/JS) |
| `scripts/phone.js` | USB hookup for the Android gateway |

## Honest limits

- Bills are **energy charge only**: taxes, fuel price adjustment and fixed charges are excluded, so real penalties
  are higher. Slabs are applied progressively, a simplification of NEPRA’s slab-benefit rules.
- Readings are self-reported; for complaints they are dated evidence, not proof. A meter photo (smartphones) or a
  volunteer check would strengthen it.
- Lifeline consumers (≤ 100 units with small sanctioned load) have their own tariff, not yet modelled.
- A personal SIM is for pilots; scale needs a telco short code.
