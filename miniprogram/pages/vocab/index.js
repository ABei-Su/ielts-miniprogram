const all = require("../../data/words"),
  { store } = require("../../core/store"),
  v = require("../../core/vocabulary"),
  ui = require("../../core/ui");
Page({
  data: {
    mode: "all",
    quiz: false,
    quizAnswer: "",
    quizResult: null,
    editing: false,
    phonetic: "",
    selected: [],
    queueLeft: 0,
    events: [],
    mastery: "all",
    masteryOptions: [
      { id: "all", label: "全部掌握状态" },
      { id: "new", label: "未复习" },
      { id: "learning", label: "学习中" },
      { id: "stable", label: "已连续记住" },
    ],
    query: "",
    items: [],
    active: null,
    revealed: false,
    add: false,
    newWord: "",
    meaning: "",
    example: "",
    error: "",
    modes: [
      { id: "all", label: "主题词库" },
      { id: "saved", label: "我的生词" },
      { id: "due", label: "到期复习" },
    ],
  },
  onLoad(o) {
    this.setData({ mode: o.mode || "all", add: !!o.add });
    this.source = o.source ? decodeURIComponent(o.source) : "手动添加";
    this.audio = wx.createInnerAudioContext();
    this.audio.onError(() => this.setData({ error: "示范音暂时无法播放" }));
  },
  onShow() {
    this.refresh();
  },
  onHide() {
    this.audio.pause();
  },
  onUnload() {
    this.audio.destroy();
  },
  refresh() {
    try {
      const s = store().read(),
        now = Date.now(),
        q = this.data.query.toLowerCase();
      const enrich = (w) => {
        const base = all.find((x) => x.id === w.id) || {};
        return {
          ...base,
          ...w,
          phonetic: w.phonetic || base.phonetic,
          phoneticSource: w.phoneticSource || base.phoneticSource,
        };
      };
      let list =
        this.data.mode === "all"
          ? all.map((w) =>
              enrich(
                s.words.find(
                  (x) => x.word.toLowerCase() === w.word.toLowerCase(),
                ) || w,
              ),
            )
          : s.words.map(enrich);
      list = list.filter(
        (w) =>
          (this.data.mode !== "due" || !w.review || w.review.dueAt <= now) &&
          (this.data.mastery === "all" ||
            (this.data.mastery === "new" && !w.review) ||
            (this.data.mastery === "learning" &&
              w.review &&
              w.review.repetitions < 2) ||
            (this.data.mastery === "stable" &&
              w.review &&
              w.review.repetitions >= 2)) &&
          (w.word + " " + w.meaning + " " + w.topic).toLowerCase().includes(q),
      );
      if (this.data.mode === "due")
        list = list
          .slice()
          .sort(
            (a, b) =>
              (a.review ? a.review.dueAt : 0) - (b.review ? b.review.dueAt : 0),
          );
      this.setData({
        items: list.map((w) => ({
          ...w,
          selected: this.data.selected.includes(w.id),
          saved: s.words.some(
            (x) => x.word.toLowerCase() === w.word.toLowerCase(),
          ),
          dueText: w.review
            ? "下次复习 " + ui.date(w.review.dueAt).split(" ")[0]
            : "尚未安排复习",
        })),
        error: "",
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  mode(e) {
    this.setData({ mode: e.currentTarget.dataset.id, active: null });
    this.refresh();
  },
  search(e) {
    this.setData({ query: e.detail.value });
    this.refresh();
  },
  open(e) {
    const active = this.data.items.find(
      (w) => w.id === e.currentTarget.dataset.id,
    );
    this.activate(active);
  },
  activate(active) {
    if (!active) return;
    this.openedAt = Date.now();
    this.eventId = ui.id("wordevent");
    this.setData({
      active,
      revealed: false,
      quiz: false,
      quizAnswer: "",
      quizResult: null,
      editing: false,
      events: (store().read().wordEvents || [])
        .filter((e) => e.wordId === active.id)
        .slice(0, 10)
        .map((e) => ({ ...e, date: ui.date(e.createdAt) })),
      queueLeft: (this.queue || []).length,
    });
  },
  mastery(e) {
    this.setData({ mastery: e.currentTarget.dataset.id });
    this.refresh();
  },
  pick(e) {
    const id = e.currentTarget.dataset.id,
      selected = this.data.selected;
    this.setData({
      selected: selected.includes(id)
        ? selected.filter((x) => x !== id)
        : selected.concat(id),
    });
    this.refresh();
  },
  batch() {
    this.queue = this.data.items.filter((w) =>
      this.data.selected.includes(w.id),
    );
    if (!this.queue.length) {
      this.setData({ error: "先选择要连续复习的词" });
      return;
    }
    this.activate(this.queue.shift());
  },
  advance() {
    if (this.queue && this.queue.length) this.activate(this.queue.shift());
    else {
      this.setData({ active: null, selected: [], queueLeft: 0 });
      this.refresh();
    }
  },
  quiz() {
    this.eventId = ui.id("quiz");
    this.openedAt = Date.now();
    this.setData({ quiz: true, quizAnswer: "", quizResult: null });
  },
  quizInput(e) {
    this.setData({ quizAnswer: e.detail.value });
  },
  checkQuiz() {
    if (this.data.quizResult || !this.data.quizAnswer.trim()) return;
    const s = ui.update(this, (s) =>
      v.review(
        s,
        this.data.active,
        {
          id: this.eventId,
          kind: "quiz",
          answer: this.data.quizAnswer,
          seconds: Math.min(
            600,
            Math.max(0, Math.floor((Date.now() - this.openedAt) / 1000)),
          ),
        },
        Date.now(),
      ),
    );
    if (s) {
      this.setData({
        quizResult: s.wordEvents.find((e) => e.id === this.eventId),
      });
      this.refresh();
    }
  },
  edit() {
    const w = store()
      .read()
      .words.find((w) => w.id === this.data.active.id);
    if (!w) {
      this.setData({ error: "先收藏后再编辑" });
      return;
    }
    this.setData({
      editing: true,
      meaning: w.meaning,
      example: w.example || "",
      phonetic: w.phonetic || "",
    });
  },
  saveEdit() {
    if (
      ui.update(this, (s) =>
        v.edit(s, this.data.active.id, {
          meaning: this.data.meaning,
          example: this.data.example,
          phonetic: this.data.phonetic,
        }),
      )
    ) {
      this.activate(
        store()
          .read()
          .words.find((w) => w.id === this.data.active.id),
      );
      this.refresh();
    }
  },
  async removeWord() {
    if (!(await ui.confirm("从生词本移除？已有复习历史保留。"))) return;
    if (ui.update(this, (s) => v.remove(s, this.data.active.id))) {
      this.setData({ active: null });
      this.refresh();
    }
  },
  close() {
    this.queue = [];
    this.setData({ active: null, queueLeft: 0 });
  },
  reveal() {
    this.setData({ revealed: true });
  },
  play() {
    if (this.data.active.audio) {
      this.audio.src = this.data.active.audio;
      this.audio.play();
    } else this.setData({ error: "手动词条暂未配示范音，可进入跟读录音练习" });
  },
  saveWord() {
    if (
      ui.update(this, (s) => {
        if (
          !s.words.some(
            (w) => w.word.toLowerCase() === this.data.active.word.toLowerCase(),
          )
        )
          s.words.push({ ...this.data.active, createdAt: Date.now() });
        return s;
      })
    ) {
      this.refresh();
      wx.showToast({ title: "已加入生词本", icon: "success" });
    }
  },
  rate(e) {
    const quality = Number(e.currentTarget.dataset.q);
    if (
      ui.update(this, (s) =>
        v.review(
          s,
          this.data.active,
          {
            id: this.eventId,
            kind: "recall",
            quality,
            seconds: Math.min(
              600,
              Math.max(0, Math.floor((Date.now() - this.openedAt) / 1000)),
            ),
          },
          Date.now(),
        ),
      )
    ) {
      this.advance();
      wx.showToast({ title: "复习已记录", icon: "success" });
    }
  },
  speak() {
    ui.go("/pages/speak/index?id=" + this.data.active.id);
  },
  add() {
    this.setData({ add: !this.data.add });
  },
  field(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value });
  },
  create() {
    const word = this.data.newWord.trim(),
      meaning = this.data.meaning.trim();
    if (!word || !meaning) {
      this.setData({ error: "请填写英文单词和中文释义" });
      return;
    }
    if (
      ui.update(this, (s) => {
        if (s.words.some((w) => w.word.toLowerCase() === word.toLowerCase()))
          throw Error("这个词已经在生词本里");
        s.words.push({
          id: ui.id("custom"),
          word,
          meaning,
          example: this.data.example.trim(),
          phonetic: this.data.phonetic.trim(),
          source: this.source,
          topic: "自定义",
          audio: "",
          createdAt: Date.now(),
        });
        return s;
      })
    ) {
      this.setData({
        add: false,
        mode: "saved",
        newWord: "",
        meaning: "",
        example: "",
      });
      this.refresh();
    }
  },
});
