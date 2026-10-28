const crypto = require("node:crypto"),
  d = require("./domain");
const key = (owner, id) =>
  crypto
    .createHash("sha256")
    .update(owner + ":" + id)
    .digest("hex");
function createService({
  db,
  evaluate,
  configured,
  parseResult = d.speechResult,
  now = Date.now,
}) {
  return async function handle(event, owner) {
    if (!owner) throw Error("需要微信身份");
    if (event.action === "identity") return { owner: key(owner, "identity") };
    if (event.action === "pull") {
      const old = await db.get("study_profiles", key(owner, "profile"));
      return old
        ? { version: old.version, snapshot: old.snapshot }
        : { version: 0, snapshot: null };
    }
    if (event.action === "health") {
      const collections = await Promise.all(
        ["study_profiles", "study_speech", "study_quota"].map(async (name) => {
          try {
            await db.get(name, key(owner, "health"));
            return { name, ready: true };
          } catch (_) {
            return { name, ready: false };
          }
        }),
      );
      return {
        databaseReady: collections.every((c) => c.ready),
        speechConfigured: !!configured(),
        collections,
      };
    }
    if (!d.validId(event.requestId)) throw Error("无效请求编号");
    if (event.action === "sync") {
      const snapshot = d.validateState(event.snapshot);
      if (!Number.isInteger(event.baseVersion) || event.baseVersion < 0)
        throw Error("无效同步版本");
      return db.transaction(async (tx) => {
        const id = key(owner, "profile"),
          old = await tx.get("study_profiles", id),
          decision = d.syncDecision(old, event.baseVersion, event.requestId);
        if (decision === "conflict")
          return {
            status: "conflict",
            version: old.version,
            snapshot: old.snapshot,
          };
        if (decision === "replay") {
          if (d.canonicalJson(old.snapshot) !== d.canonicalJson(snapshot))
            throw Error("重复请求编号的内容不一致");
          return { status: "ok", version: old.version };
        }
        const version = (old ? old.version : 0) + 1;
        await tx.set("study_profiles", id, {
          version,
          requestId: event.requestId,
          snapshot,
          updatedAt: now(),
        });
        return { status: "ok", version };
      });
    }
    const id = key(owner, event.requestId);
    if (event.action === "speechStatus") {
      const job = await db.get("study_speech", id);
      if (!job) throw Error("找不到该请求，请重新录音后提交");
      return job;
    }
    if (event.action !== "speech") throw Error("不支持的操作");
    if (!configured()) throw Error("云端尚未配置英语评测密钥");
    if (
      typeof event.word !== "string" ||
      !/^[A-Za-z][A-Za-z'-]{0,69}$/.test(event.word) ||
      typeof event.audio !== "string" ||
      event.audio.length < 100 ||
      event.audio.length > (event.format === "wav" ? 460000 : 120000) ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(event.audio) ||
      (event.format !== undefined && !["mp3", "wav"].includes(event.format)) ||
      !Number.isFinite(event.duration) ||
      event.duration < 400 ||
      event.duration > 11000
    )
      throw Error("录音格式或目标单词无效");
    const reservation = await db.transaction(async (tx) => {
      const existing = await tx.get("study_speech", id);
      if (existing) return { existing };
      const month = new Date(now() + 8 * 3600000).toISOString().slice(0, 7),
        globalId = key("service-quota", month),
        global = await tx.get("study_quota", globalId);
      if (global && global.seconds + 11 > 12000)
        throw Error("本月服务总预算已用完，停止评测");
      await tx.set("study_quota", globalId, {
        seconds: (global ? global.seconds : 0) + 11,
      });
      const date = new Date(now() + 8 * 3600000).toISOString().slice(0, 10),
        quotaId = key(owner, date),
        quota = await tx.get("study_quota", quotaId);
      if (quota && quota.count >= 30) throw Error("今天已达到30次评测上限");
      const job = {
        status: "pending",
        createdAt: now(),
        message: "请求已受理，请稍后查询同一请求",
      };
      await tx.set("study_quota", quotaId, {
        count: (quota ? quota.count : 0) + 1,
      });
      await tx.set("study_speech", id, job);
      return { job };
    });
    if (reservation.existing) return reservation.existing;
    let job;
    try {
      const raw = await evaluate({
        word: event.word,
        audio: event.audio,
        format: event.format || "mp3",
        sessionId: crypto.randomUUID(),
      });
      job = {
        status: "done",
        createdAt: reservation.job.createdAt,
        result: parseResult(raw),
      };
    } catch (error) {
      job = {
        status: "failed",
        createdAt: reservation.job.createdAt,
        message:
          "评测未完成，本次可能已消耗免费额度。" +
          (error.code
            ? String(error.code).slice(0, 80)
            : "请检查云端配置或网络"),
      };
    }
    await db.set("study_speech", id, job);
    return job;
  };
}
module.exports = { createService };
