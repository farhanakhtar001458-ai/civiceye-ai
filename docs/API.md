# CivicEye AI — REST API Documentation

Base URL: `https://<your-render-service>.onrender.com`
All responses are JSON. Errors: `{ "error": "message" }`.
Auth: `Authorization: Bearer <supabase-jwt>` on all routes except `/healthz`.
Rate limit: 30 req/min/IP global (stricter on expensive routes), unless configured otherwise.

## Health

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/healthz` | none | Liveness probe → `{status:"ok",...}` |

## Reports

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/reports` | user | Create report (multipart: `image`, `description`, `latitude?`, `longitude?`) → 201 `{id, priority, priority_score, ai_analysis, duplicate_suggestions}` |
| GET | `/api/reports/public` | user | Sanitized public list; query `category`, `priority`, `status=open\|resolved`. Locations coarsened to ~110 m |
| GET | `/api/reports/mine` | user | Caller's reports |
| GET | `/api/reports/:id` | user | Full details + signed image URL (1 h) + status history + duplicate suggestions; owner sees finer coords |
| POST | `/api/reports/:id/correct` | owner | Correct AI category while `Submitted/Under Review/Needs More Information` → `{category}` |

**POST /api/reports pipeline:** validate MIME/size → sharp re-encode (EXIF stripped) → SHA-256 → Gemini structured analysis (strict Zod schema, timeout + bounded retry; on failure report is still saved flagged for human review) → explainable priority score → duplicate suggestions (never auto-merged) → atomic `create_report` RPC → storage upload with cleanup on failure.

## Dashboard

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/dashboard/stats` | user | `{total_reports, resolved_reports, pending_reports, high_priority_reports, contribution_points}` |
| GET | `/api/dashboard/recent` | user | Last 5 activities `{id,title,status,created_at}` |

## Leaderboard

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/leaderboard?scope=overall\|monthly` | user | Server-computed ranks: `{rank, display_name, contribution_points, accepted_reports, verified_resolved, monthly_points}`. Points: accepted +10, verified resolution +20, awarded once by server only |

## Notifications

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/notifications` | user | Own notifications, newest first |
| POST | `/api/notifications/read-all` | user | Mark all read (idempotent) |

Deduplicated by `dedupe_key` in the database — no duplicate notifications.

## Admin (role-checked server-side on every request)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/admin/reports` | admin/mod | Queue with `status`, `priority`, `category`, `limit` filters; includes AI flags + reporter display names |
| PATCH | `/api/admin/reports/:id/status` | admin/mod | `{status, note?, verify_resolution?}` — validated state machine (409 on invalid transition) |
| PATCH | `/api/admin/reports/:id/category` | admin/mod | `{category}` — correct AI classification |
| POST | `/api/admin/reports/:id/merge` | admin/mod | `{duplicate_report_id}` — confirm duplicate, close duplicate report with note |
| POST | `/api/admin/reports/:id/duplicates/:dupId/reject` | admin/mod | Dismiss a duplicate suggestion |
| POST | `/api/admin/reports/:id/verify-resolution` | admin/mod | Verify resolution photo → awards +20 pts once |
| POST | `/api/admin/summary` | admin/mod | `{report_id}` → `{summary, source: "ai"\|"template"}` |
| GET | `/api/admin/analytics` | admin/mod | Categories, high-priority count, resolution rate, pending, area grid distribution |
| GET | `/api/admin/audit` | admin/mod | Recent audit trail |
| GET | `/api/admin/suspicious` | admin/mod | Heuristic flags: high-volume users, reused images |

## Report status state machine

```
Submitted → Under Review | Rejected | Needs More Information
Under Review → Accepted | Rejected | Needs More Information
Accepted → In Progress | Rejected
In Progress → Resolved | Needs More Information
Needs More Information → Under Review | Rejected
Resolved → Under Review (reopen)      Rejected → Under Review (reopen)
```

## AI output contract (strict)

```json
{
  "category": "Pothole",
  "confidence": 0.94,
  "severity": "High",
  "priority_score": 82,
  "description": "Road surface damage detected",
  "suggested_action": "Inspection recommended",
  "requires_human_review": true,
  "insufficient_evidence": false
}
```
Anything failing the schema is rejected; low confidence forces `requires_human_review=true`. AI output is advisory only and never executes queries or code. Gemini key stays server-side.
