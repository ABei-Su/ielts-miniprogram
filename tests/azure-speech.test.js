const { test } = require("node:test"),
  assert = require("node:assert/strict");
const {
  parseResult,
  validateWav,
  createEvaluator,
} = require("../cloudfunctions/study/azure-speech");
function wav() {
  const b = Buffer.alloc(32044);
  b.write("RIFF");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(32000, 40);
  return b;
}
test("Azure adapter preserves true word/phone score and rejects absence", () => {
  const raw = {
    RecognitionStatus: "Success",
    NBest: [
      {
        AccuracyScore: 72,
        Words: [
          {
            Word: "cat",
            AccuracyScore: 72,
            ErrorType: "Mispronunciation",
            Phonemes: [{ Phoneme: "k", AccuracyScore: 63 }],
          },
        ],
      },
    ],
  };
  const r = parseResult(raw);
  assert.equal(r.accuracy, 72);
  assert.equal(r.phones[0].accuracy, 63);
  assert.equal(r.provider, "Azure Speech");
  assert.throws(() => parseResult({ RecognitionStatus: "NoMatch" }));
  assert.throws(() =>
    parseResult({ RecognitionStatus: "Success", NBest: [{}] }),
  );
});
test("WAV requires actual 16kHz mono 16bit PCM, not a mislabeled MP3", () => {
  assert.equal(validateWav(wav()), 1000);
  assert.throws(() => validateWav(Buffer.from("MP3")));
  const b = wav();
  b.writeUInt32LE(44100, 24);
  assert.throws(() => validateWav(b));
});
test("F0-only adapter sets assessment header, rejects paid config without request", async () => {
  let sent;
  const request = async (url, headers, body) => {
    sent = { url, headers, body };
    return { RecognitionStatus: "Success" };
  };
  assert.throws(() =>
    createEvaluator({
      endpoint: "https://example.cognitiveservices.azure.com",
      key: "test",
      tier: "S0",
      request,
    }),
  );
  const evaluate = createEvaluator({
    endpoint: "https://example.cognitiveservices.azure.com",
    key: "test",
    tier: "F0",
    request,
  });
  await evaluate({
    word: "cat",
    audio: wav().toString("base64"),
    format: "wav",
  });
  const params = JSON.parse(
    Buffer.from(sent.headers["Pronunciation-Assessment"], "base64"),
  );
  assert.equal(params.ReferenceText, "cat");
  assert.equal(params.Granularity, "Phoneme");
  assert.equal(params.EnableProsodyAssessment, false);
  await assert.rejects(
    evaluate({ word: "cat", audio: wav().toString("base64"), format: "mp3" }),
  );
});
