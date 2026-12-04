import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { codingSpec } from "../../../tests/helpers/codingSession";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  scriptedClaudeFactory,
  scriptedClaudeQuery,
  scriptedRecordsFlushed,
} from "../../../tests/helpers/scriptedClaudeQuery";
import type { ClaudeSessionDeps } from "./claudeQueryCore";
import { resetStoreLeasesForTest } from "./claudeStoreLease";
import { encodeClaudeProjectDir, restoreClaudeTranscript } from "./claudeTranscript";

const line = (uuid: string) =>
  `${JSON.stringify({ type: "user", uuid, message: { role: "user", content: uuid } })}\n`;
const conversation = `${line("u1")}${line("u2")}`;

beforeEach(() => {
  resetStoreLeasesForTest();
});

afterEach(scriptedRecordsFlushed);

/** A task whose conversation `session-1` the app has copied, and two account folders. */
function oneConversation() {
  const root = scratchDir("infinitary-claude-carry-");
  const cwd = join(root, "work");
  const recordDir = join(root, "record");
  mkdirSync(cwd);
  mkdirSync(recordDir);
  const copy = join(recordDir, "session-1.jsonl");
  writeFileSync(copy, conversation);
  const first = join(root, "default-account");
  const second = join(root, "second-account");
  const at = (folder: string) =>
    join(folder, "projects", encodeClaudeProjectDir(cwd), "session-1.jsonl");
  const keep = (folder: string, content: string) => {
    mkdirSync(join(folder, "projects", encodeClaudeProjectDir(cwd)), { recursive: true });
    writeFileSync(at(folder), content);
  };
  const open = async (accountId: string, deps: Partial<ClaudeSessionDeps> = {}) => {
    const session = await scriptedClaudeFactory({
      configDir: first,
      configDirOf: (id) => (id === "acct_work" ? second : first),
      loginFolders: () => [first, second],
      query: scriptedClaudeQuery({ onInput: () => {} }).factory,
      ...deps,
    }).open(
      codingSpec({
        binding: { backend: "claude", accountId },
        cwd,
        recordDir,
        resume: { backend: "claude", sessionId: "session-1" },
      }),
    );
    const id = session.sessionId;
    session.dispose();
    await session.closed();
    return id;
  };
  return { cwd, copy, first, second, at, keep, open };
}

describe("a conversation that follows its task to another account's folder", () => {
  it("opens the same conversation on an account whose folder never held it", async () => {
    const w = oneConversation();

    expect(await w.open("acct_work")).toBe("session-1");

    expect(readFileSync(w.at(w.second), "utf8")).toBe(conversation);
  });

  it("brings the default folder's earlier transcript up to date on the way back", async () => {
    const w = oneConversation();
    w.keep(w.first, line("u1"));

    expect(await w.open("acct_default")).toBe("session-1");

    expect(readFileSync(w.at(w.first), "utf8")).toBe(conversation);
  });

  it("starts a new conversation when the copy cannot be put in the folder", async () => {
    const w = oneConversation();
    // A file where the folder's `projects` directory must go.
    mkdirSync(w.second);
    writeFileSync(join(w.second, "projects"), "in the way");

    expect(await w.open("acct_work")).not.toBe("session-1");
  });

  it("leaves a computer with one Claude folder to start anew when its client keeps nothing", async () => {
    const w = oneConversation();

    expect(await w.open("acct_default", { loginFolders: () => [w.first] })).not.toBe("session-1");
  });

  it("never overwrites what the client wrote that the app's copy does not hold", async () => {
    const w = oneConversation();
    w.keep(w.second, line("its-own"));

    await restoreClaudeTranscript({
      configDir: w.second,
      cwd: w.cwd,
      sessionId: "session-1",
      copy: w.copy,
    });

    expect(readFileSync(w.at(w.second), "utf8")).toBe(line("its-own"));
  });
});
