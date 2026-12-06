// Fails when the Windows package cannot load koffi, the native addon the host
// reaches the system through.
//
// pnpm leaves out an optional platform package without a word, and a hand
// build can skip the same step, so the installer would ship a program whose
// first koffi load fails at launch. This loads the packaged koffi inside the
// package's own Electron runtime, where the installed app would, and fails
// when the addon is missing, does not load, or the runtime is not the Electron
// the project pins.
//
// Usage: node scripts/check-win-package.mjs [dist/win-unpacked]
// docs/windows.md.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const unpacked = resolve(process.argv[2] ?? "dist/win-unpacked");
const modules = join(unpacked, "resources", "app.asar.unpacked", "node_modules");
const addon = join(modules, "@koromix", "koffi-win32-x64", "win32_x64", "koffi.node");
const pinned = JSON.parse(readFileSync("package.json", "utf8")).devDependencies?.electron?.replace(/^[^\d]*/, "");

function fail(message) {
  console.error(`check-win-package: ${message}`);
  process.exit(1);
}

if (!existsSync(addon)) fail(`koffi's Windows addon is not in the package (${addon}); the optional @koromix/koffi-win32-x64 package was left out of the install.`);
const exe = readdirNamedExe(unpacked);

function readdirNamedExe(folder) {
  const exe = join(folder, "Infinitary.exe");
  if (!existsSync(exe)) fail(`${exe} is missing.`);
  return exe;
}

// Load koffi the way the installed app does, through app.asar, and fail when no
// addon loads. koffi looks in the @koromix package first and falls back to its
// own build folder.
const asar = join(unpacked, "resources", "app.asar", "node_modules", "koffi");
const loadFrom = existsSync(join(unpacked, "resources", "app.asar")) ? asar : join(modules, "koffi");

const folder = mkdtempSync(join(tmpdir(), "win-package-"));
try {
  const out = join(folder, "out.json");
  const probe = join(folder, "probe.cjs");
  writeFileSync(
    probe,
    'const fs=require("fs");try{const k=require(process.argv[2]);k.load;fs.writeFileSync(process.argv[3],JSON.stringify({ok:true,koffi:k.version,electron:process.versions.electron}))}catch(e){fs.writeFileSync(process.argv[3],JSON.stringify({ok:false,error:String(e&&e.message)}))}',
  );
  // The packaged program's own runtime, run as plain Node; the packaged main
  // process may refuse that, so fall back to the Electron the project pins.
  const runtimes = [exe, join("node_modules", "electron", "dist", "electron.exe")].filter((path) => existsSync(path));
  let result;
  for (const runtime of runtimes) {
    spawnSync(runtime, [probe, loadFrom, out], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, timeout: 60_000 });
    if (existsSync(out)) {
      result = JSON.parse(readFileSync(out, "utf8"));
      break;
    }
  }
  if (!result) fail("no Electron runtime could run the koffi load probe.");
  if (!result.ok) fail(`koffi did not load under Electron: ${result.error}`);
  if (pinned && result.electron !== pinned) fail(`koffi loaded under Electron ${result.electron}, but the project pins ${pinned}.`);
  console.log(`check-win-package: koffi ${result.koffi} loads under Electron ${result.electron}.`);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
