const { store } = require("../../core/store"),
  d = require("../../core/domain"),
  ui = require("../../core/ui"),
  cloud = require("../../services/cloud");
const history = require("../../core/history");
Page({
  data: {
    stats: {},
    minutes: 0,
    error: "",
    syncStatus: "",
    conflict: null,
    cloud: false,
  },
  onShow() {
    this.refresh();
  },
  refresh() {
    try {
      const stats = d.statistics(store().read());
      this.setData({
        stats,
        minutes: Math.round(stats.seconds / 60),
        cloud: cloud.ready(),
        syncStatus: cloud.state().message,
        conflict: cloud.state().conflict,
        activity: history.activity(store().read(), Date.now()),
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  open(e) {
    ui.go("/pages/" + e.currentTarget.dataset.page + "/index");
  },
  async checkCloud() {
    if (this.data.checking) return;
    this.setData({ checking: true, error: "", connectionStatus: "正在检查…" });
    try {
      const status = await cloud.call("health", {});
      if (!Array.isArray(status.collections))
        throw Error("云函数版本较旧，请重新部署 study");
      const missing = status.collections
        .filter((c) => !c.ready)
        .map((c) => c.name)
        .join("、");
      this.setData({
        connectionStatus:
          (status.databaseReady
            ? "云函数已连接，数据库可读取。"
            : "数据库未就绪：" + missing + "。") +
          (status.speechConfigured
            ? "评测密钥已配置，仍需实际录音验证服务权限。"
            : "尚未配置评测密钥，录音回放仍可使用。"),
      });
    } catch (e) {
      ui.error(this, e);
      this.setData({
        connectionStatus: "未连接成功，请检查 AppID、云环境和云函数部署。",
      });
    } finally {
      this.setData({ checking: false });
    }
  },
  async sync() {
    if (this.data.syncing) return;
    this.setData({ syncing: true, error: "", syncStatus: "正在同步…" });
    try {
      const r = await cloud.sync();
      this.setData({
        conflict: r.status === "conflict" ? r : null,
        syncStatus: r.message || "同步操作已结束",
      });
      this.refresh();
    } catch (e) {
      ui.error(this, e);
      this.setData({ syncStatus: "未同步成功，本地记录保留" });
    } finally {
      this.setData({ syncing: false });
    }
  },
  async resolve(e) {
    if (this.data.syncing) return;
    const choice = e.currentTarget.dataset.choice;
    if (
      !(await ui.confirm(
        choice === "cloud"
          ? "使用云端版本替换本机？本机当前资料会先保存为冲突备份。"
          : "使用本机版本更新云端？云端当前资料会先保存为冲突备份。",
      ))
    )
      return;
    this.setData({ syncing: true });
    try {
      await cloud.resolveConflict(this.data.conflict, choice);
      this.setData({
        conflict: null,
        error: "",
        syncStatus: "冲突已处理，另一份数据已备份",
      });
      this.refresh();
    } catch (err) {
      ui.error(this, err);
    } finally {
      this.setData({ syncing: false });
    }
  },
});
