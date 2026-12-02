import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { encodeClaudeProjectDir } from "../claude/claudeTranscript";
import { ClaudeFiles } from "./outsideDataFiles";

// SCR-46 part 1: the sweep reaches a Claude transcript in any account's folder.
describe("ClaudeFiles across the folders accounts carry", () => {
  const SESSION = "9f1c2d3e-0000-4000-8000-000000000001";

  function transcriptIn(folder: string, cwd: string): string {
    const dir = join(folder, "projects", encodeClaudeProjectDir(cwd));
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${SESSION}.jsonl`);
    writeFileSync(file, "{}\n");
    return file;
  }

  it.each([true, false])(
    "finds a session kept in an account's own folder (full pass %s)",
    (full) => {
      const defaultFolder = scratchDir("infinitary-claude-default-");
      const own = scratchDir("infinitary-claude-own-");
      const cwd = scratchDir("infinitary-claude-cwd-");
      const kept = transcriptIn(own, cwd);
      expect(new ClaudeFiles(defaultFolder, full, [own]).filesOf(SESSION, cwd)).toEqual([kept]);
      expect(new ClaudeFiles(defaultFolder, full).filesOf(SESSION, cwd)).toEqual([]);
    },
  );

  it("prefers the default login's folder when a session is in both", () => {
    const defaultFolder = scratchDir("infinitary-claude-default-");
    const own = scratchDir("infinitary-claude-own-");
    const cwd = scratchDir("infinitary-claude-cwd-");
    const first = transcriptIn(defaultFolder, cwd);
    transcriptIn(own, cwd);
    expect(new ClaudeFiles(defaultFolder, true, [own]).filesOf(SESSION, cwd)).toEqual([first]);
  });
});
