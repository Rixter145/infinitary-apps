import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import type { QuotaSnapshotView } from "@shared/quota";
import { quotaEntryForPiProvider } from "../quota/auth";
import { effectiveFromProvider, spentScopes } from "../quota/catalog";
import type { DecisionStore } from "../storage/decisionStore";
import { type AccountCandidate, isExhausted, type PlanSide, selectAccount } from "./accountPolicy";
import type { PlacedWorkData, PlacedWorkScores } from "./placedWork";
import type { AllowedAccounts, ProjectAccounts } from "./projectAccounts";

/**
 * Binds the pure account-selection policy to live inputs (the vault's
 * account pool, the per-account quota snapshot, the provider pin, the
 * Firstmate flagship reservation) and records every decision with its
 * reasons in the decision ledger (`account` rows) - the "why this account"
 * surface, beside the `routing` rows.
 *
 * Selection happens only at attachment points: spawn, resume, and an idle
 * Claude task leaving a spent account. A running turn is never re-bound.
 */

/** The flagship keeps this much headroom in reserve from crewmate burn. */
export const FLAGSHIP_RESERVE_FLOOR_PERCENT = 15;

/** The slice of the vault the selector reads. */
export type AccountPool = {
  list(providerId?: string): {
    id: string;
    providerId: string;
    label: string;
    enabled: boolean;
    /** False on a Claude account the crew may not use (docs/claude-client.md); absent serves. */
    crewMayUse?: boolean;
    lastSelectedAt?: number;
  }[];
  pinnedAccount(providerId: string): string | undefined;
  connectedSync(accountId: string): boolean | undefined;
  /** Why a connected account serves nothing right now, if it does not. */
  withheldReason(accountId: string): string | undefined;
  markSelected(accountId: string): void;
  /** The typed cut-off standing on an account, and a hold on one of its models. */
  cutOff?(accountId: string): unknown;
  modelHolds?: { held(accountId: string, model: string): unknown };
  /** Whether the account's plan is a work seat or personal, when its client said (`AccountVault.planSideSync`). */
  planSideSync?(accountId: string): PlanSide | undefined;
};

export type AccountSelectorOptions = {
  pool: AccountPool;
  placedWork?: PlacedWorkScores;
  quota: { latest(): QuotaSnapshotView | undefined };
  /** The Firstmate flagship account to protect, when one is pinned. */
  flagshipAccountId: () => string | null;
  /** The decision ledger every selection is recorded in. */
  decisions: DecisionStore;
  /**
   * The models each account lists (`AccountVault.availableModelsByAccount`):
   * a crewmate's pick leaves out an account whose list names other models
   * but not this one, so the account bound serves the model routing chose.
   * An account with no list, or an empty one, stands in only when no
   * sibling's list names the model.
   */
  accountModels?: () => { accountId: string; models: { provider: string; id: string }[] }[];
  /** Each project's account rule, which every pick for that project's work keeps to. */
  projects?: Pick<ProjectAccounts, "expect" | "ofTask" | "state">;
  /**
   * The plan side the task's project already ran this provider's work on:
   * the known side of the account its most recent other task bound, so a
   * project keeps to one kind of plan (docs/claude-client.md, "Work and
   * personal plans").
   */
  projectSide?: (taskId: string, piProviderId: string) => PlanSide | undefined;
  /** The account that side was read from (`projectAccounts`), which keys the switch card. */
  projectAccount?: (taskId: string, piProviderId: string) => string | undefined;
};

export class AccountSelector {
  private readonly listsByEvaluation = new WeakMap<
    PlacedWorkData,
    ReturnType<NonNullable<AccountSelectorOptions["accountModels"]>> | undefined
  >();
  /**
   * Work the captain's switch card moved across, by task: the account it
   * named, whose side the task then keeps. Held in memory like the cards
   * that offer it; after a restart the work waits again and the card
   * offers the move again.
   */
  private readonly crossed = new Map<string, string>();

  constructor(private readonly options: AccountSelectorOptions) {}

  /**
   * What a pick reads of the accounts, as one comparable string
   * (`AccountAttachment.servingState`): each account's state and the models
   * it lists, and whether each of its own allowance scopes is spent and
   * whether it answers on credits as read now (`spentScopes`), so a reset
   * that passes changes it with no new reading.
   */
  servingState(): string {
    const pool = this.options.pool;
    const rows = this.options.quota.latest()?.providers ?? [];
    const now = Date.now();
    return JSON.stringify([
      pool
        .list()
        .map((account) => [
          account.id,
          account.providerId,
          account.enabled,
          account.crewMayUse !== false,
          pool.connectedSync(account.id) ?? null,
          pool.withheldReason(account.id) ?? null,
          rows
            .filter((row) => row.accountId === account.id)
            .map((row) => [row.provider, spentScopes(row, now)]),
        ]),
      this.options.accountModels?.() ?? null,
      this.options.projects?.state() ?? null,
    ]);
  }

  /**
   * Pick the account of `piProviderId` serving a task spawn, and record why.
   * A crewmate's spawn names its `crew` model: the accounts are read in that
   * model's scope and ranked by the crew allowance bands, as routing ranked
   * the model (INF-1714); a decision model's call names none.
   */
  async selectForSpawn(
    taskId: string,
    provider: string,
    crew?: { model: string },
  ): Promise<string | undefined> {
    const pick = await this.pickForSpawn(taskId, provider, crew);
    pick.record();
    pick.selected();
    return pick.accountId;
  }

  /**
   * The account `selectForSpawn` would pick, with its writes kept apart: a
   * move that may still be abandoned after the pick - a stop, a quit or
   * another move meanwhile - writes the decision row (`record`) in the
   * move's own transaction, and marks the account selected (`selected`, a
   * file write no transaction rolls back) only once that transaction
   * committed, so an abandoned move leaves neither.
   */
  async pickForSpawn(
    taskId: string,
    piProviderId: string,
    crew?: { model: string; passing?: readonly string[] },
  ): Promise<{ accountId?: string; record(): void; selected(): void }> {
    const placed = await this.options.placedWork?.prepare(
      this.options.quota.latest()?.providers ?? [],
    );
    const decision = this.decide(piProviderId, crew, placed, taskId);
    if (!decision) return { record: () => {}, selected: () => {} };
    const record = () => {
      this.options.decisions.recordAccount({
        taskId,
        provider: piProviderId,
        accountId: decision.accountId ?? null,
        reasons: [...decision.reasons, ...this.withheldElsewhere(piProviderId)],
        facts: {
          kind: "account-candidates",
          candidates: decision.candidates,
          ...(decision.pinned ? { pinned: true as const } : {}),
        },
      });
    };
    const selected = () => {
      if (decision.accountId) this.options.pool.markSelected(decision.accountId);
    };
    return { ...(decision.accountId ? { accountId: decision.accountId } : {}), record, selected };
  }

  /**
   * A resume keeps a healthy account; otherwise it prepares a serving
   * sibling, whose decision (`record`) and selection mark (`selected`) are
   * written only once the resumed conversation is accepted.
   */
  async reselectForResume(
    taskId: string,
    accountId: string | null,
  ): Promise<{ accountId?: string; changed: boolean; record?(): void; selected?(): void }> {
    if (accountId) {
      const account = this.options.pool.list().find((row) => row.id === accountId);
      const allowed = this.ruleFor(taskId);
      if (
        account?.enabled &&
        (allowed ? allowed.has(accountId) : account.crewMayUse !== false) &&
        this.options.pool.connectedSync(accountId) !== false
      )
        return { accountId, changed: false };
    }
    const routed = this.options.decisions.latestRouting(taskId);
    if (!routed?.provider) return { changed: Boolean(accountId) };
    const pick = await this.pickForSpawn(
      taskId,
      routed.provider,
      routed.model ? { model: routed.model } : undefined,
    );
    return {
      ...(pick.accountId ? { accountId: pick.accountId } : {}),
      changed: pick.accountId !== (accountId ?? undefined),
      record: pick.record,
      selected: pick.selected,
    };
  }

  /** Names the project of an id picked for before its task is saved (`ProjectAccounts.expect`). */
  expect(taskId: string, repoId: string): void {
    this.options.projects?.expect(taskId, repoId);
  }

  /** Whether a task whose Claude account ran out has another to go on (`spares`). */
  hasSpare(taskId: string, accountId: string, model: { provider: string; id: string }): boolean {
    return this.spares(taskId, accountId, model).length > 0;
  }

  /** The spare account such a task moves to, its writes kept apart as `pickForSpawn` keeps them. */
  async pickSpare(
    taskId: string,
    accountId: string,
    model: { provider: string; id: string },
  ): Promise<{ accountId: string; record(): void; selected(): void } | undefined> {
    const spares = this.spares(taskId, accountId, model);
    if (spares.length === 0) return undefined;
    const pick = await this.pickForSpawn(taskId, model.provider, {
      model: model.id,
      passing: this.options.pool
        .list(model.provider)
        .map((account) => account.id)
        .filter((id) => !spares.includes(id)),
    });
    return pick.accountId ? { ...pick, accountId: pick.accountId } : undefined;
  }

  private ruleFor(taskId: string | undefined): AllowedAccounts | undefined {
    return taskId === undefined ? undefined : this.options.projects?.ofTask(taskId);
  }

  /**
   * The task's other Claude accounts that serve `model` with allowance left,
   * on its plan side: only the captain's click moves work across sides.
   * Claude's only: another provider's task never moves while its conversation
   * is open (docs/claude-client.md, "Several accounts").
   */
  private spares(
    taskId: string,
    accountId: string,
    model: { provider: string; id: string },
  ): string[] {
    if (model.provider !== CLAUDE_PROVIDER_ID) return [];
    const pool = this.options.pool;
    const allowed = this.ruleFor(taskId);
    const left = pool.planSideSync?.(accountId);
    const moved = this.crossed.get(taskId);
    const kept =
      (moved ? pool.planSideSync?.(moved) : undefined) ??
      this.sideOf(model.provider, undefined, undefined, taskId);
    return this.candidatesFor(model.provider, model.id, undefined, allowed)
      .filter(
        (row) =>
          row.accountId !== accountId &&
          (row.side === undefined ||
            ((left === undefined || row.side === left) &&
              (kept === undefined || row.side === kept))) &&
          row.enabled &&
          row.connected !== false &&
          row.withheld === undefined &&
          !isExhausted(row) &&
          !pool.cutOff?.(row.accountId) &&
          !pool.modelHolds?.held(row.accountId, model.id),
      )
      .map((row) => row.accountId);
  }

  /**
   * The account a crewmate's spawn on `model` would bind now, recording
   * nothing: routing ranks the model by this account's reading, so the
   * model and the account that serves it are judged on the same facts.
   * `placed` is the work the routing evaluation already read.
   *
   * When the task's side binds nothing while the other side would, the
   * model is ranked by its own side's account instead, preferring a spent
   * one (review finding F4): routing then reads that side's spent allowance
   * and holds the work as any spent allowance does, rather than taking the
   * other side's room for a model no account of its side can serve.
   */
  crewAccount(
    piProviderId: string,
    model: string,
    placed: PlacedWorkData,
    taskId?: string,
    allowed = this.ruleFor(taskId),
  ): string | undefined {
    const decision = this.decide(piProviderId, { model }, placed, taskId, allowed);
    if (!decision || decision.accountId || !decision.keptApart) return decision?.accountId;
    const own = decision.pool.filter((row) => row.side === undefined || row.side === decision.side);
    return (own.find(isExhausted) ?? own[0])?.accountId;
  }

  /**
   * Whether a task waits because its project's side, last run on
   * `fromAccountId`, binds nothing of that account's provider while the
   * other side would (docs/claude-client.md, "Work and personal plans"):
   * the switch card offers it the move across. Work the captain already
   * moved across waits on nothing here.
   */
  waitsApartOn(taskId: string, fromAccountId: string): boolean {
    const provider = this.options.pool.list().find((row) => row.id === fromAccountId)?.providerId;
    if (!provider || this.crossed.has(taskId)) return false;
    if (this.options.projectAccount?.(taskId, provider) !== fromAccountId) return false;
    const decision = this.decide(provider, undefined, undefined, taskId);
    return decision !== undefined && !decision.accountId && decision.keptApart;
  }

  /**
   * The captain's click on the switch card moves waiting work across: the
   * task binds `accountId` while it serves, else another account on its
   * side, never one on the side it left.
   */
  cross(taskId: string, accountId: string): void {
    this.crossed.set(taskId, accountId);
  }

  private decide(
    piProviderId: string,
    crew: { model: string; passing?: readonly string[] } | undefined,
    placed: PlacedWorkData | undefined,
    taskId?: string,
    allowed = this.ruleFor(taskId),
  ) {
    // An account that already failed to open the model is passed over.
    const candidates = this.candidatesFor(piProviderId, crew?.model, placed, allowed).filter(
      (row) => !crew?.passing?.includes(row.accountId),
    );
    if (candidates.length === 0) return undefined;
    const moved = taskId ? this.crossed.get(taskId) : undefined;
    const crossed = candidates.some((row) => row.accountId === moved) ? moved : undefined;
    const pinned = crossed ?? this.options.pool.pinnedAccount(piProviderId);
    const flagship = this.options.flagshipAccountId();
    const side =
      (crossed ? this.options.pool.planSideSync?.(crossed) : undefined) ??
      this.sideOf(piProviderId, pinned, flagship, taskId, allowed);
    const keptApart =
      side !== undefined && candidates.some((row) => row.side !== undefined && row.side !== side);
    return {
      ...selectAccount({
        providerId: piProviderId,
        candidates,
        ...(pinned ? { pinnedAccountId: pinned } : {}),
        ...(flagship
          ? { protect: { accountId: flagship, floorPercent: FLAGSHIP_RESERVE_FLOOR_PERCENT } }
          : {}),
        ...(crew ? { bands: true } : {}),
        ...(side ? { side } : {}),
      }),
      pool: candidates,
      side,
      keptApart,
    };
  }

  /**
   * The side work of the provider stays on by itself (docs/claude-client.md,
   * "Work and personal plans"): the side the task's project already ran on,
   * else the pinned account's, else the first mate's when it is one of this
   * provider's, else the side of the account picked most recently.
   * Only the accounts this work may use count: the project's rule, else the
   * crew's. Undefined while none of their plans is known, or when every known
   * plan sits on one side, which leaves nothing to keep apart.
   */
  sideOf(
    piProviderId: string,
    pinned = this.options.pool.pinnedAccount(piProviderId),
    flagship = this.options.flagshipAccountId(),
    taskId?: string,
    allowed = this.ruleFor(taskId),
  ): PlanSide | undefined {
    const planSide = this.options.pool.planSideSync?.bind(this.options.pool);
    if (!planSide) return undefined;
    const accounts = this.options.pool
      .list(piProviderId)
      .filter(
        (account) =>
          account.enabled && (allowed ? allowed.has(account.id) : account.crewMayUse !== false),
      );
    const sides = new Set(accounts.map((account) => planSide(account.id)).filter(Boolean));
    if (sides.size < 2) return undefined;
    const own = (accountId: string | null | undefined) =>
      accountId && accounts.some((account) => account.id === accountId)
        ? planSide(accountId)
        : undefined;
    const latest = accounts
      .filter((account) => planSide(account.id) !== undefined)
      .sort((a, b) => (b.lastSelectedAt ?? 0) - (a.lastSelectedAt ?? 0))[0];
    const project = taskId ? this.options.projectSide?.(taskId, piProviderId) : undefined;
    if (project && sides.has(project)) return project;
    return own(pinned) ?? own(flagship) ?? (latest ? planSide(latest.id) : undefined);
  }

  /**
   * The account of the provider that would take work off `fromAccountId`
   * if the captain moved it (the switch card): any side and past the pin,
   * since the captain's click is the move. Only an account that one of the
   * waiting `taskIds` may use is offered. Records nothing.
   */
  roomElsewhere(
    piProviderId: string,
    fromAccountId: string,
    taskIds: readonly string[] = [],
  ): { accountId: string; side?: PlanSide } | undefined {
    const rules = taskIds.length > 0 ? taskIds.map((id) => this.ruleFor(id)) : [undefined];
    const usable = new Map(
      rules
        .flatMap((allowed) => this.candidatesFor(piProviderId, undefined, undefined, allowed))
        .map((row) => [row.accountId, row]),
    );
    const candidates = [...usable.values()].filter((row) => row.accountId !== fromAccountId);
    if (candidates.length === 0) return undefined;
    const flagship = this.options.flagshipAccountId();
    const picked = selectAccount({
      providerId: piProviderId,
      candidates,
      ...(flagship
        ? { protect: { accountId: flagship, floorPercent: FLAGSHIP_RESERVE_FLOOR_PERCENT } }
        : {}),
    }).accountId;
    if (!picked) return undefined;
    const side = this.options.pool.planSideSync?.(picked);
    return { accountId: picked, ...(side ? { side } : {}) };
  }

  /**
   * Whether the account serves `model` now, as a pick reads it: on,
   * connected, withheld by nothing, with allowance left, and listing the
   * model - or listing nothing while no sibling's list names it.
   */
  servesNow(accountId: string, model: { provider: string; id: string }, taskId?: string): boolean {
    const allowed = this.ruleFor(taskId);
    const candidate = this.candidatesFor(model.provider, model.id, undefined, allowed).find(
      (row) => row.accountId === accountId,
    );
    return (
      candidate !== undefined &&
      candidate.enabled &&
      candidate.connected !== false &&
      candidate.withheld === undefined &&
      !isExhausted(candidate)
    );
  }

  labelOf(accountId: string): string | undefined {
    return this.options.pool.list().find((account) => account.id === accountId)?.label;
  }

  /**
   * The accounts of other providers the pool left out because they serve
   * nothing right now (their models never reached routing), so the row says
   * why they were not in the running.
   */
  private withheldElsewhere(piProviderId: string): string[] {
    return this.options.pool.list().flatMap((account) => {
      if (account.providerId === piProviderId || !account.enabled) return [];
      const reason = this.options.pool.withheldReason(account.id);
      return reason
        ? [`skipped ${account.label} (${account.providerId}): withheld (${reason})`]
        : [];
    });
  }

  /**
   * Which models each account's sign-in lists, read once per routing
   * evaluation: every model it ranks shares that evaluation's `placed`
   * read, and an actual pick prepares its own.
   */
  private modelLists(placed: PlacedWorkData | undefined) {
    if (!placed) return this.options.accountModels?.();
    if (!this.listsByEvaluation.has(placed))
      this.listsByEvaluation.set(placed, this.options.accountModels?.());
    return this.listsByEvaluation.get(placed);
  }

  private candidatesFor(
    piProviderId: string,
    model: string | undefined,
    placed: PlacedWorkData | undefined,
    allowed: AllowedAccounts | undefined,
  ): AccountCandidate[] {
    const snapshot = this.options.quota.latest();
    const rows = placed?.readings ?? snapshot?.providers;
    const quotaId = quotaEntryForPiProvider(piProviderId)?.quotaId;
    const now = Date.now();
    // Every account is scored against one read of the placed work.
    const placedWork = this.options.placedWork;
    const data = placed;
    const lists = model ? this.modelLists(placed) : undefined;
    // An account whose sign-in lists the model serves it; one with no list
    // yet stands in only when no sibling's list confirms the model.
    const serving = (accountId: string): boolean | undefined => {
      const listed = lists?.find((row) => row.accountId === accountId)?.models;
      if (!listed || listed.length === 0) return undefined;
      return listed.some((entry) => entry.provider === piProviderId && entry.id === model);
    };
    // Crew work stays off a Claude account its switch leaves out. A project's
    // rule names its accounts itself, switched off or not.
    const accounts = this.options.pool
      .list(piProviderId)
      .filter((account) => (allowed ? allowed.has(account.id) : account.crewMayUse !== false));
    const confirmed = accounts.filter((account) => serving(account.id) === true);
    const pool =
      confirmed.length > 0
        ? confirmed
        : accounts.filter((account) => serving(account.id) === undefined);
    return pool.map((account) => {
      const row = rows?.find(
        (provider) => provider.accountId === account.id && provider.provider === quotaId,
      );
      const effective = effectiveFromProvider(row, now, model);
      const score = row && data ? placedWork?.score(row, now, model, data) : undefined;
      const connected = this.options.pool.connectedSync(account.id);
      // A rule may leave no other account to fall back on, so a ruled pick reads
      // a standing cut-off itself rather than wait for the allowance reading.
      const withheld =
        this.options.pool.withheldReason(account.id) ??
        (allowed && this.options.pool.cutOff?.(account.id) ? "cut_off" : undefined);
      const side = this.options.pool.planSideSync?.(account.id);
      return {
        ...(side ? { side } : {}),
        accountId: account.id,
        label: account.label,
        enabled: account.enabled,
        ...(connected !== undefined ? { connected } : {}),
        ...(withheld ? { withheld } : {}),
        ...(effective.effectivePercentRemaining !== undefined
          ? { effectivePercentRemaining: effective.effectivePercentRemaining }
          : {}),
        ...(effective.paceStatus ? { paceStatus: effective.paceStatus } : {}),
        ...(effective.spendPriority !== undefined
          ? { spendPriority: effective.spendPriority }
          : {}),
        ...(effective.lastsThroughReset !== undefined
          ? { lastsThroughReset: effective.lastsThroughReset }
          : {}),
        ...score,
        ...(effective.onCredits ? { onCredits: true, band: "credits" as const } : {}),
        ...(account.lastSelectedAt !== undefined ? { lastSelectedAt: account.lastSelectedAt } : {}),
      };
    });
  }
}
