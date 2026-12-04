const { test } = require("node:test");
const assert = require("node:assert/strict");
const { escapeHtml, validCode, validState, consumeState } = require("../oauth-security");

const state = "a".repeat(32);
const now = 1760000000000;
function fakeDb(data) {
  let exists = data !== undefined, transactions = 0, deletes = 0;
  let queue = Promise.resolve();
  const ref = {};
  return {
    collection(name) {
      assert.equal(name, "calendarAuthStates");
      return { doc(id) { assert.equal(id, state); return ref; } };
    },
    runTransaction(callback) {
      transactions++;
      const run = queue.then(async () => {
        let deleted = false;
        const result = await callback({
          get: async r => { assert.equal(r, ref); return { exists, data: () => data }; },
          delete: r => { assert.equal(r, ref); deleted = true; }
        });
        if (deleted) { exists = false; deletes++; }
        return result;
      });
      queue = run.catch(() => {});
      return run;
    },
    counts: () => ({ transactions, deletes })
  };
}

test("callback escapes HTML special characters", () => {
  assert.equal(escapeHtml('<img src=x onerror="x"> & \'x\''), '&lt;img src=x onerror=&quot;x&quot;&gt; &amp; &#39;x&#39;');
});
test("rejects malformed or repeated query parameters", () => {
  for (const x of [undefined, [], [state], {}, state + "/", "A".repeat(32)]) assert.equal(validState(x), false);
  assert.equal(validState(state), true);
  for (const x of [undefined, "", ["code"], {}, "a".repeat(4097)]) assert.equal(validCode(x), false);
  assert.equal(validCode("example-code"), true);
});
test("consumes a valid state exactly once, including concurrent attempts", async () => {
  const db = fakeDb({ uid: "example-uid", createdAt: { toMillis: () => now - 1000 } });
  const results = await Promise.allSettled([consumeState(db, "calendarAuthStates", state, now), consumeState(db, "calendarAuthStates", state, now)]);
  assert.equal(results.filter(x => x.status === "fulfilled").length, 1);
  assert.equal(results.find(x => x.status === "fulfilled").value, "example-uid");
  assert.equal(db.counts().deletes, 1);
});
test("rejects missing, expired, future or malformed records without consuming them", async () => {
  for (const data of [undefined, {}, {uid:"u"}, {uid:"u",createdAt:{toMillis:()=>now+1}},
    {uid:"u",createdAt:{toMillis:()=>now-600000}}, {uid:"",createdAt:{toMillis:()=>now}}]) {
    const db = fakeDb(data);
    await assert.rejects(consumeState(db,"calendarAuthStates",state,now));
    assert.equal(db.counts().deletes,0);
  }
});
test("rejects invalid state before touching the database", async () => {
  const db = fakeDb();
  await assert.rejects(consumeState(db,"calendarAuthStates","../bad",now));
  assert.equal(db.counts().transactions,0);
});

test("uses only the explicitly registered callback, with HTTP limited to local emulator", () => {
  const { configuredRedirect } = require("../oauth-security");
  const registered = "https://example.invalid/api/oauth/callback";
  assert.equal(configuredRedirect(registered), registered);
  const local = "http://localhost:5001/example/us-central1/api/oauth/callback";
  assert.equal(configuredRedirect(local, true), local);
  for (const bad of [undefined, "", local, "https://user@example.invalid/oauth/callback",
    registered + "?query=x", registered + "#x", "https://example.invalid/other",
    "https://example.invalid/oauth/callback/"]) assert.throws(() => configuredRedirect(bad));
  assert.throws(() => configuredRedirect("http://example.invalid/oauth/callback", true));
});
test("accepts exact HTTPS origins only, with explicit local emulator exception", () => {
  const { configuredOrigins } = require("../oauth-security");
  assert.deepEqual(configuredOrigins("https://example.invalid, https://other.invalid,https://example.invalid"),
    ["https://example.invalid","https://other.invalid"]);
  assert.deepEqual(configuredOrigins(undefined), []);
  assert.deepEqual(configuredOrigins("http://localhost:5173", true), ["http://localhost:5173"]);
  for (const bad of ["*", "null", "https://example.invalid/path", "https://example.invalid/",
    "https://user@example.invalid", "http://localhost:5173", "https://example.invalid?x=1"])
    assert.throws(() => configuredOrigins(bad));
});

test("event identifiers cannot escape the expected calendar resource path", () => {
  const { calendarEventPath } = require("../oauth-security");
  assert.equal(calendarEventPath("abc123_20261204T090000Z"), "/calendars/primary/events/abc123_20261204T090000Z");
  for (const id of [null, "", ".", "..", "../calendarList", "abc/def", "abc?x=y", "abc#x", "%2e%2e", "x".repeat(1025)])
    assert.throws(() => calendarEventPath(id));
});
