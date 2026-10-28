const id = (x) => typeof x === "string" && /^[a-zA-Z0-9_-]{1,70}$/.test(x);
const str = (x, max = 30000) =>
  typeof x === "string" && x.trim().length > 0 && x.length <= max;
function validateLessons(lessons) {
  if (!Array.isArray(lessons) || !lessons.length || lessons.length > 30)
    throw Error("题库需包含1—30组练习");
  const ids = new Set(),
    errors = [];
  lessons.forEach((l, i) => {
    const prefix = "第" + (i + 1) + "组：";
    if (!l || !id(l.id) || l.id.length > 55 || ids.has(l.id)) {
      errors.push(prefix + "编号无效或重复");
      return;
    }
    ids.add(l.id);
    if (
      !Number.isInteger(l.version) ||
      l.version < 1 ||
      l.version > 999999 ||
      !str(l.title, 150) ||
      !str(l.source, 500) ||
      !str(l.license, 500)
    )
      errors.push(prefix + "缺少有效版本、标题、来源或许可说明");
    if (!["reading", "listening", "writing"].includes(l.kind))
      errors.push(prefix + "不支持的类别");
    if (l.kind === "reading" && !str(l.passage))
      errors.push(prefix + "缺少阅读正文");
    if (
      l.kind === "listening" &&
      (!str(l.transcript) ||
        ![
          "/assets/audio/l_library.mp3",
          "/assets/audio/l_trip.mp3",
          "/assets/audio/l_centre.mp3",
        ].includes(l.audio))
    )
      errors.push(prefix + "听力需有原文且引用现有包内音频");
    if (
      l.kind === "writing" &&
      (!str(l.prompt) || ![150, 250].includes(l.targetWords))
    )
      errors.push(prefix + "写作缺少题目或150/250词目标");
    if (
      l.kind === "writing" &&
      ((l.table && !Array.isArray(l.table)) ||
        (l.steps && !Array.isArray(l.steps)))
    )
      errors.push(prefix + "表格或流程必须为数组");
    if (
      !Array.isArray(l.questions) ||
      l.questions.length > 50 ||
      (l.kind !== "writing" && !l.questions.length)
    ) {
      errors.push(prefix + "题目数量无效");
      return;
    }
    if (l.subtitle !== undefined && !str(l.subtitle, 150))
      errors.push(prefix + "副标题无效");
    if (l.topic !== undefined && !str(l.topic, 100))
      errors.push(prefix + "主题无效");
    if (
      l.minutes !== undefined &&
      (!Number.isInteger(l.minutes) || l.minutes < 1 || l.minutes > 180)
    )
      errors.push(prefix + "建议时长无效");
    if (
      l.table !== undefined &&
      (!Array.isArray(l.table) ||
        l.table.length > 30 ||
        l.table.some(
          (row) =>
            !Array.isArray(row) ||
            row.length > 10 ||
            row.some((cell) => !str(cell, 200)),
        ))
    )
      errors.push(prefix + "表格内容无效");
    if (
      l.steps !== undefined &&
      (!Array.isArray(l.steps) ||
        l.steps.length > 30 ||
        l.steps.some((step) => !str(step, 500)))
    )
      errors.push(prefix + "流程内容无效");
    const qids = new Set();
    l.questions.forEach((q) => {
      if (
        !q ||
        !id(q.id) ||
        q.id.length > 25 ||
        qids.has(q.id) ||
        !str(q.prompt, 1500) ||
        !str(q.explanation, 3000) ||
        !["single", "multi", "tfng", "blank"].includes(q.type)
      ) {
        errors.push(prefix + "题目编号、题型、题干或解析无效");
        return;
      }
      qids.add(q.id);
      if (
        !Array.isArray(q.answers) ||
        !q.answers.length ||
        q.answers.length > 20 ||
        q.answers.some((a) => !str(a, 120))
      ) {
        errors.push(prefix + q.id + "缺少答案");
        return;
      }
      if (q.type === "single" || q.type === "multi") {
        if (
          !Array.isArray(q.options) ||
          q.options.length < 2 ||
          q.options.length > 8 ||
          q.options.some((o) => !str(o, 500)) ||
          q.answers.some(
            (a) =>
              !/[A-H]/.test(a) ||
              a.length !== 1 ||
              a.charCodeAt(0) - 65 >= q.options.length,
          ) ||
          new Set(q.answers).size !== q.answers.length ||
          (q.type === "single" && q.answers.length !== 1)
        )
          errors.push(prefix + q.id + "选项与答案不匹配");
      }
      if (
        q.type === "tfng" &&
        (q.answers.length !== 1 ||
          !["TRUE", "FALSE", "NOT GIVEN"].includes(q.answers[0]))
      )
        errors.push(prefix + q.id + "判断答案无效");
      if (
        q.type === "blank" &&
        (!Number.isInteger(q.maxWords) || q.maxWords < 1 || q.maxWords > 20)
      )
        errors.push(prefix + q.id + "缺少填空词数限制");
      for (const flag of ["caseSensitive", "collapseSpaces"])
        if (q[flag] !== undefined && typeof q[flag] !== "boolean")
          errors.push(prefix + q.id + "计分配置无效");
    });
  });
  if (errors.length) throw Error(errors.slice(0, 10).join("\n"));
  return JSON.parse(JSON.stringify(lessons)).map((l) => ({
    ...l,
    subtitle: l.subtitle || "自备材料",
    topic: l.topic || "自备",
    minutes: l.minutes || 10,
    questions: l.questions.map((q) =>
      q.type === "tfng" ? { ...q, options: ["TRUE", "FALSE", "NOT GIVEN"] } : q,
    ),
  }));
}
function validateBank(bank) {
  if (!bank || bank.format !== "ielts-content-v1")
    throw Error("题库格式必须为ielts-content-v1");
  return validateLessons(bank.lessons);
}
module.exports = { validateBank, validateLessons };
