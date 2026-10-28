const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
function harness(enabled = true, failing = false) {
  let calls = 0,
    listener,
    removed = 0,
    lastOptions;
  const timers = new Map();
  let id = 0;
  const context = {
    module: { exports: {} },
    require(name) {
      if (name === "./cloud")
        return {
          ready: () => enabled,
          state: () => ({ status: "idle" }),
          sync: async (options) => {
            calls++;
            lastOptions = options;
            if (failing) throw Error("offline");
          },
        };
      if (name === "../config") return { autoSyncEnabled: true };
      return {
        store: () => ({
          subscribe: (fn) => {
            listener = fn;
            return () => {
              removed++;
            };
          },
        }),
      };
    },
    wx: { onNetworkStatusChange() {}, offNetworkStatusChange() {} },
    getCurrentPages: () => [{ data: {}, draft: {}, readOnly: false }],
    setTimeout(fn, ms) {
      timers.set(++id, { fn, ms });
      return id;
    },
    clearTimeout(n) {
      timers.delete(n);
    },
    setInterval() {
      return 999;
    },
    clearInterval() {},
  };
  vm.runInNewContext(
    fs.readFileSync(
      require.resolve("../miniprogram/services/auto-sync"),
      "utf8",
    ),
    context,
  );
  return {
    api: context.module.exports,
    timers,
    calls: () => calls,
    removed: () => removed,
    options: () => lastOptions,
    change: () => listener(),
    async next() {
      const [k, t] = timers.entries().next().value;
      timers.delete(k);
      await t.fn();
      return t.ms;
    },
  };
}
test("automatic sync is disabled without environment and stops timers on hide", async () => {
  const off = harness(false);
  off.api.start();
  assert.equal(off.timers.size, 0);
  const h = harness();
  h.api.start();
  await h.next();
  assert.equal(h.calls(), 1);
  assert.equal(h.options().allowPull, false);
  h.change();
  h.change();
  assert.equal(h.timers.size, 1);
  h.api.stop();
  assert.equal(h.timers.size, 0);
  assert.equal(h.removed(), 1);
});
test("automatic sync retries at most three times with bounded backoff", async () => {
  const h = harness(true, true);
  h.api.start();
  const delays = [];
  while (h.timers.size) delays.push(await h.next());
  assert.deepEqual(delays, [1000, 2000, 5000, 15000]);
  assert.equal(h.calls(), 4);
  h.api.stop();
});
