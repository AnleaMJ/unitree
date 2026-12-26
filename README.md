# SFIT AIML Hub — HoD Command Center (Phase 1 MVP)

A 100% free, open-source internal web application for the **Head of Department, Artificial Intelligence & Machine Learning (AIML)** at **St. Francis Institute of Technology (SFIT), Mumbai**.

Built specifically to **complement** (not duplicate) SFIT's existing tools: Central ERP, CoE Exam Portal, Moodle LMS, EvalPro, and Google Workspace (`@sfit.ac.in`).

## What Works Out of the Box (Phase 1 MVP)
- **HoD Morning Cockpit (`/`)** — live KPIs, red-flag escalation alerts, cohort category mix chart, engagement tiers, top leaders, priority tasks, and printable briefing + CSV snapshot export.
- **Weighted Extracurricular Analytics (`/analytics`)** — configurable scoring engine with per-semester anti-inflation caps, **Academic vs. Extracurricular Quadrant** scatter chart (clickable dots), Pure vs. Holistic blend toggle, sortable ranked directory, zero-activity nudge filter, **Student 360° Drawer**, and one-click CSV export.
- **Verification Queue & Google Form CSV Import (`/verification`)** — zero-student-portal workflow: students submit proofs via `@sfit.ac.in` Google Form, coordinators import CSV (deduplicated automatically), review proof links side-by-side, and approve/reject/request fix. Includes **Load Sample Google Form CSV** for live demos.
- **Semester Tasks & Action Items (`/tasks`)** — List and Board views, category/owner filters, inline status updates, task creation/deletion, and CSV export.
- **Configurable Weightage Rubric (`/rubric`)** — HoD-only live editor for base points, semester caps, active toggles, academic/activity blend %, attendance threshold, and quadrant cutoffs.
- **Outcomes, Labs & Audit Trail (`/operations`)** — proof-gated Projects / Internships / Placements / Higher Studies vault, Lab-320 / Lab-321 / Smart Classroom-322 assets + AMC expiry alerts, and append-only audit log.

## Quick Start (Zero Docker, 100% Free)
```bash
npm install
npm run db:setup   # generates Prisma client, pushes SQLite schema, seeds demo data
npm run dev        # open http://localhost:3000
```

> **Note:** All seeded students, proofs, outcomes, and tasks in `prisma/seed.ts` are **synthetic demo data** clearly labeled in the UI for demonstrating to the HoD.

## Deploying to Production (Free PostgreSQL + `@sfit.ac.in` SSO)
1. Change `provider = "sqlite"` to `provider = "postgresql"` in `prisma/schema.prisma`.
2. Set `DATABASE_URL` in `.env` to your SFIT on-prem PostgreSQL server (or free-tier Neon/Supabase).
3. Configure Google Workspace OAuth (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAIL_DOMAIN="sfit.ac.in"`) and set `NEXT_PUBLIC_DEMO_MODE="false"`.
4. See [RUNBOOK.md](./RUNBOOK.md) for backups, semester rollover, and handover notes.
