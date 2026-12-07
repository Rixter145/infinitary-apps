import { createHash } from "node:crypto";
import {
  createReadStream,
  mkdirSync,
  type ReadStream,
  readFileSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { ownFolderFor } from "../claude/claudeAuth";
import { encodeClaudeProjectDir } from "../claude/claudeTranscript";
import { hashFile, landingOf, listRecord } from "./record";

/**
 * INF-4260's plan, piece 11: Windows refuses to rename or remove a folder
 * holding an open file, and a copy is renamed into place, or a record set
 * aside, right after its files are hashed. A hash must not answer while its
 * read still holds the file open.
 */
describe("a file's hash", () => {
  it("answers only once the file it read is closed again", async () => {
    const file = join(scratchDir("infinitary-record-hash-"), "transcript.jsonl");
    const data = Buffer.from('{"line":1}\n'.repeat(10_000));
    writeFileSync(file, data);
    const reads: ReadStream[] = [];
    const sha256 = await hashFile(file, (path) => {
      const stream = createReadStream(path);
      reads.push(stream);
      return stream;
    });
    expect(reads).toHaveLength(1);
    expect(reads[0]?.closed).toBe(true);
    expect(sha256).toBe(createHash("sha256").update(data).digest("hex"));
  });
});

/**
 * Outside issue #623's plan, part 2, and the captain's answer that a panel's
 * kept files move with the first mate as card files do: a panel's store
 * crosses in the record, so the copies it names cross beside it.
 */
describe("the record a move carries", () => {
  it("holds each panel's kept files and index beside the panel's workspace", () => {
    const userData = scratchDir("infinitary-record-panel-files-");
    const kept = join(userData, "panel-files", "reports");
    mkdirSync(kept, { recursive: true });
    writeFileSync(join(kept, `${"a".repeat(64)}.file`), "%PDF-1.7\n");
    writeFileSync(join(kept, "kept.json"), "[]");
    mkdirSync(join(userData, "fleet", "personal", "reports"), { recursive: true });
    writeFileSync(join(userData, "fleet", "personal", "reports", "panel.tsx"), "export {};");
    expect(
      listRecord(userData, null, { kinds: false })
        .map(({ path }) => path)
        .sort(),
    ).toEqual([
      "fleet/personal/reports/panel.tsx",
      `panel-files/reports/${"a".repeat(64)}.file`,
      "panel-files/reports/kept.json",
    ]);
  });
});

/**
 * A first mate's conversation that went on under another Claude account
 * keeps its later turns in that account's own folder: a move carries that
 * copy, and lands it where the new home's Terminal folder resumes it.
 */
describe("the first mate's Claude conversation a move carries", () => {
  it("crosses from the account folder that wrote it last, landing in the Terminal's folder", () => {
    const userData = scratchDir("infinitary-record-claude-");
    const claudeDir = join(scratchDir("infinitary-record-claude-home-"), ".claude");
    const projects = encodeClaudeProjectDir(join(userData, "firstmate", "claude"));
    const terminal = join(claudeDir, "projects", projects);
    const added = join(ownFolderFor(claudeDir, "acct_second"), "projects", projects);
    const both = "5f0c2a1e-8d1b-4c35-9a52-3a0f1b7c9d11.jsonl";
    const terminalOnly = "0b7e6f43-2c9a-4d8e-b1f5-6a3c2d9e8f70.jsonl";
    const earlier = '{"type":"user","message":"plan the release"}\n';
    const later = `${earlier}{"type":"assistant","message":"three steps"}\n`;
    mkdirSync(terminal, { recursive: true });
    mkdirSync(added, { recursive: true });
    writeFileSync(join(terminal, both), earlier);
    writeFileSync(join(terminal, terminalOnly), earlier);
    const minuteAgo = new Date(Date.now() - 60_000);
    utimesSync(join(terminal, both), minuteAgo, minuteAgo);
    writeFileSync(join(added, both), later);

    const claude = listRecord(userData, claudeDir, { kinds: false }).filter(({ path }) =>
      path.startsWith("claude/"),
    );
    expect(claude.map(({ path }) => path).sort()).toEqual([
      `claude/3/${terminalOnly}`,
      `claude/3/${both}`,
    ]);
    const carried = claude.find(({ path }) => path === `claude/3/${both}`);
    expect(readFileSync(carried?.abs ?? "", "utf8")).toBe(later);
    expect(landingOf(`claude/3/${both}`, userData, claudeDir)).toBe(join(terminal, both));
  });
});
