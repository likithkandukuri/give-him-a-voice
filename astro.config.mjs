// @ts-check
import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

// Canonical URL used for social metadata. Set SITE_URL once a custom domain exists;
// on Vercel the production URL is detected automatically.
const site =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:4321');

export default defineConfig({
  site,
  // Pages are prerendered; only /api/creature, /api/creature-speak, and /api/creature-voice run on Vercel.
  output: 'static',
  // All Gemini models together are cut off after 9.5 seconds; this is just an outer bound.
  adapter: vercel({ maxDuration: 30 }),
  env: {
    schema: {
      // Server-only. Never prefix with PUBLIC_ and never import from client code.
      // Without a key the site still runs; the creature answers with offline lines.
      GEMINI_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      GEMINI_MODEL: envField.string({ context: 'server', access: 'public', default: 'gemini-4-hydrogen' }),
      // Tried in order, comma-separated, when GEMINI_MODEL is overloaded (503), rate-limited (429),
      // erroring (500), or too slow.
      GEMINI_FALLBACK_MODELS: envField.string({
        context: 'server',
        access: 'public',
        default: 'gemini-3.8-flash,gemini-3.5-flash-lite',
      }),
      // Shared secret the Raspberry Pi sends in the X-Device-Key header to /api/creature-voice.
      DEVICE_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
