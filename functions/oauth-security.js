"use strict";

const STATE_TTL_MS = 10 * 60 * 1000;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function validState(state) {
  return typeof state === "string" && /^[a-f0-9]{32}$/.test(state);
}

function validCode(code) {
  return typeof code === "string" && code.length > 0 && code.length <= 4096;
}

// Transactionally consume a state before exchanging any authorization code.
// A failed exchange requires a fresh OAuth attempt rather than reusing state.
async function consumeState(db, collection, state, now = Date.now()) {
  if (!validState(state) || !Number.isSafeInteger(now)) throw new Error("Invalid authorization session.");
  const ref = db.collection(collection).doc(state);
  return db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) throw new Error("Invalid or expired authorization session.");
    const data = snapshot.data();
    const timestamp = data?.createdAt?.toMillis?.();
    if (typeof data?.uid !== "string" || !data.uid ||
        !Number.isSafeInteger(timestamp) || timestamp > now ||
        now - timestamp >= STATE_TTL_MS) {
      throw new Error("Invalid or expired authorization session.");
    }
    tx.delete(ref);
    return data.uid;
  });
}

// The registered callback is operator configuration, never a request header.
// HTTP is allowed only for a local Firebase emulator.
function configuredRedirect(value, emulator = false) {
  if (typeof value !== "string" || !value || value.trim() !== value)
    throw new Error("Missing registered OAuth callback configuration.");
  let url;
  try { url = new URL(value); } catch { throw new Error("Invalid OAuth callback configuration."); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash ||
      !url.pathname.endsWith("/oauth/callback") ||
      !(url.protocol === "https:" || (emulator && local && url.protocol === "http:")) ||
      url.href !== value)
    throw new Error("Invalid OAuth callback configuration.");
  return url.href;
}

function configuredOrigins(value, emulator = false) {
  if (typeof value !== "string" || !value.trim()) return [];
  return [...new Set(value.split(",").map(entry => {
    const origin = entry.trim();
    let url;
    try { url = new URL(origin); } catch { throw new Error("Invalid app origin configuration."); }
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (origin !== url.origin || !(url.protocol === "https:" ||
        (emulator && local && url.protocol === "http:")))
      throw new Error("Invalid app origin configuration.");
    return origin;
  }))];
}

// A provider event identifier is a single opaque path segment. Reject
// delimiters, encoded traversal and dot segments before building a request.
function calendarEventPath(eventId) {
  if (typeof eventId !== "string" || !/^[A-Za-z0-9_-]{1,1024}$/.test(eventId))
    throw new Error("Invalid calendar event id.");
  return "/calendars/primary/events/" + eventId;
}

module.exports = { escapeHtml, validState, validCode, consumeState, configuredRedirect, configuredOrigins, calendarEventPath };
