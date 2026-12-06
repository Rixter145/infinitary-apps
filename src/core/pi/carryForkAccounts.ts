import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { carriedUseOn } from "@shared/carriedAccountLimits";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { CLAUDE_FOLDER_FILE, ownFolderFor, readOwnFolder } from "../claude/claudeAuth";
import type { ProjectStore } from "../storage/projectStore";
import type { SettingsStore } from "../storage/settingsStore";
import type { AccountRecord } from "./accountRecord";
import type { AccountVault } from "./accountVault";
import { carrySignedOutUseOn } from "./claudeSignedOut";

/**
 * This fork once kept further Claude accounts in a file of their own, each on
 * a folder the person chose, and limited accounts from the project's side.
 * These carry both into the upstream shapes: an account with a folder of its
 * own (`ownFolderFor`) and Use on (docs/saved-data-compatibility.md).
 */

/** The fork's own file of further Claude accounts. */
export const FORK_FOLDERS_FILE = "claude-folders.json";
/** Where that file is set aside once carried, so no build reads it twice. */
export const CARRIED_FOLDERS_FILE = "claude-folders.carried.json";

type ForkRow = AccountRecord & { configFolder?: string; storeId?: string };

type SavedRegistry = {
  version: number;
  accounts: ForkRow[];
  pins: Record<string, string>;
};

function readJson(path: string): { value?: unknown; missing: boolean } {
  try {
    return { value: JSON.parse(readFileSync(path, "utf8")), missing: false };
  } catch (error) {
    return { missing: (error as NodeJS.ErrnoException).code === "ENOENT" };
  }
}

function exists(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Gives one row's login the folder upstream reads, without signing in again.
 * A folder the person already had stays where it is and is reached through a
 * link, so their terminal keeps using it and removing the account removes the
 * link alone. A folder Infinitary made is moved.
 */
function carryFolder(vaultDir: string, stored: string, target: string): void {
  // A relative folder is one Infinitary made inside the account's vault folder.
  if (isAbsolute(stored)) {
    // A junction on Windows, which needs no privilege; the type is ignored elsewhere.
    if (!exists(target)) symlinkSync(stored, target, "junction");
  } else {
    const made = join(vaultDir, stored);
    if (!exists(target) && existsSync(made)) {
      try {
        renameSync(made, target);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
        cpSync(made, target, { recursive: true });
        rmSync(made, { recursive: true, force: true });
      }
    }
  }
  writeFileSync(
    join(vaultDir, CLAUDE_FOLDER_FILE),
    `${JSON.stringify({ version: 1, configDir: target })}\n`,
    { mode: 0o600 },
  );
}

/**
 * Moves the fork's further Claude accounts into the registry, each keeping its
 * id, settings and pin. Runs before the vault reads the registry. A row that
 * cannot be carried stays in the fork's file for the next start; a registry
 * that cannot be read is left alone.
 */
export function carryClaudeFolders(
  accountsDir: string,
  terminalFolder: string,
  log: (line: string) => void,
): void {
  const forkPath = join(accountsDir, FORK_FOLDERS_FILE);
  const fork = readJson(forkPath).value as { accounts?: ForkRow[]; pin?: string } | undefined;
  if (!fork || !Array.isArray(fork.accounts)) return;
  const registryPath = join(accountsDir, "registry.json");
  const read = readJson(registryPath);
  const registry = (read.missing ? { version: 1, accounts: [], pins: {} } : read.value) as
    | SavedRegistry
    | undefined;
  if (!registry || !Array.isArray(registry.accounts)) return;
  registry.pins ??= {};
  const left: ForkRow[] = [];
  for (const row of fork.accounts) {
    if (registry.accounts.some((account) => account.id === row.id)) continue;
    try {
      const { configFolder, storeId, ...account } = row;
      const providerDir = join(accountsDir, CLAUDE_PROVIDER_ID);
      const vaultDir = join(providerDir, account.id);
      const savedDir = join(providerDir, storeId ?? account.id);
      if (savedDir !== vaultDir && existsSync(savedDir)) {
        rmSync(vaultDir, { recursive: true, force: true });
        renameSync(savedDir, vaultDir);
      }
      mkdirSync(vaultDir, { recursive: true, mode: 0o700 });
      if (configFolder && !readOwnFolder(vaultDir)) {
        const target = ownFolderFor(terminalFolder, account.id);
        mkdirSync(dirname(target), { recursive: true });
        carryFolder(vaultDir, configFolder, target);
      }
      registry.accounts.push(account);
    } catch (error) {
      // i18n-exempt: a line for the log, never shown
      log(`a Claude account could not be carried over yet: ${(error as Error).message}`);
      left.push(row);
    }
  }
  if (fork.pin && registry.accounts.some((account) => account.id === fork.pin))
    registry.pins[CLAUDE_PROVIDER_ID] = fork.pin;
  writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`, { mode: 0o600 });
  if (left.length === 0) renameSync(forkPath, join(accountsDir, CARRIED_FOLDERS_FILE));
  else
    writeFileSync(forkPath, `${JSON.stringify({ version: 1, accounts: left }, null, 2)}\n`, {
      mode: 0o600,
    });
}

/**
 * Turns every saved project pick and "Crew may use" switch into Use on, once.
 * Each account's own limit is saved before the pick it came from is dropped,
 * so a start cut short carries the rest at the next one. Accounts on other
 * computers are carried as each one reports (`CarriedUseOn`).
 */
export function carryProjectPicks(options: {
  accountsDir: string;
  projects: Pick<ProjectStore, "list" | "repositoriesOf">;
  settings: Pick<
    SettingsStore,
    "getRetiredProjectPick" | "dropRetiredProjectPick" | "setCarriedPicks"
  >;
  vault: Pick<AccountVault, "list" | "carryUseOn">;
}): void {
  const { settings, vault } = options;
  const projects = options.projects
    .list()
    .filter((project) => project.archivedAt === null)
    .map(({ id }) => ({ id, repos: options.projects.repositoriesOf(id).map((repo) => repo.id) }));
  const picks: Record<string, string[]> = {};
  for (const repo of projects.flatMap((project) => project.repos)) {
    const pick = settings.getRetiredProjectPick(repo);
    if (pick) picks[repo] = pick;
  }
  const picked = Object.keys(picks).length > 0;
  for (const account of vault.list()) {
    if (!picked && account.crewMayUse === undefined) continue;
    vault.carryUseOn(account.id, carriedUseOn(account, projects, picks));
  }
  carrySignedOutUseOn(options.accountsDir, picked, (account) =>
    carriedUseOn(account, projects, picks),
  );
  if (!picked) return;
  settings.setCarriedPicks({ projects, picks, computers: {} });
  for (const repo of Object.keys(picks)) settings.dropRetiredProjectPick(repo);
}
