const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  d = require("../miniprogram/core/domain");
test("imports reject forged statistics and invalid review dates", () => {
  const s = d.submit(
    d.emptyState(),
    { id: "a", version: 1, title: "x", kind: "reading", questions: [] },
    { id: "try", answers: {}, seconds: 0 },
    1000,
  );
  s.attempts[0].total = 100;
  assert.throws(() => d.validateState(s));
  const r = d.emptyState();
  r.words = [
    {
      id: "w",
      word: "word",
      meaning: "词",
      review: { dueAt: 100, ease: 2.5, interval: 1, repetitions: 1 },
    },
  ];
  assert.throws(() => d.validateState(r));
  r.words[0].review.lastAt = 100;
  r.words[0].review.ease = NaN;
  assert.throws(() => d.validateState(r));
});
