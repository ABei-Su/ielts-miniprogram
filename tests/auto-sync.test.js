const { test } = require("node:test"),
  assert = require("node:assert/strict");
const d = require("../miniprogram/core/domain"),
  { createStore } = require("../miniprogram/core/store");
const { createSync } = require("../miniprogram/core/auto-sync");
test("database object key order does not change snapshot fingerprint", () => {
  const { fingerprint } = require("../miniprogram/core/auto-sync");
  const a = d.emptyState();
  const b = Object.fromEntries(Object.entries(a).reverse());
  b.settings = Object.fromEntries(Object.entries(a.settings).reverse());
  assert.equal(fingerprint(a), fingerprint(b));
});
function setup() {
  let remote = null,
    version = 0,
    owner = "user1",
    lose = false,
    seq = 0;
  const seen = new Map();
  const transport = async (action, e) => {
    if (action === "identity") return { owner };
    if (action === "pull") return { version, snapshot: remote };
    if (seen.has(e.requestId)) return seen.get(e.requestId);
    if (e.baseVersion !== version)
      return { status: "conflict", version, snapshot: remote };
    remote = d.clone(e.snapshot);
    version++;
    const result = { status: "ok", version };
    seen.set(e.requestId, result);
    if (lose) {
      lose = false;
      throw Error("timeout");
    }
    return result;
  };
  function device() {
    const memory = new Map(),
      storage = {
        get: (k) => memory.get(k),
        set: (k, v) => memory.set(k, d.clone(v)),
      };
    const store = createStore(storage);
    const sync = createSync({
      store,
      storage,
      call: transport,
      id: () => `req${++seq}`,
    });
    return {
      store,
      sync,
      memory,
      restart: () =>
        createSync({
          store,
          storage,
          call: transport,
          id: () => `req${++seq}`,
        }),
    };
  }
  return {
    device,
    loss: () => (lose = true),
    switchOwner: () => (owner = "user2"),
    version: () => version,
  };
}
test("two clients upload, pull and preserve settings without empty-device overwrite", async () => {
  const f = setup(),
    a = f.device(),
    b = f.device();
  a.store.update((s) => {
    s.settings.dailyGoal = 20;
    return s;
  });
  await a.sync.run();
  await b.sync.run();
  assert.equal(b.store.read().settings.dailyGoal, 20);
  assert.equal(f.version(), 1);
  await b.sync.run();
  assert.equal(f.version(), 1);
  b.store.update((s) => {
    s.settings.fontSize = 22;
    return s;
  });
  await b.sync.run();
  await a.sync.run();
  assert.equal(a.store.read().settings.fontSize, 22);
});
test("parallel edits stop at conflict, explicit remote choice backs up local", async () => {
  const f = setup(),
    a = f.device(),
    b = f.device();
  await a.sync.run();
  await b.sync.run();
  a.store.update((s) => {
    s.settings.dailyGoal = 20;
    return s;
  });
  b.store.update((s) => {
    s.settings.dailyGoal = 30;
    return s;
  });
  await a.sync.run();
  assert.equal((await b.sync.run()).status, "conflict");
  assert.equal(b.store.read().settings.dailyGoal, 30);
  await b.sync.resolve("cloud");
  assert.equal(b.store.read().settings.dailyGoal, 20);
  assert(b.memory.get("ielts-sync-conflict-backup"));
});
test("lost acknowledgement replays same request after restart, no duplicate version", async () => {
  const f = setup(),
    a = f.device();
  a.store.update((s) => {
    s.settings.fontSize = 20;
    return s;
  });
  f.loss();
  await assert.rejects(a.sync.run());
  assert.equal(f.version(), 1);
  assert(a.memory.get("ielts-auto-sync-v2").pending);
  await a.restart().run();
  assert.equal(f.version(), 1);
  assert.equal(a.memory.get("ielts-auto-sync-v2").pending, null);
});
test("account switch stops before upload and active editor defers pulls", async () => {
  const f = setup(),
    a = f.device(),
    b = f.device();
  await a.sync.run();
  await b.sync.run();
  a.store.update((s) => {
    s.settings.fontSize = 22;
    return s;
  });
  await a.sync.run();
  assert.equal((await b.sync.run({ allowPull: false })).status, "deferred");
  assert.equal(b.store.read().settings.fontSize, 18);
  f.switchOwner();
  await assert.rejects(b.sync.run(), /账号/);
});
test("clear or restore after sync is a local change, not remote resurrection", async () => {
  const f = setup(),
    a = f.device();
  a.store.update((s) => {
    s.settings.dailyGoal = 30;
    return s;
  });
  await a.sync.run();
  a.store.replace(d.emptyState());
  await a.sync.run();
  const b = f.device();
  await b.sync.run();
  assert.equal(b.store.read().settings.dailyGoal, 10);
});
