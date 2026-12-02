import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { SessionRecordStore } from "../storage/sessionRecordStore";
import { ClaudeSessionRecord } from "./claudeSessionRecord";
import {
  ClaudeTranscriptLookup,
  encodeClaudeProjectDir,
  restoreClaudeTranscript,
} from "./claudeTranscript";

// SCR-46 part 2 (INA-5): a task that moves to another account's folder carries its conversation.
const conversation = `${JSON.stringify({ type: "user", uuid: "u1", message: { role: "user", content: "hello" } })}\n`;

function oneConversation() {
  const root = scratchDir("infinitary-claude-carry-");
  const cwd = join(root, "work");
  mkdirSync(cwd);
  const copy = join(root, "app-copy", "session-1.jsonl");
  mkdirSync(join(root, "app-copy"));
  writeFileSync(copy, conversation);
  return { root, cwd, copy };
}

describe("a conversation that follows its task to another account's folder", () => {
  it("is put where the new folder's client reads it, the same bytes", () => {
    const { root, cwd, copy } = oneConversation();
    const folder = join(root, "second-account");
    const lookup = new ClaudeTranscriptLookup(folder, cwd);
    expect(lookup.read("session-1")).toBeNull();

    lookup.restore("session-1", copy);

    const placed = lookup.read("session-1");
    expect(placed).toBe(join(folder, "projects", encodeClaudeProjectDir(cwd), "session-1.jsonl"));
    expect(readFileSync(placed as string, "utf8")).toBe(conversation);
  });

  it("never overwrites a transcript the client already keeps there", () => {
    const { root, cwd, copy } = oneConversation();
    const folder = join(root, "second-account");
    const own = join(folder, "projects", encodeClaudeProjectDir(cwd));
    mkdirSync(own, { recursive: true });
    writeFileSync(join(own, "session-1.jsonl"), "the client's own\n");

    restoreClaudeTranscript({ configDir: folder, cwd, sessionId: "session-1", copy });

    expect(readFileSync(join(own, "session-1.jsonl"), "utf8")).toBe("the client's own\n");
  });

  it("is carried by the session record only when the folder holds none and the app has a copy", () => {
    const { root, cwd, copy } = oneConversation();
    const folder = join(root, "second-account");
    const notes: string[] = [];
    const record = new ClaudeSessionRecord(
      { transcriptPath: () => copy } as unknown as SessionRecordStore,
      new ClaudeTranscriptLookup(folder, cwd),
      {} as never,
      (line) => notes.push(line),
    );

    record.carryHere("session-1");

    expect(record.clientTranscript("session-1")).not.toBeNull();
    expect(notes).toEqual([]);
  });

  it("starts anew, and says so, when the copy cannot be put there", () => {
    const { root, cwd, copy } = oneConversation();
    // A file where the folder's `projects` directory must go.
    const folder = join(root, "second-account");
    mkdirSync(folder);
    writeFileSync(join(folder, "projects"), "in the way");
    const notes: string[] = [];
    const record = new ClaudeSessionRecord(
      { transcriptPath: () => copy } as unknown as SessionRecordStore,
      new ClaudeTranscriptLookup(folder, cwd),
      {} as never,
      (line) => notes.push(line),
    );

    record.carryHere("session-1");

    expect(record.clientTranscript("session-1")).toBeNull();
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain("could not follow");
  });

  it("does nothing for a session the app has no copy of", () => {
    const { root, cwd } = oneConversation();
    const folder = join(root, "second-account");
    const record = new ClaudeSessionRecord(
      { transcriptPath: () => join(root, "none.jsonl") } as unknown as SessionRecordStore,
      new ClaudeTranscriptLookup(folder, cwd),
      {} as never,
      () => {},
    );

    record.carryHere("session-1");

    expect(existsSync(join(folder, "projects"))).toBe(false);
  });
});
