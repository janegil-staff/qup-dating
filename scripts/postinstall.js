// scripts/postinstall.js
// Applies the patches in patches/ (patch-package) after npm install, but only when there is something to patch.
// On the server only the API's production packages are installed (no patch-package, no Expo packages), so it
// skips instead of failing the build. On your computer it patches as before.
const { existsSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");

const root = join(__dirname, "..");
const patchDir = join(root, "patches");
const patches = existsSync(patchDir) ? readdirSync(patchDir).filter((f) => f.endsWith(".patch")) : [];

// "expo-modules-autolinking+58.1.0.patch" → "expo-modules-autolinking"; "@scope+name+1.0.0.patch" → "@scope/name"
const packageOf = (file) => {
  const parts = file.replace(/\.patch$/, "").split("+");
  parts.pop(); // the version
  return parts.join("/");
};
const installed = patches.filter((file) => existsSync(join(root, "node_modules", packageOf(file), "package.json")));

if (!installed.length) {
  console.log("postinstall: none of the patched packages are installed here, nothing to patch.");
  process.exit(0);
}

let bin;
try {
  bin = require.resolve("patch-package/dist/index.js", { paths: [root] });
} catch {
  console.log("postinstall: patch-package isn't installed (production install), skipping patches.");
  process.exit(0);
}

const result = spawnSync(process.execPath, [bin], { cwd: root, stdio: "inherit" });
process.exit(result.status ?? 1);
