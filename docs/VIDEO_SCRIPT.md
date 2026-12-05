# Bijli Guard: the video pitch (about 8 minutes; the brief allows 5–10)

There is **no live pitch**: this video is the whole evaluation, so it must show the problem, the user, the
solution, why it matters, and a working demo on its own.

Everything happens on **one screen: the website** (`http://localhost:3001`). It already holds the problem, the
solution, the live board and a simulator. The real phone appears in the middle, picture-in-picture.
🎬 = what's on screen. 🎙️ = what you say (≈ 950 words, calm pace).

---

## Setup (10 minutes before you press record)

1. **Spare phone** (Redmi, SIM **0342 5627559**): plugged into the laptop by USB, SMS Gateway app open,
   **Local server on → START SERVICE**. If the cable was unplugged, run `npm run phone` again.
2. **Server:** `npm start` in the project folder (or leave the one Claude started). The top-right status line must say
   **GATEWAY: PHONE · USB**.
3. **Clean board:** on the website, **Live board → Reset → Load demo homes**.
4. **Second phone** (yours or a friend's, **with SMS balance**): save **0342 5627559** as *Bijli Guard*.
   Start its screen recorder (Android quick settings → Screen recorder).
5. **Laptop recording:** Windows **Snipping Tool → Record** (Win + Shift + R), microphone on, whole browser window.
   Browser zoom 100 %, full screen (F11), notifications off (Focus / Do not disturb).
6. Scroll the website back to the top.

> No second phone? Do section 4 with the **Try it** keypad phone on the website and say the ⚠️ line.
> Never present the simulator as a real phone.

---

## 1. Hook (0:00–0:30) · website hero

🎬 Top of the page: the giant **200**.

🎙️ "Assalam-o-alaikum. I'm Abdullah, from UET Peshawar, and this is **Bijli Guard**, built for SOFTCOM ’27,
Theme 1, Jugaad 2.0.

There is one number that can cost a poor family in Pakistan almost twelve thousand rupees: **two hundred**.
Bijli Guard warns them before they cross it, with nothing more than a plain SMS."

## 2. The problem (0:30–1:40) · section 01, then drag the meter

🎬 Click **Problem** in the top bar. Point at the three numbers.

🎙️ "Homes that use two hundred units or less every month are *protected* and pay the lowest rates, about
ten and thirteen rupees a unit. Go over two hundred **even once** and the home loses that status: it pays
twenty-two to twenty-nine rupees a unit, **for the next six months**.

So a family that normally uses 150 units pays seventeen hundred rupees. After one bad month, a wedding,
a heatwave, or a wrong meter reading, the same 150 units cost thirty-seven hundred. **Eleven thousand nine
hundred rupees extra**, before taxes."

🎬 **Drag the meter** slowly from 150 → 190 → **201**. The box flips black and jolts.

🎙️ "Watch what one unit does. At 190 units the bill is about twenty-two hundred rupees. At **201**, it jumps to
over five thousand, and the next six months are gone with it. And families only find out when the bill
arrives, when nothing can be changed."

## 3. The user and the solution (1:40–2:40) · section 02, “Four words”

🎬 Click **How it works**. Point at each column.

🎙️ "We built this for one specific person: a family close to the line, with a **keypad phone**, no internet
package and no smart meter. So: no app. Only SMS.

They register once with **JOIN** and their area, and send the reading from their last bill with **START**.
Every week they read the meter on the wall and text **METER** and the number. Bijli Guard works out their
pace and projects the month. If they're heading over two hundred, the reply starts with **KHATRA**, says what
crossing would cost, and gives a daily budget. When the bill arrives they text **BILL**. If the bill is higher
than their own dated readings, they get **SHAK**: the extra units, the extra rupees, and a complaint
reference for PESCO. Every reply is Roman Urdu and fits in one SMS."

## 3½. Why we measure instead of guessing (2:40–3:40) · stay on “Four words”, or the drag-the-meter box

Our differentiator. Another approach to this problem predicts usage from the weather (“June and July are
hot, so consumption goes up”). **Don't name anyone**; just make the case for measuring. Every judge who has
seen both will connect the dots.

🎙️ "A natural idea is to predict a family's usage from the weather: June and July are hot, so bills go up.
We deliberately didn't, for four reasons.

**One:** a forecast predicts the *average* home, not *this* home. The cliff is about one family's meter. If it's
a hot week, their weekly reading already shows it. The heat is in the meter.

**Two:** what really pushes a home over two hundred is often not the weather at all. A wedding. Guests for
Eid. A new fridge. An electric heater in January when the gas pressure drops. Or a meter reader writing the
wrong number. A weather report sees none of that. The meter sees all of it.

**Three:** a forecast needs internet, and our users don't have it. Bijli Guard works on a keypad phone with
no data at all.

**Four:** a guess can give false comfort. 'It's November, you're fine', while this particular home is
already at 187 units.

So we don't guess. **We measure.**"

*(If a judge might ask: weather could still help in the first days of a month, before the second reading.
That would be a server-side add-on; the family's phone would still need nothing.)*

## 4. Live demonstration with a real phone (3:40–6:10) · Live board + phone in the corner

🎬 **Turn the laptop Wi-Fi OFF on camera** (taskbar). Click **Live board**. Point at the status line:
**INTERNET: OFF · STILL WORKING** and **GATEWAY: PHONE · USB**.

🎙️ "Now the real thing, and I've just switched off the laptop's internet. This is the board an NGO, a union
council or a PESCO office would use. Each mark on this chart is a home, placed by how many units it's heading
for this month. The hatched area past two hundred is the cliff. These are demo homes, so you can see a
neighbourhood."

🎬 On the second phone, send to Bijli Guard, one at a time (wait for each reply, a few seconds each):

| Send | What to point at |
|---|---|
| `JOIN TOPI` | the reply on the phone; a notice slides in; a new **inverted row** in Households (number masked) |
| `START 4378 12` | the reply: *Mahina shuru… (12 Nov)* |
| `METER 4478` | *100 units in 23 days… 130 units… 14.3 a day*; a **black square** appears on the chart |
| `METER 4521` | **KHATRA!** with Rs 15,440; the square jumps right, next to the cliff |
| `BILL 230` | **SHAK:** 43 units extra, Rs 3,942, ref BG-…; point at **Over-billing evidence** |

🎙️ (while it runs, short lines)
- "An ordinary phone. JOIN TOPI… and the reply arrives as a normal SMS. My number shows up on the board, masked."
- "I send last bill's reading… and today's meter reading. Safe: a hundred units in twenty-three days, a daily budget."
- "A few days and a lot of AC later… **KHATRA**. It tells me the six-month cost and how to stay protected.
  On the board, my home has moved right up to the cliff."
- "And the bill arrives saying 230. My own readings say 187. Bijli Guard flags it: forty-three units extra,
  a complaint reference. Over-billing gets counted by area. One complaint is a dispute; dozens of dated
  readings from the same area is evidence."

⚠️ *Only if you use the simulator:* "For this recording I'm using the built-in simulator. It sends messages
through exactly the same pipeline as the real SMS gateway."

🎬 Turn Wi-Fi back **on** after this section.

## 5. Why it's Jugaad (6:10–7:00) · show the spare phone + cable on camera, or deck slide 6

🎙️ "Here's the jugaad. There is no cloud and no server bill. The SMS server is a **spare Android phone**
running a free, open-source gateway app, plugged into a laptop with a **USB cable**. Our server uses **zero
external libraries**, so there's nothing to download and nothing to break. No smart meter either: the family
reads the meter they already have.

The rule is being debated right now: the government may move the limit to 250 units. If that happens, we
change **one number in one file**. Twenty-two automated tests check the maths, the parsing, and that every
SMS fits in 160 characters. And a loop guard makes sure the gateway can never get stuck texting itself."

## 6. Why it matters, honesty, close (7:00–8:00) · scroll to the bottom wordmark

🎙️ "Why does this matter? The protected tariff exists for exactly the families who can least afford to lose
it, and they're the ones least likely to have an app, a smart meter, or internet to track it. For one family,
one warning saves more than eleven thousand rupees: roughly a month of income for a daily-wage household.
For a neighbourhood, the board shows who is about to fall, weeks before the bill, and turns scattered
complaints about over-billing into evidence.

It's free for families. An NGO or a union council can start tomorrow with one spare phone and an SMS bundle,
and PESCO could reach every protected home with a short code.

What it doesn't do yet: the bill figures are energy charge only, readings are self-reported, and families who
can't read will need a voice call, which is our next step. It's also deployed online for anyone to try.

The theme asked: does your solution still work when conditions get tough? For these families, conditions are
**always** tough: a keypad phone, no internet, and a bill that can double because of one unit.
Bijli Guard was built for exactly that. Thank you."

---

## Recording tips
- Record **section by section** (six short clips) and join them in **Clipchamp**. A mistake then costs one clip.
- Put the phone's screen recording in a **corner** of section 4.
- Real SMS take 3–10 seconds. Keep talking, or cut the wait.
- Export **1080p**, keep the total **between 5 and 10 minutes**.
- After recording: **Reset → Load demo homes** so the board is clean for judges.
