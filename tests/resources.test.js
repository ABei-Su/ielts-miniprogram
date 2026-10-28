const { test } = require("node:test"),
  assert = require("node:assert/strict");
test("all 100 built-in words carry sourced American IPA", () => {
  const words = require("../miniprogram/data/words");
  assert.equal(words.length, 100);
  for (const w of words) {
    assert(w.phonetic && w.phonetic.startsWith("/"), w.word);
    assert.equal(w.phoneticLocale, "en-US");
    assert.match(w.phoneticSource, /ipa-dict/);
  }
});
test("official resources have HTTPS sources and distinguish guides from embedded exercises", () => {
  const resources = require("../miniprogram/data/resources");
  assert(resources.length >= 4);
  for (const r of resources) {
    assert.match(r.url, /^https:\/\/ielts.org\//);
    assert(r.summary && r.usage);
    assert.equal(r.type, "reference");
  }
});
