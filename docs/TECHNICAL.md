# Bijli Guard: technical documentation

SOFTCOM ’27 Hackathon · Theme 01: **Jugaad 2.0, innovation through constraints**.

## 1. User, problem, solution, outcome

| | |
|---|---|
| **User** | A low-income household using close to 200 units a month, with a **keypad phone**, **no data package** and **no smart meter**. This is exactly the population the protected tariff exists for. |
| **Problem** | Using ≤ 200 units in each of the last 6 months makes a home *protected* (2026: Rs 10.54 / 13.01 per unit). One month above 200 means non-protected rates (Rs 22.44 / 28.91 / 33.10 …) until 6 straight months ≤ 200. At 150 units that is **Rs 11,910 extra over 6 months**, energy charge only. Families learn this from the bill, too late to act, and have no record to dispute an over-read meter. |
| **Solution** | An SMS service. The family texts its meter reading once a week. Bijli Guard projects the month, warns before the 200 line (**KHATRA**) with the rupee penalty and a daily unit budget, and checks every bill against the family's own dated readings (**SHAK** + complaint reference). A dashboard turns the readings into area-level over-billing evidence. |
| **Outcome (demo)** | A real keypad or smartphone texts the gateway number; replies arrive as normal SMS; the home appears on the live dashboard. The local build runs with the laptop's Wi-Fi switched off. The hosted build is reachable at the deployment URL, with the simulator for anyone without the phone. |

## 2. Implementation strategy

1. **Design from the constraint, not the feature list.** The user owns a keypad phone, so the whole product is SMS. Every reply must fit one 160-character GSM-7 SMS, so the text is Roman Urdu (Urdu script would cut an SMS to 70 characters). This is enforced by a unit test.
2. **Pure logic, thin edges.** The parser, tariff, engine and message modules are pure functions with no I/O. Time is passed in rather than read, so behaviour is deterministic and unit-tested. The server, gateway and dashboard are thin layers around them.
3. **Zero dependencies.** Node.js built-ins only (`http`, `fs`, `node:test`), and vanilla HTML/CSS/JS with no CDN. Nothing to download at a venue with no internet, nothing to break, and it starts instantly on an old laptop.
4. **One gateway interface, three transports.** The same queue sends through the simulator, a phone over USB, or a phone through a cloud relay. The demo never depends on one network path.
5. **Data in one file.** Tariff slabs, the 200 limit, the 6-month penalty and the risk threshold live in `data/tariff.json`. The rule is under active government review (a 250-unit limit has been proposed), so a policy change is a one-line edit.

## 3. Architecture

```
 keypad / any phone ──SMS──►  Android phone running "SMS Gateway for Android" (open source)
                                   │
          ┌────────────────────────┴─────────────────────────┐
   (a) OFFLINE: USB cable                               (b) HOSTED: phone's mobile data
   adb forward 8080 (laptop → phone API)                cloud relay api.sms-gate.app
   adb reverse 3001 (phone → laptop webhook)            webhook → https://<deployment>/api/sms/incoming?key=…
          └────────────────────────┬─────────────────────────┘
                                   ▼
            Node.js server (server.js): parser → engine → outbound queue → gateway
                      │ JSON state file            │ Server-Sent Events
                      ▼                            ▼
               data/state.json            dashboard (public/), simulator
```

| Module | Responsibility |
|---|---|
| `src/parser.js` | SMS text → command (`JOIN`, `START`, `METER`, `BILL`, `HISAAB`, `STOP`), keyword synonyms (e.g. `SHURU`, `HISAB`), tolerant spacing (`M4521`), phone normalisation to `+92…` |
| `src/tariff.js` + `data/tariff.json` | Slab-by-slab energy charge (protected / non-protected) and the 6-month penalty |
| `src/engine.js` | Household state machine: billing cycle, projection, risk status, over-billing check, protected-status history, reminders |
| `src/messages.js` | Every SMS string; GSM-7-safe; ≤ 160 characters |
| `src/gateway.js` | Outbound queue: simulator delivery, or HTTP to the phone (local `POST /message`, cloud `POST /messages`), 1.2 s spacing, 2 retries, delivery status per message |
| `src/store.js`, `src/clock.js`, `src/seed.js` | Debounced JSON persistence; demo clock (`+1 day`); 24 deterministic demo homes |
| `server.js` | REST API, webhook, SSE live updates, static files, phone masking, admin-key checks |
| `public/` | Dashboard: 200-unit cliff chart, KPIs, over-billing evidence, households, live SMS feed, SMS simulator |
| `scripts/phone.js`, `scripts/webhook.js` | Connect the phone over USB; register the cloud webhook for a deployment |

## 4. Core algorithms

**Billing cycle.** `START <reading> <day>` fixes the cycle start at the given day of the month (this month, or last month if that day hasn't come yet).

**Projection.** `used = latest − start`, `days = round(Δt / 1 day) ≥ 1`, `projected = round(used / days × 30)`.

**Status.**
- `crossed` when used > 200.
- `risk` when projected > 180 (the configurable risk threshold).
- `safe` otherwise.

**Daily budget.** `(200 − used) / (30 − days)` units per day for the rest of the cycle.

**Penalty shown.** `6 × (bill_nonprotected(u) − bill_protected(u))`, where `u = min(projected, 200)`.

**Bill estimate.** Progressive slabs: units in each slab × that slab's rate. Protected rates apply only to a protected home at ≤ 200 units.

**Over-billing check.** On `BILL <units>`, the family's own estimate is the cycle projection. A bill is flagged when `billed > own + max(10, 8 % × own)`. The flag stores the excess units, the rupee difference and a reference `BG-<n>`. The month's billed units enter the 6-month history, so the reply also shows that an over-read bill can cost protected status.

**Protected status.** Every one of the last 6 recorded months must be ≤ 200. Months still needed = 6 − (current streak of months ≤ 200).

## 5. API

| Method and path | Purpose |
|---|---|
| `GET /api/state` | Full snapshot (homes, areas, flags, SMS log, clock, gateway health). Real numbers masked as `0300 ***4567` |
| `GET /api/stream` | Server-Sent Events: a new snapshot on every change |
| `POST /api/sms/incoming` | Webhook from the SMS gateway (`payload.sender`, `payload.message`). Requires `?key=` when `WEBHOOK_KEY` is set |
| `POST /api/sim/send` | Simulator SMS; only `SIM-…` phones, so it can never text a real number |
| `POST /api/remind`, `/api/clock`, `/api/demo/seed`, `/api/reset` | Admin actions; need the `x-admin-key` header when `ADMIN_KEY` is set |

## 6. Theme 01 requirements, point by point

| Design for | How Bijli Guard meets it |
|---|---|
| **Limited or unreliable connectivity** | The user needs only GSM SMS: no data, works on 2G, store-and-forward. The offline build needs no internet anywhere: the phone and laptop talk over a USB cable, and the dashboard loads nothing from the web. |
| **Low-end devices and restricted resources** | Any keypad phone is a full client. The server is ~30 KB of JavaScript with zero dependencies and runs on an old laptop. The phone gateway is any Android 5.0+ phone. |
| **Minimal cost and infrastructure** | Rs 0 software and cloud cost for the offline build; one SMS bundle. The hosted build runs on a free tier. No smart meter: the family reads the meter it already has. |
| **Everyday tools and familiar technologies** | SMS, the electricity bill, the meter on the wall, Roman Urdu. Nothing to install or learn beyond four words. |
| **“Does it still work when conditions get tough?”** | Yes, by design. Laptop Wi-Fi off: the system keeps working. SMS fails on stage: the simulator runs the same pipeline. Rule changes: one number in a JSON file. |

## 7. Responsible development

- **User data.** Phone numbers are masked before they leave the server; the state file and gateway credentials are gitignored. In the offline build nothing leaves the laptop.
- **No misuse of the SMS gateway.** A loop guard never answers Bijli Guard’s own messages or operator senders and caps replies at 12 per number per 10 minutes, so a gateway texting itself can’t loop. The simulator can only address `SIM-…` phones. Bulk reminders and resets need the admin key on a hosted deployment. The webhook needs a secret key.
- **Honest capability.** Demo homes are labelled as demo data and generated deterministically. Bill figures are energy charge only and say so. Over-billing flags are evidence for a complaint, not proof.
- **AI usage.** None. The rules reward AI only where it serves a purpose, and this problem is arithmetic plus reach, so we kept it deterministic and auditable.

## 8. Testing

`npm test` runs 22 `node:test` cases:
- **Parser:** formats, synonyms, bad input.
- **Messages:** every SMS ≤ 160 characters and GSM-7 safe, worst-case values included.
- **Tariff:** slab maths, the cliff at 201, the 6-month penalty.
- **Engine:** registration, cycle dates, safe, risk and crossed statuses, low readings, matching and over-billed bills, protected-status history, reminders, STOP.

End-to-end runs go through the API and the dashboard's scripted demo story. Real SMS take the same path through the gateway webhook (`POST /api/sms/incoming`) as simulated ones.

## 9. Deployment

- **Offline (stage / village):** `npm run phone`, then `npm start`.
- **Hosted:** Render free web service from `render.yaml` (start `node server.js`, `SEED_DEMO=1`). For real SMS on the hosted build:
  1. Set `GATEWAY=cloud`, `GATEWAY_USER` and `GATEWAY_PASS` (cloud credentials from the app), `WEBHOOK_KEY`, `ADMIN_KEY` and `PUBLIC_NUMBER` in the Render dashboard.
  2. Run `node scripts/webhook.js https://<deployment>`.

## 10. Limits and next steps

- **Bill figures:** energy charge only (taxes, FPA, fixed charges excluded), so real penalties are higher. Slab benefits are simplified to progressive slabs.
- **Readings:** self-reported. Next: meter-photo readings on smartphones and volunteer spot checks.
- **Lifeline tariff:** not modelled yet. Next: lifeline consumers and multiple DISCO tariffs.
- **Scale:** a personal SIM suits pilots. Scale needs a 4-digit telco short code.
- **Accessibility:** next, a voice call (IVR) in Urdu and Pashto for families who can't read SMS.

## Attribution

- SMS transport: **SMS Gateway for Android** by capcom6 (open source, github.com/capcom6/android-sms-gateway), used unmodified as an installed app.
- Tariff figures: NEPRA 2026 residential tariff as reported by Pakistan Observer and The Express Tribune.
- Protected-consumer rule: K-Electric clarification as reported by ARY News.
