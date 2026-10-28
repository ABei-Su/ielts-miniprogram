const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { createService } = require("../cloudfunctions/study/service"),
  d = require("../miniprogram/core/domain");
function fixture(evaluate = async () => ({ PronAccuracy: 81, Words: [] })) {
  const data = new Map();
  let queue = Promise.resolve(),
    calls = 0;
  const db = {
    get: async (c, id) => data.get(c + id) || null,
    set: async (c, id, v) => data.set(c + id, d.clone(v)),
    transaction(fn) {
      const r = queue.then(() => fn(db));
      queue = r.catch(() => {});
      return r;
    },
  };
  return {
    handle: createService({
      db,
      configured: () => true,
      evaluate: async (x) => {
        calls++;
        return evaluate(x);
      },
      now: () => 1700000000000,
    }),
    calls: () => calls,
  };
}
const audio = {
  action: "speech",
  requestId: "speech1",
  word: "academic",
  audio: "A".repeat(1000),
  duration: 1000,
};
test("cloud readiness checks collections without sending speech or changing records", async () => {
  const f = fixture();
  const status = await f.handle({ action: "health" }, "owner");
  assert.equal(status.databaseReady, true);
  assert.equal(status.speechConfigured, true);
  assert.equal(f.calls(), 0);
  const unavailable = createService({
    db: {
      get: async () => {
        throw Error("missing collection");
      },
    },
    configured: () => false,
    evaluate: async () => {
      throw Error("must not call");
    },
  });
  const bad = await unavailable({ action: "health" }, "owner");
  assert.equal(bad.databaseReady, false);
  assert.equal(bad.speechConfigured, false);
  assert.equal(bad.collections.length, 3);
  await assert.rejects(unavailable({ action: "health" }, ""));
});
test("cloud snapshots enforce ownership, CAS and idempotency", async () => {
  const { handle } = fixture(),
    event = {
      action: "sync",
      requestId: "s1",
      snapshot: d.emptyState(),
      baseVersion: 0,
    };
  assert.equal((await handle(event, "a")).version, 1);
  assert.equal((await handle(event, "a")).version, 1);
  assert.equal(
    (
      await handle(
        {
          ...event,
          snapshot: Object.fromEntries(
            Object.entries(event.snapshot).reverse(),
          ),
        },
        "a",
      )
    ).version,
    1,
  );
  assert.equal(
    (await handle({ ...event, requestId: "s2" }, "a")).status,
    "conflict",
  );
  assert.equal((await handle(event, "b")).version, 1);
  await assert.rejects(handle(event, ""));
  const pulled = await handle({ action: "pull" }, "a");
  assert.equal(pulled.version, 1);
  assert.deepEqual(pulled.snapshot, event.snapshot);
  assert.equal((await handle({ action: "pull" }, "unknown")).snapshot, null);
  const changed = d.clone(event);
  changed.snapshot.settings.dailyGoal = 20;
  await assert.rejects(handle(changed, "a"), /内容不一致/);
});
test("concurrent duplicate speech evaluates once and permits owner-only lookup", async () => {
  let finish;
  const f = fixture(
    () =>
      new Promise((r) => {
        finish = r;
      }),
  );
  const first = f.handle(audio, "a");
  await new Promise((r) => setImmediate(r));
  assert.equal((await f.handle(audio, "a")).status, "pending");
  finish({ PronAccuracy: 82, Words: [] });
  assert.equal((await first).status, "done");
  assert.equal(f.calls(), 1);
  assert.equal((await f.handle(audio, "a")).result.accuracy, 82);
  await assert.rejects(
    f.handle({ action: "speechStatus", requestId: "speech1" }, "b"),
  );
});
test("speech failures are cached and quota rejects attempt 31", async () => {
  const bad = fixture(async () => {
    throw Error("timeout");
  });
  assert.equal((await bad.handle(audio, "a")).status, "failed");
  await bad.handle(audio, "a");
  assert.equal(bad.calls(), 1);
  const f = fixture();
  for (let i = 0; i < 30; i++)
    await f.handle({ ...audio, requestId: "id" + i }, "a");
  await assert.rejects(f.handle({ ...audio, requestId: "id30" }, "a"), /30/);
  assert.equal(f.calls(), 30);
  await assert.rejects(f.handle({ ...audio, word: "bad text" }, "a"));
});
