const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const memory = new Map(),
  navigation = [];
let definition;
const audio = () => ({
  onError() {},
  onCanplay() {},
  onPlay() {},
  onPause() {},
  onEnded() {},
  onTimeUpdate() {},
  play() {},
  pause() {},
  stop() {},
  destroy() {},
  seek() {},
});

test("library filters question types and Chinese search terms", () => {
  const p = page("library");
  p.onShow();
  p.type({ detail: { value: 3 } });
  assert(p.data.items.length > 0);
  assert(p.data.items.every((l) => l.questions.some((q) => q.type === "tfng")));
  p.clear();
  p.search({ detail: { value: "填空" } });
  assert(p.data.items.length > 0);
  assert(
    p.data.items.every((l) => l.questions.some((q) => q.type === "blank")),
  );
});

test("recording is cancelled on hide and a late stop cannot revive the page", async () => {
  const callbacks = {};
  wx.authorize = (o) => o.success();
  wx.getRecorderManager = () => ({
    onStart: (fn) => {
      callbacks.start = fn;
    },
    onStop: (fn) => {
      callbacks.stop = fn;
    },
    onError: (fn) => {
      callbacks.error = fn;
    },
    start() {
      callbacks.start();
    },
    stop() {},
  });
  const p = page("speak");
  p.onLoad({ id: "w_academic" });
  await p.start();
  assert.equal(p.data.state, "recording");
  p.onHide();
  assert.equal(p.data.state, "idle");
  callbacks.stop({ duration: 1000, tempFilePath: "temporary.mp3" });
  assert.equal(p.data.path, "");
  assert.equal(p.data.result, null);
  await p.start();
  callbacks.stop({ duration: 1000, tempFilePath: "second.mp3" });
  p.selfReview({ currentTarget: { dataset: { rating: "again" } } });
  assert.equal(p.data.selfSaved, true);
  assert.equal(p.data.practice.count, 1);
  p.selfReview({ currentTarget: { dataset: { rating: "again" } } });
  assert.equal(p.data.practice.count, 1);
  const review = page("review");
  review.onShow();
  assert.equal(review.data.localWeak.length, 1);
  p.onUnload();
});
global.wx = {
  getStorageSync: (k) => memory.get(k),
  setStorageSync: (k, v) => memory.set(k, v),
  createInnerAudioContext: audio,
  showToast() {},
  showModal: (o) => o.success({ confirm: true }),
  navigateTo: (o) => navigation.push(o.url),
  switchTab: (o) => navigation.push(o.url),
};
global.getApp = () => ({ globalData: { cloudReady: false } });
global.Page = (x) => {
  definition = x;
};
function page(name) {
  const p = path.resolve(
    __dirname,
    "../miniprogram/pages/" + name + "/index.js",
  );
  delete require.cache[p];
  require(p);
  return {
    ...definition,
    data: JSON.parse(JSON.stringify(definition.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    },
  };
}
test("reading saves draft, resumes, grades, archives once, and appears in history", async () => {
  let p = page("exercise");
  p.onLoad({ id: "r_roof" });
  // Obtain the actual first reading id from the source library.
  const lesson = require("../miniprogram/data/lessons.json").find(
    (l) => l.kind === "reading",
  );
  p = page("exercise");
  p.onLoad({ id: lesson.id });
  assert.equal(p.data.error, "");
  const q = lesson.questions[0];
  p.draft.answers[q.id] = q.type === "multi" ? q.answers : q.answers[0];
  assert(p.save());
  p.onUnload();
  const next = page("exercise");
  next.onLoad({ id: lesson.id });
  assert.deepEqual(
    next.draft.answers[q.id],
    q.type === "multi" ? q.answers : q.answers[0],
  );
  await next.submit();
  assert.equal(next.data.result.correct, 1);
  await next.submit();
  next.onUnload();
  const history = page("history");
  history.onShow();
  assert.equal(history.data.items.length, 1);
  const review = page("review");
  review.onShow();
  assert.equal(review.data.wrong.length, lesson.questions.length - 1);
});
test("writing self-check and word count survive resume; saved vocabulary gets next review date", async () => {
  const p = page("exercise");
  p.onLoad({ id: "w_online" });
  p.write({ detail: { value: "Learning online helps students." } });
  p.check({ detail: { value: ["回应题目要求"] } });
  p.onHide();
  p.onUnload();
  const resumed = page("exercise");
  resumed.onLoad({ id: "w_online" });
  assert.equal(resumed.data.wordCount, 4);
  assert.equal(resumed.data.checked.length, 1);
  await resumed.submit();
  assert.equal(resumed.data.result.kind, "writing");
  resumed.onUnload();
  const vocab = page("vocab");
  vocab.onLoad({});
  vocab.onShow();
  assert.equal(vocab.data.items.length, 100);
  vocab.open({ currentTarget: { dataset: { id: vocab.data.items[0].id } } });
  vocab.rate({ currentTarget: { dataset: { q: 5 } } });
  vocab.mode({ currentTarget: { dataset: { id: "saved" } } });
  assert.equal(vocab.data.items.length, 1);
  assert(vocab.data.items[0].review.dueAt > Date.now());
  vocab.onUnload();
});

test("proposal additions persist reading position, writing notes and versions without double time", async () => {
  const p = page("exercise");
  p.onLoad({ id: "r_garden" });
  p.readingScroll({ detail: { scrollTop: 140 } });
  p.viewMode({ currentTarget: { dataset: { mode: "questions" } } });
  p.onUnload();
  const resumed = page("exercise");
  resumed.onLoad({ id: "r_garden" });
  assert.equal(resumed.data.scrollTop, 140);
  assert.equal(resumed.data.viewMode, "questions");
  resumed.onUnload();
  const w = page("exercise");
  w.onLoad({ id: "w_online" });
  w.write({ detail: { value: "A revised text." } });
  w.note({ detail: { value: "补充论据" } });
  w.draft.seconds = 42;
  await w.saveVersion();
  w.onUnload();
  const store = require("../miniprogram/core/store").store();
  const state = store.read();
  const version = state.attempts.find((a) => a.note === "补充论据");
  assert.equal(version.seconds, 0);
  assert.equal(state.drafts.w_online.seconds, 42);
  assert.equal(state.drafts.w_online.note, "补充论据");
});
test("material preview imports into catalog and invalid replacement leaves it intact", async () => {
  const p = page("materials");
  p.onShow();
  p.sample();
  p.previewBank();
  assert.equal(p.data.preview.length, 1);
  await p.importBank();
  assert.equal(p.data.imported.length, 1);
  const library = page("library");
  library.onShow();
  assert(library.data.items.some((x) => x.id === "my_reading_01"));
  p.bankInput({ detail: { value: "{}" } });
  p.previewBank();
  assert.equal(p.data.preview.length, 0);
  assert(p.data.error);
  assert.equal(
    require("../miniprogram/core/store").store().read().customLessons.length,
    1,
  );
});
test("spelling test records one event and batch review advances", () => {
  const p = page("vocab");
  p.onLoad({});
  p.onShow();
  const ids = p.data.items.slice(1, 3).map((w) => w.id);
  ids.forEach((id) => p.pick({ currentTarget: { dataset: { id } } }));
  p.batch();
  assert.equal(p.data.queueLeft, 1);
  p.quiz();
  p.quizInput({ detail: { value: p.data.active.word } });
  p.checkQuiz();
  assert.equal(p.data.quizResult.correct, true);
  p.checkQuiz();
  p.advance();
  assert.equal(p.data.active.id, ids[1]);
  p.onUnload();
});
