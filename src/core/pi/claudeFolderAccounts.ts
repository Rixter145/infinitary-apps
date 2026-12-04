import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import type { AccountBackend, AccountRef, AccountStatus } from "../accounts/accountBackend";
import type { CredentialHealth } from "../accounts/credentialHealth";
import { readOwnFolder } from "../claude/claudeAuth";
import {
  candidateClaudeFolders,
  claudeFoldersOffered,
  type FolderRefusal,
  folderKey,
  refuseFolder,
  resolvedFolder,
} from "../claude/claudeFolder";
import { claudeLoginEmail, defaultClaudeConfigDir } from "../claude/claudeQuota";
import type { AccountRecord } from "./accountRecord";

/**
 * Claude accounts beyond the default login, each on its own config folder
 * (docs/claude-client.md, "Several accounts"). The vault adds them the way it
 * adds every provider's account; this module owns what is special about a
 * folder: which folders may be offered, the checks an add must pass, and the
 * file the rows are saved in.
 */

/** Where Claude accounts beyond the default login may come from; absent is this computer's own. */
export type ClaudeFoldersOptions = {
  offered?: () => boolean;
  home?: () => string;
  env?: () => NodeJS.ProcessEnv;
  defaultFolder?: () => string;
};

/** The folder inside an account's vault folder where Infinitary makes a Claude folder. */
const MADE_CLAUDE_FOLDER = "claude";

/**
 * Added Claude accounts are saved apart from the registry, which an older
 * build rewrites with only the fields it knows: its own file keeps them
 * across that rewrite, and the older build never reads them, so it skips
 * them (docs/saved-data-compatibility.md).
 */
const CLAUDE_FOLDERS_FILE = "claude-folders.json";

/** Which Claude folder an added account takes: one the person already has, or a new one signed in here. */
export type ClaudeFolderChoice = { adopt: string } | { make: true };

/** A signed-in Claude folder found on this computer, ready to be added. */
export type FoundClaudeFolder = { folder: string; identity?: string; plan?: string };

const FOLDER_REFUSALS: Record<FolderRefusal, () => string> = {
  relative: () => m.accountsFolderRelative(),
  network: () => m.accountsFolderNetwork(),
  default: () => m.accountsFolderDefault({ here: m.placeThisComputer() }),
  connected: () => m.accountsFolderConnected(),
  overlap: () => m.accountsFolderOverlap(),
};

/** What the folder module needs from the vault that holds the rows. */
export type ClaudeFolderHost = {
  options: () => ClaudeFoldersOptions | undefined;
  claudeAccounts: () => AccountRecord[];
  refFor: (account: AccountRecord) => AccountRef;
  status: (accountId: string) => Promise<AccountStatus>;
  backend: () => AccountBackend | undefined;
};

/** What is Claude's own in the vault's add when the new account takes a folder. */
export type ClaudeFolderPlan = {
  configDir: string;
  /** One sign-in at a time holds the folder, not the whole provider. */
  claimKey: string;
  /** Gets the folder its login: an adopted one must have it, a new one is signed in. */
  signIn: (backend: AccountBackend, ref: AccountRef, login: () => Promise<void>) => Promise<void>;
  /** Refuses a sign-in that cannot become an account, else answers the row's own fields. */
  accept: (
    signedIn: CredentialHealth | undefined,
  ) => Promise<Pick<AccountRecord, "configFolder" | "crewMayUse">>;
};

export class ClaudeFolders {
  constructor(private readonly host: ClaudeFolderHost) {}

  /** Whether the person may choose a Claude account's folder here (`claudeFoldersOffered`). */
  offered(): boolean {
    return this.host.options()?.offered?.() ?? claudeFoldersOffered();
  }

  private defaultFolder(): string {
    return resolvedFolder(this.host.options()?.defaultFolder?.() ?? defaultClaudeConfigDir());
  }

  /** Every connected Claude account's folder, the default login's included. */
  private folderOf(account: AccountRecord): string {
    const ref = this.host.refFor(account);
    return ref.configDir ?? readOwnFolder(ref.dir) ?? this.defaultFolder();
  }

  private taken(): string[] {
    return this.host.claudeAccounts().map((account) => this.folderOf(account));
  }

  private async connectedIdentities(): Promise<Set<string>> {
    const labels = new Set<string>();
    for (const account of this.host.claudeAccounts()) {
      const status = await this.host.status(account.id).catch(() => undefined);
      const label = status?.identity?.label;
      if (label) labels.add(label.toLowerCase());
    }
    return labels;
  }

  /**
   * Signed-in Claude folders on this computer that are not connected yet,
   * each by the email and plan its login reports. A folder with no login, the
   * default one, one already connected and one nested with a connected
   * folder are left out, so every entry can be added.
   */
  async found(): Promise<FoundClaudeFolder[]> {
    if (!this.offered()) return [];
    const backend = this.host.backend();
    if (!backend) return [];
    const defaultFolder = this.defaultFolder();
    const taken = this.taken();
    const connectedIdentities = await this.connectedIdentities();
    const home = this.host.options()?.home?.() ?? homedir();
    const env = this.host.options()?.env?.() ?? process.env;
    const found: FoundClaudeFolder[] = [];
    for (const candidate of candidateClaudeFolders(home, env)) {
      if (refuseFolder(candidate, defaultFolder, taken)) continue;
      const folder = resolvedFolder(candidate);
      const health = await backend
        .health({
          providerId: CLAUDE_PROVIDER_ID,
          accountId: "found",
          dir: folder,
          configDir: folder,
        })
        .catch(() => undefined);
      if (!health || health.state === "unsigned" || !health.identity?.label) continue;
      // One account signed in to several folders is offered once it is not connected.
      if (connectedIdentities.has(health.identity.label.toLowerCase())) continue;
      found.push({
        folder,
        identity: health.identity.label,
        ...(health.identity.plan ? { plan: health.identity.plan } : {}),
      });
    }
    return found;
  }

  /**
   * A Claude account beyond the default login, on its own folder: one the
   * person already has signed in (adopted, never signed out or deleted
   * here), or a new one inside the account's vault folder `dir` that the
   * client's own sign-in fills. It starts switched off for crew work.
   * Refuses a folder that cannot be one before anything is made.
   */
  plan(choice: ClaudeFolderChoice, dir: string): ClaudeFolderPlan {
    const adopted = "adopt" in choice;
    const asGiven = adopted ? choice.adopt : join(dir, MADE_CLAUDE_FOLDER);
    const folder = adopted ? resolvedFolder(choice.adopt) : asGiven;
    const defaultFolder = this.defaultFolder();
    // Judged as given: resolving a relative path first would make it absolute and pass.
    const refusal = refuseFolder(asGiven, defaultFolder, this.taken());
    if (refusal) throw new Error(FOLDER_REFUSALS[refusal]());
    const env = this.host.options()?.env?.() ?? process.env;
    let defaultBefore: string | undefined;
    return {
      configDir: folder,
      claimKey: folderKey(folder),
      signIn: async (backend, ref, login) => {
        defaultBefore = await claudeLoginEmail(defaultFolder, env);
        if (adopted) {
          const health = await backend.health(ref);
          if (health.state === "unsigned" || !health.identity?.label)
            throw new Error(m.accountsFolderNoLogin());
        } else {
          mkdirSync(folder, { recursive: true, mode: 0o700 });
          await login();
        }
      },
      accept: async (signedIn) => {
        if (!signedIn || signedIn.state === "unsigned" || !signedIn.identity?.label)
          throw new Error(m.accountsFolderUnfinished());
        if ((await this.connectedIdentities()).has(signedIn.identity.label.toLowerCase()))
          throw new Error(m.accountsFolderAccountConnected());
        if ((await claudeLoginEmail(defaultFolder, env)) !== defaultBefore)
          throw new Error(m.accountsFolderDefaultChanged({ here: m.placeThisComputer() }));
        return { configFolder: adopted ? folder : MADE_CLAUDE_FOLDER, crewMayUse: false };
      },
    };
  }
}

/** The added accounts' saved rows and the pin on one of them. */
export type AddedClaudeAccounts = { accounts: AccountRecord[]; pin?: string };

/** Parts a registry into what the registry file keeps and the added accounts, each with its pin. */
export function splitAddedClaudeAccounts<
  R extends { accounts: AccountRecord[]; pins: Record<string, string> },
>(registry: R): { own: R; added: AddedClaudeAccounts } {
  const accounts = registry.accounts.filter((account) => account.configFolder);
  const pinned = registry.pins[CLAUDE_PROVIDER_ID];
  const pin = accounts.some((account) => account.id === pinned) ? pinned : undefined;
  const own: R = {
    ...registry,
    accounts: registry.accounts.filter((account) => !account.configFolder),
    pins: Object.fromEntries(
      Object.entries(registry.pins).filter(([provider]) => provider !== CLAUDE_PROVIDER_ID || !pin),
    ),
  };
  return { own, added: { accounts, ...(pin ? { pin } : {}) } };
}

/** Reads the added accounts' file; `unread` is a file that is there but could not be read. */
export function readClaudeFoldersFile(accountsDir: string): {
  added?: AddedClaudeAccounts;
  unread: boolean;
} {
  try {
    const raw = JSON.parse(readFileSync(join(accountsDir, CLAUDE_FOLDERS_FILE), "utf8")) as {
      accounts?: unknown;
      pin?: unknown;
    };
    if (!raw || !Array.isArray(raw.accounts)) return { unread: true };
    return {
      added: {
        accounts: raw.accounts as AccountRecord[],
        ...(typeof raw.pin === "string" ? { pin: raw.pin } : {}),
      },
      unread: false,
    };
  } catch (error) {
    return { unread: (error as NodeJS.ErrnoException).code !== "ENOENT" };
  }
}

/** Saves the added accounts; with none, an existing file is rewritten empty so a removal sticks. */
export function writeClaudeFoldersFile(accountsDir: string, added: AddedClaudeAccounts): void {
  const path = join(accountsDir, CLAUDE_FOLDERS_FILE);
  if (added.accounts.length === 0 && !existsSync(path)) return;
  writeFileSync(
    path,
    `${JSON.stringify({ version: 1, accounts: added.accounts, ...(added.pin ? { pin: added.pin } : {}) }, null, 2)}\n`,
    { mode: 0o600 },
  );
  chmodSync(path, 0o600);
}
