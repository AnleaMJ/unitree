# SFIT AIML Hub — Operations & Handover Runbook

## Architecture Summary
- **Frontend + API:** Next.js App Router (TypeScript) + Tailwind CSS + Recharts
- **Database:** Prisma ORM (SQLite locally at `prisma/dev.db`; swap 1 line to PostgreSQL in production)
- **Immutable Student IDs:** Never use Roll Number as a primary key. `Student.id` is an immutable CUID so DSE lateral entries, branch shifts, or year-drops never break history.
- **Audit Logging:** Every task update, activity approval/rejection, CSV import, rubric change, outcome verification, and asset status update appends a record to `AuditLog`.

## Key Commands
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Run local development server at `http://localhost:3000` |
| `npm run build` | Generate Prisma client and compile production build |
| `npm run db:setup` | Reset local SQLite DB, push schema, and re-seed demo data |
| `npm run db:push` | Apply schema changes without wiping data |

## Backups
- **SQLite demo:** Copy `prisma/dev.db` daily to an encrypted backup drive.
- **PostgreSQL production:** Schedule a nightly `pg_dump` cron job with 30-day retention and test restoring once per semester.

## Resetting Demo Data After a Presentation
If you clicked approve/reject or imported sample CSV rows during an HoD demo, simply run:
```bash
npm run db:setup
```
to restore the clean demo dataset in 2 seconds.

## Google Form Column Template (For Zero-Student-Portal Ingestion)
Create a restricted `@sfit.ac.in` Google Form whose linked Sheet exports these headers:
`pid,subType,title,organizer,domain,level,eventDate,proofUrl`
Then export **File → Download → Comma Separated Values (.csv)** and upload inside **Verification & Import**.
