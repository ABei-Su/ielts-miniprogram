const { store } = require("../../core/store"),
  ui = require("../../core/ui");
const history = require("../../core/history");
Page({
  data: {
    items: [],
    speech: [],
    onlyWrong: false,
    error: "",
    kind: "all",
    start: "",
    end: "",
    limit: 20,
    total: 0,
    types: [
      { id: "all", label: "全部" },
      { id: "reading", label: "阅读" },
      { id: "listening", label: "听力" },
      { id: "writing", label: "写作" },
    ],
    wordEvents: [],
  },
  onShow() {
    this.refresh();
  },
  refresh() {
    try {
      const s = store().read();
      const matches = history.filter(s.attempts, this.data);
      this.matches = matches;
      this.setData({
        total: matches.length,
        items: matches
          .slice(0, this.data.limit)
          .map((a) => ({ ...a, date: ui.date(a.createdAt) })),
        speech: s.speech.map((r) => ({ ...r, date: ui.date(r.createdAt) })),
        wordEvents: (s.wordEvents || [])
          .filter(
            (r) =>
              (!this.data.start ||
                history.day(r.createdAt) >= this.data.start) &&
              (!this.data.end || history.day(r.createdAt) <= this.data.end),
          )
          .slice(0, this.data.limit)
          .map((r) => ({ ...r, date: ui.date(r.createdAt) })),
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  toggle() {
    this.setData({ onlyWrong: !this.data.onlyWrong });
    this.refresh();
  },
  open(e) {
    ui.go("/pages/exercise/index?attempt=" + e.currentTarget.dataset.id);
  },
  kind(e) {
    this.setData({ kind: e.currentTarget.dataset.id, limit: 20 });
    this.refresh();
  },
  date(e) {
    this.setData({
      [e.currentTarget.dataset.field]: e.detail.value,
      limit: 20,
    });
    this.refresh();
  },
  clear() {
    this.setData({
      start: "",
      end: "",
      kind: "all",
      onlyWrong: false,
      limit: 20,
    });
    this.refresh();
  },
  more() {
    this.setData({ limit: this.data.limit + 20 });
    this.refresh();
  },
  exportFiltered() {
    const report = {
      format: "ielts-history-report-v1",
      exportedAt: new Date().toISOString(),
      filters: {
        kind: this.data.kind,
        start: this.data.start,
        end: this.data.end,
        onlyWrong: this.data.onlyWrong,
      },
      attempts: this.matches || [],
    };
    const filePath =
      wx.env.USER_DATA_PATH + "/ielts-history-" + Date.now() + ".json";
    wx.getFileSystemManager().writeFile({
      filePath,
      data: JSON.stringify(report),
      encoding: "utf8",
      success: () => {
        this.setData({ filePath, error: "" });
        wx.showToast({ title: "报告已生成", icon: "success" });
      },
      fail: (e) => ui.error(this, e),
    });
  },
  shareReport() {
    if (wx.shareFileMessage)
      wx.shareFileMessage({
        filePath: this.data.filePath,
        fileName: "雅思筛选记录.json",
        fail: (e) => ui.error(this, e),
      });
    else ui.error(this, Error("当前版本不支持分享文件"));
  },
});
