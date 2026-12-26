import type { OutputStop } from "@shared/load";
import type { ComputerResourcesView } from "@shared/resources";
import type { TypedWake } from "../orchestrator/wakes";

const ONCE_PREFIX = "output-stopped:";

export type OutputStopFacts = {
  kind: "output-stopped";
  /** The computer the command ran on, as the captain names it. */
  label: string;
} & Pick<OutputStop, "output" | "programs" | "bytes" | "limitBytes" | "left">;

/**
 * Tells a task's crewmate, once per stop, that the app stopped a background
 * command of its whose saved output reached the limit (`OutputWatch`), and
 * writes one Activity line on the task.
 */
export class OutputStopNotices {
  private readonly told = new Set<string>();

  constructor(
    private readonly options: {
      /** Whether the task is open or active, so a crewmate can hear it. */
      open: (taskId: string) => boolean;
      /** Records the once-name on the task's lane; false when it was already there, across restarts. */
      recordOnce: (taskId: string, once: string) => boolean;
      /** Writes the task's Activity line. */
      activity: (taskId: string, facts: OutputStopFacts) => void;
      steer: (taskId: string, wake: TypedWake) => unknown;
    },
  ) {}

  observe(view: ComputerResourcesView): void {
    for (const { computerId, label, load } of view.computers) {
      for (const stop of load?.outputStops ?? []) {
        const once = `${ONCE_PREFIX}${computerId ?? "home"}:${stop.id}`;
        if (this.told.has(once) || !this.options.open(stop.taskId)) continue;
        this.told.add(once);
        if (!this.options.recordOnce(stop.taskId, once)) continue;
        const { output, programs, bytes, limitBytes, left } = stop;
        const facts: OutputStopFacts = {
          kind: "output-stopped",
          label,
          output,
          programs,
          bytes,
          limitBytes,
          ...(left === undefined ? {} : { left }),
        };
        this.options.activity(stop.taskId, facts);
        this.options.steer(stop.taskId, { facts });
      }
    }
  }
}
