const d = require("./domain");
const KEY = "ielts-auto-sync-v2";
function fingerprint(s) {
  const x = d.clone(s);
  delete x.revision;
  return d.canonicalJson(x);
}
const transitions = {
  idle: { START: "running" },
  retry: { START: "running" },
  error: { START: "running" },
  conflict: { RESOLVE: "running" },
  running: { OK: "idle", CONFLICT: "conflict", FAIL: "retry", BLOCK: "error" },
};
function createSync({ store, storage, call, id }) {
  let status = "idle",
    conflict = null,
    message = "",
    busy = false;
  function move(event) {
    const next = transitions[status] && transitions[status][event];
    if (!next) throw Error("无效同步状态转换");
    status = next;
  }
  function meta() {
    const m = storage.get(KEY);
    if (!m)
      return {
        machineVersion: 2,
        version: 0,
        owner: "",
        base: null,
        pending: null,
      };
    if (m.machineVersion !== 2 || !Number.isInteger(m.version) || m.version < 0)
      throw Error("同步元数据无效，请保留备份后处理");
    // Normalize previously stored comparison baselines without changing records.
    if (typeof m.base === "string") m.base = fingerprint(JSON.parse(m.base));
    return m;
  }
  function save(m) {
    storage.set(KEY, m);
  }
  function validateRemote(r) {
    if (
      !r ||
      !Number.isInteger(r.version) ||
      r.version < 0 ||
      (r.version > 0 && !r.snapshot)
    )
      throw Error("云端快照协议无效");
    if (r.snapshot) d.validateState(r.snapshot);
    return r;
  }
  function setConflict(r, m) {
    validateRemote(r);
    conflict = { snapshot: r.snapshot, version: r.version, owner: m.owner };
    storage.set(
      "ielts-sync-conflict-backup",
      JSON.stringify({ local: store.read(), cloud: r.snapshot }),
    );
    move("CONFLICT");
    message = "两端记录都有变化，请选择保留版本";
    return state();
  }
  async function identity(m) {
    const identity = await call("identity", {});
    if (!identity || typeof identity.owner !== "string" || !identity.owner)
      throw Error("无法确认云端身份");
    if (m.owner && m.owner !== identity.owner) {
      const e = Error("微信账号已变化，自动同步已停止；请先备份并确认数据归属");
      e.block = true;
      throw e;
    }
    m.owner = identity.owner;
    return m;
  }
  async function send(m) {
    const p = m.pending,
      r = await call("sync", p);
    if (r.status === "conflict") return setConflict(r, m);
    if (
      r.status !== "ok" ||
      !Number.isInteger(r.version) ||
      r.version < p.baseVersion + 1
    )
      throw Error("云端未确认写入版本");
    m.version = r.version;
    m.base = fingerprint(p.snapshot);
    m.pending = null;
    save(m);
    return null;
  }
  function state() {
    return { status, conflict, message };
  }
  async function run({ allowPull = true } = {}) {
    if (busy || status === "conflict") return state();
    busy = true;
    move("START");
    message = "正在同步";
    try {
      const m = await identity(meta());
      if (m.pending) {
        const c = await send(m);
        if (c) return c;
      }
      const before = store.read(),
        local = fingerprint(before),
        r = validateRemote(await call("pull", {}));
      if (fingerprint(store.read()) !== local) {
        move("OK");
        return { ...state(), status: "deferred" };
      }
      const cloud = r.snapshot ? fingerprint(r.snapshot) : null;
      if (cloud === local) {
        m.version = r.version;
        m.base = local;
        save(m);
        move("OK");
        message = "已同步";
        return state();
      }
      const pristine = local === fingerprint(d.emptyState()),
        clean = m.base === local;
      if (r.snapshot && (clean || (!m.base && pristine))) {
        if (!allowPull) {
          move("OK");
          message = "编辑结束后接收云端更新";
          return { ...state(), status: "deferred" };
        }
        const next = d.clone(r.snapshot);
        next.revision = before.revision + 1;
        store.replace(next);
        m.version = r.version;
        m.base = fingerprint(next);
        save(m);
        move("OK");
        message = "已接收云端记录";
        return state();
      }
      if (r.version !== m.version || (r.snapshot && !m.base))
        return setConflict(r, m);
      m.pending = { baseVersion: m.version, requestId: id(), snapshot: before };
      save(m);
      const c = await send(m);
      if (c) return c;
      move("OK");
      message = "已同步";
      return state();
    } catch (e) {
      move(e.block ? "BLOCK" : "FAIL");
      message = e.message;
      throw e;
    } finally {
      busy = false;
    }
  }
  async function resolve(choice) {
    if (busy || status !== "conflict" || !conflict)
      throw Error("没有可处理的同步冲突");
    if (!["cloud", "local"].includes(choice)) throw Error("无效冲突选择");
    busy = true;
    move("RESOLVE");
    try {
      const m = await identity(meta()),
        before = store.read(),
        remote = validateRemote(await call("pull", {}));
      if (remote.version !== conflict.version) return setConflict(remote, m);
      if (fingerprint(store.read()) !== fingerprint(before))
        throw Error("本机正在修改，请重新选择");
      storage.set(
        "ielts-sync-conflict-backup",
        JSON.stringify({ local: before, cloud: remote.snapshot }),
      );
      if (choice === "cloud") {
        if (!remote.snapshot) throw Error("云端没有可恢复的快照");
        const next = d.clone(remote.snapshot);
        next.revision = before.revision + 1;
        store.replace(next);
        m.version = remote.version;
        m.base = fingerprint(next);
        m.pending = null;
        save(m);
      } else {
        m.pending = {
          baseVersion: remote.version,
          requestId: id(),
          snapshot: before,
        };
        save(m);
        const c = await send(m);
        if (c) return c;
      }
      conflict = null;
      move("OK");
      message = "冲突已处理，另一版本已备份";
      return state();
    } catch (e) {
      move(e.block ? "BLOCK" : "FAIL");
      message = e.message;
      throw e;
    } finally {
      busy = false;
    }
  }
  return { run, resolve, state };
}
module.exports = { createSync, fingerprint };
