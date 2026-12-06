import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { describe, expect, it } from "vitest";
import { accountDir, fakeClient, fakeStore } from "../../../tests/helpers/claudeAuthClient";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { ClaudeAuthBackend, ownFolderFor } from "../claude/claudeAuth";
import { appPathsFor } from "../paths";
import { openInMemoryDatabase } from "../storage/db";
import { ProjectStore, SCRATCH_PROJECT_ID } from "../storage/projectStore";
import { SettingsStore } from "../storage/settingsStore";
import { AccountVault } from "./accountVault";
import {
  CARRIED_FOLDERS_FILE,
  carryClaudeFolders,
  carryProjectPicks,
  FORK_FOLDERS_FILE,
} from "./carryForkAccounts";

/**
 * Accounts and limits this fork saved before it took upstream's own folders
 * and Use on. The ask: added accounts carry over without signing in again,
 * and saved project picks become Use on lists.
 */

/** A further Claude account as the fork saved it in its own file. */
const forkRow = (id: string, more: Record<string, unknown>) => ({
  id,
  providerId: CLAUDE_PROVIDER_ID,
  kind: "subscription_oauth",
  label: "work@example.com",
  enabled: true,
  createdAt: 1_790_000_000_000,
  ...more,
});

function forkSave(rows: object[], pin?: string) {
  const terminal = accountDir("carry-terminal");
  const { accountsDir } = appPathsFor(scratchDir("infinitary-carry-"));
  mkdirSync(accountsDir, { recursive: true });
  writeFileSync(
    join(accountsDir, FORK_FOLDERS_FILE),
    JSON.stringify({ version: 1, accounts: rows, ...(pin ? { pin } : {}) }),
  );
  const client = fakeClient();
  const backend = new ClaudeAuthBackend({
    run: client.run,
    available: () => true,
    readStore: fakeStore,
    configDir: () => terminal,
  });
  const ref = (id: string) => ({
    providerId: CLAUDE_PROVIDER_ID,
    accountId: id,
    dir: join(accountsDir, CLAUDE_PROVIDER_ID, id),
  });
  const registry = () => JSON.parse(readFileSync(join(accountsDir, "registry.json"), "utf8"));
  const carry = () => carryClaudeFolders(accountsDir, terminal, () => {});
  return { terminal, accountsDir, client, backend, ref, registry, carry };
}

describe("a Claude account the fork added", () => {
  it("keeps its id, pin and login on a folder the person already had, which Disconnect leaves signed in", async () => {
    const chosen = accountDir("carry-chosen");
    writeFileSync(join(chosen, "credential"), "the-work-login");
    const save = forkSave([forkRow("acct_aa11", { configFolder: chosen })], "acct_aa11");

    save.carry();

    expect(save.registry().accounts).toEqual([forkRow("acct_aa11", {})]);
    expect(save.registry().pins).toEqual({ [CLAUDE_PROVIDER_ID]: "acct_aa11" });
    expect(existsSync(join(save.accountsDir, FORK_FOLDERS_FILE))).toBe(false);
    expect(existsSync(join(save.accountsDir, CARRIED_FOLDERS_FILE))).toBe(true);
    const linked = ownFolderFor(save.terminal, "acct_aa11");
    expect(save.backend.binding(save.ref("acct_aa11"))).toEqual({
      via: "own-folder",
      configDir: linked,
    });
    expect(readFileSync(join(linked, "credential"), "utf8")).toBe("the-work-login");

    await save.backend.logout(save.ref("acct_aa11"));

    expect(save.client.calls.filter((call) => call.args[1] === "logout")).toEqual([]);
    expect(existsSync(linked)).toBe(false);
    expect(readFileSync(join(chosen, "credential"), "utf8")).toBe("the-work-login");
  });

  it("moves a folder Infinitary made, from the store the row named, with its login", () => {
    const save = forkSave([forkRow("acct_bb22", { configFolder: "claude", storeId: "acct_old" })]);
    const made = join(save.accountsDir, CLAUDE_PROVIDER_ID, "acct_old", "claude");
    mkdirSync(made, { recursive: true });
    writeFileSync(join(made, "credential"), "the-made-login");

    save.carry();

    const target = ownFolderFor(save.terminal, "acct_bb22");
    expect(readFileSync(join(target, "credential"), "utf8")).toBe("the-made-login");
    expect(existsSync(made)).toBe(false);
    expect(save.backend.binding(save.ref("acct_bb22"))).toEqual({
      via: "own-folder",
      configDir: target,
    });
  });
});

describe("limits the fork saved", () => {
  it("become each account's Use on, once", () => {
    const save = forkSave([
      forkRow("acct_work", { crewMayUse: false }),
      forkRow("acct_own", {}),
      forkRow("acct_spare", { crewMayUse: false }),
    ]);
    save.carry();
    const db = openInMemoryDatabase();
    const settings = new SettingsStore(db);
    const projectStore = new ProjectStore(db);
    // A repository, in a project whose id is never the repository's own.
    const repository = (id: string) => {
      db.prepare(
        "INSERT INTO repos (id, path, name, added_at, setup_kind, origin, delivery, autonomy, rigor, kind) VALUES (?, ?, ?, 1, 'adopt', NULL, 'direct-pr', 0, 'standard', 'project')",
      ).run(id, `/projects/${id}`, id);
      return projectStore.ensureForRepo({ id, name: id }).id;
    };
    const job = repository("work-site");
    const home = repository("personal-blog");
    const notes = repository("notes");
    projectStore.moveRepositories(["notes"], home);
    projectStore.archiveIfEmpty(notes, home);
    // The rows as the fork saved each repository's pick.
    const pick = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
    pick.run("project-accounts:work-site", JSON.stringify([{ id: "acct_work" }]));
    pick.run("project-accounts:personal-blog", JSON.stringify([{ id: "acct_own" }]));
    // A removed account the fork kept for its next sign-in, switch and all.
    const removed = join(save.accountsDir, "claude-signed-out.json");
    const kept = { id: "acct_gone", createdAt: 1_790_000_000_000, enabled: true };
    const key = "email:gone@example.com";
    writeFileSync(
      removed,
      JSON.stringify({ version: 1, accounts: [{ key, settings: { ...kept, crewMayUse: false } }] }),
    );
    const vault = AccountVault.create({ accountsDir: save.accountsDir });
    const options = { accountsDir: save.accountsDir, projects: projectStore, settings, vault };

    carryProjectPicks(options);

    const useOn = () =>
      Object.fromEntries(
        vault
          .list()
          .map((account) => [account.id, [...(vault.limitedToSync(account.id) ?? [])].sort()]),
      );
    // "home" holds a repository with a pick and one without: only an account
    // both allowed serves it. Scratch has no repository to pick for.
    const carried = {
      acct_work: [job],
      acct_own: [SCRATCH_PROJECT_ID, home].sort(),
      acct_spare: [],
    };
    expect(useOn()).toEqual(carried);
    expect(settings.getRetiredProjectPick("work-site")).toBeUndefined();
    expect(settings.getCarriedPicks()?.picks).toEqual({
      "work-site": ["acct_work"],
      "personal-blog": ["acct_own"],
    });
    expect(save.registry().accounts.some((account: object) => "crewMayUse" in account)).toBe(false);

    carryProjectPicks(options);
    expect(useOn()).toEqual(carried);
    // Neither pick named the removed account, whose switch was off: it serves no project.
    expect(JSON.parse(readFileSync(removed, "utf8")).accounts).toEqual([
      { key, settings: { ...kept, useOn: [] } },
    ]);
  });
});
