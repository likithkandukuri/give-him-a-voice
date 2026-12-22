# Give Him a Voice

An interactive college project comparing Frankenstein’s creature in Mary Shelley’s novel (1818), James Whale’s film (1931), and an AI-powered robot that lets visitors hear him speak.

> **Thesis:** I think a created being’s voice decides whether people see it as human or as a monster.

## Run it locally

Requires Node.js 22.23 or newer.

```bash
npm install
npm run dev        # http://localhost:4321
npm run check      # type-check .astro and .ts files
npm run build      # type-check + production build (Vercel output)
```

To test the production build including the server endpoint, use the Vercel CLI (`vercel dev`) once the project is linked. Astro's `preview` command isn't supported by the Vercel adapter.

## Stack

- [Astro 7](https://docs.astro.build) + TypeScript (strict)
- Tailwind CSS 4 through `@tailwindcss/vite`, with design tokens in `src/styles/global.css`
- `@astrojs/vercel` adapter. All pages are prerendered; only `/api/creature`, `/api/creature-speak`, and `/api/creature-voice` run on the server.
- The creature’s voice is **Google Gemini** (Interactions API), called from the server only. See [docs/PHASE-2.md](docs/PHASE-2.md).
- The Talk page reads replies aloud in the **robot’s real voice**: `/api/creature-speak` runs espeak-ng (WebAssembly build, GPL-3.0-or-later, server only) with the Pi’s exact settings (`-v en-us -s 140 -p 30 -a 200`). If it fails or takes over ~5 seconds, the browser’s own voice is used.
- Self-hosted fonts through Fontsource: Fraunces (headings), Inter (body), and JetBrains Mono (robot labels)

## Project map

| Path | What lives there |
| --- | --- |
| `src/pages/` | Routes: `/`, `/talk`, `/three-versions`, `/build-log`, `/about`, `/credits`, `404`, `api/creature.ts` (Talk page), `api/creature-speak.ts` (robot voice for the Talk page), and `api/creature-voice.ts` (robot) |
| `src/layouts/BaseLayout.astro` | Shared head metadata, header, footer, skip link |
| `src/components/` | Reusable UI: header, footer, theme toggle, mobile nav, cards, tabs, citations, build-log entries |
| `src/components/conversation/` | The Talk to the Creature interface |
| `src/data/` | **Editable content:** site info, the three versions, build log, Works Cited |
| `src/lib/creature/` | Conversation contract, validation limits, API adapter, offline creature lines |
| `src/lib/creature/server/` | Server-only: creature persona, Gemini client, rate limiter. Never import from client scripts. |
| `src/scripts/creatureChat.ts` | Client controller for the conversation UI |
| `scripts/generate-images.mjs` | Regenerates the PNG favicons and social image from SVG |
| `docs/PHASE-2.md` | How the Gemini voice works: endpoints, environment variables, safeguards |
| `pi/` | Raspberry Pi robot: `robot_voice.py`, systemd service, setup guide (`pi/README.md`) |
| `arduino/wheels/` | Arduino UNO wheel control (IR remote + L293D): wiring and power in its README |

## Editing content

- **Your name, course, institution:** `src/data/site.ts`. They appear in the footer and on the About page.
- **Robot parts:** `src/data/buildLog.ts`.
- **Build Log photos:** put them in `src/assets/media/` and list them in `src/data/media.ts`; Astro makes optimized copies. **Videos:** `public/media/`, listed in the same file. Instructions are at the top of `media.ts`.
- **Credits, licenses, and privacy:** `src/pages/credits.astro`. The code is MIT-licensed (`LICENSE`).
- **Works Cited:** `src/data/citations.ts`. Entries are structured data and are formatted to MLA 9 automatically.
- **The three versions, quotes, and comparison table:** `src/data/versions.ts`.

## The creature’s voice

Add your keys to a `.env` file (copy `.env.example`) for local testing, and to Vercel for the live site:

- `GEMINI_API_KEY`: required for live replies. Without it the site still runs, and the creature answers with offline lines.
- `GEMINI_MODEL`: optional; defaults to `gemini-4-hydrogen`.
- `DEVICE_KEY`: the shared secret the Raspberry Pi sends to `/api/creature-voice`.

If the main model is overloaded or slow, the next model in `GEMINI_FALLBACK_MODELS` answers instead (default `gemini-3.8-flash,gemini-3.5-flash-lite`). Only if every model fails within 9.5 seconds does the creature use an offline line. Details: [docs/PHASE-2.md](docs/PHASE-2.md). Robot setup: [pi/README.md](pi/README.md).

## Security

- `GEMINI_API_KEY` and `DEVICE_KEY` are read only on the server through `astro:env/server` and must never be prefixed `PUBLIC_`.
- `.env` files are git-ignored; `.env.example` documents the variables.
- `/api/creature` enforces size limits, rejects other websites, and applies a best-effort rate limit. `/api/creature-speak` has the same checks plus a 600-character limit and its own rate limit. `/api/creature-voice` requires the device key. **Set a Gemini spending cap before sharing the site widely**; see docs/PHASE-2.md §4.
- Conversations, audio, and transcripts are never logged.

## Known notes

- `npm audit` reports a ReDoS advisory in `path-to-regexp@6.1.0` (via `@astrojs/vercel` → `@vercel/routing-utils`). It was investigated and doesn’t affect this site: it runs only at build time, the site’s routes have no parameters, and Vercel intentionally ships both the old and patched versions. Don’t run `npm audit fix --force`, which would downgrade to an adapter that doesn’t support Astro 7. Details: docs/PHASE-2.md §6.
