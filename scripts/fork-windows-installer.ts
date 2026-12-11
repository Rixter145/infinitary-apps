// Builds this fork's Windows installer on a Windows PC, in place of a
// windows.yml run (docs/fork-checks.md). The version is the build's own,
// X.Y.Z-own.N, so the installed app takes no published update
// (docs/alpha.md, "Builds of its own").
//
// Usage: node scripts/fork-windows-installer.ts

import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ownVersion } from "./own-version.ts";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

if (process.platform !== "win32") {
  console.error("fork-windows-installer: the Windows installer builds on Windows only.");
  process.exit(1);
}

// electron-builder runs `pnpm` by name, so the pnpm that package.json pins goes
// first on the path, for a PC with only Node installed too.
const tools = mkdtempSync(join(tmpdir(), "fork-installer-"));
process.on("exit", () => rmSync(tools, { recursive: true, force: true }));

// Through a shell because pnpm is a .cmd shim here.
const run = (command: string): void => {
  console.log(`\n> ${command}`);
  execSync(command, { cwd: root, stdio: "inherit" });
};

const version = ownVersion(root);
const installer = join(root, "dist", `Infinitary-${version}-windows-x64-setup.exe`);
// An earlier build's installer must not pass for this one if packaging stops short.
rmSync(join(root, "dist"), { recursive: true, force: true });

run(`corepack enable --install-directory "${tools}" pnpm`);
process.env.PATH = `${tools}${delimiter}${process.env.PATH}`;

run("pnpm install --frozen-lockfile");
run("pnpm build");
run(
  `pnpm exec electron-builder --win --config electron-builder.win.yml --publish never -c.extraMetadata.version=${version}`,
);
run("node scripts/check-win-package.mjs dist/win-unpacked");

const sha256 = createHash("sha256").update(readFileSync(installer)).digest("hex");
console.log(`\nBuilt ${installer}\nSHA-256 ${sha256}`);
