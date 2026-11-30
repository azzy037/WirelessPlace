# Wireless Place website

Website for **Wireless Place iPhone, iPad & Cell Phone Repair**, inside Jusgo Supermarket, 240 Legacy Dr #202, Plano, TX.

Customers can:
- get an instant repair estimate
- browse repair prices and accessories
- reserve accessories for pickup
- book a drop-off time
- track a repair

The owner manages prices, ETAs, hours, products and tickets at `/admin` without touching code.

- **Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Prisma 6.
- **Database:** SQLite locally, Turso (libSQL) in production.
- **Notifications:** email through Resend; SMS is behind an interface and off by default, ready for Twilio.

---

## Contents

1. [Quick start (local)](#quick-start-local)
2. [Owner guide](#owner-guide): prices by CSV, hours, tickets, products
3. [Tests](#tests)
4. [Deploy to Vercel + Turso](#deploy-to-vercel--turso)
5. [How it's built](#how-its-built)
6. [Placeholders to replace before launch](#placeholders-to-replace-before-launch)
7. [Business defaults](#business-defaults-all-changeable)

---

## Quick start (local)

Requires Node 20.9+.

```bash
npm install
```

```bash
cp .env.example .env
```

Create the admin password hash, then paste the second line it prints (the `$`-escaped one) into `.env`:

```bash
npm run hash-password -- 'choose-a-long-password'
```

Generate `SESSION_SECRET` and `RATE_LIMIT_SALT` (run twice, one value each):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create the database and load sample data:

```bash
npx prisma migrate deploy
```

```bash
npm run db:seed
```

```bash
npm run dev
```

- **Site:** http://localhost:3000
- **Admin:** http://localhost:3000/admin. The username is `owner` (or your `ADMIN_USERNAME`) and the password is the one you hashed.

**Seed data.** The seed loads:
- 29 phone and iPad models with **placeholder** prices
- 8 placeholder accessories
- the real store hours
- default settings

Every placeholder is flagged:
- in the database (`isPlaceholder`)
- in the admin (yellow PLACEHOLDER rows, plus a "Before launch" checklist on the dashboard)
- on the public site ("Sample pricing, not yet confirmed by the store")

Re-running `npm run db:seed` never overwrites prices or products you've edited.

**Other scripts**

| Command | What it does |
| --- | --- |
| `npm run db:studio` | Browse the database |
| `npm run db:migrate` | Create a new migration after editing `prisma/schema.prisma` |
| `npm run db:reset` | **Deletes all local data** and re-seeds. Development only. |
| `npm run typecheck` / `npm run lint` | Static checks |

---

## Owner guide

### Updating prices with a spreadsheet (CSV)

1. Go to **Admin → Pricing → Export CSV**. This downloads every current price. (For a blank start, use **CSV template**.)
2. Open the file in Excel or Google Sheets. There is one row per **model + repair + part quality**:

   | column | example | notes |
   | --- | --- | --- |
   | `device_type` | phone | `phone` or `tablet` |
   | `brand` | Apple | Apple, Samsung or Google. Add others in *Devices & issues*. |
   | `model` | iPhone 15 Pro | A new name creates a new model. |
   | `model_slug` | iphone-15-pro | Optional. Keeps page URLs stable. |
   | `release_year` | 2023 | Optional. Used for "newest first". |
   | `issue` | screen-replacement | See the list below. |
   | `tier` | standard | `standard`, `premium` or `original`. Blank means standard. |
   | `price` | 189 | Dollars. A `$` sign is fine. |
   | `price_min`, `price_max` | 59, 129 | Use instead of `price` when the repair has variables (shows a range). |
   | `eta_minutes` | 45 | `1440` means next business day. |
   | `warranty_days` | 180 | Blank uses the tier's default. |
   | `free_glass` | yes | Free tempered glass with this repair. |
   | `needs_diagnostic` | no | `yes` means no set price; the customer sees "free diagnostic". |
   | `available` | yes | `no` means "not offered for this model". |

   Issue slugs: `screen-replacement`, `battery-replacement`, `charging-port-repair`, `back-glass-repair`, `camera-repair`, `speaker-mic-repair`, `water-damage-repair`, `other-repair`.
3. Save as **CSV** and go to **Admin → Pricing → Import CSV**.
4. You get a **validation report** first.
   - If any row has a problem, **nothing is imported**. Every bad row is listed with its line number and the reason.
   - Fix those rows and upload again.
5. When the report is clean, review the summary (rows updated, added, new models), then press **Import**. It's all or nothing.
6. For your **first** import, leave **"delete remaining placeholder prices"** ticked. Any sample row you didn't include is then removed.

Small changes are quicker inline: **Admin → Pricing**. Pick a model, or a repair to see every model, edit a row, and press Save. The website updates right away.

### Day to day

- **Walk-in or booked customer arrives.**
  - Booked customer: open **Bookings** and press **Check in → ticket**.
  - Walk-in: go to **Tickets → New ticket**.
  - Give the customer the ticket number (for example WP-1001).
- **Repair progresses.** Open the ticket and pick the new status: Received → Diagnosing → Waiting on part → Repairing → Ready for pickup. You can add a note the customer will see. If the customer gave an email, they're emailed automatically (texts too, once Twilio is set up). Customers check `/track` with the ticket number and the last 4 digits of their phone.
- **Reservations.** Pull the items, then mark them *Set aside* and later *Picked up*. Cancelling (or the automatic expiry after the hold window) puts the stock back.
- **Messages.** "Don't see your phone?" quote requests and contact messages land here.

### Settings (Admin → Settings)

- Weekly hours, plus holiday closures or special hours. These drive the "Open now" badge, booking times and Google structured data.
- Diagnostic fee, multi-repair discount, and the free-glass default for new price rows.
- Drop-off slot length, drop-offs per slot, booking lead time and booking window.
- Reservation hold time.
- Email address for new-booking alerts.
- Nearby areas (used in page copy).
- Announcement banner.
- "How to find us" directions.

**Reviews:** add 3–6 short, real quotes from Google, first name only. The site always links to all reviews on Google. It never shows made-up reviews and never adds review structured data, which Google doesn't allow for a business's own reviews.

---

## Tests

Unit tests (Vitest, about 80) cover:
- pricing: tiers, ranges, diagnostic and unsupported repairs, multi-repair discounts, free glass
- hours and slots: timezone, DST, holidays, lead time, capacity
- CSV import validation

```bash
npm test
```

The Playwright end-to-end tests run on a mobile profile:
- pick phone → issue → see price → book
- edge cases
- admin ticket → customer tracking

```bash
E2E_ADMIN_PASSWORD='your-admin-password' npm run test:e2e
```

The e2e run builds the app and starts it on port 3100 against a **throwaway** database (`prisma/e2e.db`), which it recreates each run. It never touches your dev or production data. Without `E2E_ADMIN_PASSWORD`, the admin test is skipped. If Chromium isn't installed, run `npx playwright install chromium` once.

**Lighthouse (mobile), last run before handoff:**

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Home | 98 | 100 | 100 | 100 |
| /estimate | 100 | 100 | 100 | 100 |
| Repair page (iPhone 14 screen) | 98 | 100 | 100 | 100 |
| /shop | 98 | 100 | 100 | 100 |

---

## Deploy to Vercel + Turso

**Why Turso:** Vercel's filesystem is read-only and temporary, so a SQLite *file* would lose every booking and price change. Turso is hosted SQLite (libSQL), so the same schema and code work unchanged. The app switches to Turso automatically when `TURSO_DATABASE_URL` is set.

1. **Create the database** (free tier is plenty). Install the CLI (https://docs.turso.tech/cli/installation), then run each:

   ```bash
   turso auth login
   ```

   ```bash
   turso db create wireless-place --location dfw
   ```

   ```bash
   turso db show wireless-place --url
   ```

   ```bash
   turso db tokens create wireless-place
   ```

   The third command prints `TURSO_DATABASE_URL` and the fourth prints `TURSO_AUTH_TOKEN`.
2. **Create the tables and seed** from your computer, with the two values from step 1 in your shell:

   ```bash
   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:deploy:turso
   ```

   ```bash
   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:seed
   ```

   The seed loads device types, issues, tiers, hours and settings, which the site needs. It also loads placeholder prices: import your real CSV before launch.
3. **Vercel:** import the GitHub repo as a Next.js project. Add these environment variables (Production and Preview):
   - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`
   - `DATABASE_URL`: set to `file:./dev.db`. It's unused when Turso is set, but Prisma requires it at build.
   - `NEXT_PUBLIC_SITE_URL`: e.g. `https://wirelessplaceplano.com`
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`: paste the **unescaped** hash.
   - `SESSION_SECRET`, `RATE_LIMIT_SALT`
   - `RESEND_API_KEY`, `EMAIL_FROM`
   - optional: `SMS_PROVIDER=twilio` and the `TWILIO_*` keys
4. **Deploy.** The build command is `npm run build`, which runs `prisma generate` first. Pages are pre-rendered from the database at build time and refresh every 5 minutes, or immediately after any admin change.
5. **Domain:** add it in Vercel, then set `NEXT_PUBLIC_SITE_URL` to it and redeploy.
6. **Google Business Profile:** set the website field to your domain. Submit `https://yourdomain/sitemap.xml` in Google Search Console.
7. **Email:** in Resend, verify your domain and set `EMAIL_FROM`, e.g. `Wireless Place <bookings@yourdomain.com>`. Until then emails are skipped, and nothing breaks.

**Schema changes later.** Edit `prisma/schema.prisma`, run `npm run db:migrate` locally, commit, then run `npm run db:deploy:turso` against production before deploying.

**Prefer Postgres?**
1. Change `provider` to `"postgresql"` in `schema.prisma`.
2. Delete `prisma/migrations` and run `npm run db:migrate` to regenerate them.
3. In `src/lib/db.ts` and `prisma/seed.ts`, replace the libSQL adapter with a plain `new PrismaClient()`.
4. Use `npm run db:deploy` (`prisma migrate deploy`).

---

## How it's built

```
src/
  config/store.ts            Business facts, logo, accent color (code-level config)
  lib/pricing.ts             ALL estimate logic: pure, unit-tested, runs in browser + server
  lib/hours.ts, tz.ts        Open/closed status, timezone math (America/Chicago, DST-safe)
  lib/slots.ts               Drop-off slots from hours, holidays, slot length, capacity
  lib/csv-import.ts          CSV validation + export (pure, tested)
  lib/validation.ts          zod schemas for every public form
  lib/rate-limit.ts          DB-backed rate limiter (works on serverless); IPs are hashed
  lib/auth.ts, session.ts    Owner login: bcrypt + signed httpOnly cookie, role-ready
  lib/notify/                email (Resend), sms (no-op | Twilio), message templates
  proxy.ts                   Guards /admin and /api/admin
  app/(site)/...             Public pages
  app/admin/...              Admin pages + server actions (each re-checks auth)
  app/api/...                Public JSON endpoints (prices, slots, bookings, reservations, contact, track)
prisma/schema.prisma, seed.ts, templates/prices-template.csv
tests/unit, tests/e2e
```

**Notes**
- **Pricing is data.** The browser computes the estimate for instant feedback. On booking, the server recomputes it from the database and never trusts client prices.
- **Privacy.** No customer phone numbers go in URLs or logs. Confirmation pages use random 8-character codes. Email logs never include addresses.
- **Spam.** Public forms use a honeypot field, a same-origin check and per-IP rate limits. `/track` is limited both per IP and per ticket number, so the last-4-digit check can't be brute-forced.
- **Adding staff accounts later.** Add an `AdminUser` table and look it up in `findUser()` in `src/lib/auth.ts`. Sessions already carry a role, and `requireAdmin("owner")` already protects owner-only pages (settings, CSV import).
- **Accessibility.** Labeled fields, visible focus rings, 44px tap targets, keyboard-operable estimator (focus moves to each step's heading), WCAG AA colors.
- **Branding.** Swap `public/logo-placeholder.svg` (or point `brand.logoPath` elsewhere), and set `brand.accent` / `accentHover` / `accentSoft` in `src/config/store.ts`. Keep the accent dark enough for white text (4.5:1).

---

## Placeholders to replace before launch

The admin dashboard tracks these live under **Before launch**.

| Item | Where | How to replace |
| --- | --- | --- |
| **All repair prices, ETAs and warranties** (261 rows) | Seed data | Admin → Pricing → Import CSV (tick "delete remaining placeholders") |
| **8 sample accessories** | Seed data | Admin → Products: edit, add photos, or hide |
| **Logo** | `public/logo-placeholder.svg` | Add a real logo, update `brand.logoPath`, set `logoIsPlaceholder: false` |
| **Accent color** | `src/config/store.ts` | Optional: match the brand |
| **"How to find us" text** | Admin → Settings → Site content | Write real entrance and parking directions |
| **Testimonials** | None seeded (never invent reviews) | Admin → Reviews: add real Google quotes |
| **Google rating and review count** | `src/config/store.ts` (4.8 / 828) | Update occasionally from the listing |
| **Email sending** | `.env` / Vercel | Set `RESEND_API_KEY` and `EMAIL_FROM` on a verified domain |
| **Owner alert email** | Admin → Settings | Add the address for new-booking alerts |
| **Site URL** | `NEXT_PUBLIC_SITE_URL` | Set to the real domain |
| **Text-message number** | `store.smsNumber` | Confirm (972) 575-8705 can receive texts, or set it to `null` to hide "Text us" |

## Business defaults (all changeable)

| Default | Where to change it |
| --- | --- |
| Free diagnostic | Settings → Diagnostic fee |
| No deposits or online payments | Pay at pickup |
| Walk-ins always welcome; booking just reserves a spot | |
| Free tempered glass on phone repairs, not tablets | Per price row, plus the default in Settings |
| No multi-repair discount | Settings |
| Warranty: Standard 90 days, Premium 180, Original 1 year (placeholders) | Per price row and per tier |
| 30-minute drop-off slots, 2 per slot, 1-hour lead time, 14 days ahead | Settings |
| Reserved items held 24 hours after pickup time | Settings |
| "Repair while you shop" shown for repairs of 2 hours or less | Settings |
