# SilentNeed
**A last-stretch access check for wheelchair users in Singapore.** A phone photo and notes become a report a person can review and hand to venue staff. People on the same Wi-Fi can see the report on their routes.

Do note .env file is not being provided.

## Run it
- **Windows:** stop the old server and extract the update into the folder containing `silentneed-wifi`. Open that project and run **Start-SilentNeed.cmd**. Use the displayed Phone link on both devices on a trusted private Wi-Fi or hotspot. Allow firewall access only on Private networks.
- **Source setup:** Node.js 22.13 or newer. Run `npm ci`, then `npm run demo:share`. Optional server keys are listed in `.env.example`. The source ZIP contains neither real credentials nor report data. `npm run dev` is loopback-only and does not enable sharing.
- Optional keys: `GEMINI_API_KEY` enables photo drafting. `ONEMAP_TOKEN` enables Singapore postal/address search and public transit; [tokens expire in three days](https://www.onemap.gov.sg/apidocs/authentication). `LTA_DATAMALL_KEY` adds MRT lift notices where available. MRT/LRT exit pins don't require a key.

## Try one report-to-fix journey
1. Select Wheelchair-friendly, then choose the exact start and destination pins. Open **Access checklist** to see crossing reports and unknowns.
2. On Wi-Fi, use **Add report → Add photo & analyze**. Only this opt-in sends a resized photo and notes to Gemini. Review or edit the draft, choose anything Gemini couldn't determine, and tap **Post to Wi-Fi**. Manual and notes-only reporting still work.
3. On a second device, compare route warnings and detours. Estimates change only when mapped alternatives allow it; inaccessible crossings and entrances are possible.
4. Open **Reports → Venue fix list**. Filter by planning area and status, open a case, and download the venue handoff. Under **Case follow-up**, a team can pick up the issue and record an on-site blocked or cleared outcome. A team label is self-reported and no external notification is sent. The list puts Major first and oldest first within severity. This is a manual export, not a staffed moderation queue, assignment, or OneService integration.

Reports and photos stay in `.silentneed-data` on the Wi-Fi host. People on that private link can view and update community reports. Case photos are not attached to the venue export. Personal entrance notes stay in the current browser. Community clearances and route estimates do not certify accessibility. See [HACKRIFT.md](HACKRIFT.md), [PILOT.md](PILOT.md), [SUBMISSION.md](SUBMISSION.md), and [CHANGELOG.md](CHANGELOG.md).

**Hosted preview:** use only the key-free source and follow SUBMISSION.md. The password-protected practice sandbox is isolated from the private board. A private Wi-Fi IP is not a judge URL. Do not commit `.env`, credentials or `.silentneed-data`.

**Checks:** `npm test` and `npm run build`. Data: [LTA exits](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view), [URA planning areas](https://data.gov.sg/collections/2104/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view), [SLA OneMap](https://www.onemap.gov.sg/apidocs/), and [OpenStreetMap / Valhalla](https://valhalla.openstreetmap.de/).

## Docker Desktop on Windows

See [DOCKER.md](DOCKER.md) for setup and report migration.
