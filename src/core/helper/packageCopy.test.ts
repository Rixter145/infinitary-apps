import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { userNamespaceAllowed } from "./packageCopy";
import type { TrialWatch } from "./updateTrial";

const POSIX = process.platform !== "win32";

afterEach(() => vi.unstubAllEnvs());

function program(dir: string, name: string, body: string): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, 0o700);
  return file;
}

// Ubuntu 24.04 with the deb installed (INO-96, the XPS's failed 0.8.19 update):
// the package's AppArmor profile lets this run and its children make a user
// namespace, while a process the user's service manager starts, as the kept
// AppImage will be, has no profile and is refused.
function ubuntu(inThisRun: boolean, underManager: boolean): TrialWatch {
  const root = scratchDir("infinitary-userns-");
  const here = join(root, "here");
  const manager = join(root, "manager");
  program(here, "unshare", `exit ${inThisRun ? 0 : 1}`);
  program(manager, "unshare", `exit ${underManager ? 0 : 1}`);
  vi.stubEnv("PATH", `${here}${delimiter}${process.env.PATH ?? ""}`);
  const systemdRun = program(
    root,
    "systemd-run",
    `while [ "$1" != "--" ]; do shift; done; shift\nPATH="${manager}:$PATH" exec "$@"`,
  );
  return {
    wrap: [systemdRun, "--user", "--collect", "--quiet", "--"],
    restart: [],
    reload: () => [],
    unload: () => [],
  };
}

describe.skipIf(!POSIX)("whether the kept AppImage can make a user namespace", () => {
  it("is no when the service manager is refused, though this run, under the package's profile, is not", async () => {
    expect(await userNamespaceAllowed(ubuntu(true, false))).toBe(false);
  });

  it("is yes when the service manager can make one", async () => {
    expect(await userNamespaceAllowed(ubuntu(false, true))).toBe(true);
  });

  it("is no with no service manager to ask", async () => {
    expect(
      await userNamespaceAllowed({ wrap: [], restart: [], reload: () => [], unload: () => [] }),
    ).toBe(false);
  });
});
