import * as m from "@shared/i18n/messages.generated";
import { TaskService } from "../tasks/taskService";
import type { CrewCore } from "./crewCore";

/**
 * Crewmates' tasks leaving a spent Claude account for another the crew may
 * use (docs/claude-client.md, "Several accounts").
 */
export class SpentAccountMoves {
  /** Tasks moving off a spent account now. */
  private readonly leaving = new Set<string>();

  constructor(
    private readonly core: CrewCore,
    private readonly releaseConversation: (taskId: string) => Promise<boolean>,
  ) {}

  /** A task on this computer whose Claude account ran out has another the crew may use. */
  hasSpare(taskId: string): boolean {
    const held = this.spendingTask(taskId);
    if (!held) return false;
    return this.core.options.accounts?.hasSpare?.(taskId, held.accountId, held.model) === true;
  }

  private spendingTask(
    taskId: string,
  ): { title: string; accountId: string; model: { provider: string; id: string } } | undefined {
    const record = this.core.options.tasks.get(taskId);
    if (!record?.accountId || !record.model || record.deviceId || TaskService.isClosed(record))
      return undefined;
    const slash = record.model.indexOf("/");
    return {
      title: record.title,
      accountId: record.accountId,
      model: { provider: record.model.slice(0, slash), id: record.model.slice(slash + 1) },
    };
  }

  /**
   * Moves an idle task off its spent account: its conversation is let go, and
   * its next delivery opens it on the spare account, which carries it there.
   * False while the task is busy or no account serves.
   */
  async leave(taskId: string): Promise<boolean> {
    const held = this.spendingTask(taskId);
    if (!held || this.leaving.has(taskId)) return false;
    this.leaving.add(taskId);
    try {
      const accounts = this.core.options.accounts;
      const pick = await accounts?.pickSpare?.(taskId, held.accountId, held.model);
      const unmoved = () => this.spendingTask(taskId)?.accountId === held.accountId;
      if (!pick || !unmoved() || !(await this.releaseConversation(taskId))) return false;
      // Reopened while the old client closed: that one holds the spent account, so a later pass moves it.
      if (!unmoved() || this.core.tasks.has(taskId)) return false;
      this.core.options.tasks.atomic(
        () => {
          pick.record();
          this.core.options.tasks.placement.setAccountId(taskId, pick.accountId);
        },
        () => pick.selected(),
      );
      this.core.options.broadcastEvent({
        type: "firstmate_note",
        text: m.accountsTaskMovedSpent({
          task: held.title,
          account: accounts?.labelOf(pick.accountId) ?? pick.accountId,
        }),
        taskId,
      });
      this.core.facts.broadcastCrewCounts();
      return true;
    } finally {
      this.leaving.delete(taskId);
    }
  }
}
