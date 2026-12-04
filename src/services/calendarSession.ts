// A browser access token must never be reused for a different Firebase UID.
export const CALENDAR_TOKEN_KEY = "googleCalendarAccessToken";

export function readCalendarSession(storage: Pick<Storage, "getItem"> | null, uid: string | null): string | null {
  if (!storage || !uid) return null;
  try {
    const raw = storage.getItem(CALENDAR_TOKEN_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return value?.uid === uid && typeof value.token === "string" && value.token.length > 0
      ? value.token : null;
  } catch { return null; }
}

export function writeCalendarSession(
  storage: Pick<Storage, "setItem" | "removeItem"> | null,
  uid: string | null, token: string | null
): boolean {
  if (!storage) return false;
  try {
    if (!uid || !token) storage.removeItem(CALENDAR_TOKEN_KEY);
    else storage.setItem(CALENDAR_TOKEN_KEY, JSON.stringify({uid, token}));
    return true;
  } catch { return false; }
}

export function browserCalendarStorage(): Storage | null {
  try { return typeof sessionStorage === "undefined" ? null : sessionStorage; }
  catch { return null; }
}
