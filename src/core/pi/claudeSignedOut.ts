import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AccountBackend } from "../accounts/accountBackend";
import type { AccountRecord } from "./accountRecord";

/**
 * Claude accounts removed here, kept so the same login signing in again takes
 * back its account id and settings: everything that names an account names that
 * id (docs/claude-client.md, "Each Claude account's own folder"). Their own
 * file, so no account lookup ever reads one as connected.
 */
const SIGNED_OUT_FILE = "claude-signed-out.json";

export type SignedOutClaudeAccount = {
  /** The login that revives it: `CredentialStamp.login`, its account and organization. */
  login: string;
  settings: Pick<
    AccountRecord,
    "id" | "createdAt" | "enabled" | "useOn" | "keepGoingOnCredits" | "allowanceReader"
  >;
  /** It held the "prefer for crew work" pin, and no pin was chosen since. */
  pinned?: boolean;
  /** It was the first mate's account, and none was chosen for the first mate since. */
  firstMate?: boolean;
};

function readSignedOutClaude(accountsDir: string): SignedOutClaudeAccount[] {
  try {
    const raw = JSON.parse(readFileSync(join(accountsDir, SIGNED_OUT_FILE), "utf8")) as {
      accounts?: unknown;
    };
    if (!Array.isArray(raw?.accounts)) return [];
    return (raw.accounts as SignedOutClaudeAccount[]).filter(
      (entry) => typeof entry?.login === "string" && typeof entry.settings?.id === "string",
    );
  } catch {
    // Missing or unreadable: the next sign-in is a new account.
    return [];
  }
}

/**
 * Never throws: every write rides on an account change that is already under
 * way or saved, and a memory that cannot be kept must not stop it halfway.
 */
function writeSignedOutClaude(accountsDir: string, accounts: SignedOutClaudeAccount[]): void {
  const path = join(accountsDir, SIGNED_OUT_FILE);
  try {
    writeFileSync(path, `${JSON.stringify({ version: 1, accounts }, null, 2)}\n`, { mode: 0o600 });
    // The mode above applies only to a file it creates.
    chmodSync(path, 0o600);
  } catch (error) {
    console.warn(`[claude] could not save the disconnected accounts: ${String(error)}`);
  }
}

/** The removed account this login brings back, unless its id is connected. */
export function findSignedOutClaude(
  accountsDir: string,
  login: string | undefined,
  connected: readonly AccountRecord[],
): SignedOutClaudeAccount | undefined {
  if (login === undefined) return undefined;
  return readSignedOutClaude(accountsDir).find(
    (entry) =>
      entry.login === login && !connected.some((account) => account.id === entry.settings.id),
  );
}

/**
 * Keeps a removed account's id and settings, never what was observed about its
 * sign-in, such as a cut-off. One login keeps only the account removed last.
 */
export function keepSignedOutClaude(
  accountsDir: string,
  login: string,
  row: AccountRecord,
  held: { pinned: boolean; firstMate?: boolean },
): void {
  const entry: SignedOutClaudeAccount = {
    login,
    settings: {
      id: row.id,
      createdAt: row.createdAt,
      enabled: row.enabled,
      ...(row.useOn ? { useOn: [...row.useOn] } : {}),
      ...(row.keepGoingOnCredits ? { keepGoingOnCredits: true } : {}),
      ...(row.allowanceReader ? { allowanceReader: row.allowanceReader } : {}),
    },
    ...(held.pinned ? { pinned: true } : {}),
    ...(held.firstMate ? { firstMate: true } : {}),
  };
  const others = readSignedOutClaude(accountsDir).filter(
    (other) => other.login !== login && other.settings.id !== row.id,
  );
  writeSignedOutClaude(accountsDir, [...others, entry]);
}

function dropSignedOutClaude(accountsDir: string, login: string): void {
  writeSignedOutClaude(
    accountsDir,
    readSignedOutClaude(accountsDir).filter((entry) => entry.login !== login),
  );
}

/**
 * Saves a fresh sign-in as the removed account it is. Its vault folder takes
 * the kept id; the Claude folder holding the login stays where it is, since
 * the record in the vault folder names it by its full path. Undefined, with
 * nothing changed, when the vault folder cannot be moved: the sign-in is then
 * an ordinary new account.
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
): (AccountRecord & { wasFirstMate?: boolean }) | undefined {
  const record: AccountRecord = { ...fresh, ...kept.settings };
  vault.backend.forget?.(fresh.id);
  try {
    vault.moveStore(fresh.id, record.id);
  } catch (error) {
    console.warn(`[claude] could not bring a disconnected account back: ${String(error)}`);
    return undefined;
  }
  for (const map of vault.seen) moveKey(map, fresh.id, record.id);
  vault.registry.accounts.push(record);
  if (kept.pinned) vault.registry.pins[record.providerId] ??= record.id;
  vault.save();
  dropSignedOutClaude(accountsDir, kept.login);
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
