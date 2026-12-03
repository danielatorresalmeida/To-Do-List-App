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

module.exports = { escapeHtml, validState, validCode, consumeState };
