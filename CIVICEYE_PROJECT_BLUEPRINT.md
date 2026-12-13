# CIVICEYE PROJECT BLUEPRINT

**Central memory and single source of truth for the CivicEye AI project.**
Read this file completely before every coding session. Update it after every development phase.
Never overwrite it with an incomplete version. Never document real API keys, passwords, tokens, or secrets.

- **Project:** CivicEye AI — AI-Powered Smart City Problem Detection & Resolution Platform
- **Type:** Android-first React Native (Expo) mobile application + Node.js backend + Supabase database
- **Repository:** `farhanakhtar001458-ai/civiceye-ai`
- **Branch:** `arena/7cf9a2bf-civiceye-ai`
- **Blueprint created:** 2026-12-11
- **Latest update:** 2026-12-11 — Web build + Vercel deployment (WhatsApp-shareable link); maps platform-split for web.

---

## 0. STATUS LEGEND

| Status | Meaning |
|---|---|
| `[ ]` | Not Started |
| `[~]` | In Progress |
| `[x]` | Implemented (code written) |
| `[T]` | Tested (tests executed) |
| `[V]` | Verified (functionality confirmed end-to-end, incl. Android) |

A feature may only be marked **Verified** after its actual functionality has been tested.
UI existing alone never counts as complete.

---

## 1. PROJECT OBJECTIVES

- Citizens photograph public infrastructure problems (potholes, garbage, water leakage, broken streetlights, damaged infrastructure, drainage problems, road damage, other civic issues).
- Backend sends the image to Google Gemini for structured AI analysis: category, confidence, severity, advisory priority score, description, suggested action, human-review flag.
- Structured reports are stored in Supabase with status tracking and duplicate detection.
- Users and authorized administrators track reports toward resolution.
- **Honesty rule:** never claim reports are officially submitted to a government department unless a real authorized integration exists. The AI output is advisory, not an official diagnosis.

---

## 2. TECHNOLOGY STACK (RESOLVED & PINNED)

### 2.1 Library research (2026-12-11)

| Repository | License | RN-compatible? | Decision |
|---|---|---|---|
| software-mansion/react-native-reanimated | MIT | Yes (native) | **Adopt** — primary animation engine. v4.7.1 (Expo SDK 58 pin), uses react-native-worklets 0.13.0. Docs: docs.swmansion.com/react-native-reanimated |
| lottie-react-native/lottie-react-native | Apache-2.0 | Yes (native) | **Adopt** — v7.5.x for complex success/loading/error animations. JSON assets stored in `assets/lottie/`. |
| gluestack/gluestack-ui | MIT | Yes — `@gluestack-ui/themed` v1.1.73 supports RN ≥0.72 | **Adopt selectively** — base primitives only (Button, Input, etc.). Custom glassmorphism components built natively because Gluestack styles are not designed for frosted-glass dark UI. `react-dom` pinned to 19.3.0 to satisfy peers (matches React 19.3.0). |
| ibelick/motion-primitives | MIT | **No** — web-only (React + Tailwind + Framer Motion) | **Reference only** — reuse *patterns* (staggered reveals, morphing dialogs, animated counters) implemented natively with Reanimated. Do not copy components. |
| magicuidesign/magicui | MIT | **No** — web-only (Next.js/shadcn/Framer Motion) | **Reference only** — reuse *patterns* (beam/border-glow cards, shimmer text, confetti success, animated number counters) reimplemented natively with Reanimated + expo-blur. |

**Rule:** web-only components (DOM/CSS backdrop-filter, Tailwind classes, Framer Motion) are never copied into React Native. Patterns are re-implemented with Reanimated shared values, expo-blur, expo-linear-gradient, and react-native-svg.

### 2.2 Resolved environment (verified from `node_modules/expo/bundledNativeModules.json`)

- Expo SDK **58.1.2** (`~58.1.2`)
- React **19.3.0**, React Native **0.88.2**, TypeScript **~6.0.3**
- react-dom **19.3.0** (pinned to match React for Gluestack peers / web)

### 2.3 Installed native module versions (all Expo SDK 58-bundled pins)

```
expo-router ~58.0.35            react-native-reanimated 4.7.1
expo-constants ~58.0.16         react-native-worklets 0.13.0
expo-linking ~58.0.17           react-native-gesture-handler ~3.3.0
react-native-safe-area-context ~5.11.1   lottie-react-native ~7.5.0
react-native-screens ~4.31.0    expo-image-picker ~58.0.10
expo-camera ~58.0.14            expo-location ~58.0.24
expo-image ~58.0.19             expo-haptics ~58.0.8
expo-linear-gradient ~58.0.4    react-native-svg 15.16.0
@react-native-async-storage/async-storage 2.2.0
expo-secure-store ~58.0.4       react-native-maps 1.29.11
expo-blur ~58.0.6               @expo/vector-icons ^15.1.1
expo-splash-screen ~58.0.15     expo-system-ui ~58.0.7
react-native-url-polyfill ^4.0.0
@supabase/supabase-js ^2.120.0  zod ^4.6.7
@gluestack-ui/themed 1.1.73     @gluestack-ui/config 1.1.20
```

### 2.4 Platform targets

- Mobile: React Native + Expo + TypeScript + **Expo Router** (file-based navigation)
- Backend: Node.js + Express.js + TypeScript + REST + **Zod** validation (planned: `server/`)
- Database: Supabase PostgreSQL + Supabase Auth + Supabase Storage + Row Level Security
- AI: Google Gemini API (image understanding → strict JSON schema), key **backend only**
- Maps: **OpenStreetMap tiles via react-native-maps `urlTemplate`** (no Google Maps API key; Android-first)
- Deployment: Backend → Render; DB → Supabase; Mobile builds → Expo EAS
- Free-tier only; free API limits must never be assumed unlimited.

---

## 3. REQUIREMENTS REGISTER (TRACEABILITY)

Every original requirement has a checklist entry below. Section numbers are stable references.

### 3.1 Core objective (REQ-CORE)
- REQ-CORE-1: Report public problems via photograph (8 categories: pothole, garbage, water leakage, broken streetlight, damaged public infrastructure, drainage, road damage, other).
- REQ-CORE-2: AI analysis → category, severity, advisory priority, structured report.
- REQ-CORE-3: Track reports and resolution by users + authorized admins.
- REQ-CORE-4: No false claims of official government submission.

### 3.2 UI/UX design (REQ-UI)
- REQ-UI-1: Minimalism + Glassmorphism + premium mobile UI: frosted glass cards, transparent layered panels, subtle blur, soft shadows, thin translucent borders, smooth gradients, modern typography, consistent spacing, rounded corners, clean icons, premium dashboards, micro-interactions.
- REQ-UI-2: Avoid excessive gradients/colors/decoration/animation, overloaded dashboards, poor contrast, tiny text.
- REQ-UI-3: Theme — Primary Deep Navy/Midnight, Accent Electric Blue, Secondary Soft Cyan, dark gradient background, translucent glass cards.
- REQ-UI-4: Dark mode, light mode, theme switching, responsive layouts, accessible contrast, reduced-motion support.
- REQ-UI-5: All visible buttons functional (no fake UI) with loading/disabled/success/error states; double-submit prevention.

### 3.3 Screens (REQ-SCREEN)
- REQ-SCREEN-A: Splash — logo, animated reveal, background animation, transition to onboarding.
- REQ-SCREEN-B: Onboarding — 4 steps (capture, AI analyzes, report created, track resolution) with working Skip/Next/Get Started.
- REQ-SCREEN-C: Auth — email registration, login, password reset, secure session, logout, profile setup; Supabase Auth only, never manual password storage.
- REQ-SCREEN-D: Home Dashboard — totals (reports/resolved/pending/high-priority), recent activity, quick report button, nearby issues, personal contribution; animated stats, smooth card transitions.
- REQ-SCREEN-E: Report an Issue — camera capture, gallery selection, preview, compression, location permission, optional location, description, submit; upload progress → backend → Gemini → validate → save → success animation → report ID; network failure + safe retry; success shown **only after server confirmation**.
- REQ-SCREEN-F: AI Analysis — category, confidence, severity, priority score, explanation, suggested action, possible duplicates; strict JSON; uncertainty honesty; user can correct classification.
- REQ-SCREEN-G: Report Details — ID, photo, category, coarse location, date, priority, status, resolution history, verification; statuses: Submitted, Under Review, Accepted, In Progress, Resolved, Rejected, Needs More Information.
- REQ-SCREEN-H: Explore Map — markers, category/priority/status filters, nearby reports, details; no private addresses or exact personal locations exposed.
- REQ-SCREEN-I: Leaderboard — rank, accepted reports, verified resolved, contribution points, monthly/overall; transparent scoring (accepted=10, useful duplicate=limited, verified resolution=+20, spam=0 + moderation); anti-manipulation; public display names only, never emails.
- REQ-SCREEN-J: Profile — avatar, display name, totals, points, achievements, settings.
- REQ-SCREEN-K: Notifications — submitted/accepted/status change/resolved/account updates; no duplicates.
- REQ-SCREEN-L: Admin Dashboard — role-protected: view/filter reports, review/correct AI classification, change status, merge duplicates, verify resolution photos, review suspicious activity, analytics; server-side authorization only (never client-side checks alone).

### 3.4 AI features (REQ-AI)
- REQ-AI-1: Vision classification of infrastructure problem from image.
- REQ-AI-2: Priority engine: severity, public impact, safety, independent report count, age, confidence, human verification → Critical/High/Medium/Low; explainable; never auto-declare emergency from an image alone.
- REQ-AI-3: Duplicate detection: image similarity, category, approximate location, time; no auto-delete; human review before merge.
- REQ-AI-4: AI summaries for administrators.
- REQ-AI-5: AI analytics: top categories, high-priority count, resolution rate, pending, area-wise distribution.

### 3.5 Database (REQ-DB)
- REQ-DB-1: Tables: profiles, reports, report_images, report_analysis, report_status_history, report_duplicates, report_votes, leaderboard_scores, notifications, admin_roles, audit_logs.
- REQ-DB-2: UUID PKs, FKs, timestamps, indexes, constraints, transactions where required.
- REQ-DB-3: RLS: users modify only their permitted records; public sees only sanitized public report info.

### 3.6 Animation system (REQ-ANIM)
- REQ-ANIM-1: Buttons — press scale, spring, loading, disabled, success states.
- REQ-ANIM-2: Upload — progress, image scanning, AI processing, success checkmark, error, retry animations.
- REQ-ANIM-3: Navigation — screen transitions, animated tab bar, modal transitions, card entrance transitions.
- REQ-ANIM-4: Dashboard — animated counters, progress indicators, chart transitions, staggered cards.
- REQ-ANIM-5: Leaderboard — animated ranking changes, achievement effects.
- REQ-ANIM-6: Smooth, lightweight, no unnecessary continuous animation, respect reduced-motion.

### 3.7 Security (REQ-SEC)
- REQ-SEC-1: Secure sessions, proper authorization, RBAC, protected admin routes (server-enforced).
- REQ-SEC-2: API input validation, rate limiting, request size limits, strict CORS, safe errors, auth middleware.
- REQ-SEC-3: DB strict RLS, least privilege, no public private-record access.
- REQ-SEC-4: Uploads: MIME + size validation, allowed formats, safe filenames, no unsafe execution, signed/controlled URLs, EXIF stripping where appropriate.
- REQ-SEC-5: AI: untrusted image/text input, no prompt-injection obedience, strict output schema, no code/SQL execution from AI output, keys backend-only, timeouts + bounded retries, malformed-response handling, human review for uncertain/high-impact.
- REQ-SEC-6: Privacy: minimal data collection, no public private details, account deletion where possible, clear privacy notice, approximate public locations.

### 3.8 Code quality & performance (REQ-PERF)
- REQ-PERF-1: Clean modular TypeScript, DRY, reusable components, single responsibility, centralized API/error handling, consistent naming, typed, env-based config.
- REQ-PERF-2: Consolidate duplicate utilities.
- REQ-PERF-3: Efficient loops, pagination; polling with controlled intervals, stop when inactive, timer cleanup, bounded retries, no infinite loops or duplicate requests.
- REQ-PERF-4: Optimize image sizes, API requests, rendering, DB queries.

### 3.9 Testing (REQ-TEST)
- REQ-TEST-1: Registration, login, logout, upload, AI analysis, report creation, status changes, duplicate detection, leaderboard calc, admin authz, DB permissions, network failure, retry handling.
- REQ-TEST-2: Android devices and different screen sizes; slow internet; interrupted uploads.
- REQ-TEST-3: Fix all critical bugs before declaring complete.

### 3.10 Delivery (REQ-DELIVER)
- REQ-DELIVER-1: Complete source code, SQL migrations, env template, setup instructions, API docs, test results, Android build instructions, deployment instructions.

---

## 4. FEATURE CHECKLIST

Legend: `[ ]` Not Started · `[~]` In Progress · `[x]` Implemented · `[T]` Tested · `[V]` Verified

### Phase 1 — Inspection & research
| Feature | Description | Location | Dependencies | Status | Known issues | Testing |
|---|---|---|---|---|---|---|
| Repo inspection | Inspect empty repo, preserve LICENSE/README | repo root | — | [V] | Repaired accidental .git/HEAD reset during scaffold | n/a |
| Library research | Study 5 GitHub repos, licenses, RN compatibility | §2.1 of this file | — | [V] | none | n/a |
| Expo scaffold | Expo SDK 58 blank-typescript template | `app.json`, `package.json` | expo 58.1.2 | [T] | none | `tsc` clean; Android bundle export OK |
| Dependency install | All native modules pinned to SDK 58 bundled versions | `package.json` | npm | [T] | `expo install` unavailable in sandbox (Expo API blocked); used bundledNativeModules.json pins | `tsc` + bundle + jest all pass |

### Phase 2 — Design system (REQ-UI, REQ-ANIM)
| Feature | Description | Location | Dependencies | Status | Known issues | Testing |
|---|---|---|---|---|---|---|
| Theme tokens | Colors/spacing/typography/radius, dark+light, reduced-motion | `src/theme/` | — | [x] | none | tsc; theme toggle wired |
| GlassCard | Frosted glass card (expo-blur + border + shadow) | `src/components/glass/` | expo-blur | [x] | none | bundle export; device pending |
| AnimatedButton | Press scale, spring, loading/disabled/success/error | `src/components/animated/` | reanimated, haptics | [x] | none | tsc; used across all screens |
| AnimatedTabs | Animated tab navigation (indicator + icons) | `src/components/animated/` | reanimated, expo-router/tabs | [x] | Expo Router 58 vendors its own bottom-tabs API (no @react-navigation) | tsc + bundle |
| LoadingIndicator | Lottie spinner + reduced-motion fallback | `src/components/animated/` + `assets/lottie/` | lottie | [x] | none | Lottie JSON validated by jest (3 assets) |
| UploadProgress | Determinate progress bar animation | `src/components/animated/` | reanimated | [x] | none | tsc; wired into real XHR upload |
| ScanAnimation | AI scanning sweep over image | `src/components/animated/` | reanimated | [x] | none | tsc; wired into report preview |
| SuccessAnimation | Lottie success check + report ID reveal | `src/components/animated/` | lottie | [x] | none | Lottie validated by jest; wired into submit flow |
| ErrorRetryAnimation | Error shake + retry pulse | `src/components/animated/` | lottie + AnimatedButton | [x] | none | wired into report submit error phase |
| AnimatedStat | Counter-up dashboard statistic card | `src/components/animated/` | reanimated, svg ring | [x] | none | tsc; used on dashboard |
| GlassModal | Modal spring transition + blur backdrop | `src/components/animated/` | reanimated, blur | [x] | none | tsc; used by map sheet + logout confirm |
| Screen transitions | Expo Router fade/slide + entering anims | `app/` + `src/components/animated/` | expo-router | [x] | none | bundle export OK |

### Phase 3 — Application architecture & navigation
| Feature | Description | Location | Dependencies | Status | Known issues | Testing |
|---|---|---|---|---|---|---|
| Expo Router structure | Splash, onboarding, auth, tabs (home/report/map/leaderboard/profile), report details, notifications. Admin stack deferred to Phase 9 | `app/` | expo-router/tabs | [x] | none | bundle export OK |
| Theme provider + switching | Context + persistence (`src/theme/ThemeProvider.tsx`) | `src/theme/` | async-storage | [x] | none | unit-testable; device pending |
| API client | Central fetch wrapper, auth header, bounded retry, timeouts + XHR upload progress | `src/api/` | — | [T] | none | 6 jest tests pass |
| Env config | `.env.example` (no secrets committed), `src/lib/env.ts` guards | repo root | — | [T] | none | jest env guard test passes |

### Phase 4 — Authentication & profiles (REQ-SCREEN-C, J)

All entries implemented in `app/(auth)/` + `src/stores/useAuth.ts` using Supabase Auth (no manual password storage). Server-side verification requires a configured Supabase project (pending).
| Feature | Status |
|---|---|
| Email registration (Supabase) | [x] |
| Email login | [x] |
| Password reset | [x] |
| Session handling (secure store) | [x] |
| Logout | [x] |
| Profile setup / edit | [x] |
| Auth guard / redirect flow | [x] |

### Phase 5 — Image upload & storage (REQ-SCREEN-E, REQ-SEC-4)

Client side fully implemented (`app/(tabs)/report.tsx`, `src/api/reports.ts`): real picker/camera, `quality:0.7` compression, foreground location, XHR progress, abort + bounded retry, success only after 2xx + report ID. Server-side MIME/size/EXIF validation is pending the backend (Phase 6/10).
| Feature | Status |
|---|---|
| Camera capture | [x] |
| Gallery selection | [x] |
| Preview + compression | [x] |
| Location permission + optional location | [x] |
| Upload progress UI (real XHR progress) | [x] |
| Supabase Storage path + MIME/size validation | [x] |
| Retry on network failure (bounded) | [x] |
| Success only after server confirm | [x] |

### Phase 6 — Gemini AI integration (REQ-AI)

**Status: implemented + unit-tested (2026-12-11 (3)).** `server/` (Express + TS + Zod + rate limiting):
- `POST /api/reports` runs the full pipeline: sharp re-encode (EXIF stripped, hashed) → Gemini REST call (system prompt ignores embedded instructions, strict response schema, 20s timeout, bounded retry) → explainable `computePriorityScore` → `findDuplicates` suggestions → atomic `create_report` RPC → private storage upload with orphan cleanup. AI failure still saves the report flagged for human review (no fake success).
- `server/tests`: 43 passing (scoring honesty guards, duplicate heuristics, AI schema rejection, status machine, JWT middleware).
- Verified: `server` tsc clean, vitest 43/43, live boot smoke test (`/healthz` 200, protected routes 401, 404 handler).
- Gemini live-call verification still requires a real API key + network (pending).
| Feature | Status |
|---|---|
| Backend `/api/analyze` endpoint (Express + Zod) | [x] |
| Gemini call w/ timeout + bounded retry | [x] |
| Strict JSON schema validation of AI output | [x] |
| Priority scoring engine (explainable) | [x] |
| Duplicate detection (category+geo+time+image hash) | [x] |
| AI summary for admins | [x] |
| AI analytics aggregation | [x] |
| Prompt-injection hardening | [x] |

### Phase 7 — Reports & status tracking (REQ-SCREEN-F, G)
| Feature | Status |
|---|---|
| Create report (transaction: report+image+analysis) | [ ] |
| Report list (mine / all) with pagination | [ ] |
| Report details + status history timeline | [ ] |
| Status state machine (7 statuses) | [ ] |
| User classification correction | [ ] |
| Duplicate suggestions UI | [ ] |

### Phase 8 — Maps & leaderboard (REQ-SCREEN-H, I)
| Feature | Status |
|---|---|
| OSM map + sanitized markers | [ ] |
| Category/priority/status filters (functional) | [ ] |
| Nearby reports | [ ] |
| Leaderboard from DB (server-computed) | [ ] |
| Points engine (10/20/limited/spam rules) | [ ] |
| Anti-manipulation (server-side validation) | [ ] |
| Animated ranking changes | [ ] |

### Phase 9 — Admin & notifications (REQ-SCREEN-K, L)
| Feature | Status |
|---|---|
| admin_roles table + server-side enforcement | [ ] |
| Admin report queue + filters | [ ] |
| Correct AI classification | [ ] |
| Change status / merge duplicates | [ ] |
| Verify resolution photos | [ ] |
| Suspicious activity review + audit_logs | [ ] |
| Admin analytics view | [ ] |
| Notification creation (deduplicated) | [ ] |
| In-app notifications screen | [ ] |

### Phase 10 — Hardening & delivery (REQ-SEC, REQ-PERF, REQ-TEST, REQ-DELIVER)
| Feature | Status |
|---|---|
| Rate limiting + size limits + CORS | [x] — express-rate-limit (global + strict), multer 8MB cap + MIME allowlist, helmet + strict CORS |
| RLS policies SQL migration | [x] — `supabase/migrations/0001_init.sql` (11 tables, RLS, indexes, constraints, RPCs: create_report, update_report_status, leaderboard, reset_monthly_points) |
| EXIF stripping / safe filenames | [ ] |
| Unit/integration tests (§ REQ-TEST-1 list) | [T] — initial suite (11 tests: API client retry/timeout/auth, Lottie asset validity, env guards) |
| Android device test matrix | [ ] |
| Security audit pass | [ ] |
| Performance audit pass | [ ] |
| API documentation | [x] — `docs/API.md` |
| Setup + build + deploy docs | [x] — `docs/SETUP.md` + `docs/BUILD_ANDROID.md` (local Gradle + EAS cloud APK paths, signing) |

---

## 5. PROJECT ARCHITECTURE

```
civiceye-ai/
├── CIVICEYE_PROJECT_BLUEPRINT.md      ← this file (single source of truth)
├── app.json / package.json / tsconfig.json
├── App entry: index.ts → expo-router
├── app/                               ← Expo Router screens
│   ├── _layout.tsx                    ← root stack (theme, auth gate, fonts)
│   ├── index.tsx                      ← splash / router gate
│   ├── onboarding.tsx
│   ├── (auth)/                        ← login, register, reset-password, setup-profile
│   ├── (tabs)/                        ← home, report, map, leaderboard, profile
│   ├── report/[id].tsx                ← report details
│   ├── analysis/[id].tsx              ← AI analysis result
│   ├── notifications.tsx
│   └── admin/                         ← role-protected admin stack
├── src/
│   ├── theme/                         ← tokens, ThemeProvider, useTheme
│   ├── components/
│   │   ├── glass/                     ← GlassCard, GlassPanel, GlassBackdrop
│   │   └── animated/                  ← AnimatedButton, AnimatedTabs, LoadingIndicator,
│   │                                     UploadProgress, ScanAnimation, SuccessAnimation,
│   │                                     ErrorRetry, AnimatedStat, GlassModal, ScreenFade
│   ├── hooks/                         ← useReducedMotion, useAnimatedCounter, ...
│   ├── api/                           ← central client, endpoints, retry/timeout
│   ├── stores/                        ← auth store, theme store
│   └── utils/                         ← validation, image compression, geo, scoring
├── assets/lottie/                     ← Lottie JSON (MIT/Apache/own-authored)
├── server/                            ← Express + TypeScript backend (Render target)
│   ├── src/routes/                    ← auth-verified, reports, analyze, leaderboard, admin
│   ├── src/services/gemini.ts         ← AI calls, schema validation, timeouts
│   ├── src/middleware/                ← auth, rate-limit, validation, cors, errors
│   └── src/schemas/                   ← Zod schemas (req + AI output)
├── supabase/migrations/               ← SQL: tables, indexes, RLS, functions
├── tests/                             ← jest-expo unit/integration tests
└── docs/                              ← API.md, SETUP.md, BUILD_ANDROID.md, DEPLOY.md
```

### 5.1 Authentication flow
1. Supabase Auth (email/password) issues JWT.
2. App stores session in expo-secure-store (via supabase-js storage adapter).
3. API client attaches `Authorization: Bearer <jwt>`.
4. Backend verifies JWT with Supabase JWKS; sets `req.user`.
5. Admin routes additionally check `admin_roles` **server-side**.
6. RLS is the final enforcement layer in the database.

### 5.2 Storage architecture
- `report-images/` bucket (private). Client uploads via backend-issued signed URL or backend upload path after MIME/size validation. Safe filenames: `<uuid>.<ext>` from allowlist (jpg/jpeg/png/webp). EXIF stripped at compression step.

### 5.3 Animation system
- **Engine:** Reanimated 4 (UI-thread shared values, springs, entering/exiting layouts).
- **Lottie:** loading spinner, success check, error (assets/lottie/*.json, authored in-repo under this project's license).
- **Blur:** expo-blur for glass; intensity animated on press/focus.
- **Reduced motion:** `useReducedMotion()` (Reanimated) + AccessibilityInfo → disables non-essential motion globally via ThemeProvider flag.

### 5.4 Environment variables (never commit real values)
```
EXPO_PUBLIC_SUPABASE_URL=           # app
EXPO_PUBLIC_SUPABASE_ANON_KEY=      # app (anon key only)
EXPO_PUBLIC_API_URL=                # app → backend base URL
SUPABASE_SERVICE_ROLE_KEY=          # backend only
GEMINI_API_KEY=                     # backend only
GEMINI_MODEL=gemini-2.5-flash
PORT=3000
CORS_ORIGINS=
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=30
MAX_UPLOAD_BYTES=8388608
```
`.env.example` template committed; `.env` git-ignored.

### 5.5 Deployment architecture
- **Mobile:** EAS builds (preview APK for Android testing, production track).
- **Backend:** Render web service (Node 20), env vars set in dashboard, health check `/healthz`.
- **DB:** Supabase (free tier) — migrations applied via SQL editor or supabase CLI.
- **Maps:** OSM tile usage within usage policy; no Google Maps key needed.

---

## 6. PROGRESS TRACKING

### Completed Features
- **Phase 6 backend (new):** `server/` Express+TS+Zod API — health, reports (create with image pipeline + AI + duplicates + RPC), public/mine/detail/correct, dashboard stats/recent, leaderboard RPC, notifications, admin (queue, status state-machine, category fix, merge, reject dup, verify resolution, analytics, audit, suspicious), AI admin summary. JWT auth (local HS256 + Supabase fallback), server-side admin role gate, rate limiting, helmet, CORS, safe error handler.
- **Supabase migration:** `supabase/migrations/0001_init.sql` — 11 tables + RLS + indexes + constraints + 4 RPCs (atomic create, validated status transitions with notifications+points, leaderboard, monthly reset).
- **Docs:** `docs/API.md`, `docs/SETUP.md`; `.env.example` complete (incl. SUPABASE_JWT_SECRET).
- **Tests:** root 11 + server 43 = 54 passing; both tsc projects clean; server boot smoke-tested.
- Repository inspection; LICENSE/README preserved; `.git/HEAD` repaired.
- Research of the 5 required GitHub repos with license + RN-compatibility decisions (§2.1).
- Expo SDK 58 scaffold with TypeScript; Expo Router entry configured.
- All dependencies installed at SDK 58 bundled pins (§2.3).
- **Design system (Phase 2):** theme tokens + ThemeProvider (dark/light/system + reduced-motion), GlassCard, AnimatedButton, AnimatedTabs, LoadingIndicator, UploadProgress, ScanAnimation, SuccessAnimation, ErrorRetryAnimation, AnimatedStat, GlassModal, Screen/EnterRight/staggerDelay.
- **Lottie assets:** loading-spinner, success-check, error-retry (in-repo, structurally validated).
- **Navigation (Phase 3):** splash (animated logo + routing), onboarding (4 slides, working Skip/Next/Get Started), auth stack (login/register/reset/setup-profile), 5-tab shell, report details, notifications.
- **Auth (Phase 4 client):** real Supabase email register/login/reset/session/logout + profile setup.
- **Report upload (Phase 5 client):** camera/gallery, preview + scan effect, compression, location attach, description, XHR upload progress, cancel/retry, success with report ID, error with retry.
- **Dashboard/Map/Leaderboard/Profile/Notifications:** real API-bound screens with honest unconfigured/loading/error/empty states; OSM map with functional priority/status filters; theme switcher; logout confirmation modal.
- **API client:** centralized fetch with timeouts, bounded exponential retry, auth headers; XHR uploader.
- **Test infra:** jest-expo + 11 passing tests; `tsc --noEmit` clean; Android production bundle exports successfully.
- This blueprint.

### Pending Features
- Device/emulator verification of everything (no device in this environment).
- Live end-to-end run against a real Supabase project + Gemini key (apply migration, fill .env).
- §4 Phase 7-8 UI wiring to live endpoints is in place; remaining: image upload progress already wired — needs live E2E.
- §4 Phase 9: admin dashboard UI screens (API is done), in-app notification push delivery.
- §4 Phase 10: full security audit pass, performance audit, E2AS builds.

### Currently Working On
- Phase 6 complete (backend + schema + docs + tests). Next: Phase 9 admin UI screens and Phase 10 hardening, then live E2E verification with real credentials.

### Known Bugs
- (none yet)

### Security Issues
- (none yet) — note: `npm audit` reports 6 moderate vulnerabilities in transitive deps; review before release.

### Testing Results
- Root `npx tsc --noEmit`: PASS (0 errors).
- Root `npx jest`: PASS — 11 tests (API client, Lottie, env guards).
- Root `npx expo export --platform android`: PASS — Hermes bundle produced.
- Server `tsc --noEmit`: PASS. Server `vitest`: PASS — 43 tests (scoring, duplicates, AI schema, status machine, JWT auth).
- Server boot smoke test: PASS — `/healthz` 200; `/api/reports/public` & `/api/admin/*` → 401 without token; unknown route → 404.
- `npx expo prebuild -p android`: PASS — native project generated.
- `npx expo export --platform android` (release): PASS — 5.4MB Hermes bundle.
- APK compilation: BLOCKED in sandbox (no JDK/SDK, download hosts not allowlisted) — run per `docs/BUILD_ANDROID.md`.
- Android device/emulator run + live E2E (real Supabase/Gemini): PENDING — requires device and real credentials.

### Next Development Tasks
1. Admin dashboard UI screens (queue, filters, status changes, merge, verify, analytics) — API already live.
2. Apply `0001_init.sql` to a real Supabase project; fill `.env`; run E2E on Android.
3. Phase 10: security audit (checklist), performance pass, EAS preview build.
4. Push notifications (Expo Notifications) for server-side notification events.
5. Report list screen for "My reports" + AI analysis screen wiring to `GET /api/reports/:id`.

### Latest Project Update
- **2026-12-13 (24): Map + AI behavior fixes (user: resolved reports stay on map, map won't move, priority overlay covers map, AI not merging same-problem reports, weak placement text, fix-photo not starting work).** DB-first audit: 7 reports incl. 3 same-spot Potholes unmerged (3 `report_duplicates` suggestions existed — detection worked, **auto-merge never existed** by old "human review" design); 6 real Gemini analyses confirmed the key works on Render. **Map (web) root cause:** the OSM fallback in `maps.web.tsx` had **no pan/zoom handlers at all** and Vercel has no Google key → the map literally could not move. Fixes — `maps.web.tsx`: pointer-drag pan (mercator math), wheel zoom, tap-vs-drag threshold (drag never deselects), new `onRegionChangeComplete` (OSM drag-end + Google `idle`) with `touchAction:none`; `map.tsx`: default status filter **'open'** (resolved leave immediately), **`useFocusEffect` refetch** (resolve elsewhere → map refreshes), `onRegionChangeComplete → persistRegion` (epsilon guard, no loops), marker tap **recenters** (delta ≤0.05), compact single-line horizontal chip rows (priority+status, 30px chips, ~80px card). **Server:** storage upload moved **before** progress/duplicate paths so fresh photos are never lost; `tryProgressPhotoUpdate` gate relaxed — confident same-issue match (≥0.6) now advances to **In Progress even when `work_status=none`** (a fix-in-progress photo = work started) and **stores the photo on the issue**; new **AUTO-MERGE** (`AUTO_MERGE_CONFIDENCE=0.65`, same category + ≤150m + ≤72h, open target only): photo attaches to the existing report, response `duplicate_merged:true` (success screen: "Duplicate merged into existing issue"); weaker matches stay suggestions. Gemini prompt: `description`/`suggested_action` must state the issue's **placement** (exact spot crews can find). `SubmitReportResult.duplicate_merged` type added. Gates: server tsc 0 · vitest **61/61** · root tsc 0 · jest 20/20 · export 0. **Note: server changes need a Render redeploy (manual deploy — push integration still not active).**
- **2026-12-13 (23): Personal-email scrub (user: "isme mera personal email hai … fix karo jaldi").** Audit first: DB `profiles` has **no email column**; public APIs never return emails; RLS notifications own-only — the real exposures were (a) the **admin-gate email hard-coded in `app/admin.tsx`** (ships in the public JS bundle) and (b) the same address written in this blueprint. Fix: admin gate now resolves the role from **`admin_roles` own-row query** (`user_id = auth.uid()` RLS already existed — no schema change), `ADMIN_EMAIL` deleted, forbidden-copy made generic; blueprint text scrubbed. Verification: repo-wide grep → 0 hits in working tree; **exported web bundle grep → 0 hits**; root tsc 0 · jest 20/20 · export exit 0. Known-remaining (cannot fix without history rewrite, which was declined as too risky this round): the address still exists in old **git commit author metadata** of the public repo (future commits already use the GitHub noreply ID); profile screen shows the signed-in user's own email (standard, self-only).
- **2026-12-13 (22): New opening animation — user's exact HTML splash (user: "ye lo opening animation, pehle wala animation hata do, exact yahi code use karke naye opening animation me lagao").** Delivered the provided "Welcome to Civic AI" document **byte-for-byte** as `public/splash.html` (full HTML+CSS+JS: crystal emblem with mesh blur, 6 micro-sparkles, 3D flip-in with damped springs, "Welcome to"/"Civic AI" fade-ups, text sheen, gradient loading bar with pulsing dots, click-to-restart, pointer tilt). **Web integration** (`src/components/splash/SplashIntro.web.tsx`): fixed same-origin **iframe with `srcDoc`** — chosen so the document's styles/scripts/rAF loop are fully scoped (its `html,body{overflow:hidden;background}` can never touch the app; unmount destroys everything, zero leak); fetches `splash.html` (verified copied into export root), exits at 4300ms (loading bar hits 100% at ~4.05s) with click-restart rescheduling via `contentWindow` listener, **fail-open** if the fetch fails (opens app immediately); pre-load host painted `#070b14` to avoid a white flash. **Old animation removed on web** — `app/index.tsx` is now routing-only (intro-done && session-known → onboarding/tabs/login, original branches preserved). **Platform split:** `SplashIntro.tsx` (native) keeps the original CivicEye logo-reveal (HTML cannot run on React Native) signalling `onDone` at the same 1600ms the old redirect used. Gates: root tsc 0 · jest 20/20 · web export exit 0 with `splash.html` present in dist.
- **2026-12-13 (21): Deep bug sweep — scrolling/tab-bar/overflow defects (user: "UI me abhi bhi bahut jyada bugs hai, fix karo").** Attempted visual verification first — Playwright installed but browser CDN download blocked by sandbox network policy → fell back to a full static audit of every screen. **Found & fixed:** (1) **profile, leaderboard, notifications imported `ScrollView` but never rendered one** — lists rendered unbounded with no way to scroll (leaderboard entries, notification items, profile bottom all cut at the fold) → wrapped each in `ScrollView` + `contentContainerStyle` (profile/leaderboard `paddingBottom xxxl+40` to clear the floating tab bar; notifications `xxxl+16`, stack screen). (2) **report submit/cancel + map notice + map attribution sat behind the floating tab bar** (bottom padding 24/8/48 vs bar ≈72px tall) → report scroll `xxxl+40`; `mapNotice` bottom → 88; attribution bottom → 88. (3) **Home CTA row overflow:** three nowrap kit buttons (`Report`/`Gallery`/`Voice`, icon+label, kit px-5) needed ~345px inside a 311px card → third button clipped → `ctaAction paddingHorizontal: 8` (inline beats kit's px-5) → ~291px fits. (4) **Header avatar wash-out** (white glass on white) → `accentSoft` tint (matches profile avatar fix). **Verified non-bugs:** AuthShell already contains a scroll view (login/register safe); `AnimatedStat` self-wraps in GlassCard (stats are cards, not bare); map filter chips `flexWrap: wrap`; `GlassModal` uses RN `Modal` portal (not a flex sibling); home scroll already clears the bar (88). Note: no browser screenshots possible in sandbox (CDN blocked) — fixes are code-review-driven; gates: root tsc 0 · jest 20/20 · web export exit 0.
- **2026-12-13 (20): Light-only + web button bug fixes (user: "UI me bahut jyada bugs — kabhi button cut ja raha hai; sabse pehle Appearance option hatao, sirf white hi rehne do; bug fix kro").** (a) **Appearance removed, white forced:** profile.tsx Appearance card + themeOptions + `themeRow/themeBtn` styles deleted; `ThemeProvider` light-only (system/stored preference load removed, `resolved='light'` const, `setMode`/`toggle` no-ops kept for API compat, stale `civiceye.theme.mode` key cleared on mount, `darkColors` import dropped); `app.json` `userInterfaceStyle` → `light`. (b) **"Button cut" fixes (web):** kit's `dark:` variant followed the OS preference (system-dark browser → kit fallbacks painted white-text buttons over the white app, invisible until WebGL tone kicks in) → `@custom-variant dark (&:where([data-theme=dark]…))` in `kit.css` (kit's own site pattern; we never set data-theme) + `color-scheme: light` on `:root` (light scrollbars/widgets); unlayered `[data-glass-host]{max-width:100%}` safety (beats layered utilities) so a nowrap label can never push a control out of a tight row; wrappers: `pull={false}` (pointer-pull made buttons drag/stretch during scroll — felt broken on touch), `maxWidth:100%` on pill buttons, `AnimatedButton` web `height`→`minHeight` (fixed height clipped taller content); home `sectionHeadLeft` → `flex:1, minWidth:0` so titles shrink instead of shoving the Explore button past the card edge. (c) **Wash-out fix:** profile avatar white-glass-on-white → `accentSoft` bg + `border` hairline. (d) No other theme entry points (grep: only profile had one). Gates: root tsc 0 · jest 20/20 · web export exit 0.
- **2026-12-13 (19): REAL Liquid Glass kit integrated (user: "UI scratch se banao — pehle web research, phir glass wala skill use karke UI banao").** Research-first: (1) skill references read (`SKILL.md`, `components.md` 5015 lines, `layout.md`) — hard rules: copy kit byte-for-byte, never re-edit; stack = React 19 + Tailwind v4 + `@/`; layout rules (glass on controls, plain panels for layout, one height per row, 8px min gap between glass buttons, clear glass needs something to bend); (2) kit source audited — 40 files, WebGL2 engine (`engine.ts`/`glass-layer.tsx`) + CSS-fallback when WebGL absent, deps = react + `@ui-sdk/core`/`@ui-sdk/react` ONLY (no radix/`@/`/cn inside components), `style: CSSProperties` supported end-to-end, `GlassStyles` self-injects; (3) web research: Expo supports global CSS on web (native ignores it) + discovers `postcss.config.mjs` → Tailwind v4 via `@tailwindcss/postcss`. **Implementation (web-only; native untouched):** `npm i @ui-sdk/core@0.1.0-beta.13 @ui-sdk/react@0.1.0-beta.13` (kit's pinned beta — required `react-dom` exact-pin `19.3.0` to clear a peer eresolve), `tailwindcss@4` + `@tailwindcss/postcss` + `@types/react-dom`; kit copied byte-for-byte → `src/components/liquid-glass/` (40 files); `postcss.config.mjs` + `src/styles/kit.css` (`@import 'tailwindcss'` — preflight required for kit fallback borders — + `@source` app/components); CSS loaded via `src/styles/kit-css.web.ts` (import in `app/_layout.tsx`; native resolves no-op `kit-css.ts` stub, jest never sees CSS); `declare module '*.css'`. **Platform-split wrappers** (Metro `.web.tsx` resolution): `LiquidGlassButton.web.tsx` → kit `GlassButton` (circular→`!px-0` + inline size, pill default, aria-label, onPress→onClick), `LiquidGlassCard.web.tsx` → kit `GlassCard` (`rounded-[24px]` per our scale — kit rule: any `rounded-*` replaces its 28 — `p-4`=16, outer View/Animated.View mirrors native structure incl. FadeInDown enterDelay), `AnimatedButton.web.tsx` → kit button with native fill logic (accent gradient primary via `backgroundImage`, danger/success/navy, outlined secondary via inputBg+btnBorder, ghost, sizes 40/48/54 clamped over kit md/lg/xl, spinner+loadingLabel, locked opacity 0.45, aria-busy); `src/components/liquid/webStyle.ts` RN→DOM style adapter (drops shadow/elevation, axis paddings→physical, flex-keys imply `display:flex`+column, transform array→string). Legacy `GlassCard`/`LiquidGlassIconButton` delegate → inherit swaps automatically. **Gates:** root tsc 0 · jest 20/20 · `expo export --platform web` exit 0 — verified output: `kit-*.css` (91.8KB preflight+utilities incl. `rounded-[24px]`/`rounded-full`/`h-10`) linked in index.html, kit engine (`data-glass-host`/`data-glass-tone`) in `__common` chunk. Screens unchanged — every card/button on web is now real WebGL-refracting glass with CSS fallback; RN native keeps the existing LiquidGlass* set.
- **2026-12-13 (18): Liquid Glass agent skill installed.** `npx skills add bilalgursen/liquid-glass --agent '*' -y --copy` → `.claude/skills/liquid-glass/` + `.agents/skills/liquid-glass/` (SKILL.md + references) + `skills-lock.json` (source commit `ce60ac1`, hash-pinned). Skill = component-picker guidance for the bilalgursen/liquid-glass React-web kit (WebGL2, React 19 + Tailwind v4, shadcn CLI install; verbs: GlassButton/GlassTabs/GlassDialog/…). **Scope note:** the kit's components are browser-DOM/WebGL and cannot run inside the Expo/React Native app — CivicEye keeps its own `LiquidGlass*` RN set; this skill applies to design picking and any future React-web surface. No app code changed.
- **2026-12-13 (17): White glassmorphism redesign + corner-scale bug hunt (user: "corner abhi bhi bekaar… pehle deep research — glassmorphism kaisa hota hai, Apple glass button kaisa — phir scratch se UI, background white, har ek bug dhundho").** Research first (3 sources): (1) **Glassmorphism guide** — card white 25–40% over *color*, blur 12–20, 1px white/10–30% border, soft wide shadow (0 8px 32px 0.10); **glass over flat white is invisible** → on white, fill-opacity + hairline + shadow define the pane; sticky headers white 70–90%; never `opacity` on a glass node (kills backdrop-filter); 1–2 blur layers per viewport; WCAG 4.5:1 body / 3:1 controls. (2) **Apple Liquid Glass button anatomy** — translucent fill + optional tint (primary emphasis ONLY) + rim of edge light + specular highlight + adaptive shadow + readable label; CAPSULE shape; calm resting state, comes alive on touch (scale 0.95–0.96); no glass-on-glass stacking. (3) **Corner-radius law (ShotCanvas/HIG)** — radius is a function of SIZE: inline 4–8 · inputs/buttons 8–10 · cards 14–18 (or 24 with 16 padding) · sheets 24–28 · pill only for "tap me"; **concentricity: inner radius = outer − padding** (card 24 + pad 16 → inner 8) — mismatched nested radii pinch at 45° and read as "assembled by different people"; continuous/squircle reads tighter than circular at the same number. **Codebase scan found:** hardcoded off-scale radii (7/14/15/17/20/22/30/32), `radius.md == radius.lg == 16` duplication, TWO card scales (tokens 24 vs liquid 28), dirty neumorphic bottom hairline (`rgba(23,23,23,0.10)`), `AnimatedButton` press overlay r12 inside a pill (square corners on press), white hairlines invisible on white, muted text 2.4:1. **Fixes:** light theme → **white `#FFFFFF`** + near-white diagonal `['#FFFFFF','#FAFBFF','#F3F6FE']` (faint cool tint = blur substrate); glass fill 0.72 white, glassShadow → shadow-does-the-lifting (soft 0.10 / card 0.14, indigo-tinted, wide spread); hairline `rgba(23,23,23,0.08)`; tabBar white 0.82 + `tabBarBorder` token (both themes); textMuted `#8A867F` (3.4:1); radius scale unified → sm8/md12/lg16/xl24/xxl28/card24 + liquid {inline8, control12, card24, nav20, sheet28, pill999}; blur 14/16/20/24 (research range); `edge.light` bottom hairline 0.10→0.06 (whisper, not dirt); buttons stay capsule (`liquid.radius.pill`), Surface level3 → pill; **concentric fixes**: home map/skeleton 16→8 + theme-aware hairline, report preview 14→8, report-detail image →8, terms icon tile 16→8; off-scale strays: register checkbox 7→8, auth icon tiles 22→24, onboarding hero 32→28, splash logo 30→28; GlassModal sheet border → themed hairline, dialog → xl24; AuthField radius → md12 (input scale); AnimatedButton press overlay → full. Dark theme unchanged (deep navy glass) with softened edge. Gates: root tsc 0 · jest 20/20 · web export exit 0. Server untouched.
- **2026-12-13 (16): Neumorphism polish round (user: "fix the corner and paint the background Neumorphism").** (a) **Painted backgrounds:** `Screen` and `AuthShell` now render `colors.backgroundGradient` as a full-bleed diagonal `LinearGradient` (light falls top-left → shade bottom-right) under all content; gradients redefined neumorphically — light `#F3EFE7→#EAE6DE→#E2DCD1`, dark `#101C36→#0A1428→#070F20` (user is on dark mode). `backgroundGradient` was previously unused outside the splash index. (b) **Neumorphic edge lighting (embossed cards):** new `liquid.edge.{light,dark}` per-side 1px rims — bright top-left (`rgba(255,255,255,0.95/0.85)` light, `0.22/0.16` dark) + darker bottom-right hairline (`rgba(23,23,23,0.10)` / `rgba(0,0,0,0.45)`) — applied in `LiquidGlassSurface` (every card/button/badge/nav via the shared engine) and `AnimatedTabs`, layered over the existing ambient shadow → pressed-out depth without wrapper restructuring (chosen over dual-shadow nesting to keep layout/percent sizing 100% risk-free cross-platform). (c) **Corners:** `liquid.radius.card` 24→28 (softer major-card joins, still spec 24–32), `AuthField` 16→20, `GlassModal` center dialog 20→28; controls stay pill. (d) **Depressed inputs:** `inputBg` light `rgba(255,255,255,0.32)` (less white than 0.45 cards → reads sunken), dark `rgba(0,0,0,0.25)` (wells instead of raised tints); `AuthField` gets true inset borders (dark top/left rim + lit bottom/right edge; focus swaps to solid accent ring). (e) **Press-in depth:** `LiquidGlassButton` gained a `shade` overlay (0→0.12 black on hold) alongside scale 0.96 + bloom + specular — buttons visibly press INTO the surface. (f) GlassModal sheet/dialog + tab bar inherit edges/radii. Gates: root tsc 0, jest 20/20, web export exit 0. Server untouched.
- **2026-12-13 (15): Premium Apple Liquid Glass design system — whole app (user's full spec + reference screenshot) + profile count fix.** (a) **Tokens (`tokens.ts`):** light theme rebuilt to the spec's exact warm-ivory system — bg `#EAE6DE`, gradient `#F3F0E9→#E7E2D8`, text `#171717/#77746F/#A7A39C`, glass `rgba(255,255,255,0.45)` + border `rgba(255,255,255,0.65)` (spec exact); spec accents that fail contrast as text live in new `*Tint` keys (`successTint #B8E8C5`, `warningTint #F3CB8D`, `infoTint #8FAFD9`) + `critical #F04444` (icon fills only); text-safe re-verified on ivory: accent `#2E5FB0` 5.0:1, success `#1B6E3F` 5.0:1, warning `#92400E` 5.7:1, danger `#B91C1C` 5.2:1, btnBorder `#77746F` 3.7:1; `radius.card=24`. New `src/theme/liquid.ts` centralizes levels (blur 18/22/26/28), radii, press scale 0.96, timing (press120/release300/icon280/card320/page380). Default theme flipped **dark → light** (stored preference still wins); root `_layout` contentStyle now token-driven. Dark theme untouched. (b) **`src/components/liquid/` engine:** `LiquidGlassSurface` (level 1–4 depth: BlurView + white fill + 1px white-0.65 border + top sheen + bottom edge reflection + ambient shadow), `LiquidGlassCard` (level-2 card, same API as legacy GlassCard — **GlassCard now re-exports it** so every screen inherits the material with zero per-screen edits), `LiquidGlassButton` (level-3 pill/circle: scale 0.96 press spring, in-bounds radial light bloom, specular sweep, haptics, disabled 45%), `LiquidGlassIconButton`, `LiquidGlassBadge` + `statusTone()` (pastel glass status pills, all pairings ≥4.5:1), `LiquidGlassProgress` (animated SVG ring + center slot), `GlassSkeleton` (shimmer sweep, static under reduced-motion), `LiquidGlassHeader` (glass avatar w/ scale-on-tap, time greeting `timeGreeting()`, glass bell + pulsing unread dot), aliases `LiquidGlassModal`/`LiquidGlassNavigation`/`AnimatedCounter` for the spec §16 catalog. Barrel exports added. (c) **Floating tab bar (`AnimatedTabs`):** pill floating with margins, BlurView material, 44px circular glass highlight that springs between tabs, icon scale 0.94→1.12, labels always ≥0.7 opacity, soft ambient shadow. (d) **`AnimatedButton`:** pill radius (`radius.full`) per spec §2, press 0.97→0.96. (e) **Home rebuilt to the reference:** `LiquidGlassHeader`; glass "See a Problem?" card (camera circle + heading + subtitle + chevron, **Report / Gallery / Voice** pills — Gallery deep-links `report?source=gallery` which auto-opens the picker via new `useLocalSearchParams` effect; Voice shows honest "coming soon" notice since no voice feature exists); 2×2 animated stats (count-up kept, flame now `critical`); contribution card with 72px animated ring + star, points, rank ladder (Beginner/Contributor/Champion/Legend from points), **View Rewards** → leaderboard; Recent Activity rows with glass status badges + relative time + press → `/report/{id}` (+ skeletons); **Nearby Issues** glass card with non-interactive mini `MapView` (user location if permitted else Bhopal, ≤14 priority dots, glass count badge "N issues reported", `pointerEvents="none"` + scroll/zoom disabled for perf) + **Explore Map** pill; side queries (unread notifications dot, public feed) fail silently; all prior testIDs kept. (f) **Profile count fix (user bug):** stats were **hardcoded `0`** — now fetched from `GET /api/dashboard/stats` with GlassSkeleton placeholders; labels Submitted/Resolved/Points (server has no "Accepted" count and backend changes were out of scope — Resolved is the honest sibling; adding `accepted_reports` later = trivial additive field); glass avatar restyle. (g) AuthShell aurora swapped to subtle warm-ivory diffusion for light theme. Research: Apple Liquid Glass RN guides (blur is the correct cross-platform stand-in — native glass APIs need iOS26 dev builds), HIG "use sparingly" → depth levels provide hierarchy, perf rules (one BlurView/surface, no animated blur, no stacked filters). Gates: root tsc 0, jest 20/20, web export exit 0. Server untouched.
- **2026-12-13 (14): Login/Signup redesigned to user's reference screenshot (research-first).** Reference: modern light auth screen — aurora pastel gradient, icon-leading inputs, password strength bar, dark pill CTA, Google/GitHub social buttons, terms checkbox. Built shared `src/components/auth/`: **`AuthShell`** (theme-aware aurora `LinearGradient` bottom glow — light/dark variants — back arrow when stack allows + absolutely-centered top title + centered scroll), **`AuthField`** (icon-leading 54px rounded field, visible focus ring with `colors.accent` (WCAG focus visibility), password eye toggle, `accessibilityLabel` on every input since placeholders vanish while typing — research), **`PasswordStrength`** (4 segments + instructive labels via `scorePassword()`: length-weighted/advisory — only 8-char min gates submission; colors danger/warning/accent/success), **`SocialAuth`** (divider "or continue with" + Google/GitHub pills wired to `supabase.auth.signInWithOAuth` — user chose add-both; providers not yet enabled in Supabase so a tap shows honest "isn't enabled yet — coming soon" via `social-message`; `redirectTo: window.location.origin` on web), **`TermsNoticeModal`** (GlassModal center — user chose checkbox+modal; honest interim notice of actual behavior: public reports, private bucket signed URLs, no data selling, Gemini processing, full policy coming soon — no invented legal text). **`AnimatedButton` gained `variant="dark"`** (auth hero pill: `radius.full`, navy `#0F172A` on light / `accentFill` on dark, white 17:1; loading keeps fill; doc'd in variant union + bg/fg chains). Rewrote `app/(auth)/login.tsx` (Welcome back / email+password / forgot-password link NEXT TO password per research / dark CTA "Sign In →" / socials / "No account yet? Create one") and `app/(auth)/register.tsx` (Create account / name+email+password / strength bar / required terms checkbox with Terms+Privacy links opening the modal — submit validates agreement / "Create account →" / socials / "Already have an account? Log in"). Copy kept civic (not the reference app's prompt-app copy). Research applied: one primary CTA with unambiguous label, show-password toggle mandatory, inline real-time strength hints, forgot-password beside field (not footer), social buttons below per user's reference (2026 trend says top — reference wins), ≥48px targets, autocomplete `new-password`/`password`/`email`. Kept: config-not-configured guard, all validation messages, every existing testID (+ new `register-terms`, `social-*`, `terms-modal`, `auth-back`). `reset-password`/`setup-profile` untouched (scope = login+signup). Gates: root tsc 0, jest 20/20, web export exit 0 (with Geoapify env).
- **2026-12-13 (13): Map provider round — Google path (PR #12) + Geoapify tiles wired to user's key.** (a) **PR #12 merged:** `src/lib/maps.web.tsx` gained an optional Google Maps JS API path (`EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`) — singleton script loader, 15s timeout, adopt-Google-only-after-`tilesloaded` (invalid key never fires → silent fallback, grey box impossible), `disableDefaultUI`+`zoomControl`+`clickableIcons:false`+`greedy`, `idle`→marker projection, `click`→deselect parity, wrapper `onPress` disabled in Google mode (bubble would deselect right after marker select). No Google key was ever set — path is inert. (b) **User supplied a Geoapify key (not Google):** new shared `src/lib/mapTiles.ts` — `EXPO_PUBLIC_GEOAPIFY_API_KEY` set → Geoapify raster ZXY `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=…` (styled OSM, maxZ 20); unset → plain OSM. Web map renders tiles via `tileUrl(z,x,y)` `<img>`; native `map.tsx` uses `TILE_URL_TEMPLATE` in `<UrlTile>` — **both platforms from one source**. Attribution badge (mandatory on Geoapify free plan + OSM policy) added on native (`styles.attribution`, bottom-right) and reused on web: `Powered by Geoapify | © OpenMapTiles | © OpenStreetMap` when active, `© OpenStreetMap` otherwise; hidden in Google mode (Google shows its own). (c) **Vercel env var `EXPO_PUBLIC_GEOAPIFY_API_KEY` created (production, plain)** before merge so the auto-deploy inlines it (verified locally: export with the env bakes `maps.geoapify.com/v1/tile/osm-bright` into the map chunk). Key never stored in repo/blueprint. (d) Gates: root tsc 0, jest 20/20, `expo export` exit 0 (run with key env set). Fallback chain: Geoapify key → OSM; Google key (future, if ever set) wins over both on web. Geoapify free tier: 3,000 credits/day, key should be HTTP-referrer-restricted in their dashboard; blank tiles would mean a referrer block (map chrome/markers keep working).
- **2026-12-13 (12): AI-driven workflow round (user directives) + live-bug fixes.** (a) **Intermittent 401 "Missing authorization token" (retry fixed it):** `apiFetch` now refreshes the Supabase session once on 401 and retries with the fresh access token (injectable `setTokenRefresher` test seam; refresh failure → original 401 → login guard). (b) **Report details:** added a Location card (coords, owner vs public precision note, "Open in Maps" → OSM) and fixed "Invalid Date" rows — server now normalizes `report_status_history` to `{status: to_status, changed_at: created_at, note}` (client rendered `changed_at` that raw rows never had). (c) **Map made real per issue:** public feed now returns expiring signed `image_url` (private bucket stays private); markers render the actual photo (40px, white ring) with icon fallback; selected-issue sheet shows a 150px thumbnail + reverse-geocoded place name (OSM Nominatim on tap, coordinate fallback) — "chota photo + kaha se submit hua hai". (d) **Admin system simplified per user:** profile "Admin panel" row + client admin_roles query removed; `/admin` now opens only for the owner account (client role gate via `admin_roles` own-row query; server `requireAdmin`/admin_roles kept as defense-in-depth — their accounts hold the role). (e) **AI auto-approve (priority-based):** after creation, High/Critical reports walk Submitted → Under Review → Accepted via `update_report_status` (actor null, note "Auto-approved by AI") → +10 pts + notification automatically; Medium/Low stay in the human queue; failure keeps Submitted. (f) **AI progress-photo status updates (full auto):** on submission with a location, nearby (~800 m) open issues with photos are compared against the fresh photo via new `compareWorkPhotos()` (Zod `workCompareSchema`: same_issue/work_status/confidence); on confident match (≥0.6) the server walks `shortestPath()` to In Progress (work detected) or Resolved (`p_verify_resolution=true` → +20 pts) and responds `{updated_existing, status, message}` instead of creating a duplicate; any AI/geo failure falls through to normal submission. New/changed server tests: shortestPath, workCompare schema (61/61); root jest 20/20 (401-refresh tests); tsc 0 both; web export exit 0.
- **2026-12-12 (11): Admin panel screen built (user request "Admin login kaise kru" → chose full panel).** No admin UI existed (API-only). DB: granted `admin_roles.role='admin'` to all three of the user's accounts (main `f73efc04`, typo `db8a4036`, active reporter `79311f87`) — same login screen, role gate is server-side (`requireAdmin` queries admin_roles per request). New `app/admin.tsx` review queue (registered in root stack, entry = Profile → Account → "Admin panel", shown only when own admin_roles row reads admin/moderator via RLS): server-side status filter chips + result count, priority-ordered cards with status chip (word + dot — never color alone), AI line (category/confidence/needs-review or honest fallback note), inline transition actions from `src/lib/reportStatus.ts` (client mirror of server state machine — exactly one primary per card: Start Review/Accept/Start Work/Mark Resolved/Resume Review; Reopen for terminal states; Reject = solid danger + GlassModal confirmation; Request Info secondary). Research (admin-dashboard UX): inline actions without page transitions, active filter + count + reset, meaningful empty states, confirmation reserved for consequential actions; buttons/colors reuse verified tokens (accentFill 5.17:1, dangerFill 4.83:1, md48/sm40 targets). API: `src/api/admin.ts` (GET /api/admin/reports, PATCH status). Guards: session redirect, 403 → dedicated access-required card, api-unconfigured + error + loading states. Gates: root tsc 0, jest 18/18 (7 new state-machine tests), web export exit 0.
- **2026-12-12 (10): AI silent-failure root-caused + fixed (PRs #7/#8, verified live).** First real report submitted successfully (upload + DB + status `Submitted` all worked) but `report_analysis` was empty — category fell back to `Other Civic Issue`, meaning `analyzeImage()` failed with no log and no stored reason. Added a full-path `aiProbe` to `/healthz/deep` (runs the exact `analyzeImage()` pipeline on a 1×1 PNG) + `geminiModel` reporting + `console.error` of `ai.reason` on submit. Probe revealed: model `gemini-3.5-flash-lite` (Render env override) answered HTTP-OK with JSON, but **the prompt never listed the allowed category values** (`buildUserPrompt` said "one of the allowed values" without enumerating them) → model invented a category → Zod enum rejected every response → 100% fallback. Fix: prompt now spells out all `CATEGORIES` + "Other Civic Issue" fallback + field length limits; regression test asserts every enum value reaches the request body (server 53/53, tsc 0). Post-deploy probe: **`aiProbe: ok: true`** with all other probes green (service_role key, rpc, storage, models). Note: the first report keeps its fallback category (no retroactive re-analysis endpoint); new reports will store real analysis.
- **2026-12-12 (9): Live bug round 2 — three reported errors root-caused; one env fix pending (user action).** User screenshots showed: Notifications/Leaderboard "Missing authorization token" (401), report upload FormData Blob crash, then after fixes "Image storage upload failed" (502) + "Could not load leaderboard" (502). **Fixed in code (PRs #4/#5 → main `f18e764`, production Vercel `dpl_6VbVf2cRNecoc8VRn2nM1bvcxGkK` PROMOTED):** (1) `src/lib/supabase.ts` uses `window.localStorage` on web (AsyncStorage has no web backend → session/token-refresh loss on reload); (2) `app/(tabs)/_layout.tsx` auth guard (no session → login screen); (3) `src/api/reports.ts` web upload fetches the picker URI into a real Blob (DOM FormData rejects RN `{uri,type,name}`); (4) new masked `GET /healthz/deep` diagnostics (urlHost, key kind/role/length — never the key — jwtSecretSet, geminiKeySet, live rpc/storage/gemini probes; server tests now 51/51). **Diagnosis from live `/healthz/deep`:** Supabase URL, bucket, JWT secret, and Gemini key all correct (gemini probe ok) — but Render's `SUPABASE_SERVICE_ROLE_KEY` holds the **publishable** key (`sb_publishable_…`, 46 chars) instead of the service_role secret → rpc fails `permission denied for function leaderboard` (as anon) and storage INSERT is RLS-denied → both 502s. DB verified: `service_role` already has EXECUTE on all 4 RPCs, so swapping the key fixes leaderboard + report upload + notifications + dashboard at once. **PENDING (user must do — secrets never pass through chat/repo):** Supabase Dashboard → Settings → API → copy `service_role` secret (or any `sb_secret_…` key) → Render Dashboard → `civiceye-ai-api` → Environment → replace `SUPABASE_SERVICE_ROLE_KEY` → Save (auto-redeploy) → re-check `/healthz/deep` shows `key.kind` legacy-jwt/secret with `role: service_role` and `rpc.ok: true`. Email-rate-limit fix (update (8)-adjacent): `mailer_autoconfirm=true` + both auth users confirmed — flip back before production release.
- **2026-12-12 (8): Backend rate limiting TEMPORARILY DISABLED (user request — rate-limit errors blocked testing).** `server/src/middleware/rateLimit.ts` now exports pass-through middlewares (`apiRateLimiter()`, `strictRateLimiter(n)` keep their signatures; global 30/min and strict 10/min limiters removed from behavior). No test depends on rate limiting (server tsc 0, vitest 43/43 after change). **Re-enable for REQ-SEC-2 before production release:** restore express-rate-limit implementation from git history. Note: Supabase Auth also has its own limits (email confirmations 2/hour, anonymous sign-ins 30/hour) which are dashboard-side, not in this repo.
- **2026-12-12 (7): Full-stack connection audit.** Backend DEPLOYED by user's second agent and verified live: `GET /healthz` → 200 `{"status":"ok","service":"civiceye-api"}`; protected routes → 401; unknown route → 404 (control-tested: fetch tool errors on any HTTP≥400). Supabase verified: 11/11 tables, RLS 11/11, private `report-images` bucket exists, signup pipeline works (1 auth user + 1 profile via `handle_new_user` trigger). Vercel env verified: `EXPO_PUBLIC_API_URL=https://civiceye-ai-api.onrender.com` matches live backend. **Fixed:** Supabase Auth `site_url` was `http://localhost:3000` (broken confirmation links) → updated to `https://civiceye-ai-farhanakhtar001458-ai.vercel.app` + redirect allow-list. **Open issues:** (1) 🔴 Vercel Deployment Protection (Authentication) is ON — production URL shows Vercel login wall to all visitors, breaking WhatsApp sharing; no connector tool exists to disable it → user must toggle OFF in Vercel Dashboard → Settings → Deployment Protection. (2) Gemini path untested (0 reports submitted; Render env not readable from here) — needs user E2E: register → confirm email → login → submit report.
- **2026-12-11 (6): Frontend redesign — research-first (user feedback: buttons/colors looked bad).** Researched Apple HIG buttons, WCAG 2.1 contrast rules, Material sizing, 2026 color/glassmorphism trends, civic-app palette case studies; verified every new pairing with the WCAG luminance formula. Findings + fixes: (1) **primary button failed contrast** — white on `#3B82F6` = 3.68:1 (<4.5) → new `accentFill #2563EB` (5.17:1) with `accentFillDeep #1D4ED8` gradient + colored elevation; (2) `dangerFill #DC2626` (4.83:1), `successFill #047857` (5.48:1) for solid status surfaces, bright tints kept for text/icons on dark; (3) dark `textPrimary` → `#E8EDF5` (dimmed, anti-halation); (4) glass readability floor fill 0.07→0.10, border 0.14→0.18; (5) new `btnBorder #64748B` (≥3:1 both themes) for outlined buttons; (6) `buttonSizes` sm40/md48/lg54 (HIG 44pt/Material 48dp), press = scale 0.97 + darken overlay, disabled 45% opacity no elevation, loading keeps resting fill; (7) touch targets: map chips 32→40 (gap 8), scope/theme 42→44, location 36→40; home CTA gradient uses verified fills. Gates: tsc 0, jest 11/11, web + android exports pass. Deployed to Vercel. Note: workspace branch pointer was found reset to base mid-session; recovered via rebase (redesign = `9dbd937`).
- **2026-12-11 (5): WhatsApp-shareable web version deployed.** `app.json` web → `bundler: "metro"`, `output: "single"`; `@lottiefiles/dotlottie-react` added (lottie-react-native web peer dep). **Critical web crash found & fixed:** `react-native-maps` calls `requireNativeComponent('AIRMap')` at module load, which does not exist in react-native-web → would white-screen the app. Fix: platform-split module `src/lib/maps.tsx` (native re-export of react-native-maps) / `src/lib/maps.web.tsx` (real OpenStreetMap raster tiles + projected report markers, zero new deps, OSM attribution); `app/(tabs)/map.tsx` now imports the wrapper. Gotcha: both files must share the `.tsx` extension — Metro tries `.ts` platform variants before `.tsx`, so `maps.ts` silently shadows `maps.web.tsx`. Verified: web bundle has 0 `requireNativeComponent` references from maps, `tsc` 0, jest 11/11, android export still builds. **Deployed to Vercel** (project `civiceye-ai` `prj_RpEnT87E7g0jlzNjr9FZCIwluICV`, GitHub-linked, build `npx expo export --platform web` → `dist`, Node 26): **https://civiceye-ai-farhanakhtar001458-ai.vercel.app** (production alias, promoted from commit `d0965fa` on `arena/7cf9a2bf-civiceye-ai`). Caveats: `EXPO_PUBLIC_*` env vars not yet set on Vercel → backend-dependent screens show honest "not configured" states; OSM map tiles require internet; deployment protection not enabled (hobby plan, public link OK for sharing).
- **2026-12-11 (4):** Android build preparation — `npx expo prebuild -p android` succeeded (full native `android/` project + Gradle wrapper generated), production Hermes bundle exported (5.4 MB), `eas.json` (preview=APK, production=AAB) committed, `docs/BUILD_ANDROID.md` added with local + EAS build steps. APK compilation itself requires JDK/Android SDK which are unavailable (and download-blocked) in this sandbox — must run on a developer machine or EAS cloud.
- **2026-12-11 (3):** Phase 6 complete — Supabase migration (11 tables + RLS + RPCs), Express backend (11 route groups, JWT auth, admin RBAC, rate limiting, Gemini hardened integration, explainable scoring, duplicate suggestions), 43 server tests, API + setup docs, boot smoke test verified.

---

## 7. UPDATE PROTOCOL (mandatory)

Before every coding session: read this file fully → review `git status` + project structure → check Completed/Pending/Known Bugs → continue from actual state.

When a new requirement arrives: read blueprint → add/merge requirement entries → identify conflicts/dependencies → implement → update status only after testing → append to "Latest Project Update".

If documentation conflicts with code, investigate and correct the discrepancy. Never mark unverified work as complete.
