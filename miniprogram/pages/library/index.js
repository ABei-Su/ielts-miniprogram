const catalog = require("../../core/catalog"),
  { store } = require("../../core/store"),
  ui = require("../../core/ui");
const types = [
  { id: "all", label: "全部题型" },
  { id: "single", label: "单选" },
  { id: "multi", label: "多选" },
  { id: "tfng", label: "判断" },
  { id: "blank", label: "填空" },
  { id: "writing", label: "写作任务" },
];
Page({
  data: {
    type: "all",
    typeIndex: 0,
    types,
    kind: "all",
    query: "",
    status: "all",
    items: [],
    error: "",
    kinds: [
      { id: "all", label: "全部" },
      { id: "reading", label: "阅读" },
      { id: "listening", label: "听力" },
      { id: "writing", label: "写作" },
    ],
    statuses: [
      { id: "all", label: "全部状态" },
      { id: "draft", label: "继续学习" },
      { id: "new", label: "尚未开始" },
      { id: "done", label: "已完成" },
    ],
  },
  onShow() {
    if (getApp().globalData.libraryKind) {
      this.setData({ kind: getApp().globalData.libraryKind });
      getApp().globalData.libraryKind = null;
    }
    this.refresh();
  },
  refresh() {
    try {
      const lessons = catalog.all();
      const s = store().read(),
        q = this.data.query.toLowerCase();
      this.setData({
        items: lessons
          .map((l) => ({
            ...l,
            status: s.drafts[l.id]
              ? "draft"
              : s.attempts.some((a) => a.lessonId === l.id)
                ? "done"
                : "new",
            statusText: s.drafts[l.id]
              ? "继续学习"
              : s.attempts.some((a) => a.lessonId === l.id)
                ? "已完成，可再练"
                : "尚未开始",
          }))
          .filter(
            (l) =>
              (this.data.kind === "all" || l.kind === this.data.kind) &&
              (this.data.status === "all" || l.status === this.data.status) &&
              (this.data.type === "all" ||
                (this.data.type === "writing"
                  ? l.kind === "writing"
                  : l.questions.some((x) => x.type === this.data.type))) &&
              [
                l.title,
                l.subtitle,
                l.topic,
                ...l.questions.map(
                  (x) =>
                    types.find((t) => t.id === x.type).label + " " + x.type,
                ),
              ]
                .join(" ")
                .toLowerCase()
                .includes(q),
          ),
        error: "",
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  search(e) {
    this.setData({ query: e.detail.value });
    this.refresh();
  },
  kind(e) {
    this.setData({ kind: e.currentTarget.dataset.id });
    this.refresh();
  },
  status(e) {
    this.setData({ status: e.currentTarget.dataset.id });
    this.refresh();
  },
  type(e) {
    const typeIndex = Number(e.detail.value);
    this.setData({ typeIndex, type: types[typeIndex].id });
    this.refresh();
  },
  clear() {
    this.setData({
      query: "",
      kind: "all",
      status: "all",
      type: "all",
      typeIndex: 0,
    });
    this.refresh();
  },
  open(e) {
    ui.go("/pages/exercise/index?id=" + e.currentTarget.dataset.id);
  },
  vocab() {
    ui.go("/pages/vocab/index");
  },
});
