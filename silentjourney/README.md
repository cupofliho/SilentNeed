# SilentAccess — Journey & Action

A local prototype for two linked accessibility tools:

- **SilentJourney** — an independent-living assessment that maps physical, sensory, digital, and
  journey barriers across the activities and journey stages a person cares about.
- **SilentAction** — an accessibility-debt workspace that turns assessment barriers into prioritized
  issues, action plans, guideline/funding options, and verified before-and-after improvements.

The default assessment is a local rule-based simulation, so it runs instantly with no network or API
key. You can opt into a real model API or the local assistant bridge. If the selected engine is not
available or fails, the app falls back to the local simulation and shows a notice.

## Run it

Open a terminal in the project folder and run:

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

Production build:

```bash
npm run build
npm run preview
```

Tests:

```bash
npm test
```

## Try the flow

1. Open **SilentJourney** and choose a quick example, such as **Wheelchair user · low digital
   confidence**.
2. Select the journey stages that matter, choose an assessment engine, then click **Run assessment**.
3. Review the independence score, barriers, and personalized recommendations.
4. Click **Send to SilentAction**. The barriers become issues and the app switches to the action
   desk.
5. Open an issue, work through the action plan, then enter an after score and a human reviewer name
   and click **Save verification**. The issue moves to **Verified** and keeps its before/after
   history.

The action desk starts with four demo issues. If browser storage is cleared, use **Load demo
issues**.

## Model engines

Open **SilentJourney** and use the **Assessment engine** selector before running an assessment:

- **Auto (best available)** — uses the real model API if it is configured, otherwise the local
  assistant bridge, otherwise the local simulation.
- **Local simulation** — deterministic rules. No network call.
- **Real model (API)** — calls an OpenAI-compatible chat-completions endpoint through the Vite
  server. The API key stays on the server and is not exposed to the browser.
- **Assistant bridge (Hermes)** — asks the local Hermes agent (`hermes -z`) for a result. This is
  the “connect it through the assistant” path. It can be slower than the simulation.

### Real model setup

Copy `.env.example` to `.env` and set the values:

```bash
MODEL_API_BASE_URL=https://api.openai.com/v1
MODEL_API_KEY=your-api-key
MODEL_NAME=your-model-name
```

Restart the dev or preview server after changing `.env`. The endpoint must support
`POST /chat/completions` with a standard OpenAI-compatible request/response shape. OpenRouter,
Together, and many other OpenAI-compatible providers work by changing the base URL and model name.

If the real model is not configured, the **Real model (API)** option will try, fail, and fall back to
the local simulation with a visible notice. The **Auto** option will skip it and use the assistant
bridge or simulation.

### Assistant bridge

The assistant bridge requires the `hermes` CLI to be available on the machine running the dev server.
It sends the profile to the local Hermes agent and parses the JSON result. It is convenient for
demos because it does not require a separate model API key, but it may take longer and uses the
configured Hermes model/account.

### Fallback and guardrails

The server filters out barriers that claim a deficit in a domain the profile says is not applicable
(for example, a “no hearing” barrier when hearing is set to no difficulty). It recomputes the score
from the retained barriers and builds the summary from those barriers, so the visible result stays
internally consistent. If the model returns no usable barriers, the app falls back to the local
simulation.

The result badge shows whether the result came from the **Real model**, **Assistant bridge**, or
**Local simulation**.

## What is in the app

- `src/assessment.ts` — local rule-based assessment logic, profile options, and example personas.
- `src/model.ts` — engine selection, status checks, and the real/assistant/simulation client.
- `src/actionItems.ts` — seed issues, conversion from assessment barriers to action items, and
  localStorage persistence.
- `src/JourneyView.tsx` — the assessment form, engine selector, result, score ring, barriers,
  recommendations, and the send-to-action action.
- `src/ActionView.tsx` — issue list, filters/search, action plan, tasks, policy/funding options, and
  the before-and-after verification form.
- `src/App.tsx` — shared state, navigation, and toast feedback.
- `server/assess.ts` — the model/status API, real-model client, Hermes bridge, response validation,
  and fallback guardrails.
- `src/styles.css` — the visual system and responsive layout.
- `scripts/test-assessment.ts` — basic tests for the assessment and action-item conversion.

## Data and privacy

Assessment results and action items are stored in the browser's `localStorage` under
`silentjourney.actionItems`. A real-model or assistant-bridge call sends the selected profile to
that model/agent; the local simulation sends nothing. This is a prototype and is not a clinical,
compliance, or funding-determination tool. Human verification is required before treating an
improvement as complete.

## Policy alignment

The example content is framed around **Age Well SG**, **LTA Friendly Streets**,
**MSF Enabling Masterplan 2030**, and the **BCA Universal Design Guide**. These are planning and
design references, not a claim that any specific physical or digital intervention meets a standard.