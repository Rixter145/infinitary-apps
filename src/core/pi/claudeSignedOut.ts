import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { CredentialHealth } from "../accounts/credentialHealth";
import type { AccountRecord } from "./accountVaultTypes";

/**
 * Claude accounts removed here, kept so the same login signing in again takes
 * back its account id and settings: everything that names an account, a
 * project's account rule among it, names that id (docs/claude-client.md,
 * "Several accounts"). Their own file, so no account lookup ever reads one as
 * connected.
 */
const SIGNED_OUT_FILE = "claude-signed-out.json";

export type SignedOutClaudeAccount = {
  /** The login that revives it (`claudeSignInKey`). */
  key: string;
  settings: Pick<
    AccountRecord,
    "id" | "createdAt" | "enabled" | "crewMayUse" | "keepGoingOnCredits"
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
      ...(row.crewMayUse === false ? { crewMayUse: false } : {}),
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

/** The kept id and settings over a fresh sign-in, whose store keeps its own name. */
export function revivedClaudeRecord(
  fresh: AccountRecord,
  kept: SignedOutClaudeAccount,
): AccountRecord {
  const { crewMayUse: _newAccountDefault, ...login } = fresh;
  const { crewMayUse, ...settings } = kept.settings;
  return {
    ...login,
    ...settings,
    storeId: fresh.id,
    ...(crewMayUse === false ? { crewMayUse } : {}),
  };
}

export function dropSignedOutClaude(accountsDir: string, key: string): void {
  writeSignedOutClaude(
    accountsDir,
    readSignedOutClaude(accountsDir).filter((entry) => entry.key !== key),
  );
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
