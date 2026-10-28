const catalog = require("../../core/catalog"),
  d = require("../../core/domain"),
  { store } = require("../../core/store"),
  ui = require("../../core/ui");
const checks = [
  "回应题目要求",
  "概述主要特点或明确观点",
  "段落结构清楚",
  "检查时态与主谓一致",
  "核对拼写与标点",
];
Page({
  data: {
    lesson: null,
    draft: null,
    index: 0,
    current: null,
    options: [],
    error: "",
    saved: "",
    seconds: 0,
    wordCount: 0,
    checks,
    checked: [],
    result: null,
    showTranscript: false,
    playing: false,
    position: 0,
    duration: 0,
    speed: 1,
    loopA: 0,
    loopB: 0,
    loop: false,
    fontSize: 18,
  },
  onLoad(o) {
    this.alive = true;
    try {
      const s = store().read();
      const lessons = catalog.all();
      if (o.attempt) {
        const a = s.attempts.find((x) => x.id === o.attempt);
        if (!a) throw Error("记录不存在");
        this.setData({
          result: a,
          seconds: a.seconds,
          wordCount: d.wordCount(a.text),
          lesson: a.lessonSnapshot || lessons.find((l) => l.id === a.lessonId),
        });
        this.readOnly = true;
        return;
      }
      const lesson = lessons.find((l) => l.id === o.id);
      if (!lesson) throw Error("练习不存在");
      this.draft = d.clone(
        s.drafts[lesson.id] || {
          id: ui.id("attempt"),
          answers: {},
          text: "",
          checks: [],
          seconds: 0,
          index: 0,
          position: 0,
          updatedAt: Date.now(),
        },
      );
      this.setData({
        lesson,
        draft: this.draft,
        seconds: this.draft.seconds,
        index: Math.min(
          this.draft.index,
          Math.max(0, lesson.questions.length - 1),
        ),
        wordCount: d.wordCount(this.draft.text),
        checked: this.draft.checks || [],
        fontSize: s.settings.fontSize,
        scrollTop: this.draft.scrollTop || 0,
        viewMode: this.draft.viewMode || "both",
        note: this.draft.note || "",
      });
      this.question();
      if (lesson.kind === "listening") this.initAudio();
    } catch (e) {
      ui.error(this, e);
    }
  },
  onShow() {
    if (this.readOnly || !this.draft || this.data.result) return;
    this.tick = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now();
      this.draft.seconds += Math.min(5, Math.floor((now - this.tick) / 1000));
      this.tick = now;
      this.setData({ seconds: this.draft.seconds });
    }, 1000);
  },
  onHide() {
    this.pauseAndSave();
  },
  onUnload() {
    this.pauseAndSave();
    this.alive = false;
    if (this.audio) this.audio.destroy();
  },
  pauseAndSave() {
    clearInterval(this.timer);
    clearTimeout(this.saveTimer);
    if (this.audio) this.audio.pause();
    if (this.draft && !this.readOnly && !this.data.result) this.save();
  },
  question() {
    this.setData({
      questionNav: this.data.lesson.questions.map((q, i) => ({
        id: q.id,
        index: i,
        answered: Array.isArray(this.draft.answers[q.id])
          ? this.draft.answers[q.id].length > 0
          : !!String(this.draft.answers[q.id] || "").trim(),
      })),
      checkItems: checks.map((label) => ({
        label,
        selected: (this.draft.checks || []).includes(label),
      })),
    });
    const current = this.data.lesson.questions[this.data.index];
    if (!current) return;
    const selected = this.draft.answers[current.id];
    this.setData({
      current,
      answer: selected || "",
      options: (current.options || []).map((label, i) => ({
        label,
        value: current.type === "tfng" ? label : String.fromCharCode(65 + i),
        selected:
          current.type === "multi"
            ? (selected || []).includes(String.fromCharCode(65 + i))
            : selected ===
              (current.type === "tfng" ? label : String.fromCharCode(65 + i)),
      })),
    });
  },
  save() {
    if (this.readOnly || this.data.result) return true;
    this.draft.index = this.data.index;
    this.draft.updatedAt = Date.now();
    const next = ui.update(this, (s) => {
      s.drafts[this.data.lesson.id] = d.clone(this.draft);
      return s;
    });
    if (next)
      this.setData({
        saved: "已保存到本机 · " + ui.date(Date.now()).split(" ")[1],
      });
    return !!next;
  },
  queueSave() {
    this.setData({ saved: "正在保存…" });
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 450);
  },
  readingScroll(e) {
    this.draft.scrollTop = Math.max(0, e.detail.scrollTop);
    this.queueSave();
  },
  viewMode(e) {
    const viewMode = e.currentTarget.dataset.mode;
    this.draft.viewMode = viewMode;
    this.setData({ viewMode });
    this.queueSave();
  },
  note(e) {
    this.draft.note = e.detail.value;
    this.queueSave();
  },
  foldPrompt() {
    this.setData({ promptHidden: !this.data.promptHidden });
  },
  async saveVersion() {
    if (this.data.lesson.kind !== "writing" || !this.draft.text.trim()) return;
    if (!(await ui.confirm("另存当前作文版本？原编辑草稿保留，可以继续修改。")))
      return;
    const copy = d.clone(this.draft);
    copy.id = ui.id("version");
    copy.seconds = 0;
    const s = ui.update(this, (s) => {
      const saved = d.submit(s, this.data.lesson, copy, Date.now());
      saved.drafts[this.data.lesson.id] = d.clone(this.draft);
      return saved;
    });
    if (s) wx.showToast({ title: "版本已存档", icon: "success" });
  },
  select(e) {
    const q = this.data.current,
      v = e.currentTarget.dataset.value;
    if (q.type === "multi") {
      let a = this.draft.answers[q.id] || [];
      this.draft.answers[q.id] = a.includes(v)
        ? a.filter((x) => x !== v)
        : a.concat(v);
    } else this.draft.answers[q.id] = v;
    this.question();
    this.queueSave();
  },
  answer(e) {
    this.draft.answers[this.data.current.id] = e.detail.value;
    this.question();
    this.queueSave();
  },
  write(e) {
    this.draft.text = e.detail.value;
    this.setData({ wordCount: d.wordCount(e.detail.value) });
    this.queueSave();
  },
  check(e) {
    this.draft.checks = e.detail.value;
    this.setData({ checked: e.detail.value });
    this.queueSave();
  },
  jump(e) {
    this.setData({ index: Number(e.currentTarget.dataset.index) });
    this.question();
    this.save();
  },
  previous() {
    if (this.data.index > 0) {
      this.setData({ index: this.data.index - 1 });
      this.question();
      this.save();
    }
  },
  next() {
    if (this.data.index < this.data.lesson.questions.length - 1) {
      this.setData({ index: this.data.index + 1 });
      this.question();
      this.save();
    }
  },
  async submit() {
    if (this.data.result || this.submitting) return;
    this.submitting = true;
    try {
      if (
        !(await ui.confirm(
          this.data.lesson.kind === "writing"
            ? "存档当前作文？它会保留在学习记录中，不提供自动考试评分。"
            : "还有 " +
                this.data.questionNav.filter((q) => !q.answered).length +
                " 题未答。提交后保存答案并生成错题记录，空答按未答对计算。",
        ))
      )
        return;
      clearTimeout(this.saveTimer);
      if (!this.save()) return;
      const s = ui.update(this, (s) =>
        d.submit(s, this.data.lesson, this.draft, Date.now()),
      );
      if (s) {
        clearInterval(this.timer);
        if (this.audio) this.audio.pause();
        this.setData({
          result: s.attempts.find((a) => a.id === this.draft.id),
          saved: "本次练习已存档",
        });
      }
    } finally {
      this.submitting = false;
    }
  },
  again() {
    if (!catalog.all().some((l) => l.id === this.data.lesson.id)) {
      this.setData({
        error: "该自备材料已移除，历史仍可查看；重新导入后可再练。",
      });
      return;
    }
    wx.redirectTo({ url: "/pages/exercise/index?id=" + this.data.lesson.id });
  },
  initAudio() {
    this.audio = wx.createInnerAudioContext();
    this.audio.src = this.data.lesson.audio;
    this.audio.onCanplay(() => {
      if (this.draft.position && !this.seeked) {
        this.audio.seek(this.draft.position);
        this.seeked = true;
      }
    });
    this.audio.onPlay(() => {
      if (this.alive) this.setData({ playing: true });
    });
    this.audio.onPause(() => {
      if (this.alive) this.setData({ playing: false });
    });
    this.audio.onEnded(() => {
      if (this.data.loop) {
        this.audio.seek(this.data.loopA);
        this.audio.play();
      } else if (this.alive) this.setData({ playing: false });
    });
    this.audio.onError(() => {
      if (this.alive)
        this.setData({
          playing: false,
          error: "音频未能播放，请重新进入练习或检查资源文件",
        });
    });
    this.audio.onTimeUpdate(() => {
      if (!this.alive) return;
      const position = this.audio.currentTime || 0,
        duration = this.audio.duration || 0;
      this.draft.position = position;
      this.setData({
        position: Math.floor(position),
        duration: Math.floor(duration),
      });
      if (this.data.loop && position >= this.data.loopB)
        this.audio.seek(this.data.loopA);
    });
  },
  play() {
    if (this.audio) this.data.playing ? this.audio.pause() : this.audio.play();
  },
  seek(e) {
    if (this.audio)
      this.audio.seek(
        Math.min(this.data.duration, Math.max(0, Number(e.detail.value))),
      );
  },
  skip(e) {
    if (this.audio)
      this.audio.seek(
        Math.min(
          this.data.duration,
          Math.max(
            0,
            this.data.position + Number(e.currentTarget.dataset.delta),
          ),
        ),
      );
  },
  speed() {
    const rates = [0.75, 1, 1.25, 1.5],
      v = rates[(rates.indexOf(this.data.speed) + 1) % rates.length];
    this.audio.playbackRate = v;
    this.setData({ speed: v });
  },
  markA() {
    if (!this.data.duration) return;
    this.setData({ loopA: this.data.position, loop: false });
  },
  markB() {
    if (!this.data.duration) return;
    this.setData({ loopB: this.data.position, loop: false });
  },
  loop() {
    if (!this.data.duration) {
      this.setData({ error: "请先播放音频，待时长加载完成后设置循环" });
      return;
    }
    if (this.data.loop) {
      this.setData({ loop: false });
      return;
    }
    if (this.data.loopB - this.data.loopA < 1) {
      this.setData({ error: "请先设置起点 A 和晚于 A 的终点 B（至少1秒）" });
      return;
    }
    this.setData({ loop: true, error: "" });
    this.audio.seek(this.data.loopA);
    this.audio.play();
  },
  transcript() {
    this.setData({ showTranscript: !this.data.showTranscript });
  },
  addWord() {
    ui.go(
      "/pages/vocab/index?add=1&source=" +
        encodeURIComponent(this.data.lesson.title),
    );
  },
});
