const https = require("node:https");
function validateWav(b) {
  if (
    b.length < 44 ||
    b.toString("ascii", 0, 4) !== "RIFF" ||
    b.toString("ascii", 8, 12) !== "WAVE" ||
    b.readUInt32LE(4) + 8 !== b.length
  )
    throw Error("需要完整WAV录音");
  let fmt = false,
    size = 0;
  for (let i = 12; i + 8 <= b.length;) {
    const name = b.toString("ascii", i, i + 4),
      n = b.readUInt32LE(i + 4),
      p = i + 8;
    if (p + n > b.length) throw Error("WAV数据截断");
    if (name === "fmt ") {
      if (
        n < 16 ||
        b.readUInt16LE(p) !== 1 ||
        b.readUInt16LE(p + 2) !== 1 ||
        b.readUInt32LE(p + 4) !== 16000 ||
        b.readUInt16LE(p + 14) !== 16
      )
        throw Error("录音需16kHz单声道16bit PCM");
      fmt = true;
    }
    if (name === "data") size += n;
    i = p + n + (n % 2);
  }
  if (!fmt || size < 12800 || size > 336000 || size % 2)
    throw Error("录音需0.4—10.5秒");
  return size / 32;
}
function parseResult(raw) {
  if (
    !raw ||
    raw.RecognitionStatus !== "Success" ||
    !Array.isArray(raw.NBest) ||
    !raw.NBest.length
  )
    throw Error("未识别到可评测语音，请重录");
  const best = raw.NBest[0],
    score = (best.PronunciationAssessment || best).AccuracyScore;
  if (!Number.isFinite(score) || score < 0 || score > 100)
    throw Error("服务未返回有效发音分数");
  const phones = (best.Words || [])
    .flatMap((w) =>
      (w.Phonemes || []).map((p) => ({
        phone: p.Phoneme || "",
        accuracy: (p.PronunciationAssessment || p).AccuracyScore,
      })),
    )
    .filter(
      (p) =>
        Number.isFinite(p.accuracy) && p.accuracy >= 0 && p.accuracy <= 100,
    );
  return {
    accuracy: score,
    phones,
    provider: "Azure Speech",
    scale: "Azure-AccuracyScore-en-US-100",
    requestId: raw.Id || "",
    wordFeedback: (best.Words || []).map((w) => ({
      word: w.Word,
      error: (w.PronunciationAssessment || w).ErrorType || "None",
    })),
  };
}
function request(url, headers, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: "POST",
        headers: { ...headers, "Content-Length": body.length },
      },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on("data", (c) => {
          size += c.length;
          if (size > 1048576) res.destroy(Error("评测响应过大"));
          else chunks.push(c);
        });
        res.on("error", reject);
        res.on("end", () => {
          if (res.statusCode !== 200) {
            reject(
              Error(
                "评测服务返回HTTP " +
                  res.statusCode +
                  "，请检查免费资源权限/额度",
              ),
            );
            return;
          }
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch (_) {
            reject(Error("评测响应格式错误"));
          }
        });
      },
    );
    req.setTimeout(25000, () =>
      req.destroy(Error("评测服务超时，请查询原请求，不自动重发")),
    );
    req.on("error", reject);
    req.end(body);
  });
}
function createEvaluator({ endpoint, key, tier, request: send = request }) {
  if (tier !== "F0") throw Error("仅允许已确认的F0免费资源");
  const base = new URL(endpoint);
  if (
    base.protocol !== "https:" ||
    !base.hostname.endsWith(".cognitiveservices.azure.com") ||
    base.username ||
    base.password ||
    base.port
  )
    throw Error("Azure资源地址无效");
  if (!key) throw Error("缺少服务端资源密钥");
  const url = new URL(
    "/stt/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed",
    base,
  );
  return async ({ word, audio, format }) => {
    if (format !== "wav") throw Error("Azure评测需重新录制WAV");
    const bytes = Buffer.from(audio, "base64");
    validateWav(bytes);
    const assessment = {
      ReferenceText: word,
      GradingSystem: "HundredMark",
      Granularity: "Phoneme",
      Dimension: "Comprehensive",
      EnableMiscue: true,
      EnableProsodyAssessment: false,
    };
    return send(
      url,
      {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
        Accept: "application/json",
        "Pronunciation-Assessment": Buffer.from(
          JSON.stringify(assessment),
        ).toString("base64"),
      },
      bytes,
    );
  };
}
module.exports = { validateWav, parseResult, createEvaluator };
