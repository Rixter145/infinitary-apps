import { LOCAL_MACHINE_ID } from "../session/session";
import type { CrewCore } from "./crewCore";
import type { TaskRuntime } from "./crewRuntime";

/**
 * Crew turns stop at a safe point on an account that must not serve them
 * any longer (docs/quota.md, "Keep going on credits"; docs/subscriptions-tab.md,
 * "Pausing an account"). A hold on a lane only keeps the next turn from
 * starting, and a turn already running would go on spending on the
 * account until it ends: with Keep going on credits off, a turn running
 * when the included allowance ran out would go on billing extra usage the
 * provider allows.
 *
 * Each stop is the cost limit's (`CostLimits.stopSafely`): the calls the
 * turn runs finish and keep their results, and a `turn-resumed` row on its
 * lane carries it on. A spent allowance's hold keeps that row until the
 * account serves again or the task moves to another account
 * (`ClaudeRunoutMoves`); a paused account's turn lets its conversation go
 * once it ends, so the row reopens it on another account
 * (`AccountSelector.reselectForResume`).
 */

/** A turn the app can stop now: running, and not already closing or paused. */
function stoppable(task: TaskRuntime): boolean {
  return task.turn.running && !task.turn.closing && task.turn.pause === undefined;
}

/**
 * This Mac cannot ask a session on another computer for its safe stop: its
 * abort ends a call still waiting on this Mac, as Interrupt does
 * (docs/helper.md, "Lost contact").
 */
function stopAtSafePoint(core: CrewCore, task: TaskRuntime): void {
  const session = task.session;
  if (!session) return;
  const row = core.options.inbox.enqueue(task.id, {
    facts: { kind: "turn-resumed", stopped: "account" },
  });
  task.turn.hold({ row, account: true });
  const stopped = session.stopSafely ? session.stopSafely() : session.abort();
  void Promise.resolve(stopped).catch((caught: unknown) => {
    console.warn("[crew] a turn on an account that stopped serving could not be stopped:", caught);
  });
}

/**
 * Stop each running turn whose account a spent allowance now holds
 * (`AccountHolds.heldBy`, account-wide `no_headroom`): run whenever a
 * cut-off is recorded (`CrewSupervisor.reconcileCutOffs`).
 */
export function stopOnHeldAccounts(core: CrewCore): void {
  for (const task of [...core.tasks.values()]) {
    if (!stoppable(task)) continue;
    const record = core.options.tasks.get(task.id);
    if (!record) continue;
    const held = core.ladder.heldBy({
      id: record.id,
      accountId: record.accountId ?? null,
      deviceId: record.deviceId ?? null,
    });
    if (held?.cutOff.class !== "no_headroom" || held.cutOff.model !== undefined) continue;
    stopAtSafePoint(core, task);
  }
}

/**
 * The captain paused one of this Mac's accounts: each crewmate on it here
 * stops its running turn at a safe point, and lets its conversation go as
 * soon as it is idle (`leaveWhenIdle`), so its next turn opens on another
 * account. A task on a computer that runs work runs on that computer's own
 * accounts, never this Mac's.
 */
export function leaveAccount(core: CrewCore, accountId: string): void {
  for (const task of [...core.tasks.values()]) {
    if (task.accountId !== accountId || task.turn.closing) continue;
    if (core.facts.machineOf(task.id) !== LOCAL_MACHINE_ID) continue;
    task.leavingAccount = true;
    if (stoppable(task)) stopAtSafePoint(core, task);
    else if (!task.turn.busy) leaveWhenIdle(core, task);
  }
}

/**
 * A crewmate marked to leave its account (`leaveAccount`) is idle: its
 * session goes, and its lane reopens the conversation on an account that
 * serves. False when it was not marked, so its lane delivers as usual.
 */
export function leaveWhenIdle(core: CrewCore, task: TaskRuntime): boolean {
  if (!task.leavingAccount) return false;
  // As an account switch lets go (`switchTaskAccount`): a background job of
  // its client's own does not keep it on the paused account.
  core.sessions.releaseSession(task);
  if (core.tasks.get(task.id) === task) core.tasks.delete(task.id);
  void core.watch.sweepTaskLane(task.id, core.now());
  return true;
}
