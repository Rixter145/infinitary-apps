import type { OutputStop } from "@shared/load";
import type { ComputerResourcesView } from "@shared/resources";
import { expect, it } from "vitest";
import { freshDatabase } from "../../../tests/helpers/database";
import type { TypedWake } from "../orchestrator/wakes";
import { InboxStore } from "../storage/inboxStore";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { attachComputerNotices } from "./computerNotices";

// Issue #55: the crewmate whose command was stopped for its output's size is
// told, once, and its task's Activity says so; a closed task hears nothing.

/** The runaway file the issue reports, as the watch would have stopped it at the limit. */
const stop: OutputStop = {
  id: "mfz3k1-1",
  taskId: "795ec4ec",
  output: "claude/890fd5588106615e/2b1c6f0e/tasks/bfd8vavuz.output",
  programs: ["node.exe"],
  bytes: 21_483_225_088,
  limitBytes: 21_474_836_480,
  agoMs: 4_000,
};

function home() {
  const db = freshDatabase();
  const tasks = new TaskService({ db, strict: true });
  const inbox = new InboxStore(db);
  seedTask(tasks, { id: "795ec4ec", title: "Run the test suite", status: "running" });
  return { db, tasks, inbox };
}

function attach(h: ReturnType<typeof home>) {
  const steered: { taskId: string; wake: TypedWake }[] = [];
  let observe!: (view: ComputerResourcesView) => void;
  attachComputerNotices(
    {
      computerResources: { acknowledgeDisk: () => {} },
      computerResourceFeed: { snapshot: () => ({ computers: [] }) },
      attachPressure: (full) => {
        observe = full;
      },
    },
    {
      tasks: h.tasks,
      inbox: h.inbox,
      here: { list: async () => ({ stops: [], programs: [], runs: [], kept: [] }) },
      moves: {
        readMoveOptions: async () => ({ ok: false as const, text: "" }),
        eligibility: { moveWouldWaitFor: () => [] },
      },
      work: { ask: async () => undefined, inReach: () => false, takesCurrentWork: () => false },
      notify: () => null,
      steer: () => undefined,
      steerOutput: (taskId, wake) => steered.push({ taskId, wake }),
      broadcast: () => {},
    },
  );
  return {
    steered,
    observe: (outputStops: OutputStop[]) =>
      observe({
        computers: [
          {
            computerId: "lab-vm",
            label: "Lab VM",
            reading: { status: "unknown", reason: "missing" },
            load: { status: "fresh", runs: [], outputStops },
          },
        ],
      }),
  };
}

const notes = (h: ReturnType<typeof home>) =>
  h.tasks
    .timeline("795ec4ec")
    .filter((entry) => entry.kind === "note")
    .map((entry) => entry.text);

it("tells the crewmate once for each stopped command, across a restart, with one Activity line", () => {
  const h = home();
  try {
    const first = attach(h);
    first.observe([stop]);
    // The same reading again, as the feed sends every two seconds.
    first.observe([stop]);
    expect(first.steered).toEqual([
      {
        taskId: "795ec4ec",
        wake: {
          facts: {
            kind: "output-stopped",
            label: "Lab VM",
            output: "claude/890fd5588106615e/2b1c6f0e/tasks/bfd8vavuz.output",
            programs: ["node.exe"],
            bytes: 21_483_225_088,
            limitBytes: 21_474_836_480,
          },
        },
      },
    ]);
    const survived: OutputStop = { ...stop, id: "mfz3k1-2", left: 1 };
    first.observe([stop, survived]);
    expect(first.steered[1]?.wake.facts).toMatchObject({ kind: "output-stopped", left: 1 });
    expect(notes(h)).toEqual([
      "Stopped a background command: its output reached 20 GB",
      "Could not stop a background command: its output reached 20 GB",
    ]);

    const again = attach(h);
    again.observe([stop, survived]);
    expect(again.steered).toEqual([]);
    expect(notes(h)).toHaveLength(2);
  } finally {
    h.db.close();
  }
});

it("tells nothing to a closed task", () => {
  const h = home();
  try {
    const done = seedTask(h.tasks, { id: "0d0e0f10", title: "Dropped work", status: "cancelled" });
    const { steered, observe } = attach(h);
    observe([{ ...stop, taskId: done.id }]);
    expect(steered).toEqual([]);
  } finally {
    h.db.close();
  }
});
