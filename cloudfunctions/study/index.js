const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const database = cloud.database();
function adapter(database) {
  return {
    async get(collection, id) {
      try {
        const r = await database.collection(collection).doc(id).get();
        if (!r.data) return null;
        const { _id, ...data } = r.data;
        return data;
      } catch (e) {
        if (
          e.errCode === -1 &&
          /not exist|不存在/i.test(e.errMsg || e.message || "")
        )
          return null;
        if (/DOCUMENT_NOT_FOUND/.test(e.code || "")) return null;
        throw e;
      }
    },
    async set(collection, id, data) {
      await database.collection(collection).doc(id).set({ data });
    },
  };
}
const db = {
  ...adapter(database),
  transaction: (fn) => database.runTransaction((tx) => fn(adapter(tx))),
};
const { createService } = require("./service");
const azure = require("./azure-speech");
const configured = () =>
  process.env.SPEECH_PROVIDER === "azure-f0" &&
  process.env.AZURE_SPEECH_TIER === "F0" &&
  !!process.env.AZURE_SPEECH_KEY &&
  !!process.env.AZURE_SPEECH_ENDPOINT;
const handle = createService({
  db,
  configured,
  parseResult: azure.parseResult,
  evaluate: async (input) => {
    if (!configured()) throw Error("尚未配置已确认的Azure F0免费资源");
    return azure.createEvaluator({
      endpoint: process.env.AZURE_SPEECH_ENDPOINT,
      key: process.env.AZURE_SPEECH_KEY,
      tier: process.env.AZURE_SPEECH_TIER,
    })(input);
  },
});
exports.main = async (event) => {
  try {
    const result = await handle(event || {}, cloud.getWXContext().OPENID);
    if (event && event.action === "health")
      result.dependencies = require("./dependency-versions")();
    return result;
  } catch (e) {
    console.error("study failed", e.code || e.errCode || "VALIDATION");
    return {
      error:
        e.message && e.message.length < 150
          ? e.message
          : "云服务未完成，请检查部署配置",
    };
  }
};
