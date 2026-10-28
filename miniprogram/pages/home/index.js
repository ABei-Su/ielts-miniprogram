const { store } = require("../../core/store"),
  d = require("../../core/domain"),
  ui = require("../../core/ui");
const catalog = require("../../core/catalog");
Page({
  data: { stats: {}, recent: null, due: 0, error: "" },
  onShow() {
    try {
      const s = store().read();
      const lessons = catalog.all();
      const entry = Object.entries(s.drafts).sort(
        (a, b) => b[1].updatedAt - a[1].updatedAt,
      )[0];
      this.setData({
        stats: d.statistics(s),
        recent: entry
          ? {
              ...entry[1],
              lessonId: entry[0],
              title: (lessons.find((l) => l.id === entry[0]) || {}).title,
            }
          : null,
        due: s.words.filter((w) => !w.review || w.review.dueAt <= Date.now())
          .length,
        error: "",
        goal: s.settings.dailyGoal,
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  resume() {
    ui.go("/pages/exercise/index?id=" + this.data.recent.lessonId);
  },
  practice(e) {
    getApp().globalData.libraryKind = e.currentTarget.dataset.kind;
    wx.switchTab({ url: "/pages/library/index" });
  },
  vocab() {
    ui.go("/pages/vocab/index");
  },
  review() {
    wx.switchTab({ url: "/pages/review/index" });
  },
  settings() {
    wx.switchTab({ url: "/pages/me/index" });
  },
});
