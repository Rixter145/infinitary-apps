import { offeringKey } from "@shared/modelSlots";
import { parseAccountKey } from "../placed/placedAccounts";
import { keepsThere, servingNow, withinRule } from "../routing/computerPool";
import { allowedBy, RULE_REFUSED } from "../routing/projectAccounts";
import type { ModelSession } from "../session/session";
import type { TaskRecord } from "../storage/taskRecords";
import { bindingThere } from "./bindingThere";
import type { CrewSupervisorOptions } from "./crewSupervisorOptions";

type Model = { provider: string; id: string };

export type ProjectRuleThereHost = {
  now(): number;
  modelOfTask(record: TaskRecord): Model | undefined;
  /** What opened for the task and took no words (`TaskMoves.failedOpens`). */
  failedOpens(taskId: string): ReadonlySet<string> | undefined;
  refuseOpened(taskId: string, machine: string): void;
};

/** A project's account rule on a computer that runs work, which binds its own accounts. */
export class ProjectRuleThere {
  constructor(
    private readonly options: CrewSupervisorOptions,
    private readonly host: ProjectRuleThereHost,
  ) {}

  private saved(repoId: string | null | undefined) {
    return repoId ? this.options.repos.get(repoId)?.allowedAccounts : undefined;
  }

  /** What serves a task there: that computer's pool, under its project's rule. */
  async served(taskId: string, machine: string, fresh?: boolean) {
    const rule = allowedBy(this.saved(this.options.tasks.get(taskId)?.repoId));
    // The rule is applied before the project's plan side, which the task names.
    const pool = rule
      ? await this.options.machines?.served(machine, fresh, taskId)
      : await this.options.machines?.served(machine, fresh);
    return pool && withinRule(pool, rule);
  }

  /**
   * The account a task of a limited project names when its conversation
   * opens there: the one it last ran on there while the rule keeps it and it
   * is still healthy (`keepsThere`), else another allowed one that serves the
   * model. Undefined with no rule, and when no allowed account there can take
   * it.
   */
  async account(
    record: TaskRecord,
    machine: string,
    model = this.host.modelOfTask(record),
  ): Promise<string | undefined> {
    const rule = allowedBy(this.saved(record.repoId));
    if (!rule) return undefined;
    const machines = this.options.machines;
    const key = machines?.accountOf(machine, record.id);
    const last = (key ? parseAccountKey(key)?.accountId : undefined) ?? record.accountId;
    const own = last && rule.has(last) ? last : undefined;
    if (!model) return own;
    const failed = this.host.failedOpens(record.id);
    if (own && !failed?.has(`${offeringKey(model)}@${own}`)) {
      const signIns = (await machines?.signInsOf(machine).catch(() => null)) ?? null;
      if (keepsThere(signIns, own, model)) return own;
    }
    const pool = await this.served(record.id, machine);
    if (!pool) return own;
    const ranked = servingNow(pool, this.host.now(), (key, account) =>
      Boolean(failed?.has(`${key}@${account}`)),
    );
    const other = bindingThere(ranked, model, failed);
    // Its own account that is only spent there still takes it, as with no rule.
    return other ?? (own && [...pool.accounts.values()].includes(own) ? own : undefined);
  }

  /**
   * The account a start there names: the one placement picked, or under a
   * rule one the rule allows, refusing the start when none can take it.
   */
  atStart(
    start: { repoId?: string | null; placementAccount?: string },
    record: TaskRecord | undefined,
    machine: string,
    model: Model | undefined,
  ): string | undefined | Promise<string> {
    const rule = this.saved(start.repoId);
    if (!rule) return start.placementAccount;
    const named = rule.find((account) => account.id === start.placementAccount)?.id;
    if (named) return named;
    return Promise.resolve(record && this.account(record, machine, model)).then((account) => {
      if (!account) throw new Error(RULE_REFUSED);
      return account;
    });
  }

  /**
   * A computer binds another account of its own when the named one is
   * unusable there. When the project's rule does not allow the one it bound,
   * the conversation takes no words, and this answers which it was.
   */
  boundOutside(
    repoId: string | null | undefined,
    taskId: string,
    machine: string,
    session: ModelSession,
  ): { account: string | undefined } | undefined {
    const rule = this.saved(repoId);
    if (!rule) return undefined;
    const bound = this.options.machines?.servingAccount(session);
    if (rule.some((account) => account.id === bound)) return undefined;
    this.host.refuseOpened(taskId, machine);
    return { account: bound };
  }

  /** `boundOutside`, for a start, which has nothing to wait with. */
  refuseBoundOutside(
    repoId: string | null | undefined,
    taskId: string,
    machine: string,
    session: ModelSession,
  ): void {
    if (this.boundOutside(repoId, taskId, machine, session)) throw new Error(RULE_REFUSED);
  }
}
