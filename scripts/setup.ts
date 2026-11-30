/**
 * One-time local setup:
 *   npm run setup
 * Creates .env (if missing) with a session secret and your admin password hash,
 * creates the database tables and loads the sample data.
 * Non-interactive: ADMIN_PASSWORD='...' npm run setup
 */
import { existsSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { createInterface } from "node:readline";
import bcrypt from "bcryptjs";

function setVar(env: string, key: string, value: string) {
  const line = `${key}="${value}"`;
  const re = new RegExp(`^${key}=.*$`, "m");
  return re.test(env) ? env.replace(re, () => line) : `${env.trimEnd()}\n${line}\n`;
}

async function main() {
  if (!existsSync(".env")) {
    copyFileSync(".env.example", ".env");
    console.log("Created .env from .env.example");
  }
  let env = readFileSync(".env", "utf8");
  const has = (k: string) => new RegExp(`^${k}="?[^"\\s]+`, "m").test(env);

  if (!has("SESSION_SECRET")) env = setVar(env, "SESSION_SECRET", randomBytes(32).toString("hex"));
  if (!has("RATE_LIMIT_SALT")) env = setVar(env, "RATE_LIMIT_SALT", randomBytes(16).toString("hex"));

  if (!has("ADMIN_PASSWORD_HASH")) {
    let pw = (process.env.ADMIN_PASSWORD ?? "").trim(); // non-interactive option
    if (pw.length < 10) {
      const rl = createInterface({ input: process.stdin });
      const lines = rl[Symbol.asyncIterator]();
      while (pw.length < 10) {
        process.stdout.write("Choose an admin password (at least 10 characters): ");
        const next = await lines.next();
        if (next.done) throw new Error("No password entered");
        pw = String(next.value).trim();
        if (pw.length < 10) console.log("Too short, try again.");
      }
      rl.close();
    }
    // $ must be escaped in .env files (Next.js expands $VARS).
    env = setVar(env, "ADMIN_PASSWORD_HASH", bcrypt.hashSync(pw, 12).replace(/\$/g, "\\$"));
    console.log("Admin password saved (as a hash). Username: owner");
  } else {
    console.log("Admin password already set in .env (keeping it).");
  }
  writeFileSync(".env", env);

  console.log("\nCreating database tables…");
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
  console.log("\nLoading sample data…");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
  console.log("\nSetup done. Next:\n  npm run build && npm start\nthen open http://localhost:3000");
}

main().catch((e) => {
  console.error("\nSetup failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
