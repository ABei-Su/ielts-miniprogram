const { store } = require("./store");
function id(prefix) {
  return (
    (prefix || "e") +
    "_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 10)
  );
}
function error(page, e) {
  const msg = e.message || e.errMsg || "操作未完成，请重试";
  page.setData({ error: msg });
}
function update(page, fn) {
  try {
    const s = store().update(fn);
    page.setData({ error: "" });
    return s;
  } catch (e) {
    error(page, e);
    return null;
  }
}
function date(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function confirm(content) {
  return new Promise((resolve) =>
    wx.showModal({
      title: "请确认",
      content,
      success: (r) => resolve(r.confirm),
      fail: () => resolve(false),
    }),
  );
}
function go(url) {
  wx.navigateTo({ url });
}
module.exports = { id, error, update, date, confirm, go };
