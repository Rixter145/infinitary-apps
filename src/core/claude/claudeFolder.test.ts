import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  candidateClaudeFolders,
  folderKey,
  folderOfRow,
  isNetworkFolder,
  refuseFolder,
  resolvedFolder,
  sameFolder,
} from "./claudeFolder";

// SCR-46 part 1: a folder is stored canonical and every lease and cache is keyed by that form.
describe("a Claude config folder's canonical form", () => {
  it("names a folder that does not exist yet through its nearest parent that does", () => {
    const root = scratchDir("infinitary-claude-folder-");
    expect(sameFolder(join(root, "later", "work"), join(root, "later", ".", "work"))).toBe(true);
    expect(resolvedFolder(join(root, "later", "work")).endsWith(join("later", "work"))).toBe(true);
  });

  it("gives a link and its target one key", (ctx) => {
    const root = scratchDir("infinitary-claude-folder-");
    const real = join(root, "real");
    mkdirSync(real);
    try {
      symlinkSync(real, join(root, "link"), "junction");
    } catch {
      ctx.skip(); // no link permission on this computer
    }
    expect(folderKey(join(root, "link"))).toBe(folderKey(real));
    expect(folderKey(join(root, "link", "sub"))).toBe(folderKey(join(real, "sub")));
  });

  it("tells two different folders apart", () => {
    const root = scratchDir("infinitary-claude-folder-");
    expect(sameFolder(join(root, "a"), join(root, "b"))).toBe(false);
  });

  it("reads a relative row as inside the account's vault folder and an absolute one as adopted", () => {
    const vault = scratchDir("infinitary-claude-vault-");
    const adopted = scratchDir("infinitary-claude-adopted-");
    expect(folderOfRow(vault, "claude")).toBe(join(vault, "claude"));
    expect(folderOfRow(vault, adopted)).toBe(adopted);
  });
});

describe("a folder refused as another account", () => {
  it("names a folder on another computer, written with either slash", () => {
    expect(isNetworkFolder("\\\\server\\share\\claude")).toBe(true);
    expect(isNetworkFolder("//server/share/claude")).toBe(true);
    expect(isNetworkFolder(join(scratchDir("infinitary-claude-folder-"), "claude"))).toBe(false);
  });

  it("refuses a relative path before comparing it with any folder", () => {
    expect(refuseFolder("claude", "/default", [])).toBe("relative");
  });

  it("refuses the default folder, a connected one and one nested inside either", () => {
    const root = scratchDir("infinitary-claude-folder-");
    const defaultFolder = join(root, ".claude");
    const other = join(root, ".claude-work");
    expect(refuseFolder(defaultFolder, defaultFolder, [])).toBe("default");
    expect(refuseFolder(other, defaultFolder, [other])).toBe("connected");
    expect(refuseFolder(join(defaultFolder, "sub"), defaultFolder, [])).toBe("overlap");
    expect(refuseFolder(join(other, "sub"), defaultFolder, [other])).toBe("overlap");
    expect(refuseFolder(join(root, ".claude-new"), defaultFolder, [other])).toBeUndefined();
  });

  it("refuses a folder that holds the default folder or a connected one", () => {
    const root = scratchDir("infinitary-claude-folder-");
    const defaultFolder = join(root, "home", ".claude");
    const connected = join(root, "accounts", "work");
    expect(refuseFolder(join(root, "home"), defaultFolder, [connected])).toBe("overlap");
    expect(refuseFolder(join(root, "accounts"), defaultFolder, [connected])).toBe("overlap");
  });

  it("offers each .claude-* folder in the home folder and the one the environment names", () => {
    const home = scratchDir("infinitary-claude-folder-");
    mkdirSync(join(home, ".claude-work"));
    mkdirSync(join(home, ".claude"));
    mkdirSync(join(home, "documents"));
    const named = scratchDir("infinitary-claude-named-");
    expect(candidateClaudeFolders(home, { CLAUDE_CONFIG_DIR: named })).toEqual([
      join(home, ".claude-work"),
      named,
    ]);
  });
});
