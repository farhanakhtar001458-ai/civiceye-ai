# CivicEye AI

CivicEye AI is a mobile-first civic issue reporting app. Residents can report public infrastructure problems with a photo and optional location, follow report status, and explore community issues on a map. Moderators can review reports and manage status changes.

AI analysis is advisory only; the app does **not** claim that a report has been officially submitted to a government department.

## Stack

- **App:** Expo SDK 58, React Native, TypeScript, Expo Router
- **API:** Node.js, Express, TypeScript
- **Data and authentication:** Supabase (Postgres, Auth, Storage)
- **Image analysis:** Google Gemini, called from the backend only
- **Maps:** OpenStreetMap fallback on web and `react-native-maps` on native

## Project structure

```text
app/                    Expo Router screens (auth, tabs, reports, admin)
src/api/                App API clients
src/components/         Shared app UI and animations
src/lib/                Environment, maps, Supabase and report utilities
src/theme/              Theme tokens and provider
server/                 Express API and its independent package lock
supabase/migrations/    Database schema, policies and RPCs
assets/                 App icons, splash assets and Lottie animations
tests/                  App unit tests
server/tests/           Backend unit tests
docs/                   Setup, API and Android build guides
```

## Quick start

**Requirements:** Node.js 20 or newer. Install the app and copy the environment template:

```bash
npm ci
cp .env.example .env
```

Set the app's public values in `.env`:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_API_URL`

Then start Expo:

```bash
npx expo start
```

Use `npx expo start --web` for the web app. Some native features require an Expo development build rather than Expo Go; see [Android build instructions](docs/BUILD_ANDROID.md).

## Backend setup

The backend has its own dependencies and lockfile:

```bash
cd server
npm ci
cp ../.env.example .env
```

Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`. Add `SUPABASE_JWT_SECRET` and `GEMINI_API_KEY` for their corresponding server features, then start the API:

```bash
npm run dev
```

Before using the backend, apply `supabase/migrations/0001_init.sql` to your Supabase project and create a **private** `report-images` storage bucket. See [setup instructions](docs/SETUP.md) for the full configuration and deployment steps.

## Checks and builds

From the repository root:

```bash
npm run typecheck
npm test -- --runInBand
npx expo export --platform web
npx expo export --platform android
```

For the backend:

```bash
npm run server:typecheck
npm run server:test
npm --prefix server run build
```

## Configuration and security

`.env.example` lists the required variables. Never commit a real `.env` file or put server secrets in an `EXPO_PUBLIC_*` variable. The Supabase service-role key and Gemini API key belong only in the backend environment.

## Documentation

- [Setup and environment configuration](docs/SETUP.md)
- [REST API reference](docs/API.md)
- [Android build guide](docs/BUILD_ANDROID.md)
