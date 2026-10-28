const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const cloud = createRequire(
  require.resolve("../cloudfunctions/study/package.json"),
);
const sdk = createRequire(cloud.resolve("@cloudbase/node-sdk"));
const db = createRequire(sdk.resolve("@cloudbase/database"));
test("SDK resolves audited dependencies and still exposes database transactions", () => {
  assert.equal(sdk("axios/package.json").version, "0.34.0");
  assert.equal(db("lodash.unset/package.json").version, "4.18.0");
  assert.equal(db("lodash.set/package.json").name, "@ielts/lodash-set-compat");
  assert.deepEqual(cloud("./dependency-versions")(), {
    wxServerSdk: "4.0.2",
    axios: "0.34.0",
    lodashUnset: "4.18.0",
    setAdapter: "@ielts/lodash-set-compat",
    lodash: "4.18.1",
  });
  const wx = cloud("wx-server-sdk");
  wx.init({ env: "local-test-only" });
  assert.equal(typeof wx.database().runTransaction, "function");
  assert.equal(typeof wx.getWXContext, "function");
});
test("replacement set and unset retain normal paths and reject prototype traversal", () => {
  const set = db("lodash.set"),
    unset = db("lodash.unset");
  const obj = {};
  assert.equal(set(obj, "a[0].b", 3), obj);
  assert.equal(obj.a[0].b, 3);
  assert.equal(unset(obj, ["a", "0", "b"]), true);
  assert.equal(obj.a[0].b, undefined);
  for (const path of [
    "__proto__.securityProbe",
    "constructor.prototype.securityProbe",
    ["__proto__", "securityProbe"],
  ]) {
    set({}, path, "polluted");
    assert.equal(Object.prototype.securityProbe, undefined);
  }
  const inherited = { keep: 1 };
  assert.equal(
    unset({ a: Object.create(inherited) }, ["a", "__proto__", "keep"]),
    false,
  );
  assert.equal(inherited.keep, 1);
});
