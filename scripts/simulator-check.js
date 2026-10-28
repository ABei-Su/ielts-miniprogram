// Runs against an already-open WeChat automation endpoint; preserves local study data.
const automator = require(
  process.env.AUTOMATOR_MODULE ||
    "../../tmp/automator/node_modules/miniprogram-automator",
);
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const output = path.resolve(__dirname, "../../tmp/simulator");
fs.mkdirSync(output, { recursive: true });
(async () => {
  const mini = await automator.connect({ wsEndpoint: "ws://127.0.0.1:9420" });
  const errors = [];
  mini.on("exception", (e) => errors.push(e));
  const backup = await mini.evaluate(() => {
    require("services/auto-sync.js").stop();
    const config = require("config.js");
    const networkServicesEnabled = config.networkServicesEnabled;
    config.networkServicesEnabled = false;
    const s = require("core/store.js");
    return {
      networkServicesEnabled,
      state: s.store().read(),
      raw: wx.getStorageSync(s.KEY),
      recovery: wx.getStorageSync(s.KEY + "-recovery"),
    };
  });
  fs.writeFileSync(
    path.join(output, "pre-test-backup.json"),
    JSON.stringify(backup),
  );
  const results = [];
  try {
    await mini.evaluate(() =>
      require("core/store.js")
        .store()
        .replace(require("core/domain.js").emptyState()),
    );
    await mini.mockWxMethod("showModal", { confirm: true, cancel: false });
    let p = await mini.reLaunch("/pages/home/index");
    await p.waitFor(300);
    assert.equal(await p.data("error"), "");
    assert(await p.$(".hero"));
    await mini.screenshot({ path: path.join(output, "home.png") });
    console.log("Checkpoint", results.length + 1);
    results.push("首页渲染");
    p = await mini.switchTab("/pages/library/index");
    await p.waitFor(200);
    assert.equal((await p.data("items")).length, 10);
    await p.callMethod("type", { detail: { value: 3 } });
    assert(
      (await p.data("items")).every((l) =>
        l.questions.some((q) => q.type === "tfng"),
      ),
    );
    console.log("Checkpoint", results.length + 1);
    results.push("题库筛选");
    const lesson = (await p.data("items"))[0];
    p = await mini.navigateTo("/pages/exercise/index?id=" + lesson.id);
    await p.waitFor(200);
    const first = lesson.questions[0];
    if (first.type === "blank")
      await p.callMethod("answer", { detail: { value: first.answers[0] } });
    else
      for (const value of first.type === "multi"
        ? first.answers
        : [first.answers[0]])
        await p.callMethod("select", { currentTarget: { dataset: { value } } });
    await p.callMethod("save");
    await mini.navigateBack();
    p = await mini.navigateTo("/pages/exercise/index?id=" + lesson.id);
    await p.waitFor(200);
    assert.deepEqual(
      (await p.data("draft")).answers[first.id],
      first.type === "multi" ? first.answers : first.answers[0],
    );
    await mini.screenshot({ path: path.join(output, "reading.png") });
    await p.callMethod("submit");
    await p.waitFor(200);
    assert.equal((await p.data("result")).correct, 1);
    console.log("Checkpoint", results.length + 1);
    results.push("阅读答题、草稿恢复、提交");
    await mini.switchTab("/pages/review/index");
    p = await mini.currentPage();
    assert.equal((await p.data("wrong")).length, lesson.questions.length - 1);
    console.log("Checkpoint", results.length + 1);
    results.push("错题归档");
    p = await mini.navigateTo("/pages/exercise/index?id=w_online");
    await p.callMethod("write", {
      detail: { value: "Online learning gives students more flexibility." },
    });
    await p.callMethod("save");
    await mini.navigateBack();
    p = await mini.navigateTo("/pages/exercise/index?id=w_online");
    assert.equal(await p.data("wordCount"), 6);
    await p.callMethod("submit");
    assert.equal(
      (await p.data("result")).text,
      "Online learning gives students more flexibility.",
    );
    console.log("Checkpoint", results.length + 1);
    results.push("写作恢复与存档");
    p = await mini.redirectTo("/pages/vocab/index");
    await p.waitFor(200);
    assert.equal((await p.data("items")).length, 100);
    await p.callMethod("open", {
      currentTarget: { dataset: { id: "w_academic" } },
    });
    await p.callMethod("reveal");
    await mini.screenshot({ path: path.join(output, "vocab.png") });
    await p.callMethod("rate", { currentTarget: { dataset: { q: 5 } } });
    console.log("Checkpoint", results.length + 1);
    results.push("词汇卡片与复习日期");
    p = await mini.redirectTo("/pages/exercise/index?id=l_library");
    await p.waitFor(300);
    await p.callMethod("play");
    await p.waitFor(2000);
    assert.equal(await p.data("error"), "");
    assert((await p.data("duration")) > 0);
    assert.equal(await p.data("playing"), true);
    await p.callMethod("play");
    await mini.screenshot({ path: path.join(output, "listening.png") });
    console.log("Checkpoint", results.length + 1);
    results.push("内置听力实际播放");
    for (const name of [
      "speak/index?id=w_academic",
      "history/index",
      "materials/index",
      "settings/index",
    ]) {
      p = await mini.redirectTo("/pages/" + name);
      await p.waitFor(150);
      assert.equal(await p.data("error"), "");
    }
    console.log("Checkpoint", results.length + 1);
    results.push("跟读、历史、教材、设置页面");
    p = await mini.switchTab("/pages/me/index");
    assert.equal((await p.data("stats")).completed, 2);
    await mini.screenshot({ path: path.join(output, "me.png") });
    console.log("Checkpoint", results.length + 1);
    results.push("统计汇总");
    p = await mini.navigateTo("/pages/materials/index");
    await p.callMethod("sample");
    await p.callMethod("previewBank");
    assert.equal((await p.data("preview")).length, 1);
    await p.callMethod("importBank");
    assert.equal((await p.data("imported")).length, 1);
    // Long material form capture times out in this IDE; validate the actual flow below.
    p = await mini.redirectTo("/pages/exercise/index?id=my_reading_01");
    await p.callMethod("answer", { detail: { value: "Monday" } });
    await p.callMethod("readingScroll", { detail: { scrollTop: 50 } });
    await p.callMethod("save");
    await p.callMethod("submit");
    assert.equal((await p.data("result")).correct, 1);
    console.log("Checkpoint", results.length + 1);
    results.push("自备题库校验、导入、作答计分");
    p = await mini.redirectTo("/pages/vocab/index");
    await p.callMethod("open", {
      currentTarget: { dataset: { id: "w_academic" } },
    });
    await p.callMethod("quiz");
    await p.callMethod("quizInput", { detail: { value: "academic" } });
    await p.callMethod("checkQuiz");
    assert.equal((await p.data("quizResult")).correct, true);
    await mini.screenshot({ path: path.join(output, "vocab-quiz.png") });
    console.log("Checkpoint", results.length + 1);
    results.push("拼写自测与复习记录");
    p = await mini.redirectTo("/pages/history/index");
    await p.callMethod("kind", {
      currentTarget: { dataset: { id: "reading" } },
    });
    assert((await p.data("items")).every((x) => x.kind === "reading"));

    console.log("Checkpoint", results.length + 1);
    results.push("历史模块筛选");
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ passed: results, errors }, null, 2));
    fs.writeFileSync(
      path.join(output, "result.json"),
      JSON.stringify({ passed: results, errors }, null, 2),
    );
  } finally {
    // Restore study data before API cleanup, even if the automation mock has expired.
    // Leave active exercise first so its onHide cannot re-save test data after restoration.
    await mini.switchTab("/pages/me/index");
    await mini.evaluate((b) => {
      const s = require("core/store.js");
      s.store().replace(b.state);
      if (b.raw) wx.setStorageSync(s.KEY, b.raw);
      else wx.removeStorageSync(s.KEY);
      if (b.recovery) wx.setStorageSync(s.KEY + "-recovery", b.recovery);
      else wx.removeStorageSync(s.KEY + "-recovery");
    }, backup);
    await mini.switchTab("/pages/home/index");
    await mini.evaluate((b) => {
      require("config.js").networkServicesEnabled = b.networkServicesEnabled;
      require("services/auto-sync.js").start();
    }, backup);
    try {
      await mini.restoreWxMethod("showModal");
    } finally {
      mini.disconnect();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
