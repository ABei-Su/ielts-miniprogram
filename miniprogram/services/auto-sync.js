const cloud = require("./cloud"),
  { store } = require("../core/store"),
  config = require("../config");
let active = false,
  timer = null,
  poll = null,
  unsubscribe = null,
  retries = 0,
  networkHandler = null,
  working = false;
function editorOpen() {
  return (
    typeof getCurrentPages === "function" &&
    getCurrentPages().some(
      (p) =>
        (p.draft && !p.readOnly && !p.data.result) ||
        p.data.active ||
        p.data.add ||
        /pages\/(settings|materials)\//.test(p.route || ""),
    )
  );
}
function schedule(ms) {
  if (!active) return;
  clearTimeout(timer);
  timer = setTimeout(tick, ms);
}
async function tick() {
  if (
    !active ||
    working ||
    !cloud.ready() ||
    ["conflict", "error"].includes(cloud.state().status)
  )
    return;
  working = true;
  try {
    await cloud.sync({ allowPull: !editorOpen() });
    retries = 0;
  } catch (_) {
    if (active && retries < 3) schedule([2000, 5000, 15000][retries++]);
  } finally {
    working = false;
    if (active && typeof getCurrentPages === "function") {
      const pages = getCurrentPages(),
        page = pages[pages.length - 1];
      if (page && typeof page.refresh === "function" && !editorOpen())
        page.refresh();
    }
  }
}
function start() {
  if (active || config.autoSyncEnabled !== true || !cloud.ready()) return;
  active = true;
  retries = 0;
  unsubscribe = store().subscribe(() => schedule(3000));
  networkHandler = (e) => {
    if (e.isConnected) {
      retries = 0;
      schedule(1000);
    }
  };
  if (wx.onNetworkStatusChange) wx.onNetworkStatusChange(networkHandler);
  poll = setInterval(() => {
    if (retries === 0) tick();
  }, 30000);
  schedule(1000);
}
function stop() {
  active = false;
  clearTimeout(timer);
  clearInterval(poll);
  if (unsubscribe) unsubscribe();
  unsubscribe = null;
  if (networkHandler && wx.offNetworkStatusChange)
    wx.offNetworkStatusChange(networkHandler);
  networkHandler = null;
}
module.exports = { start, stop };
