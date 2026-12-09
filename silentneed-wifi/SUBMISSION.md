# SilentNeed · HackRift submission prep
Demo focus: photo and notes → editable Gemini draft → Wi-Fi route warning or detour → venue fix list and case export. The hosted sandbox uses practice data only; no case is assigned or sent to OneService.

See [PILOT.md](PILOT.md) for a judge walkthrough, service fallbacks and a proposed one-route wheelchair pilot.


[HackRift Devpost overview](https://hackrift-2026-online.devpost.com/) · [Official rules](https://hackrift-2026-online.devpost.com/rules)

**Deadline: Thursday 10 December 2026, 11:00 a.m. Singapore time.** Use the team name exactly as registered and add all registered teammates to one Devpost project. The organizers require a project name, tagline, description, a PDF pitch deck, a playable demo video of at most three minutes, a GitHub repo link and a working deployed link judges can open. Complete the final Submit project step. Start and build the bulk during HackRift; disclose AI or prior work accurately.

## Ready-to-use project copy
**SilentNeed**  
**Tagline:** Know what might block the last stretch, before you set out.

Wheelchair users can plan a trip to the right street or station and still find that a ramp, kerb or lift blocks the last stretch. A route estimate by itself doesn't tell them which reported barrier affects their path, when someone last checked it, or what extra time a different route would take. SilentNeed is a Singapore prototype for comparing routes against recent, location-specific community reports and giving venue staff a concise report they can inspect.

A reporter pins the exact spot, adds a photo and notes, then reviews Gemini's suggested Minor, Major or uncertain impact. Gemini interprets the evidence; it does not certify the route or invent a crossing. The app checks mapped path geometry against active reports. It can prefer a candidate that avoids a marked area in wheelchair estimate mode. Transit checks apply to mapped walking connections, not the bus or train line. Reports can be reviewed as text, filtered by common mobility and low-vision barriers, and exported for site inspection without automatically sending personal notes or photos.

The private Wi-Fi prototype shares reports between devices. The separate hosted judge sandbox uses staged browser-session reports so it never exposes or writes to the private Wi-Fi board. Reported barriers help users decide what to verify; missing reports don't mean a route is safe. Public coverage, independent verification, user testing with disabled participants, and operational ownership are future pilot work, not measured outcomes.

## Deck and demo
1. **Problem & impact (25%):** One person, one unfamiliar trip, one blocked ramp. Say what a failed last stretch costs. Use actual test evidence and report what was staged.
2. **Prototype & technical execution (25%):** A consented or synthetic photo plus the reporter's notes → Gemini's impact suggestion → human review → report with location/time → mapped route check. If Gemini isn't configured, show the manual fallback honestly.
3. **Solution & innovation (20%):** Show freshness, the exact path affected and the ETA trade-off. Put exact entrance data and named verified coverage on the pilot roadmap rather than claiming universal access.
4. **Feasibility & future potential (15%):** Start with one MRT exit-to-venue corridor, identify the venue staff who can inspect a report, and measure fewer dead ends with consented users. Show the venue handoff and a reported clearance.
5. **Demo & pitch (15%):** Record a focused video (maximum 3 minutes). Suggested timing: 0:00–0:25 problem and user, 0:25–1:05 photo and notes plus AI assessment, 1:05–1:55 second device and route trade-off, 1:55–2:25 text brief and venue handoff, 2:25–2:55 evidence, unknowns and pilot. Use only test evidence you have permission to publish.

## Deployment checklist (still needs your hosting account)
- **Do not submit your laptop's LAN address.** Judges outside your network cannot open it. Keep the Wi-Fi board private.
- Push this source folder to your team repository. Do not commit .env, .silentneed-data, credentials, private reports or photos.
- For a **non-commercial demo**, deploy the Next.js folder with a host that supports the Next.js runtime, such as [Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs). Set the project root to the folder containing package.json. For the hosted judge preview set `SILENTNEED_HOSTED_DEMO=1` and a random `SILENTNEED_JUDGE_PASSCODE` of 16–96 letters, digits, underscores or hyphens. The browser sign-in user is `judge`. Use HTTPS. Share these preview credentials with judges only through an organizer-approved channel, not in your public description or source code. **Do not** set SILENTNEED_LAN on the deployment.
- Add the existing `GEMINI_API_KEY` in the host's server settings if you want judges to try live AI. For live transit and full address search add your existing `ONEMAP_TOKEN`; it can expire. No key belongs in any video or public file. Use only staged, non-identifying images for the sandbox.
- The sandbox can plan a trip and save/view a test report, reroute and export evidence **within that browser session**. It is not a public shared database. Show the real two-device Wi-Fi workflow in the demo video.
- Open the final link in a separate browser profile, sign in like a judge, test a route and a practice photo, and verify repo and video permissions. A deployed URL, final PDF, video link and Devpost submission are not created by this ZIP.
