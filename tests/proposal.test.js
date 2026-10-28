const { test } = require("node:test"),
  assert = require("node:assert/strict");
const schema = require("../miniprogram/core/content-schema");
const d = require("../miniprogram/core/domain");
const sample = {
  id: "custom_read",
  version: 1,
  kind: "reading",
  title: "Example",
  source: "原创",
  license: "本人原创，允许使用",
  passage: "A library opens on Monday.",
  questions: [
    {
      id: "q1",
      type: "blank",
      prompt: "The library opens on ____.",
      answers: ["Monday"],
      maxWords: 1,
      explanation: "原文第一句",
    },
  ],
};
test("import validates entire bank, rejects collisions and unsafe audio", () => {
  assert.equal(
    schema.validateBank({ format: "ielts-content-v1", lessons: [sample] })
      .length,
    1,
  );
  assert.throws(() =>
    schema.validateBank({
      format: "ielts-content-v1",
      lessons: [sample, sample],
    }),
  );
  assert.throws(() =>
    schema.validateBank({
      format: "ielts-content-v1",
      lessons: [{ ...sample, source: "" }],
    }),
  );
  assert.throws(() =>
    schema.validateBank({
      format: "ielts-content-v1",
      lessons: [
        {
          ...sample,
          kind: "listening",
          audio: "https://unknown/audio.mp3",
          transcript: "abc",
        },
      ],
    }),
  );
});
test("import is atomic, survives backup and preserves submitted material", () => {
  let s = d.importLessons(d.emptyState(), [sample], []);
  assert.equal(s.customLessons.length, 1);
  assert.throws(() => d.importLessons(s, [sample], []));
  assert.equal(s.customLessons.length, 1);
  s = d.submit(
    s,
    sample,
    { id: "try1", answers: { q1: "Monday" }, text: "", seconds: 1 },
    1000,
  );
  assert.equal(s.attempts[0].lessonSnapshot.passage, sample.passage);
  assert.equal(
    d.validateState(JSON.parse(JSON.stringify(s))).customLessons.length,
    1,
  );
});
test("fill-in supports explicit case/space sensitivity", () => {
  const q = {
    id: "q",
    type: "blank",
    answers: ["New York"],
    caseSensitive: true,
    collapseSpaces: false,
  };
  assert.equal(d.grade([q], { q: "new york" }).correct, 0);
  assert.equal(d.grade([q], { q: "New  York" }).correct, 0);
  assert.equal(d.grade([q], { q: "New York" }).correct, 1);
});
