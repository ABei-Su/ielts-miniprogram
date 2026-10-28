// Ship audited implementation code, without asking the cloud builder to resolve dependencies.
const path = require("node:path");
const fs = require("node:fs");
const esbuild = require("esbuild");
const { isBuiltin } = require("node:module");
const root = path.resolve(__dirname, "..");
const out = path.join(root, "tmp", "cloud-deploy", "study");
fs.mkdirSync(out, { recursive: true });
const result = esbuild.buildSync({
  entryPoints: [path.join(root, "cloudfunctions/study/index.js")],
  outfile: path.join(out, "index.js"),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node16",
  legalComments: "linked",
  metafile: true,
  write: true,
});
// debug catches absence of supports-color; no application dependency may remain external.
const unresolved = Object.values(result.metafile.outputs)
  .flatMap((output) => output.imports)
  .filter(
    (item) =>
      item.external && !isBuiltin(item.path) && item.path !== "supports-color",
  );
if (unresolved.length)
  throw Error("Unbundled runtime dependency: " + JSON.stringify(unresolved));
fs.writeFileSync(
  path.join(root, "tmp", "cloud-deploy", "metafile.json"),
  JSON.stringify(result.metafile, null, 2),
);
console.log("Bundled audited study function:", out);
fs.writeFileSync(
  path.join(out, "package.json"),
  JSON.stringify(
    {
      name: "study",
      version: "0.1.0",
      private: true,
      main: "index.js",
      dependencies: {},
    },
    null,
    2,
  ),
);
fs.copyFileSync(
  path.join(root, "cloudfunctions/study/config.json"),
  path.join(out, "config.json"),
);
fs.writeFileSync(
  path.join(out, "dependency-versions.json"),
  JSON.stringify(
    require("../cloudfunctions/study/dependency-versions")(),
    null,
    2,
  ),
);
