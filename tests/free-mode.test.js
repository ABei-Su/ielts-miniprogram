const { test } = require("node:test"),
  assert = require("node:assert/strict");
const d = require("../miniprogram/core/domain");
test("free mode blocks cloud calls even if runtime cloudReady is stale", async () => {
  global.getApp = () => ({ globalData: { cloudReady: true } });
  global.wx = {
    cloud: {
      callFunction() {
        throw Error("must not reach cloud");
      },
    },
  };
  const c = require("../miniprogram/services/cloud");
  const config = require("../miniprogram/config");
  const enabled = config.networkServicesEnabled;
  config.networkServicesEnabled = false;
  try {
    assert.equal(c.ready(), false);
    await assert.rejects(c.call("speech", {}), /本地/);
  } finally {
    config.networkServicesEnabled = enabled;
  }
});
test("configured synchronization does not enable speech requests", async () => {
  const config = require("../miniprogram/config");
  const original = { ...config };
  config.networkServicesEnabled = true;
  config.speechEnabled = false;
  global.getApp = () => ({ globalData: { cloudReady: true } });
  global.wx = {
    cloud: {
      callFunction() {
        throw Error("must not call speech");
      },
    },
  };
  try {
    const c = require("../miniprogram/services/cloud");
    assert.equal(c.ready(), true);
    await assert.rejects(c.call("speech", {}), /真实评测未启用/);
    await assert.rejects(c.call("speechStatus", {}), /真实评测未启用/);
  } finally {
    Object.assign(config, original);
  }
});
test("personal pronunciation notes deduplicate recordings and preserve real scores", () => {
  const word = { id: "w_academic", word: "academic", meaning: "学术的" };
  let s = d.recordPractice(d.emptyState(), word, "take1", "again", 1000);
  assert.equal(s.words[0].practice.count, 1);
  assert.equal(d.statistics(s).days, 1);
  assert.equal(s.speech.length, 0);
  s = d.recordPractice(s, word, "take1", "again", 2000);
  assert.equal(s.words[0].practice.count, 1);
  s = d.recordPractice(s, word, "take2", "clear", 3000);
  assert.equal(s.words[0].practice.count, 2);
  assert.equal(s.words[0].practice.selfRating, "clear");
  assert.throws(() => d.recordPractice(s, word, "take3", "90", 4000));
  s.words[0].practice.count = -1;
  assert.throws(() => d.validateState(s));
});
