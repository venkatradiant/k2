// The session token lives in sessionStorage (cleared when the tab closes),
// with an in-memory fallback when storage is unavailable.
const KEY = 'kii.session';
let memory: string | null = null;

export function getSessionToken(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function setSessionToken(token: string | null): void {
  memory = token;
  try {
    if (token) sessionStorage.setItem(KEY, token);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: the in-memory copy is enough for this tab */
  }
}
