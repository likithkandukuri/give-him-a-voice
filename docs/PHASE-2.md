# Phase 2: The creature’s voice (Google Gemini)

The creature answers through Google Gemini, using the **Interactions API** (`POST https://generativelanguage.googleapis.com/v1beta/interactions`). Two server endpoints share one persona:

| Endpoint | Used by | In | Out |
| --- | --- | --- | --- |
| `POST /api/creature` | the Talk page | JSON text | `{ "reply", "source": "ai" \| "offline" }` |
| `POST /api/creature-speak` | the Talk page (Play aloud / Read aloud) | JSON `{ "text" }`, at most 600 characters | a WAV in the robot’s espeak-ng voice (en-us, speed 140, pitch 30, amplitude 200) |
| `POST /api/creature-voice` | the Raspberry Pi | a 16 kHz mono WAV body plus an `X-Device-Key` header | `{ "heard", "reply" }`, with `"offline": true` when a stored line was used |

Both try **`GEMINI_MODEL` first, then each model in `GEMINI_FALLBACK_MODELS`**. They move to the next model when one answers 503 (overloaded), 429 (rate-limited), 500/502/504, or 404 (model not found), returns no text, or takes more than **4 seconds**. All attempts together are capped at **9.5 seconds**. A bad key (400/401/403) fails the same way on every model, so it stops at once. Only when every model fails do they answer with one of eight offline creature lines, so the creature never goes silent. The `X-Creature-Model` response header names the model that answered (or `offline`).

## 1. Environment variables

Set these in Vercel (Project → Settings → Environment Variables), then redeploy. For local testing, put them in a `.env` file (git-ignored).

| Variable | Required | What it is |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes | Your key from Google AI Studio. Server-only: it is never sent to the browser or the Pi. |
| `GEMINI_MODEL` | no | Defaults to `gemini-4-hydrogen`. |
| `GEMINI_FALLBACK_MODELS` | no | Comma-separated, tried in order. Defaults to `gemini-3.8-flash,gemini-3.5-flash-lite`. |
| `DEVICE_KEY` | yes, for the robot | A long random secret. The Pi sends it as `X-Device-Key`. Make one with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. |

Without `GEMINI_API_KEY` the site still builds and runs, and the creature answers only with offline lines. Without `DEVICE_KEY`, `/api/creature-voice` rejects every request with 401.

## 2. How a request is built

The code lives in `src/lib/creature/server/`:

| File | What it does |
| --- | --- |
| `persona.ts` | The shared system instruction: Shelley’s eloquent, lonely creature, in one to three short sentences, plain spoken text (no emojis, markdown, or stage directions), school-appropriate, and honest that it is an AI voice if asked directly whether it is alive. |
| `gemini.ts` | Calls the Interactions API with `fetch` (no SDK). |
| `../offlineLines.ts` | The offline lines, shared by the website and the voice endpoint. `pi/robot_voice.py` keeps its own copy for when the Pi has no internet. |

What `gemini.ts` sends and receives:

- **Request settings:**
  - `system_instruction`: the persona.
  - `store: false`: nothing is kept on Google’s side for later retrieval.
  - `generation_config.thinking_level`: the lowest level each model allows. For Gemini 4 models and `gemini-3.8-flash` that is `"low"`; for `gemini-3.5-flash-lite` and other models that support it, `"minimal"`.
  - `max_output_tokens`: 1024.
- **Talk page conversations:** each request is stateless. The recent history is written into the prompt, so no conversation is stored anywhere.
- **The robot:** sends `input` as a text block plus `{ "type": "audio", "data": <base64 WAV>, "mime_type": "audio/wav" }`. Gemini hears the audio directly, with no separate speech-to-text step. `response_format` asks for JSON with `heard` and `reply`.
- **Reading the answer:** the reply is taken from the `model_output` steps of the response, skipping thought steps. It is then cleaned for speech: stage directions, markdown, and emoji are removed, and it is capped at three sentences.

## 3. Safeguards

- **Secrets:** read only through `astro:env/server`. None of them is prefixed `PUBLIC_`.
- **`/api/creature`:**
  - rejects other websites (Origin check) and non-JSON requests
  - rejects bodies over 32 KB and messages over 500 characters
  - accepts at most 12 history turns
  - applies a per-visitor rate limit
- **`/api/creature-speak`:**
  - rejects other websites and non-JSON requests, bodies over 4 KB, and text over 600 characters
  - has its own per-visitor rate limit (20 a minute, 150 an hour), separate from questions
  - stops after 4 seconds; the page falls back to the browser voice after about 5
  - espeak-ng (GPL-3.0-or-later) runs only on the server; the browser receives only the WAV
- **`/api/creature-voice`:**
  - checks the device key with a timing-safe comparison
  - accepts at most about 2 MB of audio (around 60 seconds) and only real `RIFF/WAVE` data
  - applies a rate limit for the robot
- **Logging:** spoken text, conversations, audio, transcripts, and keys are never logged. Logs show only which model answered, how long it took, and each failed model’s status.

## 4. Before heavy public use

The rate limiter runs in memory, one instance at a time, so it is best effort only. Before sharing the site widely:

- Set a **spending cap or budget alert** for your Gemini API key in Google AI Studio / Google Cloud.
- Consider a Vercel Firewall rate-limit rule on `/api/creature`.

## 5. The Raspberry Pi

See [`pi/README.md`](../pi/README.md). It covers the hotspot, wiring, setup, testing with `--laptop`, and autostart with systemd.

## 6. Dependency note: `npm audit`

`npm audit` reports a high-severity ReDoS advisory (GHSA-9wv6-86v2-598j) in `path-to-regexp@6.1.0`, via `@astrojs/vercel` → `@vercel/routing-utils`. It was investigated, and no change was made:

- `@vercel/routing-utils` deliberately depends on both `6.1.0` and the patched `6.3.0`.
- It runs only at build time and is not in the deployed function bundle.
- The vulnerability needs route patterns with parameters; this site’s routes have none.
- `npm audit fix --force` would downgrade to `@astrojs/vercel@8`, which doesn’t support Astro 7. Don’t run it.
