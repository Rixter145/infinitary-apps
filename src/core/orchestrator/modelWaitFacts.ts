import { englishOf, type said } from "@shared/i18n/said";
import { offeringKey } from "@shared/modelSlots";
import { LOCAL_MACHINE_ID } from "../session/session";
import type { TaskService } from "../tasks/taskService";
import type { CrewSupervisorOptions } from "./crewSupervisorOptions";

/**
 * What a wait for a model compares: where it opens, its project's account
 * rule, the task's newest routing choice (a move writes a newer one), the
 * routing settings, slot record, levels, models and spent allowance here,
 * and the accounts of where it opens - this Mac's, or what that computer
 * last said it serves, whether it opens only what it holds, and whether it
 * holds the task's conversation open.
 */
export function modelWaitState(
  options: CrewSupervisorOptions,
  taskId: string,
  machine: string,
  refusedThere: boolean,
): string {
  const routed = options.router?.servedChoice(taskId);
  const repoId = options.tasks.get(taskId)?.repoId;
  return [
    machine,
    JSON.stringify((repoId && options.repos.get(repoId)?.allowedAccounts) || null),
    routed ? offeringKey(routed.model) : "",
    options.router?.routingState() ?? "",
    machine === LOCAL_MACHINE_ID
      ? (options.accounts?.servingState?.() ?? "")
      : [
          options.machines?.servedState?.(machine) ?? "",
          options.machines?.reattachOnly?.(machine) === true,
          options.machines?.conversationOpen?.(machine, taskId) === true,
          refusedThere,
        ].join("\n"),
  ].join("\n");
}

/** Says a wait for a model once, until the task routes again or waits for another thing. */
export function sayModelWait(
  tasks: TaskService,
  taskId: string,
  key: string,
  fact: ReturnType<typeof said>,
): void {
  const last = tasks
    .timeline(taskId)
    .findLast((event) => event.data?.rerouted !== undefined || event.data?.modelWait !== undefined);
  if (last?.data?.modelWait === key) return;
  tasks.note(taskId, englishOf(fact), {
    news: true,
    feed: true,
    data: { feedLine: true, said: fact, modelWait: key },
  });
}
