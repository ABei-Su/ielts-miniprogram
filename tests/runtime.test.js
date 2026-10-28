const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
test("mini-program page dependencies use executable JS modules, not JSON require", () => {
  const root = path.join(__dirname, "../miniprogram");
  function visit(p) {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) visit(f);
      else if (f.endsWith(".js"))
        assert(
          !/require\(["'][^"']+\.json["']\)/.test(fs.readFileSync(f, "utf8")),
          f,
        );
    }
  }
  visit(root);
});
