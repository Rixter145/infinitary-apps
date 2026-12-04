import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type AccountBackend, type AccountRef, statusFromHealth } from "../accounts/accountBackend";
import type { CredentialHealth } from "../accounts/credentialHealth";
import { ClaudeAuthBackend } from "../claude/claudeAuth";
import { resolvedFolder } from "../claude/claudeFolder";
import { appPathsFor } from "../paths";
import { AccountVault } from "./accountVault";
import type { AuthInteractionBridge } from "./piAuth";

const bridge: AuthInteractionBridge = {
  prompt: async () => "answer",
  notify: () => {},
  openExternal: async () => {},
};

/** A home folder as Windows keeps it: `<home>/.claude` is the default login, `<home>/.claude-*` may hold others. */
function world({ offered = true } = {}) {
  const home = scratchDir("infinitary-claude-home-");
  const defaultFolder = join(home, ".claude");
  mkdirSync(defaultFolder, { recursive: true });
  /** The email each folder's login reports; a folder with none is signed out. */
  const logins = new Map<string, string>();
  /** The folders whose login is access set up for Claude Code, which names nobody. */
  const onAccess = new Set<string>();
  let nextSignIn:
    | { email: string }
    | { access: true }
    | "cancel"
    | { email: string; alsoChangeDefault: string } = { email: "first@example.com" };
  let held: Promise<void> = Promise.resolve();
  const folderOf = (ref: AccountRef) => ref.configDir ?? defaultFolder;
  const writeDefaultEmail = (email: string) =>
    writeFileSync(
      join(home, ".claude.json"),
      JSON.stringify({ oauthAccount: { emailAddress: email } }),
    );
  const health = async (ref: AccountRef): Promise<CredentialHealth> => {
    if (onAccess.has(resolvedFolder(folderOf(ref))))
      return { state: "healthy", authType: "oauth", access: "organization" };
    const email = logins.get(resolvedFolder(folderOf(ref)));
    return email
      ? { state: "healthy", authType: "oauth", identity: { label: email, plan: "Max" } }
      : { state: "unsigned" };
  };
  const backend: AccountBackend = {
    id: "claude",
    authTypes: () => ["oauth"],
    login: async (request) => {
      await held;
      const step = nextSignIn;
      if (step === "cancel") throw new Error("The sign-in was cancelled.");
      const folder = resolvedFolder(folderOf(request));
      onAccess.delete(folder);
      logins.delete(folder);
      if ("access" in step) onAccess.add(folder);
      else logins.set(folder, step.email);
      if ("alsoChangeDefault" in step) writeDefaultEmail(step.alsoChangeDefault);
      writeFileSync(join(folderOf(request), ".credentials.json"), "{}");
    },
    logout: async () => ({ login: "kept" }),
    health,
    renew: async () => ({ outcome: "unsupported" }),
    status: async (ref) => statusFromHealth(await health(ref)),
    binding: (ref) =>
      ref.configDir
        ? { via: "own-folder", configDir: ref.configDir, ownSettings: true }
        : { via: "default-login", configDir: defaultFolder },
  };
  const paths = appPathsFor(scratchDir("infinitary-vault-"));
  /** A vault over the same saved accounts, as the next start of the app opens it. */
  const open = () =>
    AccountVault.create(paths, {
      backends: [backend],
      claudeFolders: {
        offered: () => offered,
        home: () => home,
        env: () => ({ HOME: home }),
        defaultFolder: () => defaultFolder,
      },
    });
  const vault = open();
  logins.set(resolvedFolder(defaultFolder), "first@example.com");
  writeDefaultEmail("first@example.com");
  return {
    home,
    defaultFolder,
    paths,
    vault,
    open,
    logins,
    /** Keeps the next sign-ins open until `until` resolves. */
    holdSignIn: (until: Promise<void>) => {
      held = until;
    },
    signInNext: (step: typeof nextSignIn) => {
      nextSignIn = step;
    },
    /** An adoptable folder the person already signed in, outside the app's own folders. */
    ownFolder: (name: string, email?: string) => {
      const folder = join(home, name);
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, ".credentials.json"), `{"secret":"${name}"}`);
      if (email) logins.set(resolvedFolder(folder), email);
      return folder;
    },
  };
}

type World = ReturnType<typeof world>;

async function withFirstAccount(w: World) {
  return w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge);
}

/** Every file under a folder with its content digest, to show a folder was left byte for byte as it was. */
function digestTree(folder: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else out[path] = createHash("sha256").update(readFileSync(path)).digest("hex");
    }
  };
  walk(folder);
  return out;
}

describe("adding a second Claude account", () => {
  it("adopts a folder already signed in, switched off for the crew, beside the default login", async () => {
    const w = world();
    const first = await withFirstAccount(w);
    const adopted = w.ownFolder(".claude-work", "work@example.com");

    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { adopt: adopted },
    });

    expect(second.crewMayUse).toBe(false);
    const views = await w.vault.views();
    expect(views.map((view) => view.identity)).toEqual(["first@example.com", "work@example.com"]);
    expect(views.find((view) => view.id === first.id)?.crewMayUse).toBe(true);
    expect(views.find((view) => view.id === second.id)).toMatchObject({
      crewMayUse: false,
      folder: resolvedFolder(adopted),
    });
    expect(w.vault.binding(second.id)).toMatchObject({
      via: "own-folder",
      configDir: resolvedFolder(adopted),
    });
    expect(w.vault.binding(first.id)).toMatchObject({ via: "default-login" });
  });

  it("signs in a new folder of the app's own and keeps it inside the account's vault folder", async () => {
    const w = world();
    await withFirstAccount(w);
    w.signInNext({ email: "made@example.com" });

    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { make: true },
    });

    const folder = w.vault.claudeConfigDirOf(second.id);
    expect(folder).toBeDefined();
    expect(folder?.startsWith(resolvedFolder(w.paths.accountsDir))).toBe(true);
    expect(existsSync(join(folder as string, ".credentials.json"))).toBe(true);
  });

  it("keeps the added account in its own file, so an older build's rewrite of the registry drops nothing", async () => {
    const w = world();
    await withFirstAccount(w);
    const adopted = w.ownFolder(".claude-work", "work@example.com");
    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { adopt: adopted },
    });

    const registryFile = join(w.paths.accountsDir, "registry.json");
    const registry = JSON.parse(readFileSync(registryFile, "utf8")) as {
      accounts: { id: string }[];
    };
    expect(registry.accounts.some((row) => row.id === second.id)).toBe(false);
    // An older build rewrites registry.json with the accounts it knows.
    writeFileSync(registryFile, JSON.stringify(registry));

    const reloaded = AccountVault.create(w.paths, { backends: [] });
    expect(reloaded.list(CLAUDE_PROVIDER_ID).map((row) => row.id)).toContain(second.id);
    expect(reloaded.claudeConfigDirOf(second.id)).toBe(resolvedFolder(adopted));
    expect(reloaded.crewMayUse(second.id)).toBe(false);
  });

  it("asks which folder when a second account is added with no choice", async () => {
    const w = world();
    await withFirstAccount(w);
    await expect(w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge)).rejects.toThrow(
      m.accountsFolderChoose(),
    );
  });

  it("refuses a second Claude account where the computer keeps one login", async () => {
    const single = world({ offered: false });
    await withFirstAccount(single);
    await expect(
      single.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { make: true } }),
    ).rejects.toThrow(m.accountsFolderOneLogin({ here: m.placeThisComputer() }));
    expect(single.vault.list(CLAUDE_PROVIDER_ID)).toHaveLength(1);
  });
});

describe("a folder that cannot become another account", () => {
  const refused = async (
    pick: (w: World) => string,
    words: (w: World) => string,
    setup?: (w: World) => Promise<void>,
  ) => {
    const w = world();
    await withFirstAccount(w);
    await setup?.(w);
    const connected = w.vault.list(CLAUDE_PROVIDER_ID).length;
    const folder = pick(w);
    await expect(
      w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { adopt: folder } }),
    ).rejects.toThrow(words(w));
    expect(w.vault.list(CLAUDE_PROVIDER_ID)).toHaveLength(connected);
  };

  it("refuses a relative path", () =>
    refused(
      () => "relative-folder",
      () => m.accountsFolderRelative(),
    ));

  it("refuses a folder on another computer", () =>
    refused(
      () => "\\\\server\\share\\claude",
      () => m.accountsFolderNetwork(),
    ));

  it("refuses the default login's own folder", () =>
    refused(
      (w) => w.defaultFolder,
      () => m.accountsFolderDefault({ here: m.placeThisComputer() }),
    ));

  it("refuses a folder already connected", () =>
    refused(
      (w) => join(w.home, ".claude-work"),
      () => m.accountsFolderConnected(),
      async (w) => {
        await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
          claudeFolder: { adopt: w.ownFolder(".claude-work", "work@example.com") },
        });
      },
    ));

  it("refuses a folder inside the default login's folder", () =>
    refused(
      (w) => {
        const inside = join(w.defaultFolder, "nested");
        mkdirSync(inside, { recursive: true });
        w.logins.set(resolvedFolder(inside), "nested@example.com");
        return inside;
      },
      () => m.accountsFolderOverlap(),
    ));

  it("refuses a folder with no login", () =>
    refused(
      (w) => {
        const folder = join(w.home, ".claude-empty");
        mkdirSync(folder);
        return folder;
      },
      () => m.accountsFolderNoLogin(),
    ));

  it("refuses an account that is already connected under another folder", () =>
    refused(
      (w) => w.ownFolder(".claude-same", "first@example.com"),
      () => m.accountsFolderAccountConnected(),
    ));
});

describe("a sign-in that does not finish", () => {
  it("leaves nothing behind when the sign-in is cancelled", async () => {
    const w = world();
    await withFirstAccount(w);
    w.signInNext("cancel");
    const before = readdirSync(join(w.paths.accountsDir, CLAUDE_PROVIDER_ID));

    await expect(
      w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { make: true } }),
    ).rejects.toThrow("cancelled");

    expect(w.vault.list(CLAUDE_PROVIDER_ID)).toHaveLength(1);
    expect(readdirSync(join(w.paths.accountsDir, CLAUDE_PROVIDER_ID))).toEqual(before);
  });

  it("refuses an add that changed the default login's email, and removes the new folder", async () => {
    const w = world();
    await withFirstAccount(w);
    w.signInNext({ email: "other@example.com", alsoChangeDefault: "other@example.com" });
    const before = readdirSync(join(w.paths.accountsDir, CLAUDE_PROVIDER_ID));

    await expect(
      w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { make: true } }),
    ).rejects.toThrow(m.accountsFolderDefaultChanged({ here: m.placeThisComputer() }));

    expect(w.vault.list(CLAUDE_PROVIDER_ID)).toHaveLength(1);
    expect(readdirSync(join(w.paths.accountsDir, CLAUDE_PROVIDER_ID))).toEqual(before);
  });
});

describe("removing an added account", () => {
  it("leaves an adopted folder byte for byte as it was", async () => {
    const w = world();
    await withFirstAccount(w);
    const adopted = w.ownFolder(".claude-work", "work@example.com");
    const before = digestTree(adopted);
    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { adopt: adopted },
    });

    await w.vault.remove(second.id);

    expect(digestTree(adopted)).toEqual(before);
    expect(w.vault.list(CLAUDE_PROVIDER_ID).map((row) => row.id)).not.toContain(second.id);
    const reloaded = AccountVault.create(w.paths, { backends: [] });
    expect(reloaded.list(CLAUDE_PROVIDER_ID).map((row) => row.id)).not.toContain(second.id);
  });

  it("deletes a folder the app made along with the account", async () => {
    const w = world();
    await withFirstAccount(w);
    w.signInNext({ email: "made@example.com" });
    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { make: true },
    });
    const folder = w.vault.claudeConfigDirOf(second.id) as string;
    expect(existsSync(folder)).toBe(true);

    await w.vault.remove(second.id);

    expect(existsSync(folder)).toBe(false);
  });
});

// The ask: signing a Claude account out and in again must not change its id,
// since a project's account rule and the account's own settings go by that id.
describe("signing a removed account in again", () => {
  const adopt = (w: World, folder: string, vault = w.vault) =>
    vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { adopt: folder } });
  const make = (w: World) =>
    w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { make: true } });

  it("keeps the id, Crew may use, the prefer pin and Keep going on credits, across restarts", async () => {
    const w = world();
    await withFirstAccount(w);
    const folder = w.ownFolder(".claude-work", "work@example.com");
    const work = await adopt(w, folder);
    w.vault.setCrewMayUse(work.id, true);
    w.vault.setPin(CLAUDE_PROVIDER_ID, work.id);
    w.vault.setKeepGoingOnCredits(work.id, true);
    await w.vault.remove(work.id);
    expect(w.vault.list(CLAUDE_PROVIDER_ID)).toHaveLength(1);

    const restarted = w.open();
    w.logins.set(resolvedFolder(folder), "Work@Example.com");
    const back = await adopt(w, folder, restarted);

    expect(back.id).toBe(work.id);
    const again = w.open();
    expect(again.list(CLAUDE_PROVIDER_ID).find((row) => row.id === work.id)).toMatchObject({
      createdAt: work.createdAt,
      keepGoingOnCredits: true,
    });
    expect(again.crewMayUse(work.id)).toBe(true);
    expect(again.pinnedAccount(CLAUDE_PROVIDER_ID)).toBe(work.id);
    expect(again.claudeConfigDirOf(work.id)).toBe(resolvedFolder(folder));
  });

  it("keeps the default login's id, turned off as it was left", async () => {
    const w = world();
    const first = await withFirstAccount(w);
    w.vault.setEnabled(first.id, false);
    w.vault.setCrewMayUse(first.id, false);
    await w.vault.remove(first.id);

    const back = await withFirstAccount(w);

    expect(back).toMatchObject({ id: first.id, enabled: false, crewMayUse: false });
    expect(w.vault.binding(first.id)).toMatchObject({ via: "default-login" });
  });

  it("keeps the id each time for a folder the app makes, and removes the folder each time", async () => {
    const w = world();
    await withFirstAccount(w);
    w.signInNext({ email: "made@example.com" });
    const made = await make(w);
    await w.vault.remove(made.id);

    for (let round = 0; round < 2; round += 1) {
      const back = await make(w);
      expect(back.id).toBe(made.id);
      const folder = w.open().claudeConfigDirOf(made.id) as string;
      expect(existsSync(join(folder, ".credentials.json"))).toBe(true);
      await w.vault.remove(made.id);
      expect(existsSync(folder)).toBe(false);
    }
    // The default login's own store is all that is left.
    expect(readdirSync(join(w.paths.accountsDir, CLAUDE_PROVIDER_ID))).toHaveLength(1);
  });

  it("knows the account when its login was already gone at removal", async () => {
    const w = world();
    await withFirstAccount(w);
    const folder = w.ownFolder(".claude-work", "work@example.com");
    const work = await adopt(w, folder);
    w.logins.delete(resolvedFolder(folder));
    await w.vault.remove(work.id);

    w.logins.set(resolvedFolder(folder), "work@example.com");
    expect((await adopt(w, folder)).id).toBe(work.id);
  });

  it("gives a different email a new id, and keeps the removed one for its own email", async () => {
    const w = world();
    await withFirstAccount(w);
    const folder = w.ownFolder(".claude-work", "work@example.com");
    const work = await adopt(w, folder);
    w.vault.setCrewMayUse(work.id, true);
    await w.vault.remove(work.id);

    const other = await adopt(w, w.ownFolder(".claude-other", "other@example.com"));
    expect(other.id).not.toBe(work.id);
    expect(other.crewMayUse).toBe(false);

    expect((await adopt(w, folder)).id).toBe(work.id);
  });

  it("keeps access set up for Claude Code apart from every email", async () => {
    const w = world();
    w.signInNext({ access: true });
    const access = await withFirstAccount(w);
    await w.vault.remove(access.id);

    w.signInNext({ email: "first@example.com" });
    const person = await withFirstAccount(w);
    expect(person.id).not.toBe(access.id);
    await w.vault.remove(person.id);

    w.signInNext({ access: true });
    expect((await withFirstAccount(w)).id).toBe(access.id);
  });

  it("still knows the account after a sign-in that was cancelled", async () => {
    const w = world();
    const first = await withFirstAccount(w);
    await w.vault.remove(first.id);
    w.signInNext("cancel");
    await expect(withFirstAccount(w)).rejects.toThrow("cancelled");

    w.signInNext({ email: "first@example.com" });
    expect((await withFirstAccount(w)).id).toBe(first.id);
  });

  it.each([
    ["another account", true],
    ["no account", false],
  ])("leaves the prefer pin on %s when that was chosen since", async (_name, another) => {
    const w = world();
    await withFirstAccount(w);
    const folder = w.ownFolder(".claude-work", "work@example.com");
    const work = await adopt(w, folder);
    const spare = await adopt(w, w.ownFolder(".claude-spare", "spare@example.com"));
    w.vault.setCrewMayUse(work.id, true);
    w.vault.setCrewMayUse(spare.id, true);
    w.vault.setPin(CLAUDE_PROVIDER_ID, work.id);
    await w.vault.remove(work.id);
    const chosen = another ? spare.id : null;
    w.vault.setPin(CLAUDE_PROVIDER_ID, chosen);

    await adopt(w, folder);

    expect(w.vault.pinnedAccount(CLAUDE_PROVIDER_ID)).toBe(chosen ?? undefined);
  });
});

describe("removing an account whose folder is signing in", () => {
  // Removal deletes only a folder the app made, and each folder runs one
  // sign-in at a time.
  it("is refused until the sign-in ends, then leaves no folder behind", async () => {
    const w = world();
    await withFirstAccount(w);
    w.signInNext({ email: "made@example.com" });
    const made = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { make: true },
    });
    const folder = w.vault.claudeConfigDirOf(made.id) as string;
    let finish = () => {};
    w.holdSignIn(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const signing = w.vault.signIn(made.id, bridge);

    await expect(w.vault.remove(made.id)).rejects.toThrow(
      "A Claude sign-in is already in progress",
    );
    finish();
    await signing;
    await w.vault.remove(made.id);

    expect(existsSync(folder)).toBe(false);
    expect(w.vault.list(CLAUDE_PROVIDER_ID).map((account) => account.id)).not.toContain(made.id);
  });
});

describe("Crew may use", () => {
  it("turns an added account on and off, and ending it removes the prefer pin", async () => {
    const w = world();
    await withFirstAccount(w);
    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { adopt: w.ownFolder(".claude-work", "work@example.com") },
    });
    expect(w.vault.crewMayUse(second.id)).toBe(false);

    w.vault.setCrewMayUse(second.id, true);
    expect(w.vault.crewMayUse(second.id)).toBe(true);
    w.vault.setPin(CLAUDE_PROVIDER_ID, second.id);
    expect(w.vault.pinnedAccount(CLAUDE_PROVIDER_ID)).toBe(second.id);

    w.vault.setCrewMayUse(second.id, false);
    expect(w.vault.crewMayUse(second.id)).toBe(false);
    expect(w.vault.pinnedAccount(CLAUDE_PROVIDER_ID)).toBeUndefined();
    expect(() => w.vault.setPin(CLAUDE_PROVIDER_ID, second.id)).toThrow();
  });

  it("keeps the switch across a restart", async () => {
    const w = world();
    await withFirstAccount(w);
    const second = await w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, {
      claudeFolder: { adopt: w.ownFolder(".claude-work", "work@example.com") },
    });
    w.vault.setCrewMayUse(second.id, true);

    const reloaded = AccountVault.create(w.paths, { backends: [] });
    expect(reloaded.crewMayUse(second.id)).toBe(true);
  });

  it("refuses an account that does not exist", () => {
    expect(() => world().vault.setCrewMayUse("acct_missing", false)).toThrow();
  });
});

describe("folders found on this computer", () => {
  it("offers a signed-in folder by its email and leaves out the default, unsigned and connected ones", async () => {
    const w = world();
    await withFirstAccount(w);
    const work = w.ownFolder(".claude-work", "work@example.com");
    mkdirSync(join(w.home, ".claude-unsigned"));
    w.ownFolder(".claude-twin", "first@example.com");

    const found = await w.vault.foundClaudeFolders();

    expect(found).toEqual([
      { folder: resolvedFolder(work), identity: "work@example.com", plan: "Max" },
    ]);
  });

  /** The captain's ask to merge 0.8.14: its per-account folders stay Infinitary's beside chosen ones. */
  it("never offers an account's own folder for adoption, connected or left behind", async () => {
    const w = world();
    const first = await withFirstAccount(w);
    const own = w.ownFolder(".claude-infinitary-b2f02ad2", "own@example.com");
    writeFileSync(
      join(w.paths.accountsDir, CLAUDE_PROVIDER_ID, first.id, "claude-folder.json"),
      JSON.stringify({ version: 1, configDir: own }),
    );
    w.ownFolder(".claude-infinitary-0c9d1e44", "left@example.com");

    expect(await w.vault.foundClaudeFolders()).toEqual([]);
    await expect(
      w.vault.add(CLAUDE_PROVIDER_ID, "oauth", bridge, { claudeFolder: { adopt: own } }),
    ).rejects.toThrow(m.accountsFolderConnected());
  });

  it("offers nothing where the computer keeps one login", async () => {
    const single = AccountVault.create(appPathsFor(scratchDir("infinitary-vault-")), {
      backends: [],
      claudeFolders: { offered: () => false },
    });
    expect(await single.foundClaudeFolders()).toEqual([]);
  });
});

// SCR-46 part 1: a Claude row may carry its own config folder.
describe("a Claude account's config folder", () => {
  const row = (id: string, folder?: string) => ({
    id,
    providerId: CLAUDE_PROVIDER_ID,
    kind: "subscription_oauth",
    label: id,
    enabled: true,
    createdAt: 1,
    ...(folder ? { configFolder: folder } : {}),
  });

  it("reads an absolute folder as adopted and a relative one as inside the account's vault folder", () => {
    const paths = appPathsFor(scratchDir("infinitary-vault-"));
    const adopted = scratchDir("infinitary-claude-adopted-");
    mkdirSync(paths.accountsDir, { recursive: true });
    writeFileSync(
      join(paths.accountsDir, "registry.json"),
      JSON.stringify({
        version: 1,
        accounts: [row("acct_a", adopted), row("acct_b", "claude"), row("acct_c")],
        pins: {},
      }),
    );
    const vault = AccountVault.create(paths);
    expect(vault.claudeConfigDirOf("acct_a")).toBe(resolvedFolder(adopted));
    expect(vault.claudeConfigDirOf("acct_b")).toBe(
      resolvedFolder(join(paths.accountsDir, CLAUDE_PROVIDER_ID, "acct_b", "claude")),
    );
    expect(vault.claudeConfigDirOf("acct_c")).toBeUndefined();
    expect(vault.claudeConfigDirOf("acct_missing")).toBeUndefined();
  });

  it("binds a folder row to its folder and the default row to the default login", () => {
    const paths = appPathsFor(scratchDir("infinitary-vault-"));
    const adopted = scratchDir("infinitary-claude-adopted-");
    mkdirSync(paths.accountsDir, { recursive: true });
    writeFileSync(
      join(paths.accountsDir, "registry.json"),
      JSON.stringify({
        version: 1,
        accounts: [row("acct_a", adopted), row("acct_c")],
        pins: {},
      }),
    );
    const store = scratchDir("infinitary-claude-default-");
    const vault = AccountVault.create(paths, {
      backends: [
        new ClaudeAuthBackend({
          available: () => true,
          configDir: () => store,
          readStore: async () => ({ state: "absent" }),
        }),
      ],
    });
    expect(vault.binding("acct_a")).toMatchObject({
      via: "own-folder",
      configDir: resolvedFolder(adopted),
    });
    expect(vault.binding("acct_c")).toMatchObject({ via: "default-login" });
  });
});
