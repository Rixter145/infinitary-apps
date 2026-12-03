import Foundation

/// The computer's crew animation settings, as the phone reads and sets them.
extension ReadOnlySession {
    /// Reads the computer's crew grouping at each welcome; a look push carries each later change.
    func readCrewGrouping() {
        guard homeGroupsCrew, contact == "in-reach" else { return }
        Task { [weak self] in
            guard let value = try? await self?.request(.crewGrouping, as: PhoneJSON.self), let self, self.homeGroupsCrew,
                  let grouping = value["grouping"].text else { return }
            self.crewGrouping = grouping
        }
    }

    /// Reads the computer's Active projects first at each welcome, as `readCrewGrouping` reads the grouping.
    func readCrewActiveFirst() {
        guard homeSortsActiveCrew, contact == "in-reach" else { return }
        Task { [weak self] in
            guard let value = try? await self?.request(.crewActiveFirst, as: PhoneJSON.self), let self, self.homeSortsActiveCrew
            else { return }
            self.crewActiveFirst = value["on"].flag
        }
    }

    public func setCrewActiveFirst(_ on: Bool) async throws {
        let value = try await request(.crewActiveFirstSet, args: [["on": on]], as: PhoneJSON.self)
        crewActiveFirst = value["on"].flag
    }

    /// The phone's Appearance switch: the computer's own look changes, and every screen of it follows.
    public func setCrewGrouping(_ grouping: String) async throws {
        let value = try await request(.crewGroupingSet, args: [["grouping": grouping]], as: PhoneJSON.self)
        crewGrouping = value["grouping"].text ?? grouping
    }
}
