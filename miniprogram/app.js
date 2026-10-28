const config = require("./config");
App({
  globalData: { cloudReady: false, libraryKind: "all" },
  onShow() {
    require("./services/auto-sync").start();
  },
  onHide() {
    require("./services/auto-sync").stop();
  },
  onLaunch() {
    if (config.networkServicesEnabled === true && config.cloudEnv && wx.cloud) {
      try {
        wx.cloud.init({ env: config.cloudEnv, traceUser: false });
        this.globalData.cloudReady = true;
      } catch (e) {
        this.globalData.cloudError = "云环境初始化失败，请检查配置";
      }
    }
  },
});
