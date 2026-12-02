/** The account that serves a task, and a task's way off one whose allowance is spent. */
import type { CutOffClass } from "@shared/authFailure";
import type { InboxStore } from "../storage/inboxStore";
import type { TaskRecord } from "../storage/taskRecords";
import type { WakeTask } from "./wakes";

/** What says which account serves a task: this Mac's own on its record, or where it runs. */
export type TaskAccount = Pick<TaskRecord, "id" | "accountId" | "deviceId">;

/**
 * What crew delivery reads of an account's serveability (the cut-off
 * contract, docs/quota.md "Typed cut-offs"): the typed cut-off standing on
 * it - the one predicate the hold and the wakes read - from the vault.
 */
export type AccountServeability = {
  /** The cut-off standing on the account, if any (`AccountVault.cutOff`). */
  cutOff(accountId: string): { class: CutOffClass; since: number; resetsAt?: number } | undefined;
  /**
   * A hold on one model of the account, for usage credits the plan does not
   * cover (`AccountVault.modelHolds`); absent, none.
   */
  modelHeld?(accountId: string, model: string): { since: number; resetsAt: number } | undefined;
  /** The account's provider as the captain names it. */
  providerName(accountId: string): string;
  /**
   * Whether what stands on the account can be read now; absent, always. A
   * computer that runs work that has said nothing of its sign-ins since
   * this Mac started is not known yet, so a cut-off it told of is neither
   * held nor called over.
   */
  known?(accountId: string): boolean;
};

/** Whether a task on a spent account has another to go on, and its move there. */
export type SpareAccount = { has(taskId: string): boolean; move(taskId: string): Promise<boolean> };

type SpentAccountHost = {
  spareAccount?: SpareAccount;
  inbox: Pick<InboxStore, "endOutage">;
  deliverLane(taskId: string): void;
};

/** The tasks a spent allowance goes on holding: one with a spare account moves there instead. */
export function leaveSpentAccounts(
  host: SpentAccountHost,
  tasks: readonly WakeTask[],
): readonly WakeTask[] {
  const spare = host.spareAccount;
  if (!spare) return tasks;
  return tasks.filter((task) => {
    if (!spare.has(task.id)) return true;
    // Deferred: this runs inside the vault's record of a cut-off and inside
    // the failed turn's own end, before its rows are back on the lane.
    queueMicrotask(() => {
      void spare
        .move(task.id)
        .then((moved) => {
          if (!moved) return;
          host.inbox.endOutage(task.id);
          host.deliverLane(task.id);
        })
        .catch((caught: unknown) => {
          console.warn(`[crew] ${task.id} could not leave its spent account:`, caught);
        });
    });
    return false;
  });
}
