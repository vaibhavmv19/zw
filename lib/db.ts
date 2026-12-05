import fs from "node:fs";
import path from "node:path";
import { seedDb } from "./seed";
import type { Db } from "./types";

const FILE = path.join(process.cwd(), "data", "zawdx.json");

const globalStore = globalThis as unknown as { __zawdxDb?: Db };

function load(): Db {
  if (globalStore.__zawdxDb) return globalStore.__zawdxDb;

  let db: Db;
  try {
    const raw = fs.readFileSync(FILE, "utf8");
    const parsed = JSON.parse(raw) as Db;
    db = parsed.restaurants?.length ? parsed : seedDb();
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

/** Write the in-memory store to disk so orders survive a dev-server restart. */
export function persist(): void {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(load(), null, 2));
  } catch (error) {
    console.error("[zawdx] could not persist demo data", error);
  }
}

/** Apply a mutation and save. */
export function mutate<T>(fn: (db: Db) => T): T {
  const result = fn(load());
  persist();
  return result;
}

export function resetDb(): void {
  globalStore.__zawdxDb = seedDb();
  persist();
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
