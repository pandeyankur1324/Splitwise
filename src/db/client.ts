import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

// WebSocket driver so we get real multi-statement transactions.
// Only applied in Node — the global WebSocket is used in Edge/browser.
if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

const connectionString = process.env.DATABASE_URL ?? process.env.NEON_DB;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL (or NEON_DB) is not set. Copy .env.example to .env.local and fill it in."
  );
}

const globalForDb = globalThis as unknown as { __pool?: Pool };
const pool =
  globalForDb.__pool ?? new Pool({ connectionString });
if (process.env.NODE_ENV !== "production") globalForDb.__pool = pool;

export const db = drizzle(pool, { schema });
export type DB = typeof db;
