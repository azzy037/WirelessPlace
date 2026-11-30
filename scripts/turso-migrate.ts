/**
 * Applies Prisma migration SQL files to a Turso / libSQL database.
 * (Prisma 6's `migrate deploy` talks to SQLite files, not Turso.)
 *
 *   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:deploy:turso
 *
 * Safe to re-run: applied migrations are recorded in _app_migrations and skipped.
 * Never drops data; it only runs the forward migrations Prisma generated.
 */
import { createClient } from "@libsql/client";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error("Set TURSO_DATABASE_URL (and TURSO_AUTH_TOKEN)");
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

  await client.execute(`CREATE TABLE IF NOT EXISTS _app_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
  const applied = new Set((await client.execute(`SELECT name FROM _app_migrations`)).rows.map((r) => String(r.name)));

  const dir = path.join(process.cwd(), "prisma", "migrations");
  const migrations = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(dir, d.name, "migration.sql")))
    .map((d) => d.name)
    .sort();

  let count = 0;
  for (const name of migrations) {
    if (applied.has(name)) continue;
    const sql = readFileSync(path.join(dir, name, "migration.sql"), "utf8");
    console.log(`Applying ${name}…`);
    await client.executeMultiple(`BEGIN;\n${sql}\nINSERT INTO _app_migrations (name, applied_at) VALUES ('${name.replace(/'/g, "''")}', datetime('now'));\nCOMMIT;`);
    count++;
  }
  console.log(count ? `Applied ${count} migration(s).` : "Database is up to date.");
  client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
