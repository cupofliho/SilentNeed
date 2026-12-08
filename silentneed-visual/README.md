# SilentNeed — visual access check with Claude scoring

A prototype that takes one photo of public infrastructure and gives a prototype
risk index for wheelchair/mobility, visual impairment, limited reach, and general
public users. It includes explicit image-quality checks and a first-class
“can’t tell” result when the photo is not enough.

This is a triage prototype, not a compliance certificate or a calibrated
probability.

> **Offline simulation:** by default the server returns a canned assessment
> from `server/simulatedAssessment.json` instead of calling Claude. Set
> `SIMULATE_AI=false` in `.env` and restart to re-enable the real API path.

## Two ways to use it

- **Try the demo** — generates an illustration and uses preset scene cues. No
  network request and no API key needed.
- **Real photo** — when simulation is off, the browser sends the image to the
  same-origin `/api/score` endpoint. That endpoint keeps the Anthropic key
  server-side, calls Claude, validates the returned JSON, and maps it to the
  same group risk cards. The browser never sees the API key.

## How the Claude call works

1. The app compresses the photo to a max 1400 px JPEG (quality 0.82) and
   computes lightweight image metrics locally.
2. It POSTs `{ image: <data URL>, imageStats }` to `/api/score`.
3. When `SIMULATE_AI=false`, the Vite API plugin adds the Anthropic key and
   sends the image plus a prompt to the Claude Messages API.
4. The prompt asks for one strict JSON object with this shape:

```json
{
  "schemaVersion": 1,
  "imageQuality": {
    "readable": true,
    "issues": [],
    "confidence": 85
  },
  "cues": [
    {
      "id": "step-geometry",
      "label": "Step-like geometry",
      "detail": "What is visible and what cannot be judged.",
      "reliability": "high"
    }
  ],
  "suggestions": [
    {
      "id": "step-free",
      "title": "Check step-free access",
      "detail": "Confirm whether a ramp, lift, or level route exists.",
      "priority": "high",
      "group": "wheelchair",
      "effort": "medium"
    }
  ],
  "groups": {
    "wheelchair": {
      "risk": 82,
      "level": "high",
      "confidence": 88,
      "signals": []
    },
    "visual": { "risk": null, "level": "unknown", "confidence": 0, "signals": [] },
    "reach": { "risk": null, "level": "unknown", "confidence": 0, "signals": [] },
    "general": { "risk": null, "level": "unknown", "confidence": 0, "signals": [] }
  },
  "overall": {
    "headline": "Prototype estimate ready",
    "detail": "Short explanation.",
    "confidence": 80
  }
}
```

The actual server schema also allows each group’s `signals` array, requires a
`suggestions` array, and constrains `risk` to `0–100` or `null`. `level` is one
of `low`, `medium`, `high`, or `unknown`. The server then recomputes the level
from the risk thresholds and forces `unknown` when the image is unreadable or
the group confidence is below 35.

Suggestions are practical, visible improvements rather than compliance
certification: each has an `id`, `title`, `detail`, `priority`
(`high`/`medium`/`low`), `group` (one of the user groups or `all`), and `effort`
(`low`/`medium`/`high`). The server accepts up to five, removes duplicate ids,
and sorts them by priority. If Claude returns none, or the image cannot be read,
the server falls back to cue-based suggestions (for example, a visible step cue
produces a step-free access check). The UI renders them under **Suggested
improvements** with a count, priority pill, audience, and effort estimate.

Risk scale used by the app:

- **0–41** = low
- **42–67** = medium
- **68–100** = high
- **unknown** = not enough visible evidence for that group

The number is a prototype risk index, not a percentage chance.

The prompt is built in `server/claudeScore.ts` by `buildClaudePrompt`. It
includes the group definitions, the evidence rules (do not invent dimensions,
slopes, tactile/audio features, or maintenance conditions), the required JSON
schema, and the supplementary image metrics. The image itself is sent as a
base64 image content block before the text prompt.

## Requirements

- Node 18 or newer. The project is pinned to Vite 6.4.6,
  `@vitejs/plugin-react` 4.3.4, and TypeScript 5.9.3 so it works on the
  constrained Node 18 setup.
- npm.
- Anthropic API access and an API key for real-photo scoring when
  `SIMULATE_AI=false` (the offline simulation does not need either).

## Run it

```bash
cd /opt/data/silentneed-visual
npm install
cp .env.example .env
```

Edit `.env` and set your key:

```bash
ANTHROPIC_API_KEY=sk-ant-...
```

Then run:

```bash
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

For a production build:

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

The `/api/score` route is added by the Vite plugin in both dev and preview. If
you deploy only the static `dist` folder to a static host, you also need a Node
server that runs the `/api/score` handler; a static host alone cannot call
Anthropic.

## Environment variables

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | Yes for real photos | — | Server-side only. Do **not** prefix with `VITE_`; the browser must not receive it. |
| `CLAUDE_MODEL` | No | `claude-sonnet-5-5` | Override if your account uses another model ID. |
| `CLAUDE_API_URL` | No | `https://api.anthropic.com/v1/messages` | For a proxy or local mock/test endpoint only. |

Never commit `.env`. `.gitignore` excludes it. A missing key returns a clear
503 message in the UI: “Claude scoring is not configured. Set ANTHROPIC_API_KEY and restart the dev/preview server.”

## Tests

```bash
npm test
```

The test suite includes the existing height and accessibility tests plus
`scripts/test-claude-score.ts`, which checks the prompt content, JSON parsing,
schema validation, risk clamping, low-confidence forcing, unreadable-image
handling, and the result mapping.

To test the full browser path without spending money, run a mock Anthropic
endpoint that returns a valid JSON object and set `CLAUDE_API_URL` to it. The
server still parses and validates the response through the same code path.

## Privacy and cost

- Real photos leave the device and are sent to Anthropic. Use this only with
  consent and an acceptable data-retention/privacy policy. Check Anthropic’s
  current terms and retention settings.
- The UI includes a short privacy note explaining that real photos are sent
  through the server-side proxy while the demo stays local.
- For a hackathon, use public or synthetic images and put a spend limit on the
  API key.
- The server caps request bodies at 12 MB and the Claude call at 90 seconds.

## Files

- `src/App.tsx` — UI, demo mode, image handling, result cards.
- `src/analyzeImage.ts` — local analysis path and the Claude API client.
- `src/accessibility.ts` — local scoring model and shared types.
- `server/claudeScore.ts` — prompt, JSON schema validation, Anthropic call,
  result mapping, and the `/api/score` handler.
- `vite.config.ts` — mounts `/api/score` in dev and preview and loads `.env`.
- `scripts/test-claude-score.ts` — Claude prompt/JSON/mapping tests.

## Caveats

Claude is a general vision model, not a certified accessibility auditor. It can
misread a scene, and a single photo cannot establish real accessibility. Use the
result to decide what to inspect or measure on site. The app intentionally shows
“can’t tell” / “Not assessed” rather than inventing a score.