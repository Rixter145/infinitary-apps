// Prepares this fork's release of the commit checked out, which must be on
// the fork's main: builds the Windows installer at the fork's own version,
// checks the Usage headings keep each account's email, tests the installer
// over the fork's latest release in Windows Sandbox, and writes the files
// the release carries. It publishes nothing (docs/fork-checks.md, "A fork
// release").
//
// Usage: node scripts/fork-release.ts [--reuse-build]
//   --reuse-build  takes the installer already in dist/ at this version.

import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { forkInstallTest } from "./fork-install-test.ts";
import { openModuleRunner } from "./moduleRunner.ts";
import { ownVersion } from "./own-version.ts";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const { values } = parseArgs({ options: { "reuse-build": { type: "boolean" } } });

function fail(message: string): never {
  console.error(`fork-release: ${message}`);
  process.exit(1);
}
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const sha256Of = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

if (process.platform !== "win32") fail("a fork release builds on Windows only.");
if (git("status", "--porcelain", "--untracked-files=no"))
  fail("the working copy has uncommitted changes; release a commit as it is on main.");
// A release names the commit its installer came from, and the next version
// counts that commit's first-parent line, so only main's commits are released.
git("fetch", "--quiet");
if (!git("branch", "--remotes", "--contains", "HEAD").split("\n").some((ref) => /\/main$/.test(ref.trim())))
  fail("HEAD is not on the fork's main. Check out main once the update is merged.");

const sourceCommit = git("rev-parse", "HEAD");
const version = ownVersion(root);
const installerName = `Infinitary-${version}-windows-x64-setup.exe`;
const installer = join(root, "dist", installerName);
const out = join(root, "dist", "fork-release");

type OwnReleases = typeof import("../src/core/update/ownReleases.ts");
// The core module loads through Vite, which is closed again before the build
// reinstalls the packages it runs from.
async function withReleases<T>(use: (releases: OwnReleases) => Promise<T> | T): Promise<T> {
  const runner = await openModuleRunner();
  try {
    return await use(await runner.import<OwnReleases>(join(root, "src/core/update/ownReleases.ts")));
  } finally {
    await runner.close();
  }
}

{

  // The fork's latest release, which the installed copies run now.
  const latest = await withReleases(async (releases) => {
    const answer = await fetch(releases.ownBuildsUrl(), { headers: { "User-Agent": "infinitary" } });
    if (answer.status === 404) return null;
    if (!answer.ok) fail(`reading the fork's latest release answered ${answer.status}.`);
    const parsed = releases.parseOwnBuilds(await answer.json());
    if (!parsed) fail("the fork's latest release file is not one its copies would take.");
    return parsed;
  });
  if (latest?.version === version) fail(`${version} is already the fork's latest release.`);

  if (values["reuse-build"]) {
    if (!existsSync(installer)) fail(`no ${installerName} in dist/ to reuse.`);
  } else {
    execFileSync(process.execPath, [join(root, "scripts/fork-windows-installer.ts")], { cwd: root, stdio: "inherit" });
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  // The fork's own standing check after every merge of a newer release (docs/fork-checks.md).
  execSync("pnpm exec vitest run tests/fork-panel-sign-ins.test.ts", { cwd: root, stdio: "inherit" });

  let previous: { installer: string; version: string } | undefined;
  const download = latest?.systems.windows?.x64?.exe;
  if (latest && download) {
    const file = join(out, basename(new URL(download.url).pathname));
    const bytes = await fetch(download.url, { headers: { "User-Agent": "infinitary" } });
    if (!bytes.ok) fail(`downloading ${latest.version}'s installer answered ${bytes.status}.`);
    writeFileSync(file, Buffer.from(await bytes.arrayBuffer()));
    if (sha256Of(file) !== download.sha256) fail(`${latest.version}'s installer does not match its published SHA-256.`);
    previous = { installer: file, version: latest.version };
  }

  console.log(
    previous
      ? `\nTesting ${version} installed over ${previous.version} in Windows Sandbox.`
      : `\nThe fork has no release yet: testing ${version} installed fresh and opened twice in Windows Sandbox.`,
  );
  const tested = await forkInstallTest({
    next: { installer, version },
    ...(previous ? { previous } : {}),
    out: join(out, "install-test"),
  });
  for (const check of tested.checks)
    console.log(`${check.passed ? "PASS" : "FAIL"} ${check.name}${check.detail ? `: ${check.detail}` : ""}`);
  if (!tested.passed) fail("the install test failed; nothing is ready to publish.");
  if (previous) rmSync(previous.installer);

  const sha256 = sha256Of(installer);
  const { builds, asset, tag } = await withReleases((releases) => ({
    builds: releases.ownBuildsFile({ version, sourceCommit, installer: installerName, sha256 }),
    asset: releases.OWN_BUILDS_ASSET,
    tag: releases.ownReleaseTag(version),
  }));
  const buildsFile = join(out, asset);
  writeFileSync(buildsFile, `${JSON.stringify(builds, null, 2)}\n`);
  const release = {
    tag_name: tag,
    target_commitish: sourceCommit,
    name: `Infinitary ${version}`,
    body: previous
      ? `This fork's build at ${sourceCommit}. Tested by installing it over ${previous.version} in Windows Sandbox.\n\nSHA-256 of the installer: ${sha256}`
      : `This fork's build at ${sourceCommit}. Tested by a fresh install in Windows Sandbox.\n\nSHA-256 of the installer: ${sha256}`,
    // Uploaded in this order: the release file last, so no copy reads it before its installer exists.
    assets: [relative(root, installer), relative(root, buildsFile)].map((path) => path.replaceAll("\\", "/")),
  };
  writeFileSync(join(out, "release.json"), `${JSON.stringify(release, null, 2)}\n`);
  console.log(`\nReady to publish ${release.tag_name}: dist/fork-release/release.json names the release and its files.`);
}
