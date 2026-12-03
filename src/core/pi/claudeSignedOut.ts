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

export function readSignedOutClaude(accountsDir: string): SignedOutClaudeAccount[] {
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

export function writeSignedOutClaude(
  accountsDir: string,
  accounts: SignedOutClaudeAccount[],
): void {
  const path = join(accountsDir, SIGNED_OUT_FILE);
  writeFileSync(path, `${JSON.stringify({ version: 1, accounts }, null, 2)}\n`, { mode: 0o600 });
  chmodSync(path, 0o600);
}

/** Keeps a removed account; one login keeps only the account removed last. */
export function keepSignedOutClaude(accountsDir: string, entry: SignedOutClaudeAccount): void {
  const others = readSignedOutClaude(accountsDir).filter(
    (other) => other.key !== entry.key && other.settings.id !== entry.settings.id,
  );
  writeSignedOutClaude(accountsDir, [...others, entry]);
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
