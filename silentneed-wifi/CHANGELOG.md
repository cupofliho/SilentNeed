# SilentNeed change history
## 4.22

- Added shared case follow-up and on-site inspection outcomes. Picking up a case does not change routing; a reported on-site clearance removes its active warning.


## 4.21

- Gemini drafts the barrier type, impact, affected area, editable case description and an inspection suggestion from an opted-in photo and notes.
- Venue fix list groups shared Wi-Fi reports by status and planning area.
- Previous update notes below are archival; use README.md for current setup.

# SilentNeed · Trip planning and LTA data
Open **Access checklist** after planning a trip. Selected entrances and crossings are unknown unless you have relevant evidence. A personal on-site note stays in this browser, applies to the chosen pin only, and is due for rechecking after 48 hours. Notes do not certify access, change routing, or publish to Wi-Fi.

**Travel profiles:** On first launch, choose Wheelchair-friendly or Walking. The choice stays in this browser. In Trip, change Travel profile to replan the same start and destination using its default mode. Wheelchair-friendly discourages mapped steps and defaults to avoiding reported obstructions; it cannot confirm step-free access. Walking uses regular pedestrian routing with nearby warnings. Bus/MRT remains optional and is not wheelchair-routed.


See **HACKRIFT.md** for the original problem statement and demo plan.

## Run on Windows
Extract this ZIP into a **new folder**, not on top of an older version. Inside `silentneed-wifi`, double-click **Start-SilentNeed.cmd**, or run `npm.cmd ci --bin-links` then `npm.cmd run demo:share` in the VS Code terminal. When Ready appears, open the printed **Phone link** on both devices. Requires [Node.js LTS](https://nodejs.org/en/download) 22.13 or newer.

Only add the credentials for the features you want:
- **`ONEMAP_TOKEN=`**: Required for broad Singapore postal-code, address and building-name lookup and for OneMap bus/MRT directions. [Register for an SLA OneMap API account](https://www.onemap.gov.sg/apidocs/register), run **Get-OneMap-Token.cmd**, then paste the returned line into .env. [Tokens last three days](https://www.onemap.gov.sg/apidocs/authentication). All accounts and passwords stay in your local workflow.
- **`LTA_DATAMALL_KEY=`**: Optional. [Request an LTA DataMall AccountKey](https://datamall.lta.gov.sg/content/datamall/en/request-for-api.html) for reported MRT lift maintenance. No LTA key is required to see or search the bundled station exits.
- **`GEMINI_API_KEY=`**: Optional. Only needed to turn a staged photo into draft report details.
- Restart the app after changing .env. Keep keys out of Git and chat. No HeiGIT key is used.

## Plan a trip
1. Type a **six-digit postal code**, street address or landmark into **From** and **To**. Select the matching result. Use Up/Down and Enter or click a result. Example: try **528523** with a fresh OneMap token. Without a token, select one of the 613 LTA MRT/LRT exits, an included landmark or a map pin. Coordinates are optional. Mapped exits are not verified to have working lifts or step-free paths.
2. Choose **Wheelchair map estimate** to compare up to three distinct estimates, with a distance, estimated time and time difference. When avoidance is enabled, SilentNeed checks candidate routes for saved **major** obstructions, asks the router to exclude relevant pins, then ranks the results by major reports nearby before time. A report may refer to a parallel path, and excluding a map segment cannot guarantee step-free travel. If fewer routes exist, it shows fewer.
3. Choose **Bus & MRT**, **Bus only**, or **MRT / LRT only**. See services, boarding and alighting stops, transfers and estimated walking distance. This is not wheelchair-verified. The app warns about reported obstructions on mapped walking connections but does not reroute a bus or train.
4. If a major obstruction is added during a trip in estimate mode, the app updates the trip options while avoidance is enabled. Near an entrance, exclusion may not be possible. Try a different entrance. It preserves warnings rather than hiding an obstructed route.
5. When configured, **MRT lift maintenance** shows LTA reports near the selected route using nearby station exits, not exact locations of broken lifts. Check which entrance and lift are affected with the operator. “No matching notices” and “no local reports” are not all-clears.

## Sources and limits
- [LTA MRT Station Exit data](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view), 613 exit locations across 185 station names in the downloaded snapshot. Access licence: [Singapore Open Data Licence](https://data.gov.sg/open-data-license). Zoom in for individual pins; the overview counts mapped exits, not access grades.
- [LTA DataMall Facilities Maintenance](https://datamall.lta.gov.sg/content/datamall/en/dynamic-data.html), for reported MRT lift maintenance. The app checks the feed for trips and caches a successful response for up to five minutes. It is not a general street-obstruction feed.
- [SLA OneMap address search](https://www.onemap.gov.sg/apidocs/search) and [Public Transport Routing](https://www.onemap.gov.sg/apidocs/routing); [Valhalla / FOSSGIS](https://valhalla.openstreetmap.de/) for estimates, suitable for light demo use; [OpenStreetMap](https://www.openstreetmap.org/copyright) street map and [URA planning areas](https://data.gov.sg/collections/2104/datasets/d_4765db0e87b9c86336792efe8a1f7a66/view).
- Obstruction notes stay in this browser. If avoidance is on, only matching major pin coordinates are sent to Valhalla to request a detour. Trip coordinates go to the chosen routing provider. Address search text goes to OneMap. Photos go to Gemini only when explicitly sent. Verify entrances, slopes and lifts before relying on a route.
- [Google Maps already provides accessible transit directions](https://support.google.com/maps/answer/6396990). SilentNeed is useful as a **local pre-trip obstruction check**, not a better general map. The stronger product needs a pilot area with current, verified, shared reports from wheelchair users and venue staff. This build does not have shared reports or nationwide verified street coverage.

`npm.cmd test` runs automated tests. `npm.cmd run build` checks the production build.

## Turn previews and avoidance controls
Open **Turn-by-turn previews** for route sketches drawn from the actual computed path. The purple arrow shows the outgoing direction; the dashed line shows your approach. **Show on map** centres the highlighted turn on the live map. These are north-up diagrams, not street photos. Some provider instructions may not have a usable map position and display as text only.

Under **Obstruction avoidance**, pick **Avoid major and minor**, **Avoid major only**, or **Show warnings only**. In estimate mode, changing the setting or adding a matching report during a trip recalculates the options. For nearby eligible reports SilentNeed asks Valhalla to avoid an approximate area around the pin, not the whole district. The marked area is larger for a major report. A route may still appear near a report or not have a detour at all, especially by an entrance. The app will not send you onto an opposite footpath without a route from the provider, and cannot verify that an apparent detour is usable in a wheelchair.

The shareable ZIP has a blank .env. If you received a labelled private configured ZIP, it contains your credentials for local use only. Do not share, publish or submit that ZIP. Use the key-free ZIP for HackRift.

## Update without re-entering keys
The **Route Choices UPDATE ZIP** does not contain a .env file. Close the running app, extract the update over the existing parent folder so its `silentneed-next` merges into your current `silentneed-next`, and replace the app files when prompted. Your existing .env and browser-local reports stay in place. A clean setup can copy .env.example to .env, if needed.

**Choosing an option:** Each card checks the actual marked square. A route on the opposite pavement can be within 30 m of the pin and still avoid that square. The card then says **Avoids marked area**, not “safe” or “verified step-free”. **Goes through marked area** means the computed line enters it. Report a pin on the correct pavement; use the wider setting if a crossing or area, rather than one path, is blocked.

When an existing alternate avoids the area, SilentNeed can select it without another routing request. It only asks the provider for new detours if no returned path avoids the selected obstruction. The app follows provider routes and maneuvers; it does not draw a new road crossing. **Compare avoiding routes with Gemini** is optional and becomes available when two or more candidates avoid the marked area. It sends only route numbers, times and counts (no locations or notes), and cannot select a route through the reported area or make new directions.

## Entrance accuracy and before-you-leave checks
Postal/street addresses are starting points for search, not exact accessible doors. Select a specific mapped exit or tap the correct entrance/footpath from the map. SilentNeed asks the estimate provider to look for a nearby path on the pin side. It independently measures how far the provider actually placed both route ends. A mismatch of 8 m or more is flagged and the endpoint can be moved with **Adjust start** or **Adjust destination**. A route that begins or ends more than 35 m from the pin is not shown. These thresholds are app safeguards, not proof that the route starts on the correct pavement.

A location reading with more than 25 m uncertainty is shown as a GPS area rather than accepted as an exact start or obstruction. For the precise path, choose a map pin. The **Before you leave** check highlights entrance gaps, the approximate position of the first reported blockage, and the time difference to a returned route that avoids the marked area. It does not confirm kerbs, steps, crossings or live lift operation.

Extract the **Entrance Check UPDATE ZIP** over the existing parent folder. It contains no .env and preserves your local keys.

## Interface update
The refreshed interface adds the SilentNeed logo and browser icon, labelled map symbols, a collapsible **Map layers** card, and clearer route options. On a phone, the trip setup folds away after finding a route; tap **Edit trip** to bring it back. If street tiles do not load, the app shows the bundled Singapore outlines and exit markers instead of inventing streets.

## Free shared reports demo (two phones)
1. Stop the previous SilentNeed process with **Ctrl+C**. Extract this ZIP separately to start clean. No extra key is required for Wi-Fi sharing. If you want to keep optional integrations, copy your existing .env file into the new `silentneed-wifi` folder; do not paste its contents anywhere.
2. Double-click **Start-SilentNeed.cmd**, or from the project folder run `npm.cmd run demo:share`. If Next is missing, run `npm.cmd ci --bin-links` first. If Windows asks for firewall access, permit **Private networks only**. Use trusted private Wi-Fi or a private hotspot. Do not port-forward, tunnel, or deploy this demo to the public internet.
3. Open the terminal's **Phone link** on both phones on the same network. The laptop must stay running. Some guest/campus networks isolate devices; use a trusted private hotspot if the Phone link does not open. Standard browser GPS may be unavailable over LAN HTTP: use place search or **Pick on map**.
4. On one phone tap **Report → Pick on map**, attach a JPG/PNG you have permission to share, and tap **Post to Wi-Fi**. On the other phone, open **Map layers → Shared reports**. If doing a staged demonstration, turn on **Practice report** when posting, and enable **Show practice reports** on each phone. Use a photo without faces or identifying details. The other phone receives updates on a roughly four-second polling interval. Route choices change only if a selected report intersects a route and an avoiding option can be found.
5. Open the alert or report to see the photo and times. Tap **Still there** or **Mark cleared** after checking. An active shared report older than 48 hours without reconfirmation becomes **Needs recheck**, not cleared. It remains visible and is not used for automatic detours. A reported clearance is also not independently verified.

New reports are shared on the private Wi-Fi network when the reporter taps **Post to Wi-Fi**. There is no separate sharing checkbox or private-save fallback. Previously saved private reports remain private. Photos are resized and re-encoded before being sent to the local host. Only the separate **Add photo & analyze** flow sends a photo and notes to Gemini. Shared reports and resized photos persist in the host's `.silentneed-data` folder (ignored by Git), not a hosted database. Up to 100 reports. Anyone who can open the LAN demo can read shared reports and change their community status. No production moderation, account roles, or claims of step-free access. Stop the server to end access. No new service, subscription or API key is required for sharing; existing routing still needs internet. Normal `npm.cmd run dev` keeps sharing off.

## Phone layout
On a phone, SilentNeed starts with the map. Use **Trip** in the bottom bar to plan or compare routes, **Reports** to see shared photos and map layers, and **+ Report** to post an obstruction. The panel moves aside while you pick a map point. The desktop layout is unchanged.

## Photo + notes impact suggestion
In **Add report**, pick the spot and enter notes before tapping **Add photo & analyze**. With GEMINI_API_KEY already set, choosing an image through that button sends a resized copy and the notes to Gemini. It suggests **Minor**, **Major**, or **not enough evidence**. Review and change the impact before saving; a grade is not proof of wheelchair access. If notes change, recheck or choose manually. **Add photo only** does not send anything to Gemini. Use **Post to Wi-Fi** to share the report and photo on the local network. This update leaves .env and the host's report data untouched.

## Score sync fix
**Reports → Obstruction scores** now includes active Wi-Fi reports in every planning area, as well as private reports on the current device. One major and one minor report inside the same boundary give 28/100. A pin across the boundary counts in its own area. Staged reports, reported clearances, and shared reports that have not been reconfirmed for 48 hours do not count. Existing Wi-Fi reports update on their own; no re-entry or data migration is needed. The score measures reported obstructions only, not accessibility or safety.

## HackRift accessibility and handoff
- In **Trip**, expand **Text-only trip brief** to read or download directions and nearby reports without interpreting the map. Use **Tab** at the start of the page for shortcuts to Trip and Reports.
- In **Reports → Shared reports**, filter the list for **Mobility barriers** or **Low-vision barriers**. This only filters the list. It never changes which pins appear or which reports can warn about a route.
- Open a shared report and expand **Prepare a report for venue staff**. Preview and download a text handoff with a map pin, current status, Singapore timestamps and a suggested check. Reporter notes are off by default. Nothing is sent, and no photo or private Wi-Fi URL is included. Practice reports are clearly marked.
- These are accessibility improvements, not WCAG certification. Real-world testing with wheelchair users and people with low vision remains a pilot step.

## Map polish
Map pins distinguish major, minor and practice reports with labels and shapes, not color alone. The route key labels the line styles actually shown. On a phone, tap the route summary on the map to reopen its details. Posting confirmation appears in Reports. The new transitions respect the device's Reduce Motion setting.

## Reliability update
- Search keeps the selected map coordinates rather than looking up the place name again. Same-name station exits with distinct coordinates are shown as separately numbered mapped pins. Their physical access still needs confirmation.
- **Before you leave** sits above the alternatives. If a refresh fails, the previous route is explicitly labeled as an older estimate. **Retry directions** keeps the chosen endpoints.
- Turn on **List-first view** in Trip to prioritize directions and reports over the map on a phone. **Map** still opens the visual map. The preference is saved in that browser.
- Post a photo, or enter at least eight characters of notes without a photo. Notes-only reports are labeled, and all reports remain community observations. Previously cleared reports can be marked active again. When the board is full, cleared reports at least seven days old are archived without deleting their local record or photo. This does not create moderator roles or independent access verification.
- The initial map loads simplified display outlines (about 78 KB raw). Full government geometry is fetched when needed and remains authoritative for scores. The Wi-Fi feed uses conditional sync and slows polling in background tabs.
