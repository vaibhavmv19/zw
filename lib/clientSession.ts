/**
 * The dining-session token is kept per browser tab (sessionStorage) rather than in
 * localStorage or a readable cookie. An old tab therefore keeps the token it started with
 * and is rejected once that session is closed, instead of silently joining the next table's
 * session.
 */
import type { OrderDetail } from "./types";

export function readSessionToken(slug: string): string | null {
  try {
    return window.sessionStorage.getItem(`zawdx_session_${slug}`);
  } catch {
    return null;
  }
}

export function storeSessionToken(slug: string, token: string): void {
  try {
    window.sessionStorage.setItem(`zawdx_session_${slug}`, token);
  } catch {
    /* private mode or storage blocked */
  }
}

export function clearSessionToken(slug: string): void {
  try {
    window.sessionStorage.removeItem(`zawdx_session_${slug}`);
  } catch {
    /* ignore */
  }
}

/**
 * Last known copy of an order, kept on the guest's own phone. A serverless host without a
 * shared store can forget an order between instances; this copy keeps the tracker readable
 * instead of turning the order link into a dead end.
 */
export function saveOrderSnapshot(slug: string, order: OrderDetail): void {
  try {
    window.localStorage.setItem(
      `zawdx_order_copy_${slug}_${order.id}`,
      JSON.stringify(order),
    );
  } catch {
    /* storage blocked or full */
  }
}

export function readOrderSnapshot(slug: string, orderId: string): OrderDetail | null {
  try {
    const raw = window.localStorage.getItem(`zawdx_order_copy_${slug}_${orderId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OrderDetail;
    return parsed?.id === orderId && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}
