import { describe, expect, it } from "vitest";
import {
  compareSemver,
  compareWithHome,
  isAlphaVersion,
  isNewerVersion,
  isOwnVersion,
  isStableVersion,
  parseSemver,
  releaseVersionOf,
  sameAsHome,
} from "./semver";

describe("compareSemver", () => {
  it("orders numeric cores", () => {
    expect(compareSemver("1.2.3", "1.2.2")).toBe(1);
    expect(compareSemver("1.2.3", "1.10.0")).toBe(-1);
    expect(compareSemver("0.1.24", "0.1.24")).toBe(0);
    expect(compareSemver("10.0.0", "9.99.99")).toBe(1);
  });

  it("orders alpha runs numerically, not as text", () => {
    expect(compareSemver("0.1.25-alpha.10", "0.1.25-alpha.2")).toBe(1);
    expect(compareSemver("0.1.25-alpha.2", "0.1.25-alpha.10")).toBe(-1);
    expect(compareSemver("0.1.25-alpha.43", "0.1.25-alpha.43")).toBe(0);
  });

  it("ranks the matching stable above its alphas and the next core above both", () => {
    expect(compareSemver("0.1.25", "0.1.25-alpha.99")).toBe(1);
    expect(compareSemver("0.1.25-alpha.1", "0.1.25")).toBe(-1);
    expect(compareSemver("0.1.26-alpha.1", "0.1.25")).toBe(1);
    expect(compareSemver("0.2.0", "0.1.26-alpha.43")).toBe(1);
  });

  it("never compares an unreadable version", () => {
    for (const bad of ["", "v1.2.3", "1.2", "1.02.3", "1.2.3-alpha.01", " 1.2.3", "latest"]) {
      expect(parseSemver(bad)).toBeNull();
      expect(compareSemver(bad, "0.0.1")).toBeNull();
      expect(isNewerVersion(bad, "0.0.1")).toBe(false);
      expect(isNewerVersion("9.9.9", bad)).toBe(false);
    }
  });
});

describe("channel version shapes", () => {
  it("reads stable and alpha logical versions exactly", () => {
    expect(isStableVersion("0.1.25")).toBe(true);
    expect(isStableVersion("0.1.25-alpha.3")).toBe(false);
    expect(isStableVersion("0.1.25+build")).toBe(false);
    expect(isAlphaVersion("0.1.25-alpha.3")).toBe(true);
    for (const notAlpha of ["0.1.25", "0.1.25-alpha", "0.1.25-alpha.x", "0.1.25-beta.3"]) {
      expect(isAlphaVersion(notAlpha)).toBe(false);
    }
    expect(isAlphaVersion("0.1.25-alpha.3.1")).toBe(false);
    expect(isAlphaVersion("0.1.25-alpha.3+sha")).toBe(false);
  });
});

// A build of its own from a copy of the project carrying upstream's release
// (docs/alpha.md, "Builds of its own").
describe("builds of their own", () => {
  it("reads only X.Y.Z-own.N as a build of its own", () => {
    expect(isOwnVersion("0.8.15-own.21")).toBe(true);
    for (const notOwn of [
      "0.8.15",
      "0.8.15-alpha.2",
      "0.8.15-own",
      "0.8.15-own.x",
      "0.8.15-own.2.1",
      "0.8.15-own.2+sha",
    ]) {
      expect(isOwnVersion(notOwn)).toBe(false);
    }
  });

  it("stands for its upstream release toward other computers, and any other version for itself", () => {
    expect(releaseVersionOf("0.8.15-own.21")).toBe("0.8.15");
    expect(releaseVersionOf("0.8.15-alpha.2")).toBe("0.8.15-alpha.2");
    expect(releaseVersionOf("0.8.15")).toBe("0.8.15");
  });

  // The captain's report: a laptop on the same build of its own, 0.8.19-own.28, read as
  // "older than this computer's" on a home that runs 0.8.19-own.28 too.
  it("matches another computer on the same build of its own, and orders others of its own by N", () => {
    expect(sameAsHome("0.8.19-own.28", "0.8.19-own.28")).toBe(true);
    expect(compareWithHome("0.8.19-own.28", "0.8.19-own.28")).toBe(0);
    expect(sameAsHome("0.8.19-own.27", "0.8.19-own.28")).toBe(false);
    expect(compareWithHome("0.8.19-own.27", "0.8.19-own.28")).toBeLessThan(0);
    expect(compareWithHome("0.8.19-own.29", "0.8.19-own.28")).toBeGreaterThan(0);
  });

  it("compares a published version with the release a home of its own stands for", () => {
    expect(sameAsHome("0.8.19", "0.8.19-own.28")).toBe(true);
    expect(compareWithHome("0.8.18", "0.8.19-own.28")).toBeLessThan(0);
    expect(compareWithHome("0.8.20", "0.8.19-own.28")).toBeGreaterThan(0);
    // A home on a published release still finds a build of its own below it.
    expect(sameAsHome("0.8.19-own.28", "0.8.19")).toBe(false);
    expect(compareWithHome("0.8.19-own.28", "0.8.19")).toBeLessThan(0);
  });
});
