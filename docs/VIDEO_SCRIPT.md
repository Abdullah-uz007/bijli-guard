# Bijli Guard: video script (target 7 minutes; the brief allows 5–10)

The brief asks for: **problem, solution, impact, working demonstration.** Each part below says what's on screen
(🎬) and what you say (🎙️). About 950 words of narration at a calm pace is roughly 7 minutes.

## Before you record (10 minutes)

- [ ] **Tools.** Laptop screen: Windows **Snipping Tool → Record** (Win + Shift + R), with the microphone on. Phone screen: Android's built-in **Screen recorder** (quick settings). Editing: **Clipchamp** (comes with Windows 11). Put the phone recording in a corner of the laptop recording.
- [ ] **Clean slate.** Website → **Live board** → **Reset** → **Load demo homes**.
- [ ] **No interruptions.** Laptop: Focus / Do not disturb on, unrelated tabs closed. Phone: Do Not Disturb on, with messages from the gateway number allowed.
- [ ] **Deck open full screen** (Present). Dashboard open in another window at http://localhost:3001.
- [ ] **Phone ready.** Your own phone (the "family phone") with the gateway number saved as **Bijli Guard**. The gateway phone plugged in, app open, `npm run phone` and `npm start` running.
- [ ] **No real SMS yet?** Record the demo with the **Try it** keypad phone (Judge's phone) instead and say so (line marked ⚠️). Never present the simulator as a real phone.

---

## 1. Hook (0:00–0:30) · Slide 1, cover

🎬 Cover slide. Optional: your face in a small corner window.

🎙️ "Assalam-o-alaikum, I'm Abdullah from UET Peshawar, and this is **Bijli Guard**, built for SOFTCOM ’27, Theme one, Jugaad 2.0.

There's one number that can cost a poor family in Pakistan almost twelve thousand rupees: **two hundred**. Bijli Guard warns them before they cross it, with nothing more than a plain SMS."

## 2. The problem (0:30–1:30) · Slide 2, the cliff

🎬 Slide 2. Point at each card as you say it.

🎙️ "Here's how electricity billing works for small households. If a home uses two hundred units or less in each of the last six months, it's a *protected* consumer and pays the lowest rates: ten fifty-four, and thirteen rupees a unit.

But cross two hundred, even once, by even one unit, and the home loses that status. It pays non-protected rates, twenty-two and almost twenty-nine rupees a unit, until it manages six straight months under the limit again.

So a family that normally uses 150 units pays about seventeen hundred rupees. After one bad month, a wedding, a heatwave, or a meter reader writing the wrong number, the same 150 units cost almost thirty-seven hundred, every month, for six months. That's **eleven thousand nine hundred rupees extra**, and that's before taxes.

The worst part: they find out when the bill arrives, when it's too late to do anything."

## 3. The user (1:30–2:10) · Slide 3

🎬 Slide 3.

🎙️ "We designed for one specific person. Think of a family in Topi using around 160 units. The household phone is a keypad phone. There's no data package and no smart meter, and nobody tracks the meter, so the first warning is the bill.

Every design decision came from those limits. A keypad phone means no app, only SMS. No internet means it has to work on 2G. A tight budget means it's free for the family. And because they have no proof when a bill looks wrong, every reading they send becomes a dated record."

## 4. The solution (2:10–3:00) · Slide 4, how it works

🎬 Slide 4. Point at each row.

🎙️ "The whole product fits on a keypad phone. The family registers once with JOIN and their area, and sends the reading from their last bill with START.

Once a week they read the meter and text METER and the number. Bijli Guard works out their pace and projects the month. If they're heading over two hundred, the reply starts with **KHATRA**. It tells them what crossing would cost and gives them a daily budget, for example, *use less than eight units a day and you stay protected*.

When the bill arrives, they text BILL and the units. If the bill is higher than their own readings say, they get **SHAK**: the extra units, the rupee difference, and a reference number to complain to PESCO on 118. Every reply is Roman Urdu and fits in a single SMS, so it's readable on any phone."

## 5. Working demonstration (3:00–5:30) · Dashboard + phone

🎬 **Switch to the laptop taskbar and turn Wi-Fi OFF on camera.** Then open the dashboard.

🎙️ "Now the real thing. First, I'm turning off the laptop's Wi-Fi. Everything you're about to see runs with **no internet**. The badge at the top confirms it."

🎬 Point at the status line: **Gateway: phone · USB** and **Internet: off · still working**.

🎙️ "This is the coordinator dashboard, for an NGO, a union council or a PESCO office. Each dot is a home, placed by how many units it's projected to use this month. The red zone past two hundred is the cliff. These are demo homes, so you can see what a neighbourhood looks like."

🎬 Phone recording, picture-in-picture. Type and send **`JOIN TOPI`** to Bijli Guard. Show the reply arriving, then the Live SMS feed on the dashboard.

🎙️ "This is an ordinary phone. I text JOIN TOPI… and here's the reply. It also shows up live on the dashboard. My number is masked on screen to protect privacy."

🎬 Send **`START 4378 12`**, then **`METER 4521`**. Show the **KHATRA!** reply on the phone, then your phone appearing on the cliff chart as a black square with its masked number.

🎙️ "I send my last bill's reading, then today's meter reading. And here's the warning: *KHATRA, 143 units in 23 days, at this pace 187*. It shows the six-month penalty in rupees and a daily budget. On the dashboard my home just appeared, right at the edge of the cliff."

🎬 Send **`BILL 230`**. Show the **SHAK** reply, then point at **Over-billing evidence**.

🎙️ "Now my bill arrives, and it says 230 units. My own readings say about 190. Bijli Guard flags it: *SHAK, the extra units, the extra rupees, and a complaint reference*. On the dashboard, over-billing gets counted by area. One complaint is a dispute; dozens of dated readings from the same area is evidence."

🎬 Send **`HISAAB`** and show the reply.

🎙️ "HISAAB shows my last six bills and whether I'm still protected."

⚠️ *Only if real SMS isn't working:* "For this recording I'm using the built-in simulator, which sends messages through exactly the same pipeline as the real SMS gateway." Then use the keypad phone in the **Try it** section.

🎬 Open **https://bijli-guard.onrender.com** briefly, on the phone's browser or another window.

🎙️ "The same system is deployed online, so anyone can try it with the simulator. The link is in our submission."

## 6. Why it's Jugaad (5:30–6:15) · Slide 6

🎬 Slide 6, the architecture.

🎙️ "Here's the jugaad. There's no cloud and no server bill. The SMS server is a spare Android phone running a free, open-source gateway app, plugged into a laptop with a USB cable. The laptop runs our server with **zero external libraries**, so there's nothing to download and nothing to break.

There's no smart meter either: the family reads the meter they already have. And the government is currently debating raising the limit to 250 units. If that happens, we change one number in one file. Twenty-two automated tests check the maths, the parser, and that every SMS fits in 160 characters."

## 7. Impact and scale (6:15–6:50) · Slides 7 and 8

🎬 Slide 7, then slide 8.

🎙️ "For a family, one warning can save more than eleven thousand rupees over six months. For a neighbourhood, the dashboard shows who is about to fall, weeks before the bill. It's free for families. An NGO or a union council can start tomorrow with one spare phone and an SMS bundle, and PESCO could reach every protected home with a short code."

## 8. Honest limits and close (6:50–7:20) · Slide 9

🎬 Slide 9.

🎙️ "To be clear about what it doesn't do yet: the bill figures are energy charge only, readings are self-reported, and families who can't read SMS will need a voice call, which is our next step.

The theme asked: does your solution still work when conditions get tough? For these families, conditions are always tough: a keypad phone, no internet, and a bill that can double because of one unit. Bijli Guard was built for exactly that. Thank you."

---

## Recording tips

- **Record in sections**, one file per part above. A mistake then costs you one section, not seven minutes.
- **Wi-Fi off before section 5, back on after.** Clipchamp's export and the upload need it.
- **Real SMS can take 3–10 seconds.** Keep talking while you wait, or cut the wait in Clipchamp.
- **Final checks:** export at 1080p and keep it between 5 and 10 minutes. Check the full phone number is never visible: the dashboard masks it, but your phone's own screen may show the gateway number, which is fine.
