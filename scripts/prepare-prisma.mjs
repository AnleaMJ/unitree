// Auto-selects PostgreSQL schema when DATABASE_URL is a postgres:// or postgresql:// connection string,
// otherwise uses the local SQLite schema. Lets local dev stay zero-config while Vercel/Neon works seamlessly.
import { execSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
const isPostgres = url.startsWith("postgres://") || url.startsWith("postgresql://");
const schemaPath = isPostgres ? "prisma/schema.postgresql.prisma" : "prisma/schema.prisma";

console.log(`[prisma] Using ${isPostgres ? "PostgreSQL" : "SQLite"} schema (${schemaPath})`);
execSync(`npx prisma generate --schema=${schemaPath}`, { stdio: "inherit" });

if (process.argv.includes("--push") && isPostgres) {
  console.log("[prisma] Syncing PostgreSQL schema...");
  execSync(`npx prisma db push --schema=${schemaPath} --skip-generate`, { stdio: "inherit" });
}
