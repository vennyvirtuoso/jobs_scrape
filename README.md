# AI/ML Grad Radar · India (>20 LPA · MS CSE & EE)

A live, auto-updating Next.js (TypeScript) job tracker built specifically for **Masters (CSE / EE) and New Grad candidates in India** looking for **AI/ML, LLM, Systems, Silicon/EE, Robotics, and Quant** full-time roles (**> ₹20 LPA fixed base**) and **Tier-1 Research Internships / Co-ops**.

## Features

- **Hybrid Job Sourcing (Works Out of the Box — Zero Keys Required)**
  - Directly scrapes **48 verified Tier-1 ATS boards** (Greenhouse, Ashby, Lever) including OpenAI, Anthropic, Sarvam AI, Together AI, Cohere, ElevenLabs, Cognition, Deepgram, Cartesia, Scale AI, Cerebras, Tenstorrent, SambaNova, Waymo, Samsara, Pure Storage, Tower Research, IMC Trading, WorldQuant, Databricks, Rubrik, Stripe, Airbnb, Coinbase, Datadog, MongoDB, Zscaler, Twilio, Figma, Notion, Glean, Harvey, Exa, Moloco, Meesho, CRED, Groww, and more.
  - Optional aggregator connectors for **Adzuna India** (`salary_min=2000000`) and **JSearch (LinkedIn/Indeed)** via `.env.local`.
- **Smart >20 LPA & Masters (CSE/EE) Classifier**
  - Automatically excludes non-technical roles (sales, marketing, recruiting, GTM, support) and overly senior roles (Manager, Staff, Principal, Director, VP, 6+ yrs).
  - Hard-rejects any full-time posting explicitly listing < ₹20 LPA.
  - Tags roles with `CSE`, `EE`, or `CSE/EE` fit, `MS / Research Fit`, matched AI/ML domains, detected stack (`PyTorch`, `CUDA / GPU`, `LLMs / GenAI`, `AI Silicon / RTL`, etc.), and compensation band.
- **Automatic 4-Hour Refresh**
  - **Vercel Production**: Configured via `vercel.json` Cron (`0 */4 * * *` -> `/api/cron/refresh`).
  - **Local / Self-Hosted Node**: Automatic Node.js 4-hour background scheduler via `src/instrumentation.ts`, plus stale-while-revalidate refresh and a manual **Sync Now** button.
- **Personal Tracking & Accessible Modern UI**
  - Save bookmarks & mark applications as "Applied" (persisted in `localStorage`).
  - Native `<dialog>` modals with light-dismiss and system-aware Light/Dark/System appearance control.

## Quick Start (Local)

```bash
npm install
npm run sync   # Optional: run an immediate CLI scrape into ./data/jobs-store.json
npm run dev    # Starts on http://localhost:3000 with auto 4-hour background refresh
```

## Optional Hybrid Aggregators & Cloud Storage

Copy `.env.example` to `.env.local` and optionally add:

- `ADZUNA_APP_ID` + `ADZUNA_APP_KEY` — adds Adzuna India (`salary_min=2000000`)
- `JSEARCH_RAPIDAPI_KEY` — adds LinkedIn/Indeed India AI/ML graduate & intern listings
- `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` — persistent KV cache on Vercel serverless
- `CRON_SECRET` — secures `/api/cron/refresh` on Vercel

## Deploying to Vercel

1. Push this repo to GitHub and import into Vercel.
2. `vercel.json` automatically enables the **every-4-hours Cron job** hitting `/api/cron/refresh`.
3. Optionally attach Upstash Redis (Vercel Marketplace) and set `CRON_SECRET` in Vercel Environment Variables.
