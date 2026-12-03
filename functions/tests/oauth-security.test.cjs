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
