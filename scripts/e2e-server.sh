#!/usr/bin/env bash
# Starts a production build against a fresh, seeded throwaway database for Playwright.
# Only ever touches prisma/e2e.db (never your dev or production database).
set -euo pipefail
export DATABASE_URL="file:./e2e.db"
export TURSO_DATABASE_URL=""
rm -f prisma/e2e.db prisma/e2e.db-journal
npx prisma migrate deploy
npx tsx prisma/seed.ts
npx next build
exec npx next start -p 3100
