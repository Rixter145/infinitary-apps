import { type NowGroupInput, nowGroupOf } from "@shared/nowPanel";
import type { CrewGrouping } from "@shared/preferences";

/**
 * Grouping the crew animation by project (docs/crew-orbits.md, "Grouping by
 * project"; the captain's answers on INF-6955): which group each crewmate
 * sits in while Settings → Appearance groups the crew by project. Pure, so
 * the desktop's stage and the phone's scene, which replays this rule's own
 * readings (scripts/generate-phone-scene.ts), read one rule.
 *
 * - A crewmate whose computer is away (out of reach, updating, connecting
 *   or removed) stays in that computer's frozen group.
 * - The built-in projects, Scratch and the app's own workspace, always sit
 *   with the first mate.
 * With Active projects first on, as it is unless switched off:
 *
 * - A project of the person's own is active while one of its crewmates is
 *   working, and for `ACTIVE_HOLD_MS` after the last one stops, so it does
 *   not hop pages between turns. Every other one with live tasks is backlog.
 *   Active groups come first, then backlog ones, each in the board's order.
 * - A project with live tasks and no crew has a group of its own: its name
 *   and one count of those tasks. One with no live tasks has none.
 * - The middle project, which sits with the first mate too: the only active
 *   project of the person's own, else the focused one, else none.
 * - Every other crewmate sits in its project's group.
 * - A crewmate whose project nothing names yet keeps its computer's group.
 *   The stage names a starting crewmate's project from its start's change,
 *   ahead of its board row; an older core's change names none.
 *
 * With it off, only projects with crew have a group, in the board's order;
 * none is active or backlog, and the middle project is the only one of the
 * person's own with crew, else the focused one. The other points hold.
 */

/** The first mate's own ring, as the stage names it. */
export const HOME_GROUP = "home";
/** A project group's id is this, then the project's id: never a computer's id. */
export const PROJECT_GROUP = "project:";
/** How long a project stays active after its last working crewmate stops, ms of stage time. */
export const ACTIVE_HOLD_MS = 5 * 60_000;

/** A project's live tasks that put no crewmate on the stage, by their Tasks group. */
export type QuietWork = { backlog: number; queued: number; waiting: number };
/** The one count a group with no crew shows under its name. */
export type QuietLine = { kind: keyof QuietWork; count: number };

export type GroupProject = {
  id: string;
  name: string;
  /** Scratch (no repository) or the app's own workspace (a `personal` repository). */
  builtIn: boolean;
  /** Its live tasks with no crewmate (`quietWorkOf`); absent when it has none. */
  quiet?: QuietWork;
};

export type CrewGroupingInput = {
  grouping: CrewGrouping;
  /** Settings → Appearance's Active projects first. */
  activeFirst: boolean;
  /** The board's projects, in its order. */
  projects: readonly GroupProject[];
  projectOf: (taskId: string) => string | undefined;
  /** The project the window or phone is focused on; null is All projects. */
  focus: string | null;
};

/** A crewmate on the stage: its computer, whether that computer is away, and whether it is working. */
export type GroupCrew = { id: string; computer: string; away: boolean; working: boolean };

/** What grouping by project settled for one roster. */
export type GroupPlan = {
  /** The project that orbits the first mate at full size, or none. */
  middle: string | null;
  /** The projects working now or held so, in the board's order; none with Active projects first off. */
  active: string[];
  /**
   * The project groups: active ones first, each part in the board's order.
   * With Active projects first off, the board's order and no `backlog`.
   */
  groups: Array<{ id: string; name: string; backlog?: boolean; quiet?: QuietLine }>;
};

/** Whether a project from the board is one of the built-in ones. */
export function builtInProject(project: { repo: { kind?: string } | null }): boolean {
  return project.repo === null || project.repo.kind === "personal";
}

/**
 * Counts each project's live tasks that put no crewmate on the stage (the
 * stage's crew are the active `work` tasks), by the Tasks panel's own groups.
 */
export function quietWorkOf(
  tasks: readonly (NowGroupInput & { projectId: string })[],
): ReadonlyMap<string, QuietWork> {
  const out = new Map<string, QuietWork>();
  for (const task of tasks) {
    if (task.status !== "open" && task.status !== "active") continue;
    if (task.kind === "work" && task.status === "active") continue;
    const group = nowGroupOf(task);
    if (group !== "backlog" && group !== "queued" && group !== "waiting") continue;
    const quiet = out.get(task.projectId) ?? { backlog: 0, queued: 0, waiting: 0 };
    quiet[group] += 1;
    out.set(task.projectId, quiet);
  }
  return out;
}

/** The page is the backlog's, so backlog is counted first; queued, then waiting, stand in for none. */
function quietLineOf(quiet: QuietWork | undefined): QuietLine | undefined {
  if (!quiet) return undefined;
  const kind = (["backlog", "queued", "waiting"] as const).find((each) => quiet[each] > 0);
  return kind && { kind, count: quiet[kind] };
}

/** Whether this grouping sorts projects into active and backlog pages, so activity is worth reading. */
export function sortsByActivity(input: CrewGroupingInput | null): input is CrewGroupingInput {
  return input?.grouping === "project" && input.activeFirst;
}

/** The person's own projects with a crewmate working now on a computer in reach. */
export function workingProjectsOf(
  input: CrewGroupingInput,
  crew: readonly GroupCrew[],
): Set<string> {
  const own = new Set(input.projects.filter((p) => !p.builtIn).map((p) => p.id));
  const working = new Set<string>();
  for (const cm of crew) {
    const projectId = input.projectOf(cm.id);
    if (cm.working && !cm.away && projectId !== undefined && own.has(projectId))
      working.add(projectId);
  }
  return working;
}

/**
 * The plan for this roster, or null for grouping by computer: the switch is
 * off, or the board names no projects yet (an older home, or before the first
 * board arrives). `held` names the projects whose last working crewmate
 * stopped less than `ACTIVE_HOLD_MS` ago.
 */
export function groupPlanOf(
  input: CrewGroupingInput | null,
  crew: readonly GroupCrew[],
  held: ReadonlySet<string> = new Set(),
): GroupPlan | null {
  if (input?.grouping !== "project" || input.projects.length === 0) return null;
  const own = input.projects.filter((project) => !project.builtIn);
  const working = input.activeFirst ? workingProjectsOf(input, crew) : new Set<string>();
  const active = own
    .filter((project) => input.activeFirst && (working.has(project.id) || held.has(project.id)))
    .map((project) => project.id);
  const crewed = new Set(crew.filter((cm) => !cm.away).map((cm) => input.projectOf(cm.id)));
  const shown = own.filter(
    (project) => crewed.has(project.id) || (input.activeFirst && quietLineOf(project.quiet)),
  );
  // The projects that can take the middle alone: the active ones, or with
  // Active projects first off, every one with crew.
  const busy = input.activeFirst ? shown.filter((project) => active.includes(project.id)) : shown;
  const focused = own.find((project) => project.id === input.focus);
  const middle = (busy.length === 1 ? busy[0]?.id : focused?.id) ?? null;
  const groups: GroupPlan["groups"] = shown
    // The middle project's crew are on the first mate's ring; with none it still needs a group to name it.
    .filter((project) => project.id !== middle || !crewed.has(project.id))
    .map((project) => {
      const quiet = crewed.has(project.id) ? undefined : quietLineOf(project.quiet);
      return {
        id: PROJECT_GROUP + project.id,
        name: project.name,
        ...(input.activeFirst ? { backlog: !active.includes(project.id) } : {}),
        ...(quiet ? { quiet } : {}),
      };
    })
    .sort((a, b) => Number(a.backlog ?? false) - Number(b.backlog ?? false));
  return { middle, active, groups };
}

/** The group a crewmate sits in under `plan`; a project the board does not name keeps its computer. */
export function groupOf(
  plan: GroupPlan,
  input: CrewGroupingInput,
  cm: Pick<GroupCrew, "id" | "computer" | "away">,
): string {
  if (cm.away) return cm.computer;
  const projectId = input.projectOf(cm.id);
  const project = input.projects.find((p) => p.id === projectId);
  if (!project) return cm.computer;
  return project.builtIn || project.id === plan.middle ? HOME_GROUP : PROJECT_GROUP + project.id;
}
