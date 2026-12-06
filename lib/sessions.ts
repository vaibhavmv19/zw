import { db, mutate, newId } from "./db";
import type { Db, DiningTable, TableSession } from "./types";

/** Idle tables expire after this long without activity. */
export const SESSION_TTL_MS = 3 * 60 * 60 * 1000;

export function nowIso(): string {
  return new Date().toISOString();
}

export function sessionExpiry(from: string): string {
  return new Date(new Date(from).getTime() + SESSION_TTL_MS).toISOString();
}

export function isSessionExpired(session: TableSession, at = Date.now()): boolean {
  return new Date(session.expiresAt).getTime() <= at;
}

function freshToken(state: Db): string {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const token = `${newId("tok")}${Math.random().toString(36).slice(2, 10)}`;
    if (!state.tableSessions.some((session) => session.token === token)) return token;
  }
  return `${newId("tok")}${Date.now().toString(36)}`;
}

export function createSession(
  state: Db,
  restaurantId: string,
  table: DiningTable,
  at: string,
): TableSession {
  const session: TableSession = {
    id: newId("ses"),
    restaurantId,
    tableId: table.id,
    tableCode: table.code,
    tableLabel: table.zone,
    token: freshToken(state),
    status: "open",
    createdAt: at,
    lastActivityAt: at,
    expiresAt: sessionExpiry(at),
    closedAt: null,
    closedReason: null,
    invalidatedAt: null,
  };
  state.tableSessions.push(session);
  return session;
}

export type SessionLookup =
  | { ok: true; session: TableSession }
  | { ok: false; reason: "missing" | "closed" | "expired" };

/** Validate a guest token. Never trusts a table code supplied by the browser. */
export function lookupSession(state: Db, token: string): SessionLookup {
  if (!token) return { ok: false, reason: "missing" };
  const session = state.tableSessions.find((row) => row.token !== "" && row.token === token);
  if (!session) return { ok: false, reason: "closed" };
  if (session.status !== "open" || session.invalidatedAt) {
    return { ok: false, reason: "closed" };
  }
  if (isSessionExpired(session)) return { ok: false, reason: "expired" };
  return { ok: true, session };
}

export const SESSION_ERRORS: Record<"missing" | "closed" | "expired", string> = {
  missing: "This page is not linked to a table session. Scan the tag on your table.",
  closed: "This table session has ended. Scan the tag on your table to start a new one.",
  expired: "This table session timed out after a long idle period. Scan the tag again.",
};

/**
 * Join the table's dining session, creating one when the table has none.
 *
 * The check-and-create runs inside a single `mutate` callback, which is synchronous, so two
 * requests in the same process cannot both create a session for one table. Across processes
 * (serverless cold instances) the shared store is the only coordination point and a unique
 * index on `table_sessions` is still needed in Postgres — noted in the README.
 */
export async function openTableSession(
  restaurantId: string,
  table: DiningTable,
): Promise<TableSession> {
  return mutate((state) => {
    const at = nowIso();
    let active = state.tableSessions.find(
      (session) => session.tableId === table.id && session.status === "open",
    );

    if (active && isSessionExpired(active)) {
      active.status = "closed";
      active.closedAt = at;
      active.closedReason = "abandoned";
      active.invalidatedAt = at;
      active = undefined;
    }

    if (active) {
      active.lastActivityAt = at;
      active.expiresAt = sessionExpiry(at);
      return active;
    }

    return createSession(state, restaurantId, table, at);
  });
}

export function sessionById(id: string): TableSession | undefined {
  return db().tableSessions.find((session) => session.id === id);
}

export function sessionByToken(token: string): TableSession | undefined {
  if (!token) return undefined;
  return db().tableSessions.find((row) => row.token !== "" && row.token === token);
}

/**
 * Close a session, invalidate its token and start exactly one fresh session for the table.
 * Called on confirmed payment and on staff-initiated closure, inside the caller's mutation.
 */
export function closeSessionAndOpenNext(
  state: Db,
  session: TableSession,
  reason: "paid" | "abandoned" | "staff",
  at: string,
): TableSession | null {
  session.status = "closed";
  session.closedAt = at;
  session.closedReason = reason;
  session.invalidatedAt = at;
  session.expiresAt = at;

  const alreadyOpen = state.tableSessions.find(
    (row) => row.tableId === session.tableId && row.status === "open" && row.id !== session.id,
  );
  if (alreadyOpen) return alreadyOpen;

  const table = state.diningTables.find((row) => row.id === session.tableId);
  if (!table) return null;

  return createSession(state, session.restaurantId, table, at);
}

/** Touch a session after a guest action so idle expiry only counts real inactivity. */
export function touchSession(session: TableSession, at: string): void {
  session.lastActivityAt = at;
  session.expiresAt = sessionExpiry(at);
}
