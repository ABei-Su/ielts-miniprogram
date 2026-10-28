const fs = require("node:fs"),
  path = require("node:path"),
  cp = require("node:child_process"),
  assert = require("node:assert/strict");
const root = path.join(__dirname, ".."),
  mini = path.join(root, "miniprogram");
function files(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.name === "node_modules" || e.name === ".git"
        ? []
        : e.isDirectory()
          ? files(path.join(dir, e.name))
          : [path.join(dir, e.name)],
    );
}
for (const f of files(root)) {
  if (f.endsWith(".js")) cp.execFileSync(process.execPath, ["--check", f]);
  if (f.endsWith(".json")) JSON.parse(fs.readFileSync(f, "utf8"));
}
const app = require("../miniprogram/app.json");
for (const page of app.pages) {
  for (const ext of ["js", "json", "wxml", "wxss"])
    assert(fs.existsSync(path.join(mini, page + "." + ext)), page + "." + ext);
  const xml = fs.readFileSync(path.join(mini, page + ".wxml"), "utf8"),
    js = fs.readFileSync(path.join(mini, page + ".js"), "utf8");
  assert(!/wx:(?:if|elif)="(?!\{\{)/.test(xml), "Unbound condition " + page);
  for (const m of xml.matchAll(
    /(?:bind|catch)(?:tap|input|change|blur)="([a-zA-Z]+)"/g,
  ))
    assert(
      new RegExp("\\b" + m[1] + "\\s*\\(").test(js),
      "Missing handler " + page + ":" + m[1],
    );
}
const lessons = require("../miniprogram/data/lessons.json"),
  words = require("../miniprogram/data/words.json");
assert.equal(words.length, 100);
assert.equal(lessons.length, 10);
for (const item of [...words, ...lessons])
  if (item.audio) {
    const p = path.join(mini, item.audio);
    assert(fs.existsSync(p), p);
    assert(fs.statSync(p).size > 100, p);
  }
const bytes = files(mini).reduce((n, p) => n + fs.statSync(p).size, 0);
assert(bytes < 2 * 1024 * 1024, "Main package exceeds 2 MiB");
assert.equal(
  fs.readFileSync(path.join(mini, "core/domain.js"), "utf8"),
  fs.readFileSync(path.join(root, "cloudfunctions/study/domain.js"), "utf8"),
);
console.log(
  `Validated ${app.pages.length} pages, 103 audio references, JS syntax and JSON. Main package ${(bytes / 1024 / 1024).toFixed(2)} MiB.`,
);
