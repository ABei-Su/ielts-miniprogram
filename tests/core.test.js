const { test } = require("node:test");
const assert = require("node:assert/strict");
const c = require("../miniprogram/core/domain");
test("grading normalizes width/case/space but respects word limit and exact multi-set", () => {
  const q = [
    { id: "a", type: "blank", answers: ["solar panels"], maxWords: 2 },
    { id: "b", type: "multi", answers: ["A", "C"] },
    { id: "c", type: "tfng", answers: ["NOT GIVEN"] },
  ];
  assert.equal(
    c.grade(q, { a: " ＳＯＬＡＲ   PANELS ", b: ["C", "A"], c: "not given" })
      .correct,
    3,
  );
  assert.equal(
    c.grade(q, { a: "the solar panels", b: ["A", "A", "C"], c: "" }).correct,
    0,
  );
  assert.throws(() =>
    c.grade([{ id: "d", type: "unknown", answers: ["x"] }], {}),
  );
});
test("SM2 first success 1 day then 6; failure resets repetitions and respects floor", () => {
  const day = 86400000,
    now = 100000;
  let r = c.schedule(null, 5, now);
  assert.equal(r.dueAt, now + day);
  r = c.schedule(r, 5, now);
  assert.equal(r.interval, 6);
  for (let i = 0; i < 20; i++) r = c.schedule(r, 0, now);
  assert.equal(r.repetitions, 0);
  assert.equal(r.interval, 1);
  assert.equal(r.ease, 1.3);
  assert.throws(() => c.schedule(null, 9, now));
});
test("submission is immutable/idempotent and wrong questions deduplicate", () => {
  let s = c.emptyState();
  const lesson = {
    id: "x",
    version: 1,
    title: "X",
    kind: "reading",
    questions: [
      {
        id: "q",
        type: "single",
        answers: ["A"],
        prompt: "Q",
        options: ["A", "B"],
        explanation: "E",
      },
    ],
  };
  s = c.submit(s, lesson, { id: "a", answers: { q: "B" }, seconds: 20 }, 1000);
  s = c.submit(s, lesson, { id: "a", answers: { q: "B" }, seconds: 20 }, 2000);
  assert.equal(s.attempts.length, 1);
  assert.equal(s.wrong.length, 1);
  s = c.submit(s, lesson, { id: "b", answers: { q: "B" }, seconds: 10 }, 3000);
  assert.equal(s.wrong.length, 1);
  assert.equal(s.wrong[0].count, 2);
  assert.equal(c.statistics(s).seconds, 30);
});
test("backup rejects wrong version and malformed arrays without mutating source", () => {
  let s = c.emptyState();
  assert.deepEqual(c.validateState(s), s);
  assert.throws(() => c.validateState({ ...s, schemaVersion: 5 }));
  assert.throws(() => c.validateState({ ...s, attempts: [{ id: "bad" }] }));
  assert.throws(() => c.validateState({ ...s, drafts: [] }));
});
test("speech state rejects illegal transitions and terminal replay", () => {
  assert.equal(c.transition("idle", "START"), "requesting");
  assert.equal(c.transition("requesting", "GRANTED"), "recording");
  assert.throws(() => c.transition("idle", "SUBMIT"));
  assert.equal(c.transition("evaluating", "SUCCESS"), "done");
  assert.throws(() => c.transition("done", "SUCCESS"));
});
test("speech adapter preserves mismatches; missing score cannot become fake zero", () => {
  const r = c.speechResult({
    PronAccuracy: -1,
    Words: [{ Word: "test", PhoneInfos: [{ Phone: "t", PronAccuracy: 45 }] }],
    RequestId: "r",
  });
  assert.equal(r.accuracy, -1);
  assert.equal(r.phones[0].accuracy, 45);
  assert.throws(() => c.speechResult({}));
});
test("sync version policy prevents overwrites, repeats are idempotent", () => {
  const old = { version: 3, requestId: "abc", snapshot: c.emptyState() };
  assert.equal(c.syncDecision(old, 2, "new"), "conflict");
  assert.equal(c.syncDecision(old, 2, "abc"), "replay");
  assert.equal(c.syncDecision(old, 3, "new"), "write");
});
