# Bijli Guard: stage run sheet

## 30 minutes before

- [ ] Laptop and spare phone **charged**, chargers with you. USB cable plugged in.
- [ ] SMS bundle active on the phone (check the balance). App battery setting: **Unrestricted**. App open, Local Server **started**.
- [ ] **Download the deck as PDF or PowerPoint** (Share › Export on the deck page). It's online-only otherwise, and the Wi-Fi goes off during the demo.
- [ ] Put the gateway number on deck slide 5 and in `gateway.local.json` → `publicNumber`.
- [ ] Start everything (PowerShell, in the project folder):

```powershell
npm run phone
```

```powershell
npm start
```

- [ ] Text `JOIN TOPI` from your own phone. You should get the reply within a few seconds and see it in the Live SMS feed.
- [ ] Website, **Live board** section: **Reset**, then **Load demo homes**.
- [ ] Browser on `http://localhost:3001`, full screen (**F11**). Too big for the projector? **Ctrl + −**.
- [ ] If Android asks "allow this app to send many SMS?": **Always allow**.

## The pitch (about 3 minutes; the script is in each slide's speaker notes)

| Time | Slide | Point to land |
|---|---|---|
| 0:00 | 1 Cover | 200 is the most expensive number in Pakistan |
| 0:20 | 2 Problem | Rs 1,705 → Rs 3,690 → **Rs 11,910 extra** |
| 0:45 | 3 Who | Keypad phone, no data, no smart meter |
| 1:05 | 4 How | KHATRA before the cliff, SHAK when the bill is wrong |
| 1:30 | 5 Demo | Judges take out their phones |
| 2:30 | 6 Jugaad | Spare phone + laptop, no internet, one number to change |
| 2:45 | 7–9 | Evidence, who runs it, close |

## The demo (slide 5 → dashboard)

1. **Turn the laptop Wi-Fi off now.** Switch to the dashboard. The status line at the top says *Internet: off · still working*.
2. Judges text **`JOIN TOPI`** to the number. Replies arrive; their numbers appear in the households table (partly hidden).
3. Judges text **`START 4378 12`**, then **`METER 4521`**. They get **KHATRA!** with the rupee amount. Their phone appears on the cliff chart as a black square with its masked number.
4. One judge texts **`BILL 230`**. They get **SHAK**; point at *Over-billing evidence*.
5. Point at the KPI tiles: homes protected, rupees at stake, over-billing caught.

## If something breaks

| Problem | Do this |
|---|---|
| Judges' SMS don't arrive | Keep talking. Scroll to **Try it** → **Play the 60-second story** (same flow on screen). |
| Status line says *Gateway: phone not reachable* | Replug the USB cable, run `npm run phone` again, check the app is open. |
| Server window closed | `npm start` again; all data is saved. |
| A reply is slow | Normal for real SMS: say "real SMS over a real network." The queue sends one every ~1.2 s. |

## Likely judge questions

- **Why not an app?** The protected-tariff homes are the ones with keypad phones and no data. An app would miss the people this is for.
- **What if the government changes the rule to 250 units?** We change one number in `data/tariff.json`. The debate is live right now (ARY, Nov 2026).
- **Can't people send fake readings?** A fake reading only misleads themselves. For complaints, readings are dated evidence, not proof. Next step: meter photos from smartphones or a volunteer check.
- **How do families learn the number?** Printed on bills or meter-reading slips, mosque and union-council announcements, LHWs and school notices. Long term, a DISCO sends it with the bill.
- **How does it scale?** One phone handles a pilot of a few hundred homes. At scale, a 4-digit telco short code; the server stays the same.
- **Are your bill numbers accurate?** NEPRA 2026 slab rates, energy charge only. Taxes and fuel adjustments are left out, so the real penalty is *higher* than we show.
- **Privacy?** Data stays on the laptop. Numbers are partly hidden on screen. No cloud.
- **Why SMS in Roman Urdu?** It fits 160 characters, so it's one SMS and readable on any keypad phone. Urdu script would cut it to 70 characters per SMS.
