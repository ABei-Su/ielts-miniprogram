const words = require("../../data/words"),
  { store } = require("../../core/store"),
  d = require("../../core/domain"),
  ui = require("../../core/ui"),
  cloud = require("../../services/cloud");
const labels = {
  idle: "准备好后，读出这个单词",
  requesting: "等待麦克风授权",
  recording: "正在录音，读完后点击停止",
  ready: "录音完成，可回放或提交评测",
  evaluating: "正在等待真实评测结果",
  done: "本次评测已完成",
  error: "操作未完成，可查看提示后重试",
};
const recorder = require("../../services/recorder");
Page({
  data: {
    word: null,
    state: "idle",
    status: labels.idle,
    error: "",
    path: "",
    result: null,
    cloud: false,
    seconds: 0,
    history: [],
    practice: null,
    selfSaved: false,
  },
  onLoad(o) {
    this.alive = true;
    this.token = 0;
    try {
      const s = store().read(),
        word =
          words.find((w) => w.id === o.id) ||
          s.words.find((w) => w.id === o.id);
      if (!word) throw Error("词条不存在");
      this.setData({
        word,
        cloud: cloud.ready() && require("../../config").speechEnabled === true,
        history: s.speech.filter((r) => r.word === word.word).slice(0, 3),
        practice:
          (
            s.words.find(
              (w) => w.word.toLowerCase() === word.word.toLowerCase(),
            ) || {}
          ).practice || null,
      });
      this.rec = recorder.manager();
      this.player = wx.createInnerAudioContext();
      this.player.onError(() => {
        if (this.alive) this.setData({ error: "无法回放这段音频，请重新录制" });
      });
      this.onStart = () => {
        if (!this.alive || this.data.state !== "requesting") return;
        this.move("GRANTED");
        this.startedAt = Date.now();
        this.interval = setInterval(
          () =>
            this.alive &&
            this.setData({
              seconds: Math.floor((Date.now() - this.startedAt) / 1000),
            }),
          500,
        );
      };
      this.onStop = (r) => {
        clearInterval(this.interval);
        if (!this.alive || this.data.state !== "recording") return;
        this.duration = r.duration;
        this.localSessionId = ui.id("localtake");
        this.move("STOP");
        this.requestId = null;
        this.setData({ path: r.tempFilePath, result: null, selfSaved: false });
      };
      this.onError = (e) => {
        clearInterval(this.interval);
        if (
          this.alive &&
          ["requesting", "recording"].includes(this.data.state)
        ) {
          this.move("FAIL");
          ui.error(
            this,
            new Error("录音失败，请检查麦克风权限后重试：" + (e.errMsg || "")),
          );
        }
      };
      this.releaseRecorder = recorder.subscribe({
        start: this.onStart,
        stop: this.onStop,
        error: this.onError,
      });
    } catch (e) {
      ui.error(this, e);
    }
  },
  onHide() {
    this.token++;
    if (this.rec && ["requesting", "recording"].includes(this.data.state)) {
      this.move("CANCEL");
      this.rec.stop();
    }
    clearInterval(this.interval);
    if (this.player) this.player.stop();
    if (this.data.state === "evaluating") {
      this.move("FAIL");
      this.setData({
        error: "已离开评测页面。返回后可查询同一请求，避免重复提交。",
      });
    }
  },
  onUnload() {
    this.onHide();
    this.alive = false;
    if (this.releaseRecorder) this.releaseRecorder();
    if (this.player) this.player.destroy();
  },
  move(event) {
    const state = d.transition(this.data.state, event);
    this.setData({ state, status: labels[state] });
  },
  async start() {
    if (
      !this.rec ||
      !["idle", "ready", "done", "error"].includes(this.data.state)
    )
      return;
    if (
      this.requestId &&
      !(await ui.confirm(
        "重录会建立新的评测请求。旧请求如已提交，会占用评测额度。是否继续录音？",
      ))
    )
      return;
    this.token++;
    this.move("START");
    this.setData({ error: "", result: null, seconds: 0, path: "" });
    this.requestId = null;
    try {
      await new Promise((resolve, reject) =>
        wx.authorize({ scope: "scope.record", success: resolve, fail: reject }),
      );
      if (!this.alive || this.data.state !== "requesting") return;
      this.player.stop();
      this.rec.start({
        duration: 10000,
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
        format: this.data.cloud ? "wav" : "mp3",
      });
    } catch (e) {
      if (this.alive && this.data.state === "requesting") {
        this.move("FAIL");
        this.setData({
          error: "未获得录音权限。点击“打开权限设置”允许麦克风后重试。",
        });
      }
    }
  },
  stop() {
    if (this.data.state === "recording") this.rec.stop();
  },
  settings() {
    wx.openSetting({});
  },
  play() {
    if (this.data.path) {
      this.player.src = this.data.path;
      this.player.play();
    }
  },
  demo() {
    if (this.data.word.audio) {
      this.player.src = this.data.word.audio;
      this.player.play();
    } else this.setData({ error: "这个手动词条没有内置示范音" });
  },
  async evaluate() {
    if (!this.data.path || !["ready", "error"].includes(this.data.state))
      return;
    if (!cloud.ready()) {
      this.setData({
        error:
          "录音和回放可以离线使用。真实评分需要先配置已确认免费的云环境及评测资源，配置步骤见项目 README。",
      });
      return;
    }
    if (this.duration < 400) {
      this.setData({ error: "录音太短，请清楚读出单词后再提交" });
      return;
    }
    if (
      !(await ui.confirm(
        "将此段录音及目标单词上传至你的云函数，并由Microsoft Azure语音评测服务处理。是否继续？",
      ))
    )
      return;
    const token = ++this.token;
    this.move("SUBMIT");
    this.setData({ error: "" });
    try {
      let result;
      if (this.requestId) {
        result = await cloud.call("speechStatus", {
          requestId: this.requestId,
        });
      } else {
        this.requestId = ui.id("speech");
        const audio = await new Promise((resolve, reject) =>
          wx.getFileSystemManager().readFile({
            filePath: this.data.path,
            encoding: "base64",
            success: (r) => resolve(r.data),
            fail: reject,
          }),
        );
        if (!this.alive || token !== this.token) return;
        result = await cloud.call("speech", {
          requestId: this.requestId,
          word: this.data.word.word,
          audio,
          format: "wav",
          duration: this.duration,
        });
      }
      if (!this.alive || token !== this.token) return;
      if (result.status !== "done")
        throw Error(
          result.message || "请求仍在处理中，请稍后查询；不会自动重新计费",
        );
      const record = {
        ...result.result,
        id: this.requestId,
        wordId: this.data.word.id,
        word: this.data.word.word,
        createdAt: result.createdAt,
      };
      const saved = ui.update(this, (s) => {
        if (!s.speech.some((r) => r.id === record.id)) s.speech.unshift(record);
        return s;
      });
      this.move("SUCCESS");
      this.setData({
        result: record,
        history: saved
          ? saved.speech.filter((r) => r.word === record.word).slice(0, 3)
          : this.data.history,
      });
    } catch (e) {
      if (this.alive && token === this.token) {
        this.move("FAIL");
        ui.error(this, e);
      }
    }
  },
  save() {
    if (
      ui.update(this, (s) => {
        if (!s.words.some((w) => w.word === this.data.word.word))
          s.words.push({ ...this.data.word, createdAt: Date.now() });
        return s;
      })
    )
      wx.showToast({ title: "已收藏", icon: "success" });
  },
  selfReview(e) {
    if (
      !this.data.path ||
      !this.localSessionId ||
      this.data.selfSaved ||
      this.data.state !== "ready"
    )
      return;
    if (this.duration < 400) {
      this.setData({ error: "录音太短，请重新清楚读出单词" });
      return;
    }
    const s = ui.update(this, (s) =>
      d.recordPractice(
        s,
        this.data.word,
        this.localSessionId,
        e.currentTarget.dataset.rating,
        Date.now(),
      ),
    );
    if (s) {
      this.setData({
        selfSaved: true,
        error: "",
        practice: s.words.find(
          (w) => w.word.toLowerCase() === this.data.word.word.toLowerCase(),
        ).practice,
      });
      wx.showToast({ title: "自查已记录", icon: "success" });
    }
  },
});
