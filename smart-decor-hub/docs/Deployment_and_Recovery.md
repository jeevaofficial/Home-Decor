# Best Home Decors — Deployment, Security & Backup Guide

## 1. Architecture Summary

- **Frontend**: React 18 + Vite + Tailwind CSS (`smart-decor-hub/client`)
  - Hosting: Vercel (`smart-decor-hub/client/vercel.json` handles SPA routing)
  - Live URL: `https://best-home-decors-web-eta.vercel.app`
- **Backend**: Node.js + Express 5 (`smart-decor-hub/server`)
  - ORM: Prisma `7.10.1` with `@prisma/adapter-pg` + `pg`
  - Health endpoint: `GET /api/health`
  - Note: Both `server/vercel.json` and Render CORS defaults (`home-decor-vuee.onrender.com`) exist. Confirm your chosen backend host before cutting over production traffic.
- **Database**: Neon PostgreSQL (`ap-southeast-1`, database `neondb`)
  - Runtime queries: `DATABASE_URL` (pooled endpoint `-pooler`)
  - Migrations: `DIRECT_URL` (direct unpooled endpoint)

## 2. Required Environment Variables

### Backend (never expose to frontend)
| Variable | Purpose |
|---|---|
| `PORT` | Server port (default `5000`) |
| `NODE_ENV` | `production` |
| `CLIENT_URL` | Allowed CORS origins (comma-separated) |
| `JWT_SECRET` | Strong random secret for JWT signing |
| `DATABASE_URL` | Neon **pooled** PostgreSQL connection string (`?sslmode=require`) |
| `DIRECT_URL` | Neon **direct** PostgreSQL connection string (`?sslmode=require`) |
| `PG_POOL_MAX` | Optional pool size (default `10`) |
| `RAZORPAY_KEY_ID` | Razorpay key ID (`rzp_test_*` until live approval) |
| `RAZORPAY_KEY_SECRET` | Razorpay secret key |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook HMAC secret |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Optional image hosting |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Optional email notifications |

### Frontend (Vercel — public variables only)
| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend API base URL (e.g. `https://<backend-host>/api`) |
| `VITE_RAZORPAY_KEY_ID` | Public Razorpay key ID (`rzp_test_*` until live approval) |

> Never put `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, or `RAZORPAY_KEY_SECRET` in `VITE_*` variables.

## 3. Initial Staging / Production Database Setup

1. Ensure DNS resolves Neon (Windows `Wi-Fi` adapter using `8.8.8.8` / `8.8.4.4`).
2. Verify connectivity and apply migrations (never run `migrate reset` or the old `seed.js`):
   ```powershell
   cd smart-decor-hub/server
   npx prisma validate
   npx prisma migrate status
   npx prisma migrate dev --name init   # staging (first time)
   # npx prisma migrate deploy           # production (applies committed migrations)
   npx prisma generate
   ```
3. Initialize core categories safely (idempotent upsert, deletes nothing):
   ```powershell
   npm run categories:init
   ```
4. Create the initial admin account securely (no hardcoded password):
   ```powershell
   npm run admin:setup
   ```

## 4. Neon Backup & Recovery Procedure

1. **Automated Point-in-Time Restore (PITR)**: Neon provides instant history retention (default 24h on Free, up to 30 days on paid plans).
   - Restore via **Neon Console → Branches → Restore** to create a recovery branch without overwriting live data.
2. **Manual Logical Backups (`pg_dump`)**:
   ```powershell
   pg_dump "$env:DIRECT_URL" -Fc -f backup_bhd_$(Get-Date -Format yyyyMMdd).dump
   ```
   Store encrypted backups outside the Git repository.
3. **Recovery Test**: Restore the `.dump` file into a separate Neon branch with `pg_restore` and verify row counts before switching traffic.

## 5. Git Safety Note

- Active Git remote `origin`: `https://github.com/jeevaofficial/Home-Decor.git` (`main`).
- Never push Home Decors code to unrelated repositories (e.g. `CivicMind-AI`).
