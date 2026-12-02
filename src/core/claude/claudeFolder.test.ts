import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { folderKey, folderOfRow, resolvedFolder, sameFolder } from "./claudeFolder";

// SCR-46 part 1: a folder is stored canonical and every lease and cache is keyed by that form.
describe("a Claude config folder's canonical form", () => {
  it("names a folder that does not exist yet through its nearest parent that does", () => {
    const root = scratchDir("infinitary-claude-folder-");
    expect(sameFolder(join(root, "later", "work"), join(root, "later", ".", "work"))).toBe(true);
    expect(resolvedFolder(join(root, "later", "work")).endsWith(join("later", "work"))).toBe(true);
  });

  it("gives a link and its target one key", () => {
    const root = scratchDir("infinitary-claude-folder-");
    const real = join(root, "real");
    mkdirSync(real);
    try {
      symlinkSync(real, join(root, "link"), "junction");
    } catch {
      return; // no link permission on this computer: nothing to compare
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
