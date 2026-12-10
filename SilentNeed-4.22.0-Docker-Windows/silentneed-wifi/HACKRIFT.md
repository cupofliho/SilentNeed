# SilentNeed · HackRift problem statement and demo

**Original problem statement:** How might we leverage multimodal AI to proactively identify accessibility barriers in everyday environments and empower organisations to create more inclusive spaces?

**Wheelchair-trip MVP:** In Singapore, a route that looks short on a map can still be unusable if a ramp is blocked, a lift is down, or the entrance has a high kerb. Wheelchair users need to know where a barrier might affect their trip before setting out, and venue operators need a specific spot they can inspect and fix.

**What the prototype does:** SilentNeed uses SLA OneMap for bus and MRT directions and checks the mapped walking segments for shared obstruction pins. The separate OpenStreetMap-based wheelchair estimate can show detours when available. It is explicitly unverified. Gemini drafts the barrier type, impact, affected area, description and a suggested inspection from a consented photo and notes. The reporter can edit and must post it themselves. It does not make routing decisions or certify accessibility.

## Practical demo
1. Set an exact start and destination entrance. For transit, try Yew Tee MRT Exit A to Choa Chu Kang MRT Exit A with a valid OneMap token.
2. Add a staged “blocked ramp” or “lift out of service” report near the line. Show how the route flags it, where it sits along the journey, and the date it was saved.
3. Show a separately labelled estimate or detour if one is offered. Point out that the absence of local reports is not proof the path is clear.
4. If using Gemini, show the draft and the user correcting or confirming it before saving. For a recorded demo, identify staged reports and don't claim they are live incidents.
5. Explain how a venue operator could use the location and observation to inspect the issue. The live Wi-Fi list and manual export are built. A local team can pick up and inspect a case on the Wi-Fi board; an authenticated venue workflow and council integration are future work.

**Evidence to bring:** Record one observable result, such as “a test obstruction 10 m from the first route appeared in its warnings but not on the alternative.” Use actual test values after running the demo. Avoid claiming nationwide coverage, step-free guarantees, measured impact or first-of-its-kind novelty.

## Why use this alongside Google Maps?
A general map answers “How do I get there?” SilentNeed tests a narrower question: “What could stop me from completing the last few hundred metres, and what would changing paths cost?” Use a known entrance and one staged major obstruction to show how the route warnings and ETA comparison change. The bundled LTA rail exits are real mapped locations, with nearby duplicate labels merged in search, not step-free certifications. LTA lift notices (with a DataMall key) and local reports have different sources and should be presented separately. The next validation step is a pilot with verified, current, shared access reports from wheelchair users and venue staff, not arbitrary estate grades.

**Recorded development check (staged obstruction):** On the Tampines MRT to Our Tampines Hub test trip, the live map router returned estimates of about 11, 12 and 15 minutes. After placing a *test* pin on the 11-minute candidate, the app moved it behind the 12- and 15-minute options. This demonstrates how a reported barrier changes the decision, not that the test pin was a real closure or that the alternatives are step-free. Live OneMap bus and rail directions were verified on public test endpoints; LTA lift availability depends on your key and the current feed.

**Visual directions update:** Open a turn card before travelling. Its sketch is generated from the selected route geometry, and “Show on map” jumps to that maneuver. Show how the same staged report behaves under “warnings only”, “avoid major only”, and “avoid major and minor”. Do not present the sketch as Street View or an avoidance candidate as verified step-free.

**Route choice example:** A blocked pavement does not mean the whole road is blocked. Select a route that crosses via a mapped connection before the obstruction, follows the other side, and rejoins later if the network can provide one. The prototype checks the route line against the reported footprint and labels each card. Gemini can compare only the already-cleared options on time versus nearby reports, not invent a crossing or decide that a route is safe.

**Entrance check demo:** Pick a specific MRT exit instead of a station centroid. If the router starts away from the chosen entrance, show the measured gap, then use **Adjust start**. Drop one staged barrier on the first path and compare the extra minutes of an avoiding candidate. Stress that “avoids the marked area” is a narrower, testable statement than “verified step-free”. The long-term differentiator needs wheelchair users' own validation of entrances, safe crossings and current obstructions in a small pilot.

In a live development check from Tampines MRT Exit B to the Our Tampines Hub place pin, the route mapped a start about 2.3 m from the exit pin and an end about 25.4 m from the destination pin. The app flags that endpoint gap and offers **Adjust destination**. It does not draw a walking instruction across the gap or claim that the entrance is accessible.

## Free two-device demo
Run Start-SilentNeed.cmd on a Windows laptop and connect two browsers on the same private network. Enable staged reports on both. Use a controlled test photo, select a pin on one of the map router's current estimates, and turn on **Practice report**, then post it without affecting area scores. On the second device, inspect the photo and the ETA trade-off; mark the staged report cleared after the demonstration and show that the active warning disappears. If the route engine returns no usable detour, show that honestly instead. This demonstrates reporting and manual handoff, not real-world access verification or assignment. Demo data is saved locally on the host and is not public.

## Submission prep
See [SUBMISSION.md](SUBMISSION.md) for the official rules link, the beneficiary and AI role, the judging weights, a demo script with a three-minute cap, and safe hosted-preview setup. Do not use a private Wi-Fi IP as the deployed link. The hosted judge sandbox holds only staged reports in the current browser session; the two-device demonstration is on the private Wi-Fi version.
