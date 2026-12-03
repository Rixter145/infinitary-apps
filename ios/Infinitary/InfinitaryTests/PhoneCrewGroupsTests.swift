import XCTest
@testable import Infinitary
import InfinitaryKit

/// Grouping the crew animation by project (docs/crew-orbits.md, "Grouping by project"): the phone seats each crewmate
/// in the group the desktop's own rule picks (src/renderer/src/character/crew/crewGroups.ts), read for rosters across
/// the captain's answers on the middle ring and an away computer (scripts/generate-phone-scene.ts).
final class PhoneCrewGroupsTests: XCTestCase {
    func testThePhonesGroupsMatchTheDesktopsForEachRoster() throws {
        struct Quiet: Decodable { let backlog: Int; let queued: Int; let waiting: Int }
        struct Line: Decodable { let kind: String; let count: Int }
        struct Project: Decodable { let id: String; let name: String; let builtIn: Bool; let quiet: Quiet? }
        struct Member: Decodable { let id: String; let computer: String; let away: Bool; let working: Bool; let project: String? }
        struct Group: Decodable { let id: String; let name: String; let backlog: Bool?; let quiet: Line? }
        struct Plan: Decodable { let middle: String?; let active: [String]; let groups: [Group] }
        struct Roster: Decodable {
            let name: String; let grouping: String; let activeFirst: Bool; let focus: String?; let held: [String]
            let projects: [Project]; let crew: [Member]; let plan: Plan?; let groups: [String: String]?
        }
        struct Readings: Decodable { let rosters: [Roster] }
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "PhoneCrewGroups.generated", withExtension: "json"))
        let readings = try JSONDecoder().decode(Readings.self, from: Data(contentsOf: url))
        for roster in readings.rosters {
            let projects = roster.projects.map { project in
                PhoneCrewGroups.Project(id: project.id, name: project.name, builtIn: project.builtIn,
                                        quiet: project.quiet.map { .init(backlog: $0.backlog, queued: $0.queued, waiting: $0.waiting) })
            }
            let projectOf = Dictionary(uniqueKeysWithValues: roster.crew.compactMap { m in m.project.map { (m.id, $0) } })
            let crew = roster.crew.map { PhoneCrewGroups.Crew(id: $0.id, computer: $0.computer, away: $0.away, working: $0.working) }
            let plan = PhoneCrewGroups.plan(grouping: roster.grouping, activeFirst: roster.activeFirst, projects: projects,
                                            projectOf: { projectOf[$0] }, focus: roster.focus, crew: crew, held: Set(roster.held))
            XCTAssertEqual(plan?.middle, roster.plan?.middle, roster.name)
            XCTAssertEqual(plan?.active, roster.plan?.active, roster.name)
            XCTAssertEqual(plan?.groups.map(\.backlog), roster.plan?.groups.map { $0.backlog ?? false }, roster.name)
            XCTAssertEqual(plan?.groups.map { $0.quiet.map { "\($0.kind.rawValue) \($0.count)" } ?? "" },
                           roster.plan?.groups.map { $0.quiet.map { "\($0.kind) \($0.count)" } ?? "" }, roster.name)
            XCTAssertEqual(plan?.groups.map(\.id), roster.plan?.groups.map(\.id), roster.name)
            XCTAssertEqual(plan?.groups.map(\.name), roster.plan?.groups.map(\.name), roster.name)
            guard let plan, let groups = roster.groups else {
                XCTAssertNil(plan, roster.name); XCTAssertNil(roster.groups, roster.name); continue
            }
            for member in crew {
                XCTAssertEqual(PhoneCrewGroups.group(plan, projects: projects, projectOf: { projectOf[$0] }, member),
                               groups[member.id], "\(roster.name), \(member.id)")
            }
        }
    }

    /// The approved plan for active and backlog groups: a project stays active five minutes after its last crewmate
    /// stops, though the board says nothing more, and a project with only backlog tasks has a group of its own.
    @MainActor func testAStoppedProjectStaysActiveForFiveMinutesAndABacklogOnlyOneKeepsAGroup() throws {
        func task(_ id: String, _ project: String, activity: String) -> [String: Any] {
            ["id": id, "key": id, "projectId": project, "kind": "work", "title": id, "status": "active",
             "createdAt": 0.0, "blockedBy": [String](), "activity": activity]
        }
        func board(north: String, seq: Int) throws -> PhoneBoard {
            let queued: [String: Any] = ["id": "docs-page", "key": "docs-page", "projectId": "docs", "kind": "work", "title": "docs-page",
                                         "status": "open", "createdAt": 0.0, "blockedBy": [String](), "startPolicy": "on-request"]
            let json: [String: Any] = [
                "seq": seq, "links": [[String: Any]](),
                "tasks": [task("north-crew", "north", activity: north), task("south-crew", "south", activity: "running"), queued],
                "projects": ["north", "south", "docs"].map { ["id": $0, "name": $0, "repo": ["name": $0, "kind": "git"]] as [String: Any] },
            ]
            return try JSONDecoder().decode(PhoneBoard.self, from: JSONSerialization.data(withJSONObject: json))
        }
        let cache = PhoneSceneRoster.Cache()
        func read(_ board: PhoneBoard, at now: Double) -> PhoneSceneRoster {
            cache.read(board: board, presence: [], homeName: "Mac", inReach: true, generation: 1, revision: board.seq,
                       grouping: "project", now: now)
        }
        let working = read(try board(north: "running", seq: 1), at: 0)
        XCTAssertEqual(working.computers.map(\.id), ["home", "project:north", "project:south", "project:docs"])
        XCTAssertEqual(working.computers.last?.quiet, .init(kind: .backlog, count: 1))
        XCTAssertNil(working.holdEnd)
        let stopped = try board(north: "idle", seq: 2)
        XCTAssertEqual(read(stopped, at: 10).holdEnd, 310)
        XCTAssertEqual(read(stopped, at: 309).computers.map(\.id), ["home", "project:north", "project:south", "project:docs"])
        let ended = read(stopped, at: 310)
        XCTAssertEqual(ended.computers.map(\.id), ["home", "project:north", "project:docs"],
                       "South is the only active project, so it takes the middle, and north is backlog")
        XCTAssertNil(ended.holdEnd)
    }

    /// The captain asked for the active and backlog pages to be a setting. Off, a stopped project keeps its place with
    /// no hold, and a project with only backlog tasks has no group; turned on again, the backlog group is back.
    @MainActor func testActiveProjectsFirstSwitchedOffKeepsBoardOrderAndNoBacklogGroup() throws {
        func task(_ id: String, _ project: String, activity: String) -> [String: Any] {
            ["id": id, "key": id, "projectId": project, "kind": "work", "title": id, "status": "active",
             "createdAt": 0.0, "blockedBy": [String](), "activity": activity]
        }
        func board(north: String, seq: Int) throws -> PhoneBoard {
            let queued: [String: Any] = ["id": "docs-page", "key": "docs-page", "projectId": "docs", "kind": "work", "title": "docs-page",
                                         "status": "open", "createdAt": 0.0, "blockedBy": [String](), "startPolicy": "on-request"]
            let json: [String: Any] = [
                "seq": seq, "links": [[String: Any]](),
                "tasks": [task("north-crew", "north", activity: north), task("south-crew", "south", activity: "running"),
                          task("east-crew", "east", activity: "running"), queued],
                "projects": ["north", "south", "east", "docs"].map { ["id": $0, "name": $0, "repo": ["name": $0, "kind": "git"]] as [String: Any] },
            ]
            return try JSONDecoder().decode(PhoneBoard.self, from: JSONSerialization.data(withJSONObject: json))
        }
        let cache = PhoneSceneRoster.Cache()
        func read(_ board: PhoneBoard, activeFirst: Bool, at now: Double) -> PhoneSceneRoster {
            cache.read(board: board, presence: [], homeName: "Mac", inReach: true, generation: 1, revision: board.seq,
                       grouping: "project", activeFirst: activeFirst, now: now)
        }
        let stopped = try board(north: "idle", seq: 1)
        let off = read(stopped, activeFirst: false, at: 0)
        XCTAssertEqual(off.computers.map(\.id), ["home", "project:north", "project:south", "project:east"])
        XCTAssertNil(off.holdEnd)
        let on = read(stopped, activeFirst: true, at: 1)
        XCTAssertEqual(on.computers.map(\.id), ["home", "project:south", "project:east", "project:north", "project:docs"])
        _ = read(try board(north: "running", seq: 2), activeFirst: true, at: 2)
        XCTAssertEqual(read(try board(north: "idle", seq: 3), activeFirst: true, at: 3).holdEnd, 303)
        XCTAssertNil(read(try board(north: "idle", seq: 3), activeFirst: false, at: 4).holdEnd, "Switched off, nothing is held")
    }

    /// docs/crew-orbits.md, "Grouping by project": a program draws once, where its live parts run, as the desktop's
    /// routePrograms. The phone's focus moves north-pier's live part from its project's group to the first mate's ring,
    /// and its program moves with it instead of keeping a copy in the group it left.
    @MainActor func testAProgramDrawsOnceWhereItsLivePartsRunWhenTheFocusMovesThem() throws {
        func task(_ id: String, _ project: String, parent: String? = nil, program: Bool = false) -> [String: Any] {
            var task: [String: Any] = ["id": id, "key": id, "projectId": project, "kind": "work", "title": id, "status": "active",
                                       "createdAt": 0.0, "blockedBy": [String](), "activity": "running"]
            if let parent { task["parentId"] = parent }
            if program { task["program"] = true }
            return task
        }
        let json: [String: Any] = [
            "seq": 1, "links": [[String: Any]](),
            "projects": [["id": "north", "name": "north-pier", "repo": ["name": "north-pier", "kind": "git"]],
                         ["id": "south", "name": "south-pier", "repo": ["name": "south-pier", "kind": "git"]]],
            "tasks": [task("survey", "north", program: true), task("north-part", "north", parent: "survey"), task("south-crew", "south")],
        ]
        let board = try JSONDecoder().decode(PhoneBoard.self, from: JSONSerialization.data(withJSONObject: json))
        let cache = PhoneSceneRoster.Cache()
        func drawnAt(focus: String?) -> [String] {
            cache.read(board: board, presence: [], homeName: "Mac", inReach: true, generation: 1, revision: 1, grouping: "project", focus: focus)
                .computers.filter { $0.programs.contains { $0.id == "survey" } }.map(\.id)
        }
        XCTAssertEqual(drawnAt(focus: nil), ["project:north"], "Two projects' crew and no focus: north-pier keeps its own group")
        XCTAssertEqual(drawnAt(focus: "north"), ["home"], "Focused on north-pier, its program sits with the first mate alone")
        XCTAssertEqual(drawnAt(focus: nil), ["project:north"], "At All projects it goes back to north-pier's group alone")
    }

    /// docs/crew-orbits.md, "Grouping by project", as the desktop lists only the plan's groups: a program between stages
    /// keeps the group its parts last ran in, draws nothing while the focus makes that project the middle, and comes
    /// back to the group at All projects, never drawn alone in a group the plan does not have.
    @MainActor func testAProgramBetweenStagesDrawsNothingWhileItsGroupLeavesThePlan() throws {
        func task(_ id: String, _ project: String, parent: String? = nil, program: Bool = false) -> [String: Any] {
            var task: [String: Any] = ["id": id, "key": id, "projectId": project, "kind": "work", "title": id, "status": "active",
                                       "createdAt": 0.0, "blockedBy": [String](), "activity": "running"]
            if let parent { task["parentId"] = parent }
            if program { task["program"] = true }
            return task
        }
        func board(_ tasks: [[String: Any]], seq: Int) throws -> PhoneBoard {
            let json: [String: Any] = [
                "seq": seq, "links": [[String: Any]](), "tasks": tasks,
                "projects": [["id": "north", "name": "north-pier", "repo": ["name": "north-pier", "kind": "git"]],
                             ["id": "south", "name": "south-pier", "repo": ["name": "south-pier", "kind": "git"]]],
            ]
            return try JSONDecoder().decode(PhoneBoard.self, from: JSONSerialization.data(withJSONObject: json))
        }
        let cache = PhoneSceneRoster.Cache()
        let running = try board([task("survey", "north", program: true), task("north-part", "north", parent: "survey"),
                                 task("north-crew", "north"), task("south-crew", "south")], seq: 1)
        let between = try board([task("survey", "north", program: true), task("north-crew", "north"), task("south-crew", "south")], seq: 2)
        func read(_ board: PhoneBoard, revision: Int, focus: String?) -> (groups: [String], program: [String]) {
            let roster = cache.read(board: board, presence: [], homeName: "Mac", inReach: true, generation: 1, revision: revision,
                                    grouping: "project", focus: focus)
            return (roster.computers.map(\.id), roster.computers.filter { $0.programs.contains { $0.id == "survey" } }.map(\.id))
        }
        XCTAssertEqual(read(running, revision: 1, focus: nil).program, ["project:north"])
        XCTAssertEqual(read(between, revision: 2, focus: nil).program, ["project:north"], "Between stages it keeps north-pier's group")
        let focused = read(between, revision: 2, focus: "north")
        XCTAssertEqual(focused.groups, ["home", "project:south"], "Focused on north-pier, no group is left for north-pier alone")
        XCTAssertEqual(focused.program, [], "Its group left the plan, so the program draws nothing, as on the desktop")
        XCTAssertEqual(read(between, revision: 2, focus: nil).program, ["project:north"], "At All projects it is back in north-pier's group")
    }
}
