const { store } = require("../../core/store"),
  d = require("../../core/domain"),
  ui = require("../../core/ui");
Page({
  data: {
    error: "",
    text: "",
    fontSize: 18,
    dailyGoal: 10,
    fonts: [16, 18, 20, 22],
    goals: [5, 10, 20, 30],
    filePath: "",
  },
  onShow() {
    try {
      this.setData(store().read().settings);
    } catch (e) {
      ui.error(this, e);
    }
  },
  async clearAll() {
    if (
      !(await ui.confirm(
        "清除本机答案、作文、生词、导入题库和个人自查？建议先导出文件。当前快照会保留一份恢复副本。",
      ))
    )
      return;
    if (!(await ui.confirm("再次确认清除？此操作不删除已导出的文件。"))) return;
    try {
      store().replace(d.emptyState());
      this.setData({ ...d.emptyState().settings, error: "" });
      wx.showToast({ title: "已清除，可恢复", icon: "success" });
    } catch (e) {
      ui.error(this, e);
    }
  },
  font(e) {
    const fontSize = Number(e.currentTarget.dataset.value);
    if (
      ui.update(this, (s) => {
        s.settings.fontSize = fontSize;
        return s;
      })
    )
      this.setData({ fontSize });
  },
  goal(e) {
    const dailyGoal = Number(e.currentTarget.dataset.value);
    if (
      ui.update(this, (s) => {
        s.settings.dailyGoal = dailyGoal;
        return s;
      })
    )
      this.setData({ dailyGoal });
  },
  text(e) {
    this.setData({ text: e.detail.value });
  },
  export() {
    try {
      const raw = store().raw() || JSON.stringify(d.emptyState());
      const path =
        wx.env.USER_DATA_PATH + "/ielts-backup-" + Date.now() + ".json";
      wx.getFileSystemManager().writeFile({
        filePath: path,
        data: typeof raw === "string" ? raw : JSON.stringify(raw),
        encoding: "utf8",
        success: () =>
          this.setData({
            filePath: path,
            error: "",
            text: typeof raw === "string" ? raw : JSON.stringify(raw),
          }),
        fail: (e) => ui.error(this, e),
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  share() {
    if (wx.shareFileMessage)
      wx.shareFileMessage({
        filePath: this.data.filePath,
        fileName: "雅思自习室备份.json",
        fail: (e) => ui.error(this, e),
      });
    else this.setData({ error: "当前微信版本不支持文件分享，可复制备份文本" });
  },
  copy() {
    if (this.data.text) wx.setClipboardData({ data: this.data.text });
  },
  choose() {
    wx.chooseMessageFile({
      count: 1,
      type: "file",
      extension: ["json"],
      success: (r) => {
        const f = r.tempFiles[0];
        if (f.size > 1000000) {
          this.setData({ error: "备份文件超过1MB" });
          return;
        }
        wx.getFileSystemManager().readFile({
          filePath: f.path,
          encoding: "utf8",
          success: (r) => this.setData({ text: r.data }),
          fail: (e) => ui.error(this, e),
        });
      },
      fail: (e) => ui.error(this, e),
    });
  },
  async restore() {
    try {
      const next = d.validateState(JSON.parse(this.data.text));
      if (
        !(await ui.confirm(
          "备份含 " +
            next.attempts.length +
            " 次练习、" +
            next.words.length +
            " 个词、" +
            Object.keys(next.drafts).length +
            " 份草稿、" +
            (next.customLessons || []).length +
            " 组自备题。替换本机记录？当前数据会先保存为恢复副本。",
        ))
      )
        return;
      store().replace(next);
      this.setData({ error: "", ...next.settings });
      wx.showToast({ title: "已恢复", icon: "success" });
    } catch (e) {
      ui.error(this, e);
    }
  },
  recovery() {
    const raw = store().recovery();
    if (raw)
      this.setData({
        text: typeof raw === "string" ? raw : JSON.stringify(raw),
      });
    else this.setData({ error: "没有恢复副本" });
  },
  conflicts() {
    const raw = wx.getStorageSync("ielts-sync-conflict-backup");
    if (!raw) {
      this.setData({ error: "没有冲突备份" });
      return;
    }
    wx.showActionSheet({
      itemList: ["读取冲突时的本地版本", "读取冲突时的云端版本"],
      success: (r) => {
        try {
          this.setData({
            text: JSON.stringify(
              JSON.parse(raw)[r.tapIndex ? "cloud" : "local"],
            ),
          });
        } catch (e) {
          ui.error(this, e);
        }
      },
    });
  },
});
