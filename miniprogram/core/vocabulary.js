const d = require("./domain");
function review(state, word, event, now) {
  const s = d.clone(state);
  s.wordEvents = s.wordEvents || [];
  if (s.wordEvents.some((e) => e.id === event.id)) return s;
  let target = s.words.find(
    (w) => d.normalize(w.word) === d.normalize(word.word),
  );
  if (!target) {
    target = { ...d.clone(word), createdAt: now };
    s.words.push(target);
  }
  const correct =
    event.kind === "quiz"
      ? d.normalize(event.answer) === d.normalize(target.word)
      : undefined;
  const quality = event.kind === "quiz" ? (correct ? 5 : 1) : event.quality;
  target.review = d.schedule(target.review, quality, now);
  s.wordEvents.unshift({
    id: event.id,
    wordId: target.id,
    word: target.word,
    kind: event.kind,
    quality,
    createdAt: now,
    seconds: event.seconds || 0,
    interval: target.review.interval,
    ...(event.kind === "quiz"
      ? { answer: String(event.answer).slice(0, 100), correct }
      : {}),
  });
  return d.validateState(s);
}
function edit(state, id, patch) {
  const s = d.clone(state),
    w = s.words.find((w) => w.id === id);
  if (!w) throw Error("请先收藏这个词");
  for (const field of ["word", "meaning", "example", "phonetic", "source"])
    if (patch[field] !== undefined) w[field] = String(patch[field]).trim();
  if (
    s.words.some(
      (x) => x.id !== id && d.normalize(x.word) === d.normalize(w.word),
    )
  )
    throw Error("生词本已有同名单词");
  return d.validateState(s);
}
function remove(state, id) {
  const s = d.clone(state);
  s.words = s.words.filter((w) => w.id !== id);
  return d.validateState(s);
}
module.exports = { review, edit, remove };
