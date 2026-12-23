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

1. **Scaffold** (this phase): config, schema, migrations, health check. *done*
2. Auth + mobile app shell.
3. Groups and members.
4. Expenses with all split types.
5. Balances, debt simplification, settle up.
6. Comments and activity log.
7. Dashboard, friends, search, CSV export.
8. Tests + Railway deploy.
