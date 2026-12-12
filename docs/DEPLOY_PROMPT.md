# Deployment Prompt — for a second AI agent

> **Ise copy karke kisi bhi AI agent (ChatGPT/Claude/Cursor/etc.) ko paste karo** jo deployment karega. Saari zaroori details, commands aur rules andar hain. Secrets kabhi is prompt mein mat daalna — agent ko dashboard par khud set karna hai.

---

```
You are deploying the backend of the CivicEye AI project. Follow this brief exactly. Do not redesign anything; this is a deployment + configuration task only.

## Context (already done — do NOT redo)

- Repository: https://github.com/farhanakhtar001458-ai/civiceye-ai (GitHub access is available)
- Branch with latest code: arena/7cf9a2bf-civiceye-ai (backend `server/` also exists on `main`)
- Stack: Expo (React Native) web frontend + Express/TypeScript backend in `server/` + Supabase PostgreSQL
- Frontend is ALREADY deployed and live at: https://civiceye-ai-farhanakhtar001458-ai.vercel.app
- Supabase project is ALREADY created and fully migrated:
  - project ref: dhiuwodwerqptzphrkki
  - URL: https://dhiuwodwerqptzphrkki.supabase.co
  - All 11 tables exist, RLS enabled on all of them. Do NOT re-run migrations.
- Vercel project already has env vars: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, EXPO_PUBLIC_API_URL
- The ONLY missing piece: the backend API is not deployed. https://civiceye-ai-api.onrender.com is unreachable.

## Goal

Deploy `server/` (Express + TypeScript) as a Render Web Service so the frontend can call it, then wire up the remaining configuration and verify end-to-end.

## Hard rules

1. NEVER commit, echo, or paste secrets (.env files, service role key, Gemini key, JWT secret) into git, chat, logs, or this repo. Secrets go ONLY into the hosting dashboard's env var fields.
2. NEVER put SUPABASE_SERVICE_ROLE_KEY or GEMINI_API_KEY in the frontend or in any EXPO_PUBLIC_* variable.
3. Never claim "deployed/working" without the verification checks below actually passing.
4. Free tier only (Render free web service, Supabase free tier). Do not enable paid resources.
5. Preserve existing code/configs; only add deployment config if needed (e.g., render.yaml). Do not refactor the server.
6. The app must never claim official government submission anywhere.

## Step 1 — Get the code and verify it builds

```bash
git clone https://github.com/farhanakhtar001458-ai/civiceye-ai.git
cd civiceye-ai
git checkout arena/7cf9a2bf-civiceye-ai
cd server
npm install
npm run typecheck    # must pass with 0 errors
npm test             # vitest: 43 tests must pass
npm run build        # produces dist/index.js
```

If any of these fail, fix minimally and report what you changed.

## Step 2 — Create the Render Web Service

- Render Dashboard → New → Web Service
- Connect the GitHub repo `farhanakhtar001458-ai/civiceye-ai`
- Branch: `arena/7cf9a2bf-civiceye-ai`
- **Service name: `civiceye-ai-api`** (important — the resulting URL must be `https://civiceye-ai-api.onrender.com`, which the frontend already points to)
- Runtime: Node
- Build command: `cd server && npm install && npm run build`
- Start command: `cd server && npm start`
- Instance type: Free
- Region: default is fine

## Step 3 — Set Render environment variables (dashboard → Environment)

| Key | Value | Notes |
|---|---|---|
| NODE_ENV | production | |
| PORT | (Render sets this automatically; if the app must read it, config defaults to 3000 — leave Render's PORT as-is) | server reads process.env.PORT |
| SUPABASE_URL | https://dhiuwodwerqptzphrkki.supabase.co | not a secret |
| SUPABASE_SERVICE_ROLE_KEY | (user provides — see below) | SECRET, dashboard only |
| SUPABASE_JWT_SECRET | (user provides — see below) | SECRET, dashboard only |
| GEMINI_API_KEY | (user provides — see below) | SECRET, dashboard only |
| GEMINI_MODEL | gemini-2.5-flash | |
| CORS_ORIGINS | https://civiceye-ai-farhanakhtar001458-ai.vercel.app | comma-separated if more |
| RATE_LIMIT_WINDOW_MS | 60000 | |
| RATE_LIMIT_MAX | 30 | |
| MAX_UPLOAD_BYTES | 8388608 | |
| STORAGE_BUCKET | report-images | |

Where the user gets the secret values (tell the user these, do not invent them):
- SUPABASE_SERVICE_ROLE_KEY: Supabase Dashboard → Project `civiceye-ai` → Settings → API → service_role secret
- SUPABASE_JWT_SECRET: same page → JWT Secret
- GEMINI_API_KEY: https://aistudio.google.com/apikey (free tier) — paste directly into Render's env field

## Step 4 — Supabase storage bucket

Supabase Dashboard → Storage → create a **private** bucket named `report-images` if it does not already exist. (Report photos are uploaded there by the backend.)

## Step 5 — Supabase Auth redirect URLs (needed for email confirmation links)

Supabase Dashboard → Authentication → URL Configuration:
- Site URL: https://civiceye-ai-farhanakhtar001458-ai.vercel.app
- Additional redirect URLs: https://civiceye-ai-farhanakhtar001458-ai.vercel.app/*
(Currently Site URL is http://localhost:3000, which breaks confirmation links for real users. `mailer_autoconfirm` is false, so users MUST receive a working confirm link.)

## Step 6 — Smoke test the backend (must all pass)

```bash
curl -i https://civiceye-ai-api.onrender.com/healthz        # expect 200
curl -i https://civiceye-ai-api.onrender.com/api/reports/public   # expect 401 (no token)
curl -i https://civiceye-ai-api.onrender.com/api/admin/reports    # expect 401
curl -i https://civiceye-ai-api.onrender.com/does-not-exist       # expect 404 JSON
```
Note: Render free instances cold-start on first request — allow up to 60s and retry once before declaring failure.

## Step 7 — Frontend env check + redeploy

- Vercel project `civiceye-ai` (id prj_RpEnT87E7g0jlzNjr9FZCIwluICV) already has EXPO_PUBLIC_API_URL=https://civiceye-ai-api.onrender.com — verify it still matches; if you used a different URL, update it.
- EXPO_PUBLIC_* values are baked in at build time, so after any change trigger a new production deployment (git push to the connected branch or redeploy from the Vercel dashboard) — otherwise the live site keeps the old values.

## Step 8 — End-to-end verification (the real definition of done)

On the live site https://civiceye-ai-farhanakhtar001458-ai.vercel.app :
1. Register a new account → confirmation email arrives → link works → login succeeds.
2. Submit a test report with a photo (real street/issue photo) → upload progress completes → AI analysis returns (requires valid GEMINI_API_KEY) → success screen shows a real report ID.
3. Dashboard shows stats; the report appears in the list/details screen with status history.
4. Leaderboard and notifications screens load without errors.
5. Confirm a rejected request: calling an admin endpoint without a token returns 401.

Report results honestly: mark each check ✅ or ❌ with the evidence (HTTP status, screenshot, report ID). If Gemini fails but everything else works, say so plainly — do not fake success.

## Optional: alternative host

If Render is not possible, any Node host works (Railway, Fly.io, a VPS). Keep the same build/start commands and env vars, then make sure the final public URL matches what EXPO_PUBLIC_API_URL points to (or update that Vercel env var + redeploy).

## Deliverables when done

- Live backend URL + smoke-test outputs (status codes)
- Confirmation that E2E checks 1–5 passed (or exactly what failed)
- Any config values you changed (names only, never secret values)
```
