import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AccountBackend } from "../accounts/accountBackend";
import type { CredentialHealth } from "../accounts/credentialHealth";
import type { AccountRecord } from "./accountRecord";

/**
 * Claude accounts removed here, kept so the same login signing in again takes
 * back its account id and settings: everything that names an account names that
 * id (docs/claude-client.md, "Each Claude account's own folder"). Their own
 * file, so no account lookup ever reads one as connected.
 */
const SIGNED_OUT_FILE = "claude-signed-out.json";

export type SignedOutClaudeAccount = {
  /** The login that revives it (`claudeSignInKey`). */
  key: string;
  settings: Pick<
    AccountRecord,
    "id" | "createdAt" | "enabled" | "useOn" | "crewMayUse" | "keepGoingOnCredits"
  >;
  /** It held the "prefer for crew work" pin, and no pin was chosen since. */
  pinned?: boolean;
  /** It was the first mate's account, and none was chosen for the first mate since. */
  firstMate?: boolean;
};

/**
 * The login a Claude account is recognised by: its email, whatever its case.
 * Access set up for Claude Code names no person, so it is one login of its own.
 */
export function claudeSignInKey(
  health: Partial<Pick<CredentialHealth, "access" | "identity">> | undefined,
): string | undefined {
  if (health?.access) return "access";
  const email = health?.identity?.label;
  return email ? `email:${email.toLowerCase()}` : undefined;
}

function readSignedOutClaude(accountsDir: string): SignedOutClaudeAccount[] {
  try {
    const raw = JSON.parse(readFileSync(join(accountsDir, SIGNED_OUT_FILE), "utf8")) as {
      accounts?: unknown;
    };
    if (!Array.isArray(raw?.accounts)) return [];
    return (raw.accounts as SignedOutClaudeAccount[]).filter(
      (entry) => typeof entry?.key === "string" && typeof entry.settings?.id === "string",
    );
  } catch {
    // Missing or unreadable: the next sign-in is a new account.
    return [];
  }
}

function writeSignedOutClaude(accountsDir: string, accounts: SignedOutClaudeAccount[]): void {
  const path = join(accountsDir, SIGNED_OUT_FILE);
  writeFileSync(path, `${JSON.stringify({ version: 1, accounts }, null, 2)}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
}

/** The removed account this login brings back, unless its id is connected. */
export function findSignedOutClaude(
  accountsDir: string,
  key: string | undefined,
  connected: readonly AccountRecord[],
): SignedOutClaudeAccount | undefined {
  return readSignedOutClaude(accountsDir).find(
    (entry) => entry.key === key && !connected.some((account) => account.id === entry.settings.id),
  );
}

/**
 * Keeps a removed account's id and settings, never what was observed about its
 * sign-in, such as a cut-off. One login keeps only the account removed last.
 */
export function keepSignedOutClaude(
  accountsDir: string,
  key: string,
  row: AccountRecord,
  held: { pinned: boolean; firstMate?: boolean },
): void {
  const entry: SignedOutClaudeAccount = {
    key,
    settings: {
      id: row.id,
      createdAt: row.createdAt,
      enabled: row.enabled,
      ...(row.useOn ? { useOn: [...row.useOn] } : {}),
      ...(row.keepGoingOnCredits ? { keepGoingOnCredits: true } : {}),
    },
    ...(held.pinned ? { pinned: true } : {}),
    ...(held.firstMate ? { firstMate: true } : {}),
  };
  const others = readSignedOutClaude(accountsDir).filter(
    (other) => other.key !== key && other.settings.id !== row.id,
  );
  writeSignedOutClaude(accountsDir, [...others, entry]);
}

/**
 * The same carry for removed accounts' kept settings as for connected ones
 * (`carryProjectPicks`); `picked` says some project had picked accounts.
 */
export function carrySignedOutUseOn(
  accountsDir: string,
  picked: boolean,
  limitFor: (account: { id: string; crewMayUse?: boolean }) => string[] | undefined,
): void {
  const kept = readSignedOutClaude(accountsDir);
  if (!picked && !kept.some((entry) => entry.settings.crewMayUse !== undefined)) return;
  writeSignedOutClaude(
    accountsDir,
    kept.map((entry) => {
      const { crewMayUse, ...settings } = entry.settings;
      const useOn = settings.useOn ?? limitFor(entry.settings);
      return { ...entry, settings: { ...settings, ...(useOn ? { useOn } : {}) } };
    }),
  );
}

function dropSignedOutClaude(accountsDir: string, key: string): void {
  writeSignedOutClaude(
    accountsDir,
    readSignedOutClaude(accountsDir).filter((entry) => entry.key !== key),
  );
}

/**
 * Saves a fresh sign-in as the removed account it is. Its vault folder takes
 * the kept id; the Claude folder holding the login stays where it is, since
 * the record in the vault folder names it by its full path.
 */
export function reviveSignedOutClaude(
  accountsDir: string,
  fresh: AccountRecord,
  kept: SignedOutClaudeAccount,
  vault: {
    registry: { accounts: AccountRecord[]; pins: Record<string, string> };
    /** What was read about each account, by id. */
    seen: Map<string, unknown>[];
    backend: AccountBackend;
    moveStore: (fromId: string, toId: string) => void;
    save: () => void;
  },
): AccountRecord & { wasFirstMate?: boolean } {
  const record: AccountRecord = { ...fresh, ...kept.settings };
  vault.backend.forget?.(fresh.id);
  vault.moveStore(fresh.id, record.id);
  for (const map of vault.seen) moveKey(map, fresh.id, record.id);
  vault.registry.accounts.push(record);
  if (kept.pinned) vault.registry.pins[record.providerId] ??= record.id;
  vault.save();
  dropSignedOutClaude(accountsDir, kept.key);
  return { ...record, ...(kept.firstMate ? { wasFirstMate: true } : {}) };
}

function moveKey<V>(map: Map<string, V>, from: string, to: string): void {
  const value = map.get(from);
  map.delete(from);
  if (value === undefined) map.delete(to);
  else map.set(to, value);
}

/** Ends one remembered choice on every kept account: the person has chosen again since. */
export function forgetSignedOutChoice(accountsDir: string, choice: "pinned" | "firstMate"): void {
  const kept = readSignedOutClaude(accountsDir);
  if (!kept.some((entry) => entry[choice])) return;
  writeSignedOutClaude(
    accountsDir,
    kept.map(({ [choice]: _chosenAgain, ...entry }) => entry),
  );
}
