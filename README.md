# Ugrow outreach and follow-ups

Team tracker for WhatsApp outreach (Prateek, Muskan, Yashi + manager view).

- `public/index.html`, `public/app.js` – the app
- `public/leads.json` – the lead list (3,968 leads)
- `api/state.js` – shared team data (Vercel function + Redis)

## How live sync works
Every change (message sent, reply, assignment, notes, meeting) is saved to the shared database within a second,
and every open screen checks for changes every 4 seconds. Each lead shows who updated it last and how long ago.
If the internet drops, changes are kept on the device and upload automatically when it reconnects.

## Setup on Vercel
1. Import this repo in Vercel (no build settings needed).
2. Project → Storage → add a **Redis** database (Vercel Redis or Upstash, free plan) and connect it to the project.
   It adds `REDIS_URL` (or `KV_REST_API_URL` + `KV_REST_API_TOKEN` for Upstash) automatically. Either works.
3. Redeploy. The green dot at the top says "Live · team sync on" when it works.

## Updating leads
Edit `public/leads.json` (each lead needs a unique `n`), commit and push. Vercel redeploys automatically.
