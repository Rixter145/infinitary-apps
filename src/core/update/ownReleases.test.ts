import { UPDATE_NOTICES } from "@shared/updateWords";
import { describe, expect, it } from "vitest";
import { ownBuildsFile, ownBuildsUrl, parseOwnBuilds } from "./ownReleases";
import { createUpdateChecker } from "./updateChecker";
import type { WindowsInstallPlan } from "./windowsInstall";

// The fork's ask: each fork release reaches its Windows copies as one-click
// Update and restart, as a published release does (docs/alpha.md, "Builds of
// its own"), and never a published release in its place.
const FORK = { repository: "Rixter145/infinitary-apps" };
const FEED =
  "https://github.com/Rixter145/infinitary-apps/releases/latest/download/own-builds.json";

function ownBuilds(version: string, installerUrl?: string) {
  return {
    schemaVersion: 1,
    version,
    releaseUrl: `https://github.com/Rixter145/infinitary-apps/releases/tag/v${version}`,
    sourceCommit: "c".repeat(40),
    systems: {
      windows: {
        x64: {
          exe: {
            url:
              installerUrl ??
              `https://github.com/Rixter145/infinitary-apps/releases/download/v${version}/Infinitary-${version}-windows-x64-setup.exe`,
            sha256: "d".repeat(64),
          },
        },
      },
    },
  };
}

function forkCopy(currentVersion: string, feed: { status: number; body?: unknown }) {
  const requests: string[] = [];
  const installed: WindowsInstallPlan[] = [];
  const updates = createUpdateChecker({
    currentVersion,
    channel: () => "stable",
    windows: { chip: "x64" },
    ownSource: FORK,
    fetchImpl: (async (url: string | URL | Request) => {
      requests.push(String(url));
      if (String(url) !== FEED) throw new Error(`A build of its own read ${String(url)}`);
      return new Response(JSON.stringify(feed.body ?? null), { status: feed.status });
    }) as typeof fetch,
    openExternal: () => {},
    installWindows: async (plan, beforeReplace) => {
      await beforeReplace?.();
      installed.push(plan);
    },
  });
  return { updates, requests, installed };
}

describe("a build of its own on Windows takes its fork's own releases", () => {
  it("reads the fork's latest release file", () => {
    expect(ownBuildsUrl(FORK)).toBe(FEED);
  });

  it("offers the fork's newer build and installs its installer in one click", async () => {
    const f = forkCopy("0.8.20-own.33", { status: 200, body: ownBuilds("0.8.20-own.35") });
    expect(await f.updates.checkNow()).toMatchObject({
      latestVersion: "0.8.20-own.35",
      updateAvailable: true,
      install: { asksPassword: false, restarts: true },
    });
    expect((await f.updates.checkNow()).notice).toBeUndefined();
    expect(await f.updates.install()).toEqual({ ok: true });
    expect(f.installed).toEqual([
      {
        version: "0.8.20-own.35",
        channel: "stable",
        download: {
          url: "https://github.com/Rixter145/infinitary-apps/releases/download/v0.8.20-own.35/Infinitary-0.8.20-own.35-windows-x64-setup.exe",
          sha256: "d".repeat(64),
        },
        page: "https://github.com/Rixter145/infinitary-apps/releases/tag/v0.8.20-own.35",
      },
    ]);
    expect(new Set(f.requests)).toEqual(new Set([FEED]));
  });

  it("offers a fork build on a newer upstream release over a higher count on the older one", async () => {
    const f = forkCopy("0.8.20-own.40", { status: 200, body: ownBuilds("0.8.21-own.1") });
    expect(await f.updates.checkNow()).toMatchObject({
      latestVersion: "0.8.21-own.1",
      updateAvailable: true,
    });
  });

  it("stays put on the fork's own version, saying it is a build of its own", async () => {
    const f = forkCopy("0.8.20-own.35", { status: 200, body: ownBuilds("0.8.20-own.35") });
    const status = await f.updates.checkNow();
    expect(status).toMatchObject({ updateAvailable: false, notice: UPDATE_NOTICES.own });
    expect(status.install).toBeUndefined();
  });

  it("offers nothing while the fork has published no release", async () => {
    const f = forkCopy("0.8.20-own.33", { status: 404 });
    expect(await f.updates.checkNow()).toMatchObject({
      updateAvailable: false,
      latestVersion: null,
      notice: UPDATE_NOTICES.own,
    });
    expect(await f.updates.install()).toMatchObject({ ok: false });
  });

  it("refuses a file whose installer lies outside that version's fork release", async () => {
    const elsewhere = "https://example.com/Infinitary-0.8.20-own.35-windows-x64-setup.exe";
    const f = forkCopy("0.8.20-own.33", {
      status: 200,
      body: ownBuilds("0.8.20-own.35", elsewhere),
    });
    const status = await f.updates.checkNow();
    expect(status.updateAvailable).toBe(false);
    expect(status.install).toBeUndefined();
    expect(await f.updates.install()).toMatchObject({ ok: false });
    expect(f.installed).toEqual([]);
  });
});

describe("the fork's release file", () => {
  it("refuses a published version, which would replace the fork's changes", () => {
    const published = { ...ownBuilds("0.8.21"), version: "0.8.21" };
    expect(parseOwnBuilds(published, FORK)).toBeNull();
  });

  it("refuses a release page of another version", () => {
    const body = { ...ownBuilds("0.8.20-own.35"), version: "0.8.20-own.36" };
    expect(parseOwnBuilds(body, FORK)).toBeNull();
  });
});

describe("the release file a fork release writes", () => {
  it("is the file its copies read, naming the installer in that version's release", () => {
    const written = ownBuildsFile(
      {
        version: "0.8.20-own.35",
        sourceCommit: "c".repeat(40),
        installer: "Infinitary-0.8.20-own.35-windows-x64-setup.exe",
        sha256: "d".repeat(64),
      },
      FORK,
    );
    expect(parseOwnBuilds(JSON.parse(JSON.stringify(written)), FORK)).toEqual(
      ownBuilds("0.8.20-own.35"),
    );
  });

  it("refuses to write a published version", () => {
    expect(() =>
      ownBuildsFile(
        {
          version: "0.8.21",
          sourceCommit: "c".repeat(40),
          installer: "a.exe",
          sha256: "d".repeat(64),
        },
        FORK,
      ),
    ).toThrow();
  });
});
