import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The version a build of its own carries (docs/alpha.md, "Builds of its
 * own"): `X.Y.Z-own.N`, where X.Y.Z is the newest stable release tag the
 * checked-out commit holds and N counts the commits on its first-parent line
 * since that tag. The count reads only the first-parent line, so a merge of a
 * newer release adds one, however many commits the release brought.
 */
export function ownVersion(dir: string): string {
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  const tag = git("describe", "--tags", "--abbrev=0", "--match", "v[0-9]*", "--exclude", "v*-*", "HEAD");
  const base = tag.slice(1);
  if (!/^\d+\.\d+\.\d+$/.test(base)) throw new Error(`The newest release tag ${tag} names no stable version.`);
  const count = git("rev-list", "--count", "--first-parent", `${tag}..HEAD`);
  return `${base}-own.${count}`;
}

function main(): void {
  process.stdout.write(`${ownVersion(process.cwd())}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
