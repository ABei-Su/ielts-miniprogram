const { test } = require("node:test"),
  assert = require("node:assert/strict");
const d = require("../miniprogram/core/domain"),
  v = require("../miniprogram/core/vocabulary"),
  h = require("../miniprogram/core/history");
const word = { id: "w_test", word: "library", meaning: "图书馆" };
test("word events are idempotent, retain past dates and schedule wrong spellings", () => {
  let s = v.review(
    d.emptyState(),
    word,
    { id: "event1", kind: "quiz", answer: "libary", seconds: 3 },
    1000,
  );
  assert.equal(s.wordEvents[0].quality, 1);
  assert.equal(s.wordEvents[0].correct, false);
  s = v.review(
    s,
    word,
    { id: "event1", kind: "quiz", answer: "library", seconds: 3 },
    2000,
  );
  assert.equal(s.wordEvents.length, 1);
  s = v.review(
    s,
    word,
    { id: "event2", kind: "quiz", answer: " Library ", seconds: 4 },
    86401000,
  );
  assert.equal(s.wordEvents.length, 2);
  assert.equal(s.wordEvents[0].correct, true);
  assert.equal(d.statistics(s).days, 2);
  assert.equal(
    h.filter(s.wordEvents, { start: "1970-01-02", end: "1970-01-02" }).length,
    1,
  );
});
test("editing preserves review history, duplicate names rejected, deleting keeps event snapshot", () => {
  let s = v.review(
    d.emptyState(),
    word,
    { id: "event3", kind: "recall", quality: 5, seconds: 0 },
    1000,
  );
  s = v.edit(s, word.id, { meaning: "公共图书馆", example: "A library." });
  assert.equal(s.words[0].review.repetitions, 1);
  assert.equal(s.words[0].meaning, "公共图书馆");
  s.words.push({ id: "other", word: "book", meaning: "书" });
  assert.throws(() => v.edit(s, word.id, { word: "book" }));
  s = v.remove(s, word.id);
  assert.equal(s.words.length, 1);
  assert.equal(s.wordEvents[0].word, "library");
});
test("history uses China calendar bounds and preserves original order", () => {
  const a = [
    {
      id: 1,
      kind: "reading",
      createdAt: Date.UTC(2026, 9, 15, 16),
      rows: [{ correct: false }],
    },
    { id: 2, kind: "writing", createdAt: Date.UTC(2026, 9, 15, 15), rows: [] },
  ];
  assert.deepEqual(
    h
      .filter(a, { start: "2026-10-16", end: "2026-10-16", onlyWrong: true })
      .map((x) => x.id),
    [1],
  );
  assert.equal(h.filter(a, { kind: "writing" }).length, 1);
  assert.equal(a[0].id, 1);
});
