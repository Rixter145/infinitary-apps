import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const fold = (path) => (process.platform === "win32" ? path.toLowerCase() : path);

/** Whether `path` is `parent` or lies under it, by name alone. */
export function isWithin(parent, path) {
  const rest = relative(fold(resolve(parent)), fold(resolve(path)));
  return rest === "" || (!rest.startsWith(`..${sep}`) && rest !== ".." && !isAbsolute(rest));
}

export const overlaps = (a, b) => isWithin(a, b) || isWithin(b, a);

export const samePath = (a, b) => fold(resolve(a)) === fold(resolve(b));

/** True when `path` or any folder above it is a link or junction. */
export function passesThroughLink(path) {
  for (let at = resolve(path); at !== dirname(at); at = dirname(at)) {
    if (lstatSync(at).isSymbolicLink()) return true;
  }
  return false;
}

export function realPath(path) {
  return realpathSync.native(path);
}

/** Folders whose contents a tool installed: not anyone's own project files or secrets. */
const INSTALLED = new Set(["node_modules", ".venv", "venv", "site-packages"]);

const PROJECT_FILE =
  /^(package\.json|pyproject\.toml|setup\.py|requirements\.txt|cargo\.toml|go\.mod|pom\.xml|build\.gradle|gemfile|composer\.json|makefile|\.gitignore)$|\.(csproj|sln)$/i;

const SECRET_FILE =
  /^(\.env(\.(?!(example|sample|template|dist)$)[\w-]+)*|auth\.json|credentials(\.json)?|\.credentials(\.json)?|client_secret.*\.json|\.netrc|id_(rsa|ed25519|ecdsa)|.*\.(pem|key|p12|pfx))$/i;

const LOADABLE = /\.(exe|dll|node|pyd)$/i;

const isBareRepository = (names) =>
  names.has("HEAD") && names.has("objects") && names.has("refs") && names.has("config");

/**
 * Everything the rules ask about a folder's contents, read without following
 * any link. Throws when anything in it cannot be read, since an unread part
 * could hold unsaved work.
 */
export function scanFolder(root) {
  const found = { bytes: 0, repositories: [], bare: [], projects: [], secrets: [], images: [] };
  const walk = (dir, repository, installed) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    const names = new Set(entries.map((entry) => entry.name));
    let inside = repository;
    if (names.has(".git")) {
      found.repositories.push(dir);
      inside = dir;
    } else if (!repository && !installed && isBareRepository(names)) {
      found.bare.push(dir);
    }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      // A junction reads as a link here, so nothing behind it is walked.
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        walk(path, inside, installed || INSTALLED.has(entry.name));
        continue;
      }
      found.bytes += lstatSync(path).size;
      if (process.platform === "win32" && LOADABLE.test(entry.name)) found.images.push(path);
      if (installed) continue;
      if (SECRET_FILE.test(entry.name)) found.secrets.push({ path, repository: inside });
      if (!inside && PROJECT_FILE.test(entry.name)) found.projects.push(path);
    }
  };
  walk(root, null, false);
  return found;
}
