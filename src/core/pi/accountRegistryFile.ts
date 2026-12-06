import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { CUT_OFF_CLASSES } from "@shared/authFailure";
import type { CredentialStamp } from "../accounts/credentialHealth";
import type { AccountRecord } from "./accountRecord";

const REGISTRY_VERSION = 1;

/** The vault's `registry.json`; `AccountVault` is its one writer. */
export type Registry = {
  version: number;
  accounts: AccountRecord[];
  /** Per-provider account pin: always wins selection while healthy. */
  pins: Record<string, string>;
};

const noAccounts = (): Registry => ({ version: REGISTRY_VERSION, accounts: [], pins: {} });

/** `unread` marks a file that is there but could not be read, so it is never taken as holding no accounts. */
export function readRegistry(path: string): { registry: Registry; unread: boolean } {
  try {
    const raw = JSON.parse(readFileSync(path, "utf8")) as Partial<Registry>;
    if (raw && typeof raw === "object" && Array.isArray(raw.accounts)) {
      return {
        registry: {
          version: REGISTRY_VERSION,
          accounts: raw.accounts.map(withReadableCutOff),
          pins: raw.pins && typeof raw.pins === "object" ? raw.pins : {},
        },
        unread: false,
      };
    }
  } catch (error) {
    // Missing or unreadable: start empty, never crash on leftovers.
    return { registry: noAccounts(), unread: (error as NodeJS.ErrnoException).code !== "ENOENT" };
  }
  return { registry: noAccounts(), unread: true };
}

export function writeRegistry(path: string, registry: Registry): void {
  writeFileSync(path, `${JSON.stringify(registry, null, 2)}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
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
