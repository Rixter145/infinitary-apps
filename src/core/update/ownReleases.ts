import { isOwnVersion } from "@shared/semver";
import { z } from "zod";
import configuration from "../../../packaging/own-release-source.json" with { type: "json" };
import { type BuildDownload, buildDownloadSchema } from "./releaseBuilds";
import { GIT_COMMIT } from "./updateChannels";

/**
 * A fork's own releases, which a build of its own (`X.Y.Z-own.N`) takes
 * instead of the published channels (docs/alpha.md, "Builds of its own").
 * Each fork release on GitHub, tagged `v<version>`, carries the installer
 * and `own-builds.json`; the reader takes the file from the release GitHub
 * marks latest, so the newest release names the offer with no API read.
 */

export const OWN_BUILDS_ASSET = "own-builds.json";

const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ASSET_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const KIND_ENDING: Record<string, RegExp> = { exe: /\.exe$/ };

export const ownBuildsSchema = z.object({
  schemaVersion: z.literal(1),
  version: z.string(),
  releaseUrl: z.string(),
  sourceCommit: z.string().regex(GIT_COMMIT),
  /** System, then chip, then kind, as the published builds file keys them. */
  systems: z.record(z.string(), z.record(z.string(), z.record(z.string(), buildDownloadSchema))),
});
export type OwnBuilds = z.infer<typeof ownBuildsSchema>;

export type OwnReleaseSource = { repository: string };

/** The fork this build takes its own releases from, named at build time. */
export const ownReleaseSource: OwnReleaseSource = configuration;

export function ownBuildsUrl(source: OwnReleaseSource = ownReleaseSource): string {
  if (!REPOSITORY.test(source.repository)) throw new Error("Invalid own release repository");
  return `https://github.com/${source.repository}/releases/latest/download/${OWN_BUILDS_ASSET}`;
}

export function ownReleaseTag(version: string): string {
  return `v${version}`;
}

export function ownReleasePage(version: string, source: OwnReleaseSource = ownReleaseSource) {
  return `https://github.com/${source.repository}/releases/tag/${ownReleaseTag(version)}`;
}

export function ownDownloadPrefix(version: string, source: OwnReleaseSource = ownReleaseSource) {
  return `https://github.com/${source.repository}/releases/download/${ownReleaseTag(version)}/`;
}

/**
 * Reads an `own-builds.json` payload, or null when it is not one this copy
 * may take: a version that is not a build of its own, a release page that is
 * not that version's release on the fork, or a download outside that release.
 */
export function parseOwnBuilds(
  payload: unknown,
  source: OwnReleaseSource = ownReleaseSource,
): OwnBuilds | null {
  const parsed = ownBuildsSchema.safeParse(payload);
  if (!parsed.success) return null;
  const builds = parsed.data;
  if (!isOwnVersion(builds.version)) return null;
  if (builds.releaseUrl !== ownReleasePage(builds.version, source)) return null;
  const prefix = ownDownloadPrefix(builds.version, source);
  for (const chips of Object.values(builds.systems))
    for (const kinds of Object.values(chips))
      for (const [kind, download] of Object.entries(kinds)) {
        const name = download.url.startsWith(prefix) ? download.url.slice(prefix.length) : "";
        const ending = KIND_ENDING[kind];
        if (!ASSET_NAME.test(name) || (ending && !ending.test(name))) return null;
      }
  return builds;
}

export type OwnOffer = { version: string; url: string; download: BuildDownload | null };

/**
 * The fork's newest release for this system, chip and kind, or null when the
 * fork has published none. A file it refuses throws, as a refused builds
 * file does, so the row says the check failed rather than up to date.
 */
export async function readOwnOffer(
  fetchImpl: typeof fetch,
  where: { system: string; chip: string; kind: string },
  headers: Record<string, string>,
  source: OwnReleaseSource = ownReleaseSource,
): Promise<OwnOffer | null> {
  const response = await fetchImpl(ownBuildsUrl(source), {
    headers: { Accept: "application/json", ...headers },
    redirect: "follow",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Own builds request failed: ${response.status}`);
  const builds = parseOwnBuilds(await response.json(), source);
  if (!builds) throw new Error("Own builds are invalid");
  return {
    version: builds.version,
    url: builds.releaseUrl,
    download: builds.systems[where.system]?.[where.chip]?.[where.kind] ?? null,
  };
}

/**
 * The `own-builds.json` a fork release publishes beside its Windows
 * installer (scripts/fork-release.ts), refused unless this reader would take it.
 */
export function ownBuildsFile(
  options: { version: string; sourceCommit: string; installer: string; sha256: string },
  source: OwnReleaseSource = ownReleaseSource,
): OwnBuilds {
  const file: OwnBuilds = {
    schemaVersion: 1,
    version: options.version,
    releaseUrl: ownReleasePage(options.version, source),
    sourceCommit: options.sourceCommit,
    systems: {
      windows: {
        x64: {
          exe: {
            url: `${ownDownloadPrefix(options.version, source)}${options.installer}`,
            sha256: options.sha256,
          },
        },
      },
    },
  };
  if (!parseOwnBuilds(file, source)) throw new Error("The fork release file would be refused.");
  return file;
}
