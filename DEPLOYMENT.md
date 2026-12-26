# Free Live Deployment Guide (₹0/month, No Credit Card)

SQLite (`prisma/dev.db`) works great locally, but serverless hosts like Vercel have a read-only filesystem. This repo automatically switches to PostgreSQL whenever `DATABASE_URL` starts with `postgres://` or `postgresql://` (see `scripts/prepare-prisma.mjs`).

## Option A — Vercel (Free) + Neon PostgreSQL (Free) [Recommended, ~3 mins]

1. **Create a free PostgreSQL database on Neon**
   - Go to [https://neon.tech](https://neon.tech) and sign in with GitHub (`AnleaMJ`).
   - Click **New Project** → name it `sfit-aiml-hub` → pick **Asia Pacific (Singapore)** region.
   - Copy the **Connection String** (starts with `postgresql://...`).

2. **Push the schema & seed demo data into Neon (one-time from your laptop)**
   In PowerShell inside `C:\Users\Anlea\Downloads\unitree`:
   ```powershell
   $env:DATABASE_URL="postgresql://YOUR_NEON_CONNECTION_STRING"
   npm run db:setup:pg
   ```

3. **Deploy on Vercel**
   - Go to [https://vercel.com/new](https://vercel.com/new) and sign in with GitHub.
   - Import **`AnleaMJ/unitree`**.
   - Under **Environment Variables**, add:
     - `DATABASE_URL` = your Neon `postgresql://...` connection string
     - `NEXT_PUBLIC_DEMO_MODE` = `true`
   - Click **Deploy**.
   - Within ~90 seconds you get a live HTTPS link like `https://unitree-sfit.vercel.app`!

4. **Future updates**
   Every `git push origin main` auto-redeploys Vercel automatically.

## Note Before Sharing With Real Student Data
- Turn on real `@sfit.ac.in` Google Workspace SSO before storing real student PII.
- Replace synthetic demo seed data (`prisma/seed.ts`) with verified department exports.
