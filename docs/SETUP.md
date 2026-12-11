# CivicEye AI — Setup Instructions

## 1. Prerequisites
- Node.js 20+
- An [Expo](https://expo.dev) account (for EAS builds) — optional for dev
- A [Supabase](https://supabase.com) project (free tier)
- A [Google AI Studio](https://aistudio.google.com) Gemini API key (free tier)
- An Android device with Expo Go, or a dev build

## 2. Supabase
1. Create a project.
2. **SQL Editor → run** `supabase/migrations/0001_init.sql` (creates 11 tables, RLS, indexes, RPCs).
3. **Storage → create bucket** `report-images` (Private).
4. Copy from **Project Settings**:
   - Project URL + anon key → app `.env`
   - Service role key → server env only
   - JWT Secret → server env only
5. (Recommended) Auth → disable "Confirm email" for quick local testing, or keep it on for production.

## 3. Backend (`server/`)
```bash
cd server
npm install
cp ../.env.example .env   # fill in SUPABASE_* + GEMINI_* values
npm run dev               # http://localhost:3000
npm test                  # 43 unit tests
```
Render deployment: Web Service → build `cd server && npm install && npm run build`,
start `npm start`, env vars as in `.env.example`, health check `/healthz`.

## 4. Mobile app (repo root)
```bash
npm install
cp .env.example .env      # EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY / EXPO_PUBLIC_API_URL
npx expo start            # scan QR with Expo Go (Android)
npm test                  # jest suite
npx tsc --noEmit          # typecheck
```

## 5. Android build (EAS)
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview   # installable APK
eas build -p android --profile production
```

## 6. Verification checklist (run on a real device)
- [ ] Register / login / logout / password reset
- [ ] Report creation: camera + gallery, progress animation, success ID, airplane-mode retry
- [ ] AI analysis visible on report details; category correction works
- [ ] Map markers + filters; leaderboard values match accepted reports
- [ ] Notifications arrive without duplicates
- [ ] Admin queue: status change, category fix, merge, verify resolution (+20 pts once)
- [ ] Theme toggle + reduced-motion setting respected

## 7. Environment variables
See `.env.example`. **Never commit real values.** App only receives `EXPO_PUBLIC_*`
(anon) values; service-role and Gemini keys exist only on the backend.
