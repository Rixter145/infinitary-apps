import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import type { AccountBackend, AccountRef, AccountStatus } from "../accounts/accountBackend";
import type { CredentialHealth } from "../accounts/credentialHealth";
import {
  candidateClaudeFolders,
  claudeFoldersOffered,
  type FolderRefusal,
  folderKey,
  refuseFolder,
  resolvedFolder,
} from "../claude/claudeFolder";
import { claudeLoginEmail, defaultClaudeConfigDir } from "../claude/claudeQuota";
import type { AccountRecord } from "./accountVaultTypes";
import type { MachineLogins } from "./machineLogins";
import type { AuthInteractionBridge } from "./piAuth";

/**
 * Claude accounts beyond the default login, each on its own config folder
 * (docs/claude-client.md, "Several accounts"). The vault owns the registry
 * and the stores; this module owns what is special about a folder: which
 * folders may be offered, the checks an add must pass, and the file the rows
 * are saved in.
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
  storeDir: (accountId: string) => string;
  machineLogins: MachineLogins;
  suggestedLabel: (backend: AccountBackend, ref: AccountRef) => Promise<string>;
  healthOf: (accountId: string) => CredentialHealth | undefined;
  /** Forgets everything an add that failed made: its store folder, caches and client state. */
  abandon: (accountId: string) => void;
  /** Saves a new row. */
  commit: (record: AccountRecord) => void;
};

export class ClaudeFolders {
  constructor(private readonly host: ClaudeFolderHost) {}

  /** Whether this computer may hold more than one Claude account (`claudeFoldersOffered`). */
  offered(): boolean {
    return this.host.options()?.offered?.() ?? claudeFoldersOffered();
  }

  private defaultFolder(): string {
    return resolvedFolder(this.host.options()?.defaultFolder?.() ?? defaultClaudeConfigDir());
  }

  /** Every connected Claude account's folder, the default login's included. */
  private folderOf(account: AccountRecord): string {
    return this.host.refFor(account).configDir ?? this.defaultFolder();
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
   * Adds a Claude account beyond the default login, on its own folder: one
   * the person already has signed in (adopted, never signed out or deleted
   * here), or a new one inside the account's vault folder that the client's
   * own sign-in fills. The account starts switched off for crew work.
   */
  async add(choice: ClaudeFolderChoice, bridge: AuthInteractionBridge): Promise<AccountRecord> {
    const backend = this.host.backend();
    if (!backend) throw new Error("This provider is not available to connect.");
    const id = `acct_${randomBytes(4).toString("hex")}`;
    const dir = this.host.storeDir(id);
    const adopted = "adopt" in choice;
    const asGiven = adopted ? choice.adopt : join(dir, MADE_CLAUDE_FOLDER);
    const folder = adopted ? resolvedFolder(choice.adopt) : asGiven;
    const defaultFolder = this.defaultFolder();
    // Judged as given: resolving a relative path first would make it absolute and pass.
    const refusal = refuseFolder(asGiven, defaultFolder, this.taken());
    if (refusal) throw new Error(FOLDER_REFUSALS[refusal]());
    // One sign-in per folder at a time; a made folder is new, so none runs there yet.
    const releaseLogin = this.host.machineLogins.claim(CLAUDE_PROVIDER_ID, folderKey(folder));
    const ref: AccountRef = {
      providerId: CLAUDE_PROVIDER_ID,
      accountId: id,
      dir,
      configDir: folder,
    };
    const env = this.host.options()?.env?.() ?? process.env;
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const defaultBefore = await claudeLoginEmail(defaultFolder, env);
      if (adopted) {
        const health = await backend.health(ref);
        if (health.state === "unsigned" || !health.identity?.label)
          throw new Error(m.accountsFolderNoLogin());
      } else {
        mkdirSync(folder, { recursive: true, mode: 0o700 });
        await backend.login({ ...ref, type: "oauth", bridge });
      }
      const label = await this.host.suggestedLabel(backend, ref);
      const signedIn = this.host.healthOf(id);
      if (!signedIn || signedIn.state === "unsigned" || !signedIn.identity?.label)
        throw new Error(m.accountsFolderUnfinished());
      if ((await this.connectedIdentities()).has(signedIn.identity.label.toLowerCase()))
        throw new Error(m.accountsFolderAccountConnected());
      if ((await claudeLoginEmail(defaultFolder, env)) !== defaultBefore)
        throw new Error(m.accountsFolderDefaultChanged({ here: m.placeThisComputer() }));
      const record: AccountRecord = {
        id,
        providerId: CLAUDE_PROVIDER_ID,
        kind: "subscription_oauth",
        label,
        enabled: true,
        createdAt: Date.now(),
        lastConnectedAt: Date.now(),
        configFolder: adopted ? folder : MADE_CLAUDE_FOLDER,
        crewMayUse: false,
      };
      this.host.commit(record);
      return { ...record };
    } catch (caught) {
      // Deletes only what this call made: the vault folder, which holds a made Claude folder.
      this.host.abandon(id);
      throw caught;
    } finally {
      releaseLogin?.();
    }
  }
}

/** The added accounts' saved rows and the pin on one of them. */
export type AddedClaudeAccounts = { accounts: AccountRecord[]; pin?: string };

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
