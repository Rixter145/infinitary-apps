import InfinitaryKit

/// Grouping the crew animation by project (docs/crew-orbits.md, "Grouping by project"), while the computer's
/// Appearance groups it so: a port of the desktop's src/renderer/src/character/crew/crewGroups.ts (`groupPlanOf`,
/// `groupOf`), replayed against that rule's own readings in PhoneCrewGroupsTests.
///
/// - A crewmate whose computer is away (out of reach, or not known to be in reach) stays in that computer's frozen group.
/// - The built-in projects, Scratch and the app's own workspace, always sit with the first mate.
/// With Active projects first on, as it is unless switched off:
///
/// - A project of the person's own is active while one of its crewmates is working, and for `holdSeconds` after the
///   last one stops. Every other one with live tasks is backlog. Active groups come first, then backlog ones, each in
///   the board's order; the phone pans across them where the desktop pages.
/// - A project with live tasks and no crew has a group of its own: its name and one count of those tasks.
/// - The middle project sits with the first mate too: the only active project of the person's own, else the phone's
///   project focus (`PhoneProjectFocus`), else none.
/// - Every other crewmate sits in its project's group.
/// - A crewmate whose project the board does not name yet keeps its computer's group.
///
/// With it off, only projects with crew have a group, in the board's order; none is active or backlog, and the middle
/// project is the only one of the person's own with crew, else the focused one. The other points hold.
enum PhoneCrewGroups {
    static let home = "home"
    /// A project group's id is this, then the project's id: never a computer's id.
    static let prefix = "project:"
    /// How long a project stays active after its last working crewmate stops.
    static let holdSeconds = 5.0 * 60

    /// A project's live tasks that put no crewmate on the stage, by their Tasks group.
    struct QuietWork: Equatable { var backlog = 0, queued = 0, waiting = 0 }
    /// The one count a group with no crew shows under its name.
    struct QuietLine: Equatable {
        enum Kind: String { case backlog, queued, waiting }
        let kind: Kind
        let count: Int
        var words: String {
            switch kind {
            case .backlog: PhoneMessages.crewQuietBacklog(count: count)
            case .queued: PhoneMessages.crewQuietQueued(count: count)
            case .waiting: PhoneMessages.crewQuietWaiting(count: count)
            }
        }
    }
    struct Project: Equatable { let id: String; let name: String; let builtIn: Bool; var quiet: QuietWork? = nil }
    struct Crew: Equatable { let id: String; let computer: String; let away: Bool; let working: Bool }
    struct Group: Equatable { let id: String; let name: String; let backlog: Bool; let quiet: QuietLine? }
    struct Plan: Equatable {
        /// The project that orbits the first mate at full size, or none.
        let middle: String?
        /// The projects working now or held so, in the board's order.
        let active: [String]
        /// The project groups: active ones first, each part in the board's order.
        let groups: [Group]
    }
    /// The five-minute holds, as the desktop's stage keeps them. A new scene has no history, so it holds nothing.
    struct Holds {
        private var working: Set<String> = []
        private var ends: [String: Double] = [:]
        var projects: Set<String> { Set(ends.keys) }
        /// When the next held project turns backlog; nil while none is held.
        var next: Double? { ends.values.min() }
        /// Starts a hold for each project that stopped working, and ends the ones worked again or run out.
        mutating func settle(_ now: Set<String>, at time: Double) {
            for project in working.subtracting(now) { ends[project] = time + PhoneCrewGroups.holdSeconds }
            ends = ends.filter { !now.contains($0.key) && $0.value > time }
            working = now
        }
    }

    /// Scratch (no repository) or the app's own workspace (a `personal` repository), as the desktop's `builtInProject`.
    static func builtIn(_ project: PhoneBoard.Project) -> Bool { project.repo == nil || project.repo?.kind == "personal" }

    /// Counts each project's live tasks that put no crewmate on the stage (the stage's crew are the active `work`
    /// tasks), by the Tasks list's own groups.
    static func quietWork(_ tasks: [PhoneTask]) -> [String: QuietWork] {
        var out: [String: QuietWork] = [:]
        for task in tasks where (task.status == "open" || task.status == "active") && !(task.kind == "work" && task.status == "active") {
            switch task.group {
            case .backlog?: out[task.projectId, default: QuietWork()].backlog += 1
            case .queued?: out[task.projectId, default: QuietWork()].queued += 1
            case .waiting?: out[task.projectId, default: QuietWork()].waiting += 1
            default: break
            }
        }
        return out
    }

    /// The page is the backlog's, so backlog is counted first; queued, then waiting, stand in for none.
    private static func quietLine(_ quiet: QuietWork?) -> QuietLine? {
        guard let quiet else { return nil }
        if quiet.backlog > 0 { return QuietLine(kind: .backlog, count: quiet.backlog) }
        if quiet.queued > 0 { return QuietLine(kind: .queued, count: quiet.queued) }
        return quiet.waiting > 0 ? QuietLine(kind: .waiting, count: quiet.waiting) : nil
    }

    /// The person's own projects with a crewmate working now on a computer in reach.
    static func workingProjects(projects: [Project], projectOf: (String) -> String?, crew: [Crew]) -> Set<String> {
        let own = Set(projects.filter { !$0.builtIn }.map(\.id))
        return Set(crew.filter { $0.working && !$0.away }.compactMap { projectOf($0.id) }).intersection(own)
    }

    /// The plan for this roster, or nil for grouping by computer: the switch is off, or the board names no projects.
    /// `held` names the projects whose last working crewmate stopped less than `holdSeconds` ago.
    static func plan(grouping: String, activeFirst: Bool = true, projects: [Project], projectOf: (String) -> String?,
                     focus: String?, crew: [Crew], held: Set<String> = []) -> Plan? {
        guard grouping == "project", !projects.isEmpty else { return nil }
        let own = projects.filter { !$0.builtIn }
        let working = workingProjects(projects: projects, projectOf: projectOf, crew: crew)
        let active = activeFirst ? own.map(\.id).filter { working.contains($0) || held.contains($0) } : []
        let crewed = Set(crew.filter { !$0.away }.compactMap { projectOf($0.id) })
        let shown = own.filter { crewed.contains($0.id) || (activeFirst && quietLine($0.quiet) != nil) }
        // The projects that can take the middle alone: the active ones, or with Active projects first off, every one with crew.
        let busy = activeFirst ? shown.filter { active.contains($0.id) } : shown
        let middle = (busy.count == 1 ? busy.first : own.first { $0.id == focus })?.id
        // The middle project's crew are on the first mate's ring; with none it still needs a group to name it.
        let groups = shown.filter { $0.id != middle || !crewed.contains($0.id) }.map { project in
            Group(id: prefix + project.id, name: project.name, backlog: activeFirst && !active.contains(project.id),
                  quiet: crewed.contains(project.id) ? nil : quietLine(project.quiet))
        }
        return Plan(middle: middle, active: active, groups: groups.filter { !$0.backlog } + groups.filter(\.backlog))
    }

    /// The group a crewmate sits in under `plan`; a project the board does not name keeps its computer.
    static func group(_ plan: Plan, projects: [Project], projectOf: (String) -> String?, _ member: Crew) -> String {
        if member.away { return member.computer }
        guard let project = projects.first(where: { $0.id == projectOf(member.id) }) else { return member.computer }
        return project.builtIn || project.id == plan.middle ? home : prefix + project.id
    }

    /// The board's projects and these crewmates as the rule reads them.
    private static func inputs(board: PhoneBoard, tasks: [PhoneTask], presence: [PhoneComputerPresence])
        -> (projects: [Project], projectOf: [String: String], crew: [Crew]) {
        let quiet = quietWork(board.tasks)
        // An archived project's leftover tasks are not a backlog to show.
        let projects = board.projects.map {
            Project(id: $0.id, name: $0.name, builtIn: builtIn($0), quiet: $0.archived == true ? nil : quiet[$0.id])
        }
        let projectOf = Dictionary(tasks.map { ($0.id, $0.projectId) }, uniquingKeysWith: { first, _ in first })
        let crew = tasks.map { task -> Crew in
            let computer = PhoneSceneRoster.computerID(task)
            return Crew(id: task.id, computer: computer,
                        away: computer != home && presence.first { $0.id == computer }?.inReach != true,
                        working: PhoneSceneRoster.working(task))
        }
        return (projects, projectOf, crew)
    }

    /// The projects working now on this board, for the holds.
    static func working(board: PhoneBoard?, tasks: [PhoneTask], presence: [PhoneComputerPresence]) -> Set<String> {
        guard let board else { return [] }
        let read = inputs(board: board, tasks: tasks, presence: presence)
        return workingProjects(projects: read.projects, projectOf: { read.projectOf[$0] }, crew: read.crew)
    }

    /// Each active crewmate's group on this board, by task id, and the plan; nil groups everyone by computer.
    static func read(board: PhoneBoard?, tasks: [PhoneTask], presence: [PhoneComputerPresence], grouping: String,
                     activeFirst: Bool = true, focus: String? = nil, held: Set<String> = [])
        -> (plan: Plan, groups: [String: String])? {
        guard let board else { return nil }
        let (projects, projectOf, crew) = inputs(board: board, tasks: tasks, presence: presence)
        guard let plan = plan(grouping: grouping, activeFirst: activeFirst, projects: projects, projectOf: { projectOf[$0] },
                              focus: focus, crew: crew, held: held)
        else { return nil }
        return (plan, Dictionary(crew.map { ($0.id, group(plan, projects: projects, projectOf: { projectOf[$0] }, $0)) },
                                 uniquingKeysWith: { first, _ in first }))
    }
}
