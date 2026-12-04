import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CUT_OFF_CLASSES } from "@shared/authFailure";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import type { CredentialStamp } from "../accounts/credentialHealth";
import type { AccountRecord } from "./accountRecord";
import {
  readClaudeFoldersFile,
  splitAddedClaudeAccounts,
  writeClaudeFoldersFile,
} from "./claudeFolderAccounts";

const REGISTRY_VERSION = 1;

export type Registry = {
  version: number;
  accounts: AccountRecord[];
  /** Per-provider account pin: always wins selection while healthy. */
  pins: Record<string, string>;
};

/** The saved accounts; `unread` says a file is there that could not be read. */
export function loadRegistry(accountsDir: string): { registry: Registry; unread: boolean } {
  const { registry, unread } = readRegistryFile(accountsDir);
  const folders = readClaudeFoldersFile(accountsDir);
  if (folders.added) {
    // The added accounts' own file is the one writer of their rows and pin.
    registry.accounts.push(...folders.added.accounts.map(withReadableCutOff));
    if (folders.added.pin) registry.pins[CLAUDE_PROVIDER_ID] = folders.added.pin;
  }
  return { registry, unread: unread || folders.unread };
}

export function saveRegistry(accountsDir: string, registry: Registry): void {
  const path = registryPath(accountsDir);
  const { own, added } = splitAddedClaudeAccounts(registry);
  writeFileSync(path, `${JSON.stringify(own, null, 2)}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
  writeClaudeFoldersFile(accountsDir, added);
}

function registryPath(accountsDir: string): string {
  return join(accountsDir, "registry.json");
}

function readRegistryFile(accountsDir: string): { registry: Registry; unread: boolean } {
  const empty: Registry = { version: REGISTRY_VERSION, accounts: [], pins: {} };
  try {
    const raw = JSON.parse(readFileSync(registryPath(accountsDir), "utf8")) as Partial<Registry>;
    if (raw && typeof raw === "object" && Array.isArray(raw.accounts)) {
      const registry: Registry = {
        version: REGISTRY_VERSION,
        accounts: raw.accounts.map(withReadableCutOff),
        pins: raw.pins && typeof raw.pins === "object" ? raw.pins : {},
      };
      return { registry, unread: false };
    }
  } catch (error) {
    // Missing or unreadable: start empty (never crash on leftovers), but
    // note a file that is there, so it is never read as no accounts.
    return { registry: empty, unread: (error as NodeJS.ErrnoException).code !== "ENOENT" };
  }
  return { registry: empty, unread: true };
}

/**
 * A row as read from disk, its cut-off kept only in a shape this build
 * knows. A row from before the field has none, which is no cut-off.
 */
function withReadableCutOff(account: AccountRecord): AccountRecord {
  const { cutOff, ...rest } = account;
  if (cutOff === undefined) return account;
  const known =
    cutOff !== null &&
    typeof cutOff === "object" &&
    CUT_OFF_CLASSES.includes(cutOff.class) &&
    typeof cutOff.since === "number" &&
    (cutOff.resetsAt === undefined || typeof cutOff.resetsAt === "number") &&
    (cutOff.leftPercent === undefined || typeof cutOff.leftPercent === "number") &&
    (cutOff.credits === undefined || cutOff.credits === true) &&
    cutOff.stamp !== null &&
    typeof cutOff.stamp === "object";
  if (!known) return rest;
  const stamp: CredentialStamp = {};
  for (const part of ["login", "written", "client"] as const) {
    const value = cutOff.stamp[part];
    if (typeof value === "string") stamp[part] = value;
  }
  return { ...rest, cutOff: { ...cutOff, stamp } };
}
