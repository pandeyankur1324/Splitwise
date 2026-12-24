# Splitwise

A mobile-first web app for sharing expenses with friends and groups.

- **Stack**: Next.js 15 (App Router) · TypeScript · Tailwind · Drizzle ORM · Neon Postgres
- **Deploy**: Railway (auto-deploy from GitHub)
- **Auth**: email/password with httpOnly cookie sessions (argon2 hashing)

## Getting started

```bash
# 1. Install deps
npm install

# 2. Copy env
cp .env.example .env.local
#   - Fill in DATABASE_URL (pooled) from Neon
#   - Fill in DATABASE_URL_UNPOOLED (direct) for migrations
#   - Generate SESSION_SECRET: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Generate and run migrations
npm run db:generate
npm run db:migrate

# 4. Dev
npm run dev
```

Open http://localhost:3000.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` (or `NEON_DB`) | yes | Neon **pooled** connection string |
| `DATABASE_URL_UNPOOLED` | no | Direct string for migrations; falls back to `DATABASE_URL` |
| `SESSION_SECRET` | yes | 32+ random bytes, hex |
| `GEMINI_API_KEY` | no | Enables the LLM fallback for the quick-add box. Without it only the built-in grammar parser runs |
| `NEXT_PUBLIC_APP_URL` | prod | Public https URL, used in invite and reset links |
| `ANDROID_PACKAGE_NAME`, `ANDROID_SHA256_FINGERPRINTS` | Android app | Served at `/.well-known/assetlinks.json` for the TWA |

`npm run db:migrate` reads `.env.local` then `.env`.

## Quick add (AI)

The box on `/add` turns "sbmai 500 baat do", "nikhil and rithik mai 200 baat do" or "nikhil ko 300 dede" into an expense or settlement preview. A local grammar parser handles the common phrasings with zero LLM tokens; Gemini Flash is only called when it can't, with a tiny prompt, a JSON schema and a 200-token output cap (60 requests/hour/user). Nothing is saved until you confirm.

## Deploy to Railway

1. Push to GitHub and create a Railway project from the repo (`railway.json` is picked up).
2. Set `DATABASE_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_APP_URL` and optionally `GEMINI_API_KEY`.
3. Railway runs `npm ci && npm run db:migrate && npm run build`, then health-checks `/health`.

## Phone apps

- **iOS / desktop**: open the site in Safari, Share, Add to Home Screen. It installs as a PWA (manifest and icons in `public/`; regenerate icons with `node scripts/gen-icons.mjs`).
- **Android APK**: wrap the deployed site as a Trusted Web Activity with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (needs JDK 17 + Android SDK; Bubblewrap offers to install them on first run).
  1. `npx @bubblewrap/cli init --manifest https://<your-domain>/manifest.webmanifest` and choose a package id such as `com.pandeyankur.splitwise`. Let it create the signing keystore and **back it up** (losing it means you can't update the app).
  2. `npx @bubblewrap/cli build` produces `app-release-signed.apk`.
  3. Get the signing fingerprint: `npx @bubblewrap/cli fingerprint list` (or `keytool -list -v -keystore android.keystore`).
  4. On Railway set `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` (comma-separated, `AA:BB:...` form). The app then serves `/.well-known/assetlinks.json`, which makes Chrome hide the address bar.
  5. Sideload the APK (`adb install app-release-signed.apk`, or share the file). Without step 4 it still works but shows a browser bar.

## Health check

`GET /health` returns `{ "status": "ok", ... }` — used by Railway.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Next dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Generate a new SQL migration from the Drizzle schema |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:studio` | Open Drizzle Studio |
| `npm test` | Run vitest unit tests |

## Project layout

```
src/
  app/               Next.js App Router pages & API routes
  db/
    schema.ts        Drizzle schema (source of truth)
    client.ts        Neon-pooled client for the app
    migrate.ts       Migration runner (direct connection)
  lib/
    money.ts         Integer minor-unit math + splitting helpers
    env.ts           Validated environment config
drizzle/             Generated SQL migrations (checked in)
public/              Static assets, manifest, robots
```

## Build phases

1. Scaffold: config, schema, migrations, health check. *done*
2. Auth + mobile app shell. *done*
3. Groups and members. *done*
4. Expenses (equal, exact, percent, share splits), edit/delete. *done*
5. Balances, debt simplification, settle up. *done*
6. Comments, activity log, home dashboard. *done*
7. AI quick-add (grammar + Gemini fallback). *done*
8. Friends / non-group expenses, search, CSV export. *todo*
9. Railway deploy, Android APK. *todo*
