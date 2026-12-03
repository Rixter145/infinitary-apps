import type { DeviceView } from "@shared/devices";
import type { FmEvent } from "@shared/events";
import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import { ComputerOrbits, HOME_COMPUTER } from "./computers";
import {
  ACTIVE_HOLD_MS,
  builtInProject,
  type CrewGroupingInput,
  type GroupProject,
  groupOf,
  groupPlanOf,
  quietWorkOf,
} from "./crewGroups";
import { applyCrewEvent } from "./crewSignal";
import { lightFrame, OUT_OF_FOCUS_LIGHT, restedLight } from "./focusLight";

// Grouping the crew animation by project (docs/crew-orbits.md, "Grouping by
// project"), as the captain approved it on INF-6955: the middle ring holds the
// only project of their own with crew, else the focused one; "the default
// built-in projects should always stay with first mate"; an away computer's
// crew keep its frozen group. Active and backlog pages follow the approved
// plan for them: a project with a crewmate working now, held five minutes
// after it stops, fills the first page; an idle or backlog-only one starts the
// second, shown by its name and a quiet line.

const PROJECTS: GroupProject[] = [
  { id: "scratch", name: "Scratch", builtIn: true },
  { id: "workspace", name: "Workspace", builtIn: true },
  { id: "website", name: "website", builtIn: false },
  { id: "shop", name: "shop", builtIn: false },
];
const PROJECT_OF: Record<string, string> = {
  "web-home": "website",
  "web-studio": "website",
  "shop-home": "shop",
  "shop-studio": "shop",
  "scratch-studio": "scratch",
  "workspace-home": "workspace",
  "web-away": "website",
};
const input = (focus: string | null = null): CrewGroupingInput => ({
  grouping: "project",
  activeFirst: true,
  projects: PROJECTS,
  projectOf: (id) => PROJECT_OF[id],
  focus,
});
const crewAt = (id: string, working = true) => ({
  id,
  computer: id.endsWith("-home") ? HOME_COMPUTER : id.endsWith("-studio") ? "studio" : "away-mac",
  away: id.endsWith("-away"),
  working,
});
const groupsOf = (focus: string | null, ids: string[]) => {
  const crew = ids.map((id) => crewAt(id));
  const plan = groupPlanOf(input(focus), crew);
  if (!plan) throw new Error("Expected a plan");
  return {
    plan,
    groups: Object.fromEntries(crew.map((cm) => [cm.id, groupOf(plan, input(focus), cm)])),
  };
};

describe("the group rule", () => {
  it("names Scratch and the app's own workspace built in, as the project pill does", () => {
    expect(builtInProject({ repo: null })).toBe(true);
    expect(builtInProject({ repo: { kind: "personal" } })).toBe(true);
    expect(builtInProject({ repo: { kind: "project" } })).toBe(false);
    expect(builtInProject({ repo: {} })).toBe(false);
  });

  it("groups by computer while the switch is off", () => {
    expect(groupPlanOf({ ...input(), grouping: "computer" }, [crewAt("web-home")])).toBeNull();
  });

  it("seats the only project of the person's own with crew, and the built-in ones, with the first mate", () => {
    const { plan, groups } = groupsOf(null, [
      "web-home",
      "web-studio",
      "scratch-studio",
      "workspace-home",
    ]);
    expect(plan).toEqual({ middle: "website", active: ["website"], groups: [] });
    expect(new Set(Object.values(groups))).toEqual(new Set([HOME_COMPUTER]));
  });

  it("gives each of two projects a group in the board's order, with nothing focused", () => {
    const { plan, groups } = groupsOf(null, ["shop-home", "web-studio", "scratch-studio"]);
    expect(plan).toEqual({
      middle: null,
      active: ["website", "shop"],
      groups: [
        { id: "project:website", name: "website", backlog: false },
        { id: "project:shop", name: "shop", backlog: false },
      ],
    });
    expect(groups).toEqual({
      "shop-home": "project:shop",
      "web-studio": "project:website",
      "scratch-studio": HOME_COMPUTER,
    });
  });

  it("seats the focused project with the first mate, but never a built-in one", () => {
    expect(groupsOf("shop", ["web-home", "shop-studio"]).groups).toEqual({
      "web-home": "project:website",
      "shop-studio": HOME_COMPUTER,
    });
    expect(groupsOf("scratch", ["web-home", "shop-studio"]).plan.middle).toBeNull();
  });

  it("keeps an away computer's crew in that computer's group", () => {
    const { groups } = groupsOf(null, ["web-home", "shop-studio", "web-away"]);
    expect(groups["web-away"]).toBe("away-mac");
  });

  // A crewmate's spawn reaches the stage before its board row, so a start
  // must not regroup everyone else.
  it("keeps a crewmate whose project the board does not name yet in its computer's group, and the others in theirs", () => {
    const starting = {
      ...input(),
      projectOf: (id: string) => (id === "shop-studio" ? undefined : PROJECT_OF[id]),
    };
    const crew = [crewAt("web-home"), crewAt("shop-home"), crewAt("shop-studio")];
    const plan = groupPlanOf(starting, crew);
    if (!plan) throw new Error("Expected a plan");
    expect(crew.map((cm) => groupOf(plan, starting, cm))).toEqual([
      "project:website",
      "project:shop",
      "studio",
    ]);
  });

  it("groups by computer while the board names no projects", () => {
    expect(groupPlanOf({ ...input(), projects: [] }, [crewAt("web-home")])).toBeNull();
  });
});

/** A board row, as the grouping reads one: queued unless `more` says otherwise. */
function row(projectId: string, more: Partial<TaskView> = {}) {
  return {
    projectId,
    kind: "work",
    status: "open",
    requiredAction: null,
    waitingCardId: null,
    minimizedCardId: null,
    captainWait: null,
    startPolicy: "when-ready",
    startAttempt: null,
    activity: null,
    ...more,
  } as TaskView;
}
const docs: GroupProject = { id: "docs", name: "docs", builtIn: false };
const withDocs = (quiet: GroupProject["quiet"], focus: string | null = null) => ({
  ...input(focus),
  projects: [...PROJECTS, { ...docs, quiet }],
});
const QUIET_DOCS = { backlog: 4, queued: 0, waiting: 0 };

describe("active and backlog projects", () => {
  it("counts each project's live tasks that put no crewmate on the stage, by their Tasks group", () => {
    const quiet = quietWorkOf([
      row("website", { startPolicy: "on-request" }),
      row("website", { startPolicy: "on-request" }),
      row("website"),
      row("website", { kind: "decision", waitingCardId: "card-1" }),
      // A started work task is a crewmate on the stage, whatever it waits on.
      row("website", { status: "active", activity: "idle", waitingCardId: "card-2" }),
      row("website", { kind: "question", status: "active", activity: "running" }),
      row("website", { status: "done" }),
      row("shop", { status: "dropped" }),
      row("shop", { status: "done" }),
    ]);
    expect(Object.fromEntries(quiet)).toEqual({ website: { backlog: 2, queued: 1, waiting: 1 } });
  });

  it("puts working projects' groups before idle ones, each in the board's order", () => {
    const projects = [...PROJECTS, docs, { id: "api", name: "api", builtIn: false }];
    const projectOf = (id: string) => PROJECT_OF[id] ?? id.split("-")[0];
    const plan = groupPlanOf({ ...input(), projects, projectOf }, [
      crewAt("web-home", false),
      crewAt("shop-home"),
      crewAt("docs-studio", false),
      crewAt("api-studio"),
    ]);
    expect(plan?.groups.map((group) => [group.id, group.backlog])).toEqual([
      ["project:shop", false],
      ["project:api", false],
      ["project:website", true],
      ["project:docs", true],
    ]);
  });

  it.each([
    { quiet: { backlog: 4, queued: 2, waiting: 1 }, line: { kind: "backlog", count: 4 } },
    { quiet: { backlog: 0, queued: 2, waiting: 1 }, line: { kind: "queued", count: 2 } },
    { quiet: { backlog: 0, queued: 0, waiting: 1 }, line: { kind: "waiting", count: 1 } },
  ])("gives a project with live tasks and no crew a backlog group counting $line.kind", (each) => {
    const plan = groupPlanOf(withDocs(each.quiet), [crewAt("web-home"), crewAt("shop-home")]);
    expect(plan?.groups.at(-1)).toEqual({
      id: "project:docs",
      name: "docs",
      backlog: true,
      quiet: each.line,
    });
  });

  it("gives a project with no live task and no crew no group", () => {
    const plan = groupPlanOf(withDocs(undefined), [crewAt("web-home"), crewAt("shop-home")]);
    expect(plan?.groups.map((group) => group.id)).toEqual(["project:website", "project:shop"]);
  });

  it("seats the only working project with the first mate, whatever idle ones have crew or tasks", () => {
    const plan = groupPlanOf(withDocs(QUIET_DOCS, "shop"), [
      crewAt("web-home"),
      crewAt("shop-home", false),
    ]);
    expect(plan?.middle).toBe("website");
    expect(plan?.groups.map((group) => group.id)).toEqual(["project:shop", "project:docs"]);
  });

  it("keeps a held project active, and an away computer's working crew makes none", () => {
    const crew = [crewAt("web-home", false), crewAt("shop-home"), crewAt("web-away")];
    expect(groupPlanOf(input(), crew)?.active).toEqual(["shop"]);
    expect(groupPlanOf(input(), crew, new Set(["website"]))?.active).toEqual(["website", "shop"]);
  });
});

// The captain's ask for the active and backlog pages: "be a setting". Off, the
// grouped stage is as docs/crew-orbits.md, "Grouping by project", says without
// Active projects first.
describe("with Active projects first off", () => {
  const off = (focus: string | null = null): CrewGroupingInput => ({
    ...input(focus),
    activeFirst: false,
    projects: [...PROJECTS, { id: "docs", name: "docs", builtIn: false, quiet: QUIET_DOCS }],
  });

  it("keeps projects in the board's order, working, held or idle, with none active or backlog", () => {
    const plan = groupPlanOf(
      off(),
      [crewAt("web-home", false), crewAt("shop-home")],
      new Set(["website"]),
    );
    expect(plan).toEqual({
      middle: null,
      active: [],
      groups: [
        { id: "project:website", name: "website" },
        { id: "project:shop", name: "shop" },
      ],
    });
  });

  it("gives a project with only tasks no group, so the only one with crew sits with the first mate", () => {
    const plan = groupPlanOf(off("docs"), [crewAt("web-home", false), crewAt("scratch-studio")]);
    expect(plan).toEqual({ middle: "website", active: [], groups: [] });
  });

  it("seats the focused project with the first mate while two have crew", () => {
    const plan = groupPlanOf(off("shop"), [crewAt("web-home"), crewAt("shop-home", false)]);
    expect(plan?.middle).toBe("shop");
    expect(plan?.groups.map((group) => group.id)).toEqual(["project:website"]);
  });
});

const device = (id: string, patch: Partial<DeviceView> = {}): DeviceView => ({
  id,
  kind: "work",
  name: `Computer ${id}`,
  pairedAt: id === "studio" ? 1 : 2,
  inReach: true,
  ...patch,
});
function stage(ids: string[], focus: string | null = null, grouping = input(focus)) {
  const model = new ComputerOrbits(0);
  model.configure([device("studio"), device("away-mac", { inReach: false })]);
  for (const id of ids) {
    const at = crewAt(id).computer;
    model.setPlacement(id, at === HOME_COMPUTER ? null : at);
    model.spawn(id, "working", 0, true, "high");
  }
  model.settleBootRoster(0);
  model.setGrouping(grouping);
  return model;
}
const clusterOf = (model: ComputerOrbits, id: string) =>
  model.update(0, true).crew.find((c) => c.id === id)?.computerId;

describe("the stage grouped by project", () => {
  it("draws one project's crew from two computers in one group named for the project", () => {
    const model = stage(["web-home", "web-studio", "shop-home"]);
    expect(clusterOf(model, "web-home")).toBe("project:website");
    expect(clusterOf(model, "web-studio")).toBe("project:website");
    expect(clusterOf(model, "shop-home")).toBe("project:shop");
    expect(model.clusters().map((c) => [c.id, c.name])).toEqual([
      [HOME_COMPUTER, ""],
      ["project:website", "website"],
      ["project:shop", "shop"],
    ]);
  });

  // The captain's answer on the review of INF-6955's build: the first mate's
  // ring is named for the project sitting there, else it has no name.
  it("names the first mate's ring for the middle project sitting there, and leaves it unnamed with none", () => {
    const labels = (model: ComputerOrbits) => {
      model.update(0, true);
      return model.labeled().map((c) => [c.id, c.name]);
    };
    const focused = stage(["web-home", "shop-studio", "scratch-studio"], "shop");
    expect(labels(focused)).toEqual([
      [HOME_COMPUTER, "shop"],
      ["project:website", "website"],
    ]);
    const none = stage(["web-home", "shop-studio", "scratch-studio"]);
    expect(labels(none)).toEqual([
      ["project:website", "website"],
      ["project:shop", "shop"],
    ]);
    const empty = stage(["web-home", "scratch-studio"], "shop");
    expect(labels(empty)).toEqual([]);
    // The focused project is the middle one while two others have crew, but
    // none of its own crew are on the stage, so nothing of it sits in the ring.
    const docs = { id: "docs", name: "docs", builtIn: false };
    const unseated = stage(["web-home", "shop-studio", "scratch-studio"], null, {
      ...input("docs"),
      projects: [...PROJECTS, docs],
    });
    expect(labels(unseated)).toEqual([
      ["project:website", "website"],
      ["project:shop", "shop"],
    ]);
  });

  it("keeps an away computer's frozen group beside the project groups", () => {
    const model = stage(["web-home", "shop-studio", "web-away"]);
    const away = model.clusters().find((c) => c.id === "away-mac");
    expect(away).toMatchObject({ name: "Computer away-mac", reachable: false });
    expect(clusterOf(model, "web-away")).toBe("away-mac");
  });

  it("keeps a starting crewmate on its computer's group until the board names its project", () => {
    const starting = {
      ...input(),
      projectOf: (id: string) => (id === "shop-studio" ? undefined : PROJECT_OF[id]),
    };
    const model = stage(["web-home", "shop-home", "shop-studio"], null, starting);
    expect(clusterOf(model, "web-home")).toBe("project:website");
    expect(clusterOf(model, "shop-studio")).toBe("studio");
    expect(model.clusters().map((c) => c.id)).toEqual([
      HOME_COMPUTER,
      "project:website",
      "project:shop",
      "studio",
    ]);
    model.setGrouping(input());
    expect(clusterOf(model, "shop-studio")).toBe("project:shop");
  });

  // The captain's report (INF-7762): grouped by project, a new crewmate
  // seemed to start for a split second and vanish, shifting the whole stage.
  // Its start's change reaches the stage before the board names its project.
  it.each([
    {
      roster: ["web-home", "shop-home"],
      seat: "project:website",
      groups: ["project:website", "project:shop"],
    },
    { roster: ["web-home"], seat: HOME_COMPUTER, groups: [] },
  ])(
    "seats a starting crewmate in its project's group from its start's change, before the board names it ($seat)",
    ({ roster, seat, groups }) => {
      const model = stage(roster, null, {
        ...input(),
        projectOf: (id) => (id === "web-studio" ? undefined : PROJECT_OF[id]),
      });
      model.update(0, true);
      const start: FmEvent = {
        type: "task_changed",
        taskId: "web-studio",
        key: "WEB-2",
        kind: "work",
        status: "active",
        from: null,
        activity: "starting",
        tier: null,
        reviewOf: null,
        executionDeviceId: "studio",
        projectId: "website",
        closedReason: null,
        seq: 2,
      };
      applyCrewEvent(model, start, 16);
      for (let now = 16; now < 400; now += 16) {
        expect(model.update(now).crew.some((c) => c.id === "web-studio")).toBe(true);
        expect(model.groupOf("web-studio")).toBe(seat);
        expect(model.clusters().map((c) => c.id)).toEqual(
          groups.length ? [HOME_COMPUTER, ...groups] : [],
        );
      }
    },
  );

  it("draws one project's crew on the first mate's own ring alone, as a stage of one computer", () => {
    const model = stage(["web-home", "web-studio"]);
    expect(model.multiple).toBe(false);
    expect(model.clusters()).toEqual([]);
    expect(model.groupOf("web-studio")).toBe(HOME_COMPUTER);
  });

  it("draws a program whose parts run on two computers once, in its project's group", () => {
    const model = stage(["web-home", "web-studio", "shop-home"]);
    const parts = ["web-home", "web-studio"].map((id) => ({ id, state: "live" as const }));
    model.setPrograms([{ id: "program", state: "live", parts }], 0);
    expect(model.update(0, true).programs.filter((p) => p.id === "program")).toHaveLength(1);
    model.setGrouping(null);
    expect(model.update(0, true).programs.filter((p) => p.id === "program")).toHaveLength(2);
  });

  // The approved plan keeps the fall home's path and trip, so the cue must
  // reach the first mate once it lands.
  it("keeps a project group on the stage until its last crewmate's fall home lands", () => {
    const model = stage(["web-home", "shop-home", "shop-studio"]);
    model.update(0);
    model.takeCues();
    model.leave("web-home", "home", 16);
    expect(model.clusters().some((c) => c.id === "project:website")).toBe(true);
    const cues = [];
    for (let now = 32; now < 2000; now += 16) {
      model.update(now);
      cues.push(...model.takeCues());
    }
    expect(model.has("web-home")).toBe(false);
    expect(cues).toContainEqual({ kind: "receive" });
  });

  // The approved plan: "The spark and the fall home keep the remote path and
  // trip". A closing task's board row goes before its leave arrives.
  it("keeps a crewmate in its project group when the board stops naming it, so it falls home from there", () => {
    const model = stage(["web-home", "shop-home", "shop-studio"]);
    model.update(0);
    model.takeCues();
    model.setGrouping({
      ...input(),
      projectOf: (id) => (id === "web-home" ? undefined : PROJECT_OF[id]),
    });
    expect(clusterOf(model, "web-home")).toBe("project:website");
    model.leave("web-home", "home", 16);
    expect(model.clusters().some((c) => c.id === "project:website")).toBe(true);
    const cues = [];
    for (let now = 32; now < 2000; now += 16) {
      model.update(now);
      cues.push(...model.takeCues());
    }
    expect(model.has("web-home")).toBe(false);
    expect(cues).toContainEqual({ kind: "receive" });
  });

  // A start's spawn can reach the stage before its placement and its board
  // row: a crewmate the board never named follows its placement to its
  // computer's group.
  it("moves a crewmate the board has not named yet to its computer's group when its placement arrives", () => {
    const model = stage(["web-home", "shop-home"]);
    model.setGrouping({
      ...input(),
      projectOf: (id) => (id === "web-studio" ? undefined : PROJECT_OF[id]),
    });
    model.spawn("web-studio", "working", 0, false, "high");
    expect(model.isHome("web-studio")).toBe(true);
    model.setPlacement("web-studio", "studio");
    expect(clusterOf(model, "web-studio")).toBe("studio");
  });

  // The same plan sentence for the first mate's ring: a built-in project's
  // crewmate and the focused middle project's, both on another computer.
  it.each(["scratch-studio", "web-studio"])(
    "keeps %s on the first mate's ring when the board stops naming it, so it falls home from there",
    (closing) => {
      const model = stage(["scratch-studio", "web-studio", "web-home", "shop-home"], "website");
      model.update(0);
      model.takeCues();
      expect(clusterOf(model, closing)).toBe(HOME_COMPUTER);
      model.setGrouping({
        ...input("website"),
        projectOf: (id) => (id === closing ? undefined : PROJECT_OF[id]),
      });
      expect(clusterOf(model, closing)).toBe(HOME_COMPUTER);
      model.leave(closing, "home", 16);
      expect(model.clusters().some((c) => c.id === "studio")).toBe(false);
      const cues = [];
      for (let now = 32; now < 2000; now += 16) {
        model.update(now);
        cues.push(...model.takeCues());
      }
      expect(model.has(closing)).toBe(false);
      expect(cues).toContainEqual({ kind: "receive" });
    },
  );

  // The captain's report on INF-7599: after picking a project, crew waiting on
  // checks or the batch glowed as working until each task next changed.
  it("keeps each moved crewmate's wait when picking a project moves it to the first mate's ring", () => {
    const model = stage(["web-home", "web-studio", "shop-home"]);
    model.setWait("web-home", "checks");
    model.setWait("web-studio", "batch");
    const look = (id: string) => {
      const c = model.update(0, true).crew.find((each) => each.id === id);
      return { group: c?.computerId, work: c?.work, wait: c?.wait, batch: c?.batch === true };
    };
    expect(look("web-home")).toEqual({ group: "project:website", work: 0, wait: 1, batch: false });
    expect(look("web-studio")).toEqual({ group: "project:website", work: 0, wait: 1, batch: true });
    model.setGrouping(input("website"));
    expect(look("web-home")).toEqual({ group: HOME_COMPUTER, work: 0, wait: 1, batch: false });
    expect(look("web-studio")).toEqual({ group: HOME_COMPUTER, work: 0, wait: 1, batch: true });
  });

  const sides = (model: ComputerOrbits) => model.clusters().map((c) => [c.id, c.backlog]);

  it("keeps a project active for five minutes after its last crewmate stops, then moves it to the backlog", () => {
    const model = stage(["web-home", "web-studio", "shop-home", "shop-studio"]);
    const both = [
      [HOME_COMPUTER, undefined],
      ["project:website", false],
      ["project:shop", false],
    ];
    model.update(1000);
    model.setStatus("web-home", "idle");
    // One crewmate of the project still works, so no hold starts.
    expect(model.holdEnd()).toBeNull();
    model.setStatus("web-studio", "idle");
    expect(model.holdEnd()).toBe(1000 + ACTIVE_HOLD_MS);
    model.update(ACTIVE_HOLD_MS);
    expect(sides(model)).toEqual(both);
    model.update(1000 + ACTIVE_HOLD_MS);
    // Shop is now the only active project: it takes the middle and keeps the
    // first page to itself, and the idle project starts the second.
    expect(model.groupOf("shop-studio")).toBe(HOME_COMPUTER);
    expect([model.pages, model.pageName, sides(model)]).toEqual([
      2,
      "active",
      [[HOME_COMPUTER, undefined]],
    ]);
    model.setPage(1);
    expect([model.pageName, sides(model)]).toEqual([
      "backlog",
      [
        [HOME_COMPUTER, undefined],
        ["project:website", true],
      ],
    ]);
    expect(model.holdEnd()).toBeNull();
  });

  it("drops a project's hold when its crewmate works again", () => {
    const model = stage(["web-home", "shop-home"]);
    model.update(1000);
    model.setStatus("web-home", "idle");
    model.update(60_000);
    model.setStatus("web-home", "working");
    expect(model.holdEnd()).toBeNull();
    model.update(2 * ACTIVE_HOLD_MS);
    expect(sides(model)).toEqual([
      [HOME_COMPUTER, undefined],
      ["project:website", false],
      ["project:shop", false],
    ]);
  });

  // A reduced-motion stage draws no further frames, so only the stage clock moves.
  it("ends a run-out hold by the stage clock without a frame", () => {
    let time = 0;
    const model = new ComputerOrbits(0, Math.random, () => time);
    for (const id of ["web-home", "shop-home"]) model.spawn(id, "working", 0, true, "high");
    model.settleBootRoster(0);
    model.setGrouping(input());
    model.setStatus("web-home", "idle");
    time = ACTIVE_HOLD_MS - 1;
    model.settleHolds();
    expect(model.groupOf("shop-home")).toBe("project:shop");
    time = ACTIVE_HOLD_MS;
    model.settleHolds();
    expect(model.groupOf("shop-home")).toBe(HOME_COMPUTER);
  });

  it("names a project with only tasks, and its count, in a backlog group on the second page", () => {
    const model = stage(["web-home", "shop-home"], null, withDocs(QUIET_DOCS));
    model.update(0, true);
    expect(model.pages).toBe(2);
    expect(model.pageName).toBe("active");
    expect(model.labeled().map((c) => c.id)).toEqual(["project:website", "project:shop"]);
    model.setPage(1);
    model.update(0, true);
    expect(model.pageName).toBe("backlog");
    expect(model.labeled()).toMatchObject([
      { id: "project:docs", name: "docs", quiet: { kind: "backlog", count: 4 } },
    ]);
  });

  it("goes back to each computer's group when the switch turns off", () => {
    const model = stage(["web-home", "web-studio", "shop-home"]);
    model.setGrouping(null);
    expect(clusterOf(model, "web-studio")).toBe("studio");
    expect(clusterOf(model, "web-home")).toBe(HOME_COMPUTER);
  });

  it("lights the rested crewmate's computer's crew across every group", () => {
    const model = stage(["web-home", "shop-home", "web-studio"]);
    const frame = model.update(0, true);
    const lit = lightFrame(
      frame,
      restedLight({ project: null, projectOf: (id) => PROJECT_OF[id] }, "web-studio", (id) =>
        model.computerOf(id),
      ),
      new Map(),
      0,
      0,
    );
    const alpha = (f: typeof frame, id: string) =>
      f.crew.find((c) => c.id === id)?.alpha ?? Number.NaN;
    expect(alpha(lit, "web-studio")).toBe(alpha(frame, "web-studio"));
    expect(alpha(lit, "web-home")).toBeCloseTo(alpha(frame, "web-home") * OUT_OF_FOCUS_LIGHT);
    expect(alpha(lit, "shop-home")).toBeCloseTo(alpha(frame, "shop-home") * OUT_OF_FOCUS_LIGHT);
  });
});
