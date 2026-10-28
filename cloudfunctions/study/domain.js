function clone(x) {
  return JSON.parse(JSON.stringify(x));
}
function normalize(x) {
  return String(x || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}
function wordCount(x) {
  return (String(x || "").match(/[a-zA-Z]+(?:['’-][a-zA-Z]+)*/g) || []).length;
}
function grade(questions, answers) {
  const rows = questions.map((q) => {
    if (!["single", "multi", "tfng", "blank"].includes(q.type))
      throw new Error("不支持的题型");
    const a = answers[q.id];
    let ok = false;
    if (q.type === "multi")
      ok =
        Array.isArray(a) &&
        a.length === new Set(a).size &&
        a.length === q.answers.length &&
        q.answers.every((v) => a.includes(v));
    else
      ok =
        !Array.isArray(a) &&
        q.answers.some((v) => answerText(v, q) === answerText(a, q)) &&
        !!normalize(a) &&
        (!q.maxWords || normalize(a).split(" ").length <= q.maxWords);
    return {
      id: q.id,
      prompt: q.prompt || "",
      answer: a || "",
      expected: clone(q.answers),
      correct: ok,
      explanation: q.explanation || "",
    };
  });
  return {
    rows,
    correct: rows.filter((r) => r.correct).length,
    total: rows.length,
  };
}
function answerText(value, q) {
  let s = String(value || "")
    .normalize("NFKC")
    .trim();
  if (q.collapseSpaces !== false) s = s.replace(/\s+/g, " ");
  return q.caseSensitive ? s : s.toLowerCase();
}
function schedule(previous, quality, now) {
  if (
    !Number.isInteger(quality) ||
    quality < 0 ||
    quality > 5 ||
    !Number.isFinite(now)
  )
    throw new Error("无效复习评分");
  const p = previous || { ease: 2.5, repetitions: 0, interval: 0 };
  const interval =
    quality < 3
      ? 1
      : p.repetitions === 0
        ? 1
        : p.repetitions === 1
          ? 6
          : Math.round(p.interval * p.ease);
  return {
    ease: Math.max(
      1.3,
      +(p.ease + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)).toFixed(
        2,
      ),
    ),
    repetitions: quality < 3 ? 0 : p.repetitions + 1,
    interval,
    dueAt: now + interval * 86400000,
    lastAt: now,
  };
}
function emptyState() {
  return {
    schemaVersion: 1,
    revision: 0,
    drafts: {},
    attempts: [],
    words: [],
    wrong: [],
    speech: [],
    materials: [],
    settings: { fontSize: 18, dailyGoal: 10 },
  };
}
function validId(x) {
  return typeof x === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(x);
}
function validateState(s) {
  if (
    !s ||
    s.schemaVersion !== 1 ||
    !Number.isInteger(s.revision) ||
    s.revision < 0
  )
    throw new Error("备份版本不受支持");
  if (unescape(encodeURIComponent(JSON.stringify(s))).length > 650000)
    throw new Error("学习数据过大，请先导出归档");
  if (
    !s.drafts ||
    typeof s.drafts !== "object" ||
    Array.isArray(s.drafts) ||
    !s.settings
  )
    throw new Error("数据结构不正确");
  for (const k of ["attempts", "words", "wrong", "speech", "materials"])
    if (!Array.isArray(s[k]) || s[k].length > 500)
      throw new Error("记录格式或数量不正确");
  if (
    ![16, 18, 20, 22].includes(s.settings.fontSize) ||
    ![5, 10, 20, 30].includes(s.settings.dailyGoal)
  )
    throw new Error("设置无效");
  if (Object.keys(s.drafts).length > 100) throw new Error("草稿数量过多");
  const ids = new Set();
  for (const a of s.attempts) {
    if (
      !validId(a.id) ||
      ids.has(a.id) ||
      !["reading", "listening", "writing"].includes(a.kind) ||
      !Number.isFinite(a.createdAt) ||
      !Number.isFinite(a.seconds) ||
      a.seconds < 0 ||
      !Array.isArray(a.rows) ||
      a.rows.length > 100 ||
      !validId(a.lessonId) ||
      typeof a.title !== "string" ||
      typeof a.text !== "string" ||
      a.text.length > 30000
    )
      throw new Error("练习记录无效");
    ids.add(a.id);
    for (const r of a.rows)
      if (
        typeof r.correct !== "boolean" ||
        !Array.isArray(r.expected) ||
        typeof r.prompt !== "string"
      )
        throw new Error("题目记录无效");
  }
  for (const [k, d] of Object.entries(s.drafts)) {
    if (
      !validId(k) ||
      !d ||
      !validId(d.id) ||
      !d.answers ||
      Array.isArray(d.answers) ||
      typeof d.answers !== "object" ||
      typeof d.text !== "string" ||
      d.text.length > 30000 ||
      !Number.isFinite(d.seconds) ||
      d.seconds < 0 ||
      !Number.isFinite(d.updatedAt) ||
      !Number.isInteger(d.index) ||
      d.index < 0
    )
      throw new Error("草稿无效");
  }
  const ws = new Set();
  for (const w of s.words) {
    if (
      !validId(w.id) ||
      ws.has(w.id) ||
      typeof w.word !== "string" ||
      !/^[a-zA-Z][a-zA-Z '-]{0,69}$/.test(w.word) ||
      typeof w.meaning !== "string" ||
      w.meaning.length > 300
    )
      throw new Error("词条无效");
    ws.add(w.id);
    if (
      w.review &&
      (!Number.isFinite(w.review.dueAt) ||
        w.review.ease < 1.3 ||
        w.review.interval < 1 ||
        !Number.isInteger(w.review.repetitions))
    )
      throw new Error("复习记录无效");
  }
  for (const w of s.wrong)
    if (
      !validId(w.id) ||
      !validId(w.lessonId) ||
      typeof w.prompt !== "string" ||
      !Array.isArray(w.expected) ||
      !Number.isInteger(w.count) ||
      w.count < 1 ||
      typeof w.resolved !== "boolean"
    )
      throw new Error("错题无效");
  for (const r of s.speech)
    if (
      !validId(r.id) ||
      typeof r.word !== "string" ||
      !Number.isFinite(r.accuracy) ||
      r.accuracy < -1 ||
      r.accuracy > 100 ||
      !Array.isArray(r.phones) ||
      !Number.isFinite(r.createdAt)
    )
      throw new Error("跟读记录无效");
  for (const m of s.materials)
    if (
      !validId(m.id) ||
      typeof m.title !== "string" ||
      m.title.length > 100 ||
      typeof m.note !== "string" ||
      m.note.length > 2000 ||
      typeof m.source !== "string" ||
      m.source.length > 500
    )
      throw new Error("教材条目无效");
  if (/"(?:__proto__|prototype|constructor)"\s*:/.test(JSON.stringify(s)))
    throw new Error("不支持的字段");
  for (const a of s.attempts)
    if (
      !Number.isInteger(a.total) ||
      !Number.isInteger(a.correct) ||
      a.total !== a.rows.length ||
      a.correct !== a.rows.filter((r) => r.correct).length ||
      Math.abs(a.createdAt) > 8640000000000000 - 86400000
    )
      throw new Error("练习统计字段无效");
  for (const w of s.words)
    if (
      w.review &&
      (!Number.isFinite(w.review.ease) ||
        !Number.isFinite(w.review.interval) ||
        !Number.isFinite(w.review.lastAt) ||
        Math.abs(w.review.lastAt) > 8640000000000000 - 86400000 ||
        w.review.repetitions < 0)
    )
      throw new Error("复习时间或间隔无效");
  for (const r of s.speech)
    if (Math.abs(r.createdAt) > 8640000000000000 - 86400000)
      throw new Error("跟读日期无效");
  for (const w of s.words)
    if (
      w.practice &&
      (!validId(w.practice.lastSessionId) ||
        !["again", "clear"].includes(w.practice.selfRating) ||
        !Number.isSafeInteger(w.practice.count) ||
        w.practice.count < 1 ||
        !Number.isFinite(w.practice.lastAt) ||
        Math.abs(w.practice.lastAt) > 8640000000000000 - 86400000)
    )
      throw Error("跟读自查记录无效");
  if (s.customLessons !== undefined) {
    if (!Array.isArray(s.customLessons)) throw Error("导入题库无效");
    if (s.customLessons.length)
      require("./content-schema").validateLessons(s.customLessons);
  }
  if (s.wordEvents !== undefined) {
    if (!Array.isArray(s.wordEvents) || s.wordEvents.length > 1000)
      throw Error("词汇历史过多");
    for (const e of s.wordEvents)
      if (
        !validId(e.id) ||
        !validId(e.wordId) ||
        typeof e.word !== "string" ||
        !["recall", "quiz"].includes(e.kind) ||
        !Number.isFinite(e.createdAt) ||
        Math.abs(e.createdAt) > 8640000000000000 - 86400000 ||
        !Number.isFinite(e.seconds) ||
        e.seconds < 0 ||
        !Number.isInteger(e.quality) ||
        e.quality < 0 ||
        e.quality > 5
      )
        throw Error("词汇历史无效");
  }
  for (const draft of Object.values(s.drafts)) {
    if (
      draft.scrollTop !== undefined &&
      (!Number.isFinite(draft.scrollTop) || draft.scrollTop < 0)
    )
      throw Error("阅读位置无效");
    if (
      draft.note !== undefined &&
      (typeof draft.note !== "string" || draft.note.length > 2000)
    )
      throw Error("修改备注无效");
  }
  for (const w of s.words)
    for (const [key, max] of [
      ["example", 300],
      ["phonetic", 100],
      ["source", 500],
    ])
      if (
        w[key] !== undefined &&
        (typeof w[key] !== "string" || w[key].length > max)
      )
        throw Error("词条说明过长或无效");
  return clone(s);
}
function submit(state, lesson, draft, now) {
  if (state.attempts.some((a) => a.id === draft.id)) return clone(state);
  const s = clone(state),
    result =
      lesson.kind === "writing"
        ? { rows: [], correct: 0, total: 0 }
        : grade(lesson.questions, draft.answers);
  const a = {
    id: draft.id,
    lessonId: lesson.id,
    version: lesson.version,
    title: lesson.title,
    kind: lesson.kind,
    createdAt: now,
    seconds: draft.seconds || 0,
    text: draft.text || "",
    checks: draft.checks || [],
    note: draft.note || "",
    scoringVersion: 1,
    lessonSnapshot: clone(lesson),
    ...result,
  };
  s.attempts.unshift(a);
  delete s.drafts[lesson.id];
  result.rows.forEach((r) => {
    const id = lesson.id + "_" + lesson.version + "_" + r.id;
    const old = s.wrong.find((w) => w.id === id);
    if (r.correct) {
      if (old) old.resolved = true;
    } else if (old) {
      old.count++;
      old.latestAnswer = r.answer;
      old.resolved = false;
    } else {
      s.wrong.push({
        id,
        lessonId: lesson.id,
        questionId: r.id,
        version: lesson.version,
        title: lesson.title,
        prompt: r.prompt,
        expected: r.expected,
        explanation: r.explanation,
        firstAnswer: r.answer,
        latestAnswer: r.answer,
        count: 1,
        resolved: false,
      });
    }
  });
  return validateState(s);
}
function statistics(s) {
  const objective = s.attempts.filter((a) => a.kind !== "writing");
  const total = objective.reduce((n, a) => n + a.total, 0);
  return {
    completed: s.attempts.length,
    writing: s.attempts.filter((a) => a.kind === "writing").length,
    correct: objective.reduce((n, a) => n + a.correct, 0),
    total,
    accuracy: total
      ? Math.round((objective.reduce((n, a) => n + a.correct, 0) * 100) / total)
      : 0,
    seconds:
      s.attempts.reduce((n, a) => n + a.seconds, 0) +
      (s.wordEvents || []).reduce((n, e) => n + e.seconds, 0),
    words: s.words.length,
    days: new Set(
      s.attempts
        .map((a) =>
          new Date(a.createdAt + 8 * 3600000).toISOString().slice(0, 10),
        )
        .concat(
          s.words
            .filter((w) => w.review)
            .map((w) =>
              new Date(w.review.lastAt + 8 * 3600000)
                .toISOString()
                .slice(0, 10),
            ),
          (s.wordEvents || []).map((e) =>
            new Date(e.createdAt + 8 * 3600000).toISOString().slice(0, 10),
          ),
          s.speech.map((r) =>
            new Date(r.createdAt + 8 * 3600000).toISOString().slice(0, 10),
          ),
          s.words
            .filter((w) => w.practice)
            .map((w) =>
              new Date(w.practice.lastAt + 8 * 3600000)
                .toISOString()
                .slice(0, 10),
            ),
        ),
    ).size,
  };
}
const transitions = {
  idle: { START: "requesting" },
  requesting: { GRANTED: "recording", FAIL: "error", CANCEL: "idle" },
  recording: { STOP: "ready", FAIL: "error", CANCEL: "idle" },
  ready: { START: "requesting", SUBMIT: "evaluating" },
  evaluating: { SUCCESS: "done", FAIL: "error" },
  done: { START: "requesting" },
  error: { START: "requesting", SUBMIT: "evaluating" },
};
function transition(state, event) {
  const next = transitions[state] && transitions[state][event];
  if (!next) throw new Error("无效的录音操作");
  return next;
}
function speechResult(raw) {
  if (
    !raw ||
    !Number.isFinite(raw.PronAccuracy) ||
    raw.PronAccuracy < -1 ||
    raw.PronAccuracy > 100
  )
    throw new Error("评测服务未返回有效分数");
  return {
    accuracy: raw.PronAccuracy,
    provider: "Tencent SOE",
    scale: "PronAccuracy-100/word/coeff1",
    requestId: raw.RequestId || "",
    phones: (raw.Words || [])
      .flatMap((w) =>
        (w.PhoneInfos || []).map((p) => ({
          phone: p.ReferencePhone || p.Phone || "",
          accuracy: p.PronAccuracy,
        })),
      )
      .filter((p) => Number.isFinite(p.accuracy)),
  };
}
function syncDecision(old, base, id) {
  if (old && old.requestId === id) return "replay";
  return (old ? old.version : 0) === base ? "write" : "conflict";
}
function recordPractice(state, word, sessionId, selfRating, now) {
  if (
    !validId(sessionId) ||
    !["again", "clear"].includes(selfRating) ||
    !Number.isFinite(now)
  )
    throw Error("自查记录无效");
  const s = clone(state);
  let target = s.words.find((w) => normalize(w.word) === normalize(word.word));
  if (!target) {
    target = { ...clone(word), createdAt: now };
    s.words.push(target);
  }
  if (target.practice && target.practice.lastSessionId === sessionId) return s;
  target.practice = {
    lastSessionId: sessionId,
    selfRating,
    count: (target.practice ? target.practice.count : 0) + 1,
    lastAt: now,
  };
  return validateState(s);
}
module.exports = {
  canonicalJson,
  importLessons,
  recordPractice,
  clone,
  normalize,
  wordCount,
  grade,
  schedule,
  emptyState,
  validateState,
  submit,
  statistics,
  transition,
  speechResult,
  syncDecision,
  validId,
};
function canonicalJson(value) {
  function sort(x) {
    if (Array.isArray(x)) return x.map(sort);
    if (x && typeof x === "object") {
      const result = Object.create(null);
      Object.keys(x)
        .sort()
        .forEach((key) => {
          result[key] = sort(x[key]);
        });
      return result;
    }
    return x;
  }
  return JSON.stringify(sort(value));
}
function importLessons(state, lessons, builtInIds) {
  const valid = require("./content-schema").validateLessons(lessons),
    s = clone(state),
    existing = new Set(
      builtInIds.concat((s.customLessons || []).map((l) => l.id)),
    );
  for (const l of valid)
    if (existing.has(l.id))
      throw Error("题目编号已存在：" + l.id + "；请使用新编号，避免覆盖旧记录");
  s.customLessons = (s.customLessons || []).concat(valid);
  return validateState(s);
}
