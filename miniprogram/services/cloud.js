const { store } = require("../core/store"),
  ui = require("../core/ui");
const config = require("../config");
function ready() {
  return (
    config.networkServicesEnabled === true && !!getApp().globalData.cloudReady
  );
}
async function call(action, data) {
  if (!ready())
    throw new Error("当前为本地版，云服务已关闭，不会上传或调用评测");
  if (
    (action === "speech" || action === "speechStatus") &&
    config.speechEnabled !== true
  )
    throw Error("真实评测未启用，需先确认免费额度与服务配置");
  let timer;
  let r;
  try {
    r = await Promise.race([
      wx.cloud.callFunction({ name: "study", data: { ...data, action } }),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Error("云服务响应超时，原请求保留待重试")),
          30000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
  if (!r.result || r.result.error)
    throw new Error((r.result && r.result.error) || "云服务未返回结果");
  return r.result;
}
let engine;
function syncEngine() {
  if (!engine)
    engine = require("../core/auto-sync").createSync({
      store: store(),
      storage: {
        get: (k) => wx.getStorageSync(k),
        set: (k, v) => wx.setStorageSync(k, v),
      },
      call,
      id: () => ui.id("sync"),
    });
  return engine;
}
async function sync(options) {
  if (!ready()) throw Error("本地版尚未连接云环境");
  return syncEngine().run(options);
}
async function resolveConflict(conflict, choice) {
  if (!ready()) throw Error("本地版尚未连接云环境");
  return syncEngine().resolve(choice);
}
function state() {
  return engine
    ? engine.state()
    : {
        status: ready() ? "idle" : "disabled",
        message: ready() ? "等待同步" : "未连接免费云环境",
        conflict: null,
      };
}
module.exports = { ready, call, sync, resolveConflict, state };
