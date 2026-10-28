const d = require("./domain");
const KEY = "ielts-study-room-v1";
function createStore(storage) {
  let state = null;
  const listeners = new Set();
  function notify() {
    for (const fn of listeners) {
      try {
        fn();
      } catch (_) {
        /* Persistence succeeded; observer failures cannot roll it back. */
      }
    }
  }
  function read() {
    if (state) return d.clone(state);
    const raw = storage.get(KEY);
    if (!raw) {
      state = d.emptyState();
      return d.clone(state);
    }
    try {
      state = d.validateState(typeof raw === "string" ? JSON.parse(raw) : raw);
      return d.clone(state);
    } catch (e) {
      throw new Error(
        "学习缓存无法读取。请在“我的”中导出原始备份后恢复，原数据已保留。",
      );
    }
  }
  function update(fn) {
    const before = read();
    const next = d.validateState(fn(d.clone(before)));
    next.revision = before.revision + 1;
    storage.set(KEY, JSON.stringify(next));
    state = next;
    notify();
    return d.clone(next);
  }
  function replace(next) {
    next = d.validateState(next);
    const raw = storage.get(KEY);
    if (raw) storage.set(KEY + "-recovery", raw);
    storage.set(KEY, JSON.stringify(next));
    state = next;
    notify();
    return read();
  }
  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    update,
    replace,
    raw: () => storage.get(KEY),
    recovery: () => storage.get(KEY + "-recovery"),
  };
}
let instance;
function store() {
  if (!instance)
    instance = createStore({
      get: (k) => wx.getStorageSync(k),
      set: (k, v) => wx.setStorageSync(k, v),
    });
  return instance;
}
module.exports = { createStore, store, KEY };
