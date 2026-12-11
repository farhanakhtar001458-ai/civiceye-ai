# CivicEye AI — Android Build Instructions

Two ways to get an installable Android build. Both start from this repo.

> **Note:** the native `android/` folder is generated (git-ignored). Run
> `npx expo prebuild -p android` if it is missing — it takes ~10 seconds.

---

## Option A — Local APK (no Expo account needed)

### One-time prerequisites (on your PC)
1. **JDK 17** — e.g. [Adoptium Temurin 17](https://adoptium.net/temurin/releases/?version=17)
2. **Android Studio** (or command-line SDK) with:
   - Android SDK Platform 35
   - Android SDK Build-Tools 35
   - Platform-Tools
   - Set `ANDROID_HOME` (e.g. `~/Android/Sdk` on Linux/macOS)
3. Node.js 20+

### Build
```bash
npm install
cp .env.example .env          # fill EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY / _API_URL
npx expo prebuild -p android  # skip if android/ already exists
cd android
./gradlew assembleRelease     # APK  → android/app/build/outputs/apk/release/app-release.apk
# or
./gradlew assembleDebug       # debug APK with dev settings
```

Install on your phone:
```bash
adb install app/build/outputs/apk/release/app-release.apk
# or copy the APK to the phone and tap it (enable "Install unknown apps")
```

**Release signing:** `./gradlew assembleRelease` ships unsigned-ish debug-key
output from prebuild. For a properly signed release generate a keystore:
```bash
keytool -genkeypair -v -keystore civiceye.keystore -alias civiceye -keyalg RSA -keysize 2048 -validity 10000
```
Then add to `android/gradle.properties`:
```
CIVICEYE_STORE_FILE=/absolute/path/civiceye.keystore
CIVICEYE_STORE_PASSWORD=***
CIVICEYE_KEY_ALIAS=civiceye
CIVICEYE_KEY_PASSWORD=***
```
and configure a `signingConfig` in `android/app/build.gradle` (or use EAS, which handles this).

---

## Option B — EAS Cloud Build (recommended, no local SDK needed)

```bash
npm install -g eas-cli
eas login                       # free Expo account
eas build:configure             # eas.json already committed — verifies config
eas build -p android --profile preview     # installable APK (cloud)
eas build -p android --profile production  # Play Store AAB (cloud)
```

`preview` produces an APK link you can download straight to your phone.
First build takes ~10–15 min on EAS servers; free tier includes a limited
number of builds per month.

---

## Environment variables before building

| Where | Variables |
|---|---|
| `.env` (repo root) | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL` |
| Supabase project | Run `supabase/migrations/0001_init.sql`, create `report-images` bucket |
| Render (server) | Everything in `.env.example` under "Backend only" |

App works in a graceful "backend not connected" state until these are set —
login requires Supabase, reports require the API + Gemini key.

## Post-build verification (on device)
See the checklist in `docs/SETUP.md` §6.
