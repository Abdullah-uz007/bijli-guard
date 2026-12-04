# Bijli Guard — design (replaces the Khabardar flood idea, 01:50)

User picked Bijli Guard from the idea list; architecture (Node server, Android SMS gateway over USB,
simulator, SSE dashboard) is unchanged from `2026-12-05-khabardar-design.md`. Only the domain logic changes.

## Problem
Pakistani homes using ≤ 200 units in each of the previous 6 months are "protected" (2026: Rs 10.54 /
13.01 per unit). One month above 200 → non-protected rates (Rs 22.44 / 28.91 / 33.10 …) until 6 straight
months ≤ 200. At 150 units/month that is ~Rs 11,900 extra over 6 months (energy charge only).
Families learn this only when the bill arrives. Meter over-reading is common and people keep no records.

## User
Low-income household with a keypad phone (exactly the protected-tariff population). No app, no data.

## SMS commands
| Command | Meaning |
|---|---|
| `JOIN <area>` | register (area for the dashboard, default PESHAWAR) |
| `START <reading> <day>` | last bill's present reading and its reading day-of-month (cycle start) |
| `METER <reading>` | today's meter reading → units so far, projection, bill estimate, daily budget, warning |
| `BILL <units>` | units on the new bill → over-billing check vs own readings, closes month into history |
| `HISAAB` | last 6 months + protected status |
| `STOP` / anything else | unsubscribe / help |

## Rules
- Tariff in `data/tariff.json` (limit 200, penalty 6 months, cycle 30 days, slab rates). Progressive slab
  calculation, energy charge only (taxes, FPA, fixed charges excluded → estimates are "at least").
- Projection = used / days elapsed × 30. Status: `safe` (proj ≤ 180), `risk` (180 < proj ≤ 200 or proj > 200
  while used ≤ 200), `crossed` (used > 200).
- Risk/crossed replies state the 6-month penalty in rupees and the daily unit budget for the rest of the cycle.
- Over-billing: billed units > own estimate at cycle end by more than max(10 units, 8 %) → flag with
  excess units + rupee difference + ready complaint reference (PESCO 118).
- Protected status: every recorded month in the last 6 ≤ 200.

## Dashboard
"The 200-unit cliff" chart (every home as a dot by projected units, cliff line at 200); households table;
area panel with over-billing evidence (flags, excess units, Rs); "Rs at risk this month" counter;
live SMS feed; simulator; demo controls (seed demo homes, +1 day, send weekly reminder, reset).
