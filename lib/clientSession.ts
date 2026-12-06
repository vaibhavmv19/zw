/**
 * The dining-session token is kept per browser tab (sessionStorage) rather than in
 * localStorage or a readable cookie. An old tab therefore keeps the token it started with
 * and is rejected once that session is closed, instead of silently joining the next table's
 * session.
 */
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
