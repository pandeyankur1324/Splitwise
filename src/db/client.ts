import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

type Db = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __pool?: Pool; __db?: Db };

// Connect on first use so `next build` doesn't need database credentials.
function init(): Db {
  if (globalForDb.__db) return globalForDb.__db;
  const connectionString = process.env.DATABASE_URL ?? process.env.NEON_DB;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL (or NEON_DB) is not set. Copy .env.example to .env.local and fill it in."
    );
  }
  const pool = globalForDb.__pool ?? new Pool({ connectionString });
  globalForDb.__pool = pool;
  globalForDb.__db = drizzle(pool, { schema });
  return globalForDb.__db;
}

export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = init();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
