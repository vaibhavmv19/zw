import fs from "node:fs";
import path from "node:path";
import { seedDb } from "./seed";
import type { Db } from "./types";

const FILE = process.env.ZAWDX_DB_FILE ?? path.join(process.cwd(), "data", "zawdx.json");

/**
 * Optional shared store (Vercel KV / Upstash Redis REST).
 *
 * On a serverless host every instance has its own memory and its own read-only filesystem,
 * so orders written by one instance are invisible to the next. When these env vars are set
 * the demo store is read from and written to Redis instead, which makes order links work
 * across instances and cold starts. Without them the app keeps the local file store.
 */
const KV_URL = (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "").replace(
  /\/+$/,
  "",
);
const KV_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const KV_KEY = "zawdx:db";

const globalStore = globalThis as unknown as { __zawdxDb?: Db };

function isDb(value: unknown): value is Db {
  const candidate = value as Db | null;
  return Boolean(candidate && Array.isArray(candidate.restaurants) && candidate.restaurants.length);
}

/**
 * Keep stores written by an older build readable: fill in collections and fields that
 * sessions and bills introduced, instead of throwing on a missing array.
 */
function normalize(state: Db): Db {
  state.tableSessions ??= [];
  state.bills ??= [];
  state.paymentAttempts ??= [];
  state.auditLogs ??= [];

  for (const restaurant of state.restaurants) {
    restaurant.taxRate ??= 0.05;
    restaurant.serviceChargeRate ??= 0;
  }

  for (const session of state.tableSessions) {
    session.invalidatedAt ??= session.status === "closed" ? (session.closedAt ?? null) : null;
  }

  for (const order of state.orders) {
    if (typeof order.sessionId !== "string") order.sessionId = "";
    if (!order.billId) order.billId = null;
    if (!order.paymentMethod) order.paymentMethod = null;
  }

  state.paymentAttempts = state.paymentAttempts.filter(
    (attempt) => typeof attempt.billId === "string",
  );

  return state;
}

function load(): Db {
  if (globalStore.__zawdxDb) return globalStore.__zawdxDb;

  let db: Db;
  try {
    const raw = fs.readFileSync(FILE, "utf8");
    const parsed = JSON.parse(raw) as Db;
    db = isDb(parsed) ? normalize(parsed) : seedDb();
  } catch {
    db = seedDb();
  }

  globalStore.__zawdxDb = db;
  return db;
}

/** The single demo store. Read-only callers should not mutate the result. */
export function db(): Db {
  return load();
}

/** True when a shared remote store is configured, so state survives across instances. */
export function sharedStore(): boolean {
  return Boolean(KV_URL && KV_TOKEN);
}

async function readRemote(): Promise<Db | null> {
  const response = await fetch(`${KV_URL}/get/${KV_KEY}`, {
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`store read failed (${response.status})`);
  const payload = (await response.json()) as { result?: string | null };
  if (!payload.result) return null;
  const parsed: unknown = JSON.parse(payload.result);
  return isDb(parsed) ? parsed : null;
}

async function writeRemote(state: Db): Promise<void> {
  const response = await fetch(`${KV_URL}/set/${KV_KEY}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KV_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(state),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`store write failed (${response.status})`);
}

/**
 * Pull the shared store into memory. Call at the start of any API handler that reads orders,
 * so the handler sees writes made by other instances. No-op without a shared store.
 */
export async function syncDb(): Promise<void> {
  if (!sharedStore()) return;
  try {
    const remote = await readRemote();
    if (remote) {
      globalStore.__zawdxDb = normalize(remote);
      return;
    }
    await writeRemote(load());
  } catch (error) {
    console.error("[zawdx] could not sync the shared store", error);
  }
}

/** Write the in-memory store to disk so orders survive a dev-server restart. */
export function persist(): void {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(load(), null, 2));
  } catch {
    /* read-only filesystem on serverless hosts */
  }
}

/** Apply a mutation and save it to the local file and, when configured, the shared store. */
export async function mutate<T>(fn: (db: Db) => T): Promise<T> {
  const result = fn(load());
  persist();
  if (sharedStore()) {
    try {
      await writeRemote(load());
    } catch (error) {
      console.error("[zawdx] could not persist to the shared store", error);
    }
  }
  return result;
}

export async function resetDb(): Promise<void> {
  globalStore.__zawdxDb = seedDb();
  await mutate(() => undefined);
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
