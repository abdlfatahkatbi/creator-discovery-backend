# Project Brief — Ready for CLAUDE.md / Claude Code

> This is a condensed summary of the two full PDF source documents (the audit report + PRD, and the API standards + full contract).
> Purpose: give Claude Code full context from the first session without it needing to re-read the PDFs every time.
> Note: the original PDFs are also attached as project files on claude.ai (same content) — this file is the practical, lean version meant to live in your actual codebase.

---

## 1. Project status

- **Working name:** Creator Discovery + Managed Advertising Platform
- **Status:** Full audit of 13 documentation files + a unified PRD completed. **Zero real contradictions** found between the files.
- **15 architectural and security decisions fully resolved** (14 from the original gap analysis + 1 later decision). No open point remains blocking actual implementation.
- **Frontend specification** complete for all three roles (Creator, Advertiser, Admin).
- **API Contract:** 11 modules, ~43 endpoints, all under `/v1/`.

---

## 2. Tech stack

NestJS · Prisma (v7.10.0) · PostgreSQL · JWT (access + refresh) · Argon2 (password hashing) · Cloudinary (file storage) · Jest (CommonJS)

---

## 3. The 15 resolved decisions (standing reference — don't reopen without good reason)

### Technical decisions
1. **Refresh token storage:** Stored in a dedicated PostgreSQL table (not Redis), as a hash (not plaintext), linked to user ID, expiry date, and status (active/revoked).
2. **Email-confirmation / password-reset token design:** Long random token (32+ chars), stored hashed in the DB, linked to purpose, expiry, and used-status. **JWT explicitly excluded** for this purpose because it can't be easily revoked before its natural expiry. Password-reset link validity: 15 minutes. Email-confirmation link validity: 24 hours. Every link is single-use.
3. **File storage provider:** Cloudinary (replaceable later) — wrapped behind a `FileStorageService` module so swapping providers later only touches one place in the code.
4. **Admin account creation:** An interactive CLI command (`npm run create-admin`), used for every admin account — the first one and any later one. The seed script is only for dev/test data, never for real admin accounts.
5. **Advertiser profile fields:** Business/store name, account type (COMPANY/BRAND/AGENCY/STORE/INDIVIDUAL), industry/category, contact person name, phone. No endpoint exposes advertiser data publicly.
6. **Subscription plan "features" field:** Not built as a separate field at this stage. A plan is fully defined by: price, duration in days, and allowed unlock count (`unlockLimit`).

### Security decisions
7. **Rate limiting:** Login: 5 failed attempts max per 15 minutes per IP. Registration: 3 new accounts max per hour per IP. Resending confirmation/reset link: 5 times max per hour per email. **Implemented** via `@nestjs/throttler` in `src/auth/auth.controller.ts` (also extended beyond the original decision with extra guards on `refresh` and `password-reset/confirm` — a good addition, not yet reflected in the original PDF).
8. **~~Account lockout after failed attempts~~ — REVERSED (2026-11-05).** The original decision (lock for 1 hour after 5 failed attempts, unlock only via emailed link) was **removed entirely** — the `failedLoginAttempts`/`lockedUntil` columns and both `unlock-account/*` endpoints no longer exist. Login brute-force protection now relies **only** on the IP-based rate limit in Decision 7. **Known trade-off, confirmed and accepted on 2026-12-13:** IP-based limiting does not protect one specific account against an attacker rotating IPs (a distributed/VPN attack can still try unlimited passwords against the same account). Accepted as sufficient for the current stage.
9. **Password complexity:** Minimum 12 characters, at least one uppercase letter, at least one digit.
10. **Token lifetimes:** Access Token: 15 minutes. Refresh Token: 7 days.
11. **Security headers:** Via the `helmet` library with its standard defaults (HSTS, X-Content-Type-Options, X-Frame-Options, CSP, hiding X-Powered-By).
12. **Malware scanning for uploaded files:** Cloudinary's Metascan add-on (via the "moderation" parameter), deletes the file immediately if infected. (Verify actual cost at implementation time — these add-ons are usually billed separately from base storage.)

### Additional decisions
13. **Currency display for advertisers:** Each advertiser sets a preferred currency (USD or TRY) at signup, and all prices are auto-converted to it. Exchange rate is fetched once daily via a free API (e.g. exchangerate-api.com) and cached.
14. **Separation of duties:** Applied **only** to payment approval — the admin who first opened/reviewed a payment request cannot be the one who approves/rejects it themselves; a different admin must act. No other admin action carries this restriction (small admin team for now).
15. **~~Storage of Categories and Platforms as DB tables~~ — REVERSED (2026-11-05).** The original decision (real `CategoryOption`/`PlatformOption` tables with `isActive`, dynamically managed by admin) was **removed**. `CategoryOption`, `PlatformOption`, `SubCategory`, `CreatorCategory`, `CreatorSubCategory` tables were all dropped; categories and platforms are now fixed Postgres **enums** (`Category`, `Platform`) hardcoded in `schema.prisma`. The subcategories feature (added after the original 15 decisions, see project memory) was dropped along with this. **Confirmed and accepted on 2026-12-13.** Direct consequence: adding a new category/platform now requires a code change + migration + redeploy — admin can no longer add or deactivate one at runtime. **The "Admin — Categories & Platforms" module in section 5 below is therefore obsolete** and should be removed from the real API contract, since there is no table left for it to manage.

---

## 4. API design standards

- **Versioning:** Every route starts with `/v1/`, mandatory, including unprotected public routes.
- **Naming:** Always plural (`creator-profiles`, not `creator-profile`), words separated by hyphens (kebab-case), all lowercase.
- **HTTP verbs:** `GET` for reads · `POST` for creation or an action causing a state transition (approve/reject/unlock) · `PATCH` for flexible field updates · **`DELETE` is banned project-wide** (soft-delete via PATCH/POST on an `isActive`-style field instead).
- **Success response envelope:** `{ "data": {...}, "meta": { "requestId", "timestamp" } }` — lists add to meta: `total, page, limit, totalPages`.
- **Error response envelope:** `{ "error": { "code": "MODULE_REASON", "message": "always in English" }, "meta": {...} }`. Error code is always UPPER_CASE. Sole exception: the generic `VALIDATION_ERROR` code (with an optional per-field `errors` array).
- **Adopted HTTP status codes:** 200 · 201 · 204 (no content) · 400 (validation) · 401 (auth) · 402 (insufficient balance/subscription) · 403 (forbidden) · 404 · 409 (conflict) · 413 (file size) · 422 (malicious file) · 423 (account locked) · 429 (rate limit exceeded).
- **Adopted libraries:** `@nestjs/throttler` (rate limiting) · `helmet` · `class-validator` + `class-transformer` · `@nestjs/swagger` · `@nestjs/passport` + `passport-jwt` · `argon2` · `prisma`.

---

## 5. Full API contract — endpoint list (11 modules, 43 routes)

### Auth (`/v1/auth/*`)
`POST register` · `POST login` · `POST refresh` (token rotation) · `POST logout` (200, not 204 — see project memory) · `POST verify-email/request` · `POST verify-email/confirm` · `POST password-reset/request` (always returns 200 — prevents account enumeration) · `POST password-reset/confirm`
> ~~`POST unlock-account`~~ — removed along with account lockout (Decision 8 reversal, 2026-11-05).

### Creator Profiles (`/v1/creator-profiles/*`)
`PATCH me` (upsert, all fields optional) · `GET me` · `GET /` (discovery, filters + pagination) · `GET /{id}` (public or unlocked view, depending on state)

### Unlock (`/v1/`)
`POST creator-profiles/{id}/unlock` · `GET unlocks/me`

### Advertiser Profiles (`/v1/advertiser-profiles/*`)
`PATCH me` · `GET me`

### Subscriptions (`/v1/`)
`GET subscription-plans` · `POST subscriptions` · `GET subscriptions/me`

### Payments (`/v1/`)
`GET payment-methods` · `POST payments` · `GET admin/payments` · `GET admin/payments/{id}` · `POST admin/payments/{id}/approve` · `POST admin/payments/{id}/reject`

### Files (`/v1/files/upload`)
`POST upload`

### Admin — Verification (`/v1/admin/verification-requests/*`)
`GET /` · `GET /{id}` · `POST /{id}/approve` · `POST /{id}/reject`

### Admin — Categories & Platforms — **OBSOLETE (2026-11-05)**
~~`GET categories` (public) · `POST admin/categories` · `POST admin/categories/{id}/toggle-active`~~
Categories/platforms are now fixed enums (Decision 15 reversal above) — there is no table left to manage, so this module should be dropped from the real API contract rather than built.

### Managed Advertising Requests
`POST advertising-requests` · `GET admin/advertising-requests` · `PATCH admin/advertising-requests/{id}/status`

### Admin Dashboard
`GET admin/dashboard-summary`

> Full details (request/response shapes, per-endpoint error codes) live in the original `معايير_ووثيقة_الواجهة_البرمجية.pdf` — this is the quick-reference list only.

---

## 6. Environment variables (.env.example)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` / `JWT_ACCESS_EXPIRES_IN=15m` | Access token signing + lifetime |
| `JWT_REFRESH_SECRET` (must differ from access) / `JWT_REFRESH_EXPIRES_IN=7d` | Refresh token signing + lifetime |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_USER` / `MAIL_PASSWORD` / `MAIL_FROM_ADDRESS` | SMTP mail server |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` / `CLOUDINARY_METASCAN_ENABLED=true` | File storage + malware scanning |
| `EXCHANGE_RATE_API_URL` / `EXCHANGE_RATE_API_KEY` | Daily exchange rate |
| `PORT` / `NODE_ENV` / `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` | General app settings |

**Warning:** Real values never go into Git. `.env.example` holds variable names only; the real `.env` stays in `.gitignore` permanently.

---

## 7. Frontend specification — summary

- **Framework:** Next.js (on React) · **Styling:** Tailwind CSS + shadcn/ui-style components · **AI build tool:** Lovable · **Initial scope:** responsive website only — no separate mobile app yet (PWA later, then React Native only if a real native app is needed).

**Shared pages:** Simple landing page · two-step registration (role selection, then the matching form) · single login form (the server returns the role inside the token).

**Creator pages:** Summary-only dashboard (verification status + subscription status) · profile-edit page split into three independent sections, each with its own save button (bio + up to 4 categories, 5 social links with at least one required, profile photo).

**Advertiser pages:** Dashboard content changes based on subscription state · discovery page as a single vertical list (not a grid) with filters behind a side drawer · a standalone unlocked-profile page after a successful unlock · a separate subscription/plans page · the advertiser's own profile is mandatory before any unlock action.

**Admin pages:** Dashboard with a quick-stats bar + a clickable pending-tasks list (full analytics live on a separate "Reports" page) · verification-request review · payment review (visually enforcing separation of duties — disabled buttons + an explanatory message) · categories/platforms management (activate/deactivate only, no delete) · advertising requests as a 4-column Kanban board (drag & drop).

---

## 8. Status of earlier open items (updated 2026-12-13)

- The old **race condition in the failed-login-attempt counter** is moot — the counter itself (`failedLoginAttempts`/`lockedUntil`) was removed entirely along with account lockout (Decision 8 reversal). Nothing to fix here anymore.
- **Rate limiting (Decision #7) is now implemented** in `src/auth/auth.controller.ts` via `@nestjs/throttler`, confirmed in code.
- Still open, not yet verified: no periodic cleanup job for expired refresh tokens in the database.
