# Distill Press

**Distill Press** turns one long-form source into platform-native content assets while keeping the output grounded in the original material.

## What is implemented

- Angle-first workflow: extract five distinct content angles from a source.
- Generate LinkedIn, X thread, Instagram carousel, short-video script, and newsletter assets from a selected angle.
- Direct engine for selected platforms with strict structured JSON output.
- Editorial rule checks for output length, format, hashtags, and video pacing.
- Local browser library for saved sessions (up to 40).
- JSON inspection and export helpers.
- Express API with input validation, a 1 MB JSON body limit, source length caps, and a best-effort per-instance request guard.
- Gemini Interactions API integration configured for `gemini-3.5-flash-lite`; set `GEMINI_API_KEY` in Vercel server-side environment variables to enable generation.

## Important limitations

- Without `GEMINI_API_KEY`, AI generation endpoints return a configuration error; the UI and sample workflow can still load.
- The request guard is in-memory and per serverless instance. It is **not** a substitute for shared rate limiting, authentication, or billing controls.
- The browser library uses localStorage; saved sessions do not sync across devices.
- No paid subscription, checkout, publishing integration, or customer account system is implemented yet.
- Generated drafts require human review. Automated checks validate structure, not factual truth.

## Local development

Install dependencies and start the Express + Vite development server:

    npm install
    npm run dev

The local server listens on port 3000 by default.

## Production build

    npm run build

## Environment variables

- `GEMINI_API_KEY` — required for AI generation. Keep this server-side; never add it to a `VITE_*` variable or commit it.
- `GEMINI_MODEL_ID` — optional model override. Default: `gemini-3.5-flash-lite`.

Copy `.env.example` to `.env` for local development. Add production values in Vercel Project Settings → Environment Variables.

## Vercel

The Vercel project is linked to this GitHub repository. The Vite frontend is built to `dist`; `api/[...path].ts` exposes the Express API as a serverless function.

## Monetization roadmap

1. Validate the workflow with real creators, small businesses, and content agencies.
2. Add shared rate limiting and usage accounting before enabling public paid AI usage.
3. Add authentication and server-side project persistence.
4. Add transparent plans and billing only after model costs and demand are measured.
5. Add official publishing integrations with explicit user authorization.

## Security checklist before paid launch

- Configure a server-side Gemini key and verify model access with a synthetic test.
- Add shared rate limiting, per-account quotas, abuse monitoring, and spend alerts.
- Add privacy policy, terms, deletion/export controls, and support contact details.
- Add authentication, tenant isolation, and persistent storage before saving customer projects.
- Review dependency updates and run build/type checks on every change.
