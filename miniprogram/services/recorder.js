// RecorderManager has no portable offStart/offStop APIs. Register one dispatcher
// for the app lifetime, and release the page callback references on unload.
let recorder;
let active;
function manager() {
  if (!recorder) {
    recorder = wx.getRecorderManager();
    recorder.onStart((event) => active && active.start(event));
    recorder.onStop((event) => active && active.stop(event));
    recorder.onError((event) => active && active.error(event));
  }
  return recorder;
}
function subscribe(callbacks) {
  manager();
  active = callbacks;
  return () => {
    if (active === callbacks) active = null;
  };
}
module.exports = { manager, subscribe };
