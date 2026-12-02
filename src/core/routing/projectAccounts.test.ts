/**
 * A project's account rule (docs/fleet.md, "A project's own accounts"): a
 * project limited to some accounts runs only on them, and waits rather than
 * borrow another.
 */
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { allowanceProviderOf, type QuotaSnapshotView } from "@shared/quota";
import type { WorkShape } from "@shared/routingPolicy";
import { describe, expect, it } from "vitest";
import type { QuotaService } from "../quota/quotaService";
import { openInMemoryDatabase } from "../storage/db";
import { DecisionStore } from "../storage/decisionStore";
import { SettingsStore } from "../storage/settingsStore";
import { AccountSelector } from "./accountRouter";
import { projectAccounts } from "./projectAccounts";
import { Router } from "./router";

const OPUS = { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" };

type Account = { id: string; percent: number; cutOff?: boolean; crewMayUse?: boolean };

/** Four Claude accounts, the first with by far the most allowance left. */
const four = (): Account[] => [
  { id: "acct_adam", percent: 96 },
  { id: "acct_bea", percent: 71 },
  { id: "acct_cleo", percent: 38 },
  { id: "acct_vero", percent: 33 },
];

function reading(accounts: Account[]): QuotaSnapshotView {
  return {
    generatedAt: "2026-08-17T12:00:00Z",
    fetchedAt: Date.parse("2026-08-17T12:00:00Z"),
    providers: accounts.map((account) => ({
      provider: allowanceProviderOf(CLAUDE_PROVIDER_ID) ?? "",
      label: "Claude",
      accountId: account.id,
      accountLabel: account.id,
      status: "ok" as const,
      stale: false,
      windows: [{ id: "weekly", label: "weekly", percentRemaining: account.percent }],
    })),
  };
}

/**
 * Tasks "limited-*" belong to the project "limited", whose saved rule is
 * `rules.limited`; tasks "open-*" belong to a project with none.
 */
function home(accounts: Account[], rules: Record<string, string[]>) {
  const projects = projectAccounts({
    repoOfTask: (taskId) => /^(limited|open)-/.exec(taskId)?.[1],
    saved: (repoId) => rules[repoId]?.map((id) => ({ id })),
    repoIds: () => ["limited", "open"],
  });
  const marked: string[] = [];
  const db = openInMemoryDatabase();
  const decisions = new DecisionStore(db);
  const selector = new AccountSelector({
    pool: {
      list: (providerId?: string) =>
        accounts
          .filter(() => providerId === undefined || providerId === CLAUDE_PROVIDER_ID)
          .map((account) => ({
            id: account.id,
            providerId: CLAUDE_PROVIDER_ID,
            label: account.id,
            enabled: true,
            ...(account.crewMayUse === undefined ? {} : { crewMayUse: account.crewMayUse }),
          })),
      pinnedAccount: () => undefined,
      connectedSync: () => true,
      withheldReason: () => undefined,
      cutOff: (accountId) => accounts.find((account) => account.id === accountId)?.cutOff,
      markSelected: (accountId) => {
        marked.push(accountId);
      },
    },
    quota: { latest: () => reading(accounts) },
    flagshipAccountId: () => null,
    decisions,
    projects,
  });
  return { selector, projects, marked, db, decisions };
}

describe("a project limited to two accounts", () => {
  it("never picks another, even the one with the most allowance left", async () => {
    const { selector } = home(four(), { limited: ["acct_cleo", "acct_vero"] });
    expect(await selector.selectForSpawn("open-1", CLAUDE_PROVIDER_ID, { model: OPUS.id })).toBe(
      "acct_adam",
    );
    for (let task = 0; task < 4; task += 1)
      expect(
        await selector.selectForSpawn(`limited-${task}`, CLAUDE_PROVIDER_ID, { model: OPUS.id }),
      ).toMatch(/^acct_(cleo|vero)$/);
  });

  it("picks none when both are cut off, and marks no other account used", async () => {
    const accounts = four().map((account) =>
      ["acct_cleo", "acct_vero"].includes(account.id) ? { ...account, cutOff: true } : account,
    );
    const { selector, marked } = home(accounts, { limited: ["acct_cleo", "acct_vero"] });
    expect(
      await selector.selectForSpawn("limited-1", CLAUDE_PROVIDER_ID, { model: OPUS.id }),
    ).toBeUndefined();
    expect(marked).toEqual([]);
  });

  it("moves a task off a spent account only to the other one it allows", async () => {
    const accounts = four();
    const { selector } = home(accounts, { limited: ["acct_cleo", "acct_vero"] });
    expect((await selector.pickSpare("limited-1", "acct_cleo", OPUS))?.accountId).toBe("acct_vero");
    const vero = accounts.find((account) => account.id === "acct_vero");
    if (vero) vero.percent = 0;
    expect(selector.hasSpare("limited-1", "acct_cleo", OPUS)).toBe(false);
    expect(await selector.pickSpare("limited-1", "acct_cleo", OPUS)).toBeUndefined();
    expect(selector.hasSpare("open-1", "acct_cleo", OPUS)).toBe(true);
  });

  it("reopens a task on an allowed account when its own is no longer allowed", async () => {
    const { selector, decisions } = home(four(), { limited: ["acct_vero"] });
    decisions.recordRouting({
      taskId: "limited-1",
      provider: CLAUDE_PROVIDER_ID,
      model: OPUS.id,
      bucket: "high",
      rule: "R8",
      served: "high",
      reasons: [],
    });
    const resumed = await selector.reselectForResume("limited-1", "acct_adam");
    expect(resumed.accountId).toBe("acct_vero");
    expect(resumed.changed).toBe(true);
    expect(selector.servesNow("acct_adam", OPUS, "limited-1")).toBe(false);
  });

  it("uses an account it names that is switched off for the crew", async () => {
    const accounts = four().map((account) =>
      account.id === "acct_vero" ? { ...account, crewMayUse: false } : account,
    );
    const { selector } = home(accounts, { limited: ["acct_vero"] });
    expect(await selector.selectForSpawn("limited-1", CLAUDE_PROVIDER_ID, { model: OPUS.id })).toBe(
      "acct_vero",
    );
  });

  it("widens to nothing when the accounts it names are gone", async () => {
    const { selector } = home(four(), { limited: ["acct_removed"] });
    expect(
      await selector.selectForSpawn("limited-1", CLAUDE_PROVIDER_ID, { model: OPUS.id }),
    ).toBeUndefined();
  });

  it("keeps to the rule for a review asked about before its task is saved", async () => {
    const { selector } = home(four(), { limited: ["acct_vero"] });
    selector.expect("review-not-saved-yet", "limited");
    expect(
      await selector.selectForSpawn("review-not-saved-yet", CLAUDE_PROVIDER_ID, { model: OPUS.id }),
    ).toBe("acct_vero");
  });

  it("reads a changed rule as a change in what a waiting task could use", () => {
    const rules = { limited: ["acct_cleo"] };
    const { selector } = home(four(), rules);
    const waiting = selector.servingState();
    rules.limited = ["acct_vero"];
    expect(selector.servingState()).not.toBe(waiting);
  });
});

describe("model routing for a limited project", () => {
  const UNCLEAR: WorkShape = { kind: "unclear", kind_source: "none" };
  const TERRA = { provider: "openai-codex", id: "gpt-6.1-terra" };

  /** A Codex model and a Claude one; the rule names only the Claude account. */
  function routing(accounts: Account[]) {
    const { selector, projects, decisions, db } = home(accounts, { limited: ["acct_cleo"] });
    const router = new Router({
      decisions,
      settings: new SettingsStore(db),
      quota: {
        latest: () => reading(accounts),
        latestModels: () => ({
          generatedAt: "2026-08-17T12:00:00Z",
          models: [
            { provider: "codex", id: TERRA.id, label: "Terra", effectivePercentRemaining: 90 },
            { provider: "claude", id: OPUS.id, label: "Opus", effectivePercentRemaining: 40 },
          ],
        }),
      } as unknown as QuotaService,
      availableModels: () => [TERRA, OPUS],
      crewAccount: (provider, model, placed, allowed) =>
        selector.crewAccount(provider, model, placed, allowed),
      allowedAccounts: (repoId) => projects.of(repoId),
    });
    return (project: string, shape: WorkShape = UNCLEAR) =>
      router.decide(`${project}-1`, "add a settings row", shape, {
        placed: { work: [], samples: [], charges: {} },
        project,
      });
  }

  it("considers only models its accounts serve", () => {
    const decide = routing(four());
    const named: WorkShape = { ...UNCLEAR, override_model_id: `${TERRA.provider}/${TERRA.id}` };
    expect(decide("open", named)?.choice).toEqual(TERRA);
    expect(decide("limited", named)?.choice).not.toEqual(TERRA);
    expect(decide("limited")?.choice).toEqual(OPUS);
  });

  it("chooses no model when its only account is cut off", () => {
    const accounts = four().map((account) =>
      account.id === "acct_cleo" ? { ...account, cutOff: true } : account,
    );
    expect(routing(accounts)("limited")?.choice).toBeUndefined();
  });
});
