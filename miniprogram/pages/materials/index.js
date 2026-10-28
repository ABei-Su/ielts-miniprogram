const { store } = require("../../core/store"),
  ui = require("../../core/ui");
const d = require("../../core/domain"),
  schema = require("../../core/content-schema"),
  catalog = require("../../core/catalog");
Page({
  data: {
    resources: require("../../data/resources"),
    items: [],
    title: "",
    source: "",
    note: "",
    error: "",
    bankText: "",
    preview: [],
    imported: [],
    category: "阅读",
    license: "",
  },
  onShow() {
    this.refresh();
  },
  refresh() {
    try {
      this.setData({
        items: store().read().materials,
        imported: store().read().customLessons || [],
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  field(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value });
  },
  add() {
    if (!this.data.title.trim()) {
      this.setData({ error: "请填写材料名称" });
      return;
    }
    if (
      ui.update(this, (s) => {
        s.materials.unshift({
          id: ui.id("material"),
          title: this.data.title.trim(),
          source: this.data.source.trim(),
          note: this.data.note.trim(),
          category: this.data.category.trim(),
          license: this.data.license.trim(),
        });
        return s;
      })
    ) {
      this.setData({ title: "", source: "", note: "" });
      this.refresh();
    }
  },
  async remove(e) {
    if (await ui.confirm("删除这个材料条目？练习历史不受影响。")) {
      ui.update(this, (s) => {
        s.materials = s.materials.filter(
          (m) => m.id !== e.currentTarget.dataset.id,
        );
        return s;
      });
      this.refresh();
    }
  },
  copy(e) {
    wx.setClipboardData({ data: e.currentTarget.dataset.source });
  },
  bankInput(e) {
    this.setData({ bankText: e.detail.value, preview: [], error: "" });
  },
  chooseBank() {
    wx.chooseMessageFile({
      count: 1,
      type: "file",
      extension: ["json"],
      success: (r) => {
        const f = r.tempFiles[0];
        if (f.size > 300000) {
          this.setData({ error: "题库文件限300KB" });
          return;
        }
        wx.getFileSystemManager().readFile({
          filePath: f.path,
          encoding: "utf8",
          success: (r) => {
            this.setData({ bankText: r.data, preview: [] });
            this.previewBank();
          },
          fail: (e) => ui.error(this, e),
        });
      },
      fail: (e) => ui.error(this, e),
    });
  },
  previewBank() {
    try {
      const preview = schema.validateBank(JSON.parse(this.data.bankText));
      d.importLessons(
        store().read(),
        preview,
        catalog.builtIn.map((l) => l.id),
      );
      this.setData({ preview, error: "" });
    } catch (e) {
      this.setData({ preview: [] });
      ui.error(this, e);
    }
  },
  async importBank() {
    if (!this.data.preview.length) return;
    if (
      !(await ui.confirm(
        "确认导入这" +
          this.data.preview.length +
          "组材料？请确认来源与使用许可。",
      ))
    )
      return;
    if (
      ui.update(this, (s) =>
        d.importLessons(
          s,
          this.data.preview,
          catalog.builtIn.map((l) => l.id),
        ),
      )
    ) {
      this.setData({ preview: [], bankText: "", error: "" });
      this.refresh();
      wx.showToast({ title: "已加入练习题库", icon: "success" });
    }
  },
  openLesson(e) {
    ui.go("/pages/exercise/index?id=" + e.currentTarget.dataset.id);
  },
  async removeLesson(e) {
    const id = e.currentTarget.dataset.id,
      s = store().read();
    if (s.drafts[id]) {
      this.setData({ error: "该材料还有草稿，请先完成或在设置中备份后处理" });
      return;
    }
    if (await ui.confirm("移除这个自备练习？已提交历史的题目快照仍会保留。")) {
      ui.update(this, (s) => {
        s.customLessons = (s.customLessons || []).filter((l) => l.id !== id);
        return s;
      });
      this.refresh();
    }
  },
  sample() {
    const bank = {
      format: "ielts-content-v1",
      lessons: [
        {
          id: "my_reading_01",
          version: 1,
          kind: "reading",
          title: "A small library",
          source: "本人原创",
          license: "本人原创，允许课程使用",
          passage: "The library opens on Monday. It closes at six.",
          questions: [
            {
              id: "q1",
              type: "blank",
              prompt: "The library opens on ____. ONE WORD.",
              answers: ["Monday"],
              maxWords: 1,
              explanation: "第一句说明Monday开门。",
            },
          ],
        },
      ],
    };
    this.setData({
      bankText: JSON.stringify(bank, null, 2),
      preview: [],
      error: "",
    });
  },
});
