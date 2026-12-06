import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { BUILDS_FILE } from "../update/releaseBuilds";
import { publicTagFor } from "../update/updateChannels";
import { PublishedBuilds, publishedAssetName, standInTapFetch } from "./publishedBuilds";

// A Windows home on a build of its own still updates its Ubuntu work
// computers, with its upstream release's package (docs/alpha.md, "Builds of
// its own").
describe("the published builds a build of its own gets", () => {
  it("gets the Ubuntu package of its upstream release, checked", async () => {
    const want = { system: "linux", chip: "x64", kind: "deb" } as const;
    const tag = publicTagFor("0.8.15");
    const asset = publishedAssetName("0.8.15", want);
    if (!tag || !asset) throw new Error("The fixture version is not publishable.");
    const tap = scratchDir("infinitary-own-tap-");
    const deb = randomBytes(4_096);
    const sha256 = createHash("sha256").update(deb).digest("hex");
    mkdirSync(join(tap, tag));
    writeFileSync(join(tap, BUILDS_FILE), JSON.stringify({ schemaVersion: 1, channels: {} }));
    writeFileSync(join(tap, tag, asset), deb);
    writeFileSync(join(tap, tag, `${asset}.sha256`), `${sha256}  ${asset}\n`);
    const builds = new PublishedBuilds({
      version: "0.8.15-own.21",
      dir: scratchDir("infinitary-own-builds-"),
      fetchImpl: standInTapFetch(tap),
    });

    const got = await builds.get(want);

    expect(got.sha256).toBe(sha256);
    expect(readFileSync(got.path).equals(deb)).toBe(true);
  });
});
