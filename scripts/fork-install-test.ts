// Tests a fork installer the way the person's update runs it, in Windows
// Sandbox, which nothing outlives: installs the previous fork release, when
// one is given, launches it and leaves data, installs the new one over it,
// and checks it starts and keeps that data (docs/fork-checks.md, "A fork
// release"). Exits 0 only when every check passed.
//
// Usage: node scripts/fork-install-test.ts --next <installer.exe> --next-version <X.Y.Z-own.N>
//          [--previous <installer.exe> --previous-version <X.Y.Z-own.N>] --out <folder>

import { execFileSync, spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const SANDBOX = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsSandbox.exe");
const ENABLE =
  "Enable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM -All";
// Two installs and two launches of up to five minutes each, with room for a slow first boot.
const LIMIT_MS = 25 * 60 * 1000;

export type Installer = { installer: string; version: string };
export type InstallTestResult = {
  passed: boolean;
  checks: { name: string; passed: boolean; detail: string }[];
};

export function sandboxConfig(inside: string, out: string): string {
  // No network: the copies under test reach no sign-in or service.
  return `<Configuration>
  <Networking>Disable</Networking>
  <MappedFolders>
    <MappedFolder><HostFolder>${inside}</HostFolder><SandboxFolder>C:\\fork-test\\in</SandboxFolder><ReadOnly>true</ReadOnly></MappedFolder>
    <MappedFolder><HostFolder>${out}</HostFolder><SandboxFolder>C:\\fork-test\\out</SandboxFolder><ReadOnly>false</ReadOnly></MappedFolder>
  </MappedFolders>
  <LogonCommand><Command>powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\\fork-test\\in\\inside-sandbox.ps1</Command></LogonCommand>
</Configuration>
`;
}

export async function forkInstallTest(options: {
  next: Installer;
  previous?: Installer;
  out: string;
}): Promise<InstallTestResult> {
  if (process.platform !== "win32") throw new Error("The install test runs on Windows only.");
  if (!existsSync(SANDBOX))
    throw new Error(
      `Windows Sandbox is off. In an administrator PowerShell run: ${ENABLE}, then restart.`,
    );
  const out = resolve(options.out);
  const work = mkdtempSync(join(tmpdir(), "fork-install-test-"));
  try {
    const inside = join(work, "in");
    mkdirSync(inside);
    mkdirSync(out, { recursive: true });
    for (const name of ["result.json", "log.txt", "before.png", "after.png"])
      rmSync(join(out, name), { force: true });
    const staged = (file: Installer): Installer => {
      copyFileSync(file.installer, join(inside, basename(file.installer)));
      return { installer: basename(file.installer), version: file.version };
    };
    const plan = {
      next: staged(options.next),
      previous: options.previous ? staged(options.previous) : null,
    };
    writeFileSync(join(inside, "plan.json"), JSON.stringify(plan, null, 2));
    copyFileSync(
      fileURLToPath(new URL("./fork-release/inside-sandbox.ps1", import.meta.url)),
      join(inside, "inside-sandbox.ps1"),
    );
    const config = join(work, "fork-install-test.wsb");
    writeFileSync(config, sandboxConfig(inside, out));
    spawn(SANDBOX, [config], { detached: true, stdio: "ignore" }).unref();
    const resultFile = join(out, "result.json");
    const deadline = Date.now() + LIMIT_MS;
    while (!existsSync(resultFile) && Date.now() < deadline)
      await new Promise((done) => setTimeout(done, 5000));
    if (!existsSync(resultFile)) {
      closeSandbox();
      return {
        passed: false,
        checks: [
          {
            name: "sandbox finished",
            passed: false,
            detail: `no result in ${LIMIT_MS / 60000} minutes`,
          },
        ],
      };
    }
    // The sandbox shuts itself down once it wrote the result; give it the time it takes.
    await new Promise((done) => setTimeout(done, 20000));
    closeSandbox();
    // Written by Windows PowerShell, which may lead with a byte-order mark.
    return JSON.parse(
      readFileSync(resultFile, "utf8").replace(/^\uFEFF/, ""),
    ) as InstallTestResult;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// Windows runs one sandbox at a time, so the one still open is the one this test started.
function closeSandbox(): void {
  for (const image of ["WindowsSandboxRemoteSession.exe", "WindowsSandboxClient.exe", "WindowsSandbox.exe"]) {
    try {
      execFileSync("taskkill.exe", ["/F", "/IM", image], { stdio: "ignore" });
    } catch {
      // taskkill exits non-zero when no such process runs.
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      next: { type: "string" },
      "next-version": { type: "string" },
      previous: { type: "string" },
      "previous-version": { type: "string" },
      out: { type: "string" },
    },
  });
  if (
    !values.next ||
    !values["next-version"] ||
    !values.out ||
    Boolean(values.previous) !== Boolean(values["previous-version"])
  ) {
    console.error(
      "Usage: node scripts/fork-install-test.ts --next <exe> --next-version <v> [--previous <exe> --previous-version <v>] --out <folder>",
    );
    process.exit(2);
  }
  const result = await forkInstallTest({
    next: { installer: values.next, version: values["next-version"] },
    ...(values.previous && values["previous-version"]
      ? { previous: { installer: values.previous, version: values["previous-version"] } }
      : {}),
    out: values.out,
  });
  for (const check of result.checks)
    console.log(`${check.passed ? "PASS" : "FAIL"} ${check.name}${check.detail ? `: ${check.detail}` : ""}`);
  console.log(result.passed ? "\nThe install test passed." : "\nThe install test failed.");
  process.exit(result.passed ? 0 : 1);
}
