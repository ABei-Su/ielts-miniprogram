const { store } = require("../../core/store"),
  ui = require("../../core/ui");
Page({
  data: {
    wrong: [],
    weak: [],
    localWeak: [],
    due: 0,
    error: "",
    showResolved: false,
  },
  onShow() {
    this.refresh();
  },
  refresh() {
    try {
      const s = store().read();
      const latest = {};
      s.speech.forEach((r) => {
        if (!latest[r.word] || latest[r.word].createdAt < r.createdAt)
          latest[r.word] = r;
      });
      this.setData({
        wrong: s.wrong.filter((w) => this.data.showResolved || !w.resolved),
        weak: Object.values(latest).filter((r) => r.accuracy < 70),
        localWeak: s.words.filter(
          (w) => w.practice && w.practice.selfRating === "again",
        ),
        due: s.words.filter((w) => !w.review || w.review.dueAt <= Date.now())
          .length,
        error: "",
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  vocab() {
    ui.go("/pages/vocab/index?mode=due");
  },
  all() {
    ui.go("/pages/vocab/index?mode=saved");
  },
  open(e) {
    ui.go("/pages/exercise/index?id=" + e.currentTarget.dataset.id);
  },
  toggle() {
    this.setData({ showResolved: !this.data.showResolved });
    this.refresh();
  },
  master(e) {
    ui.update(this, (s) => {
      const w = s.wrong.find((w) => w.id === e.currentTarget.dataset.id);
      w.resolved = !w.resolved;
      return s;
    });
    this.refresh();
  },
  speak(e) {
    ui.go("/pages/speak/index?id=" + e.currentTarget.dataset.id);
  },
});
