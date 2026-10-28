const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { createStore, KEY } = require("../miniprogram/core/store");
const { emptyState } = require("../miniprogram/core/domain");
test("failed storage write does not advance memory or revision", () => {
  let fail = false;
  const db = {};
  const s = createStore({
    get: (k) => db[k],
    set: (k, v) => {
      if (fail) throw Error("full");
      db[k] = v;
    },
  });
  s.update((x) => {
    x.settings.fontSize = 20;
    return x;
  });
  fail = true;
  assert.throws(() =>
    s.update((x) => {
      x.settings.fontSize = 22;
      return x;
    }),
  );
  assert.equal(s.read().settings.fontSize, 20);
  assert.equal(s.read().revision, 1);
});
test("corrupt cache stays untouched and valid import makes a recovery copy", () => {
  const db = { [KEY]: "broken" };
  const s = createStore({ get: (k) => db[k], set: (k, v) => (db[k] = v) });
  assert.throws(() => s.read());
  assert.equal(db[KEY], "broken");
  s.replace(emptyState());
  assert.equal(s.recovery(), "broken");
});
