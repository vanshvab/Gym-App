// OVERHUMAN — makes the watch's planned workouts equal to the list the page sent (WatchPlugin.swift). No Capacitor here, so
// that native.yml can check this file alone against the iPhone's own SDK in seconds.
import Foundation
import WorkoutKit

/// One sync at a time: two at once would each add the same workout.
@available(iOS 17.0, *)
actor WatchKeeper {
    private var last: Task<[String: Any], Never>?

    func sync(_ list: [WatchPlan], ask: Bool) async -> [String: Any] {
        let before = last
        let mine = Task { () -> [String: Any] in
            _ = await before?.value
            return await Self.run(list, ask: ask)
        }
        last = mine
        return await mine.value
    }

    private static func run(_ list: [WatchPlan], ask: Bool) async -> [String: Any] {
        guard WorkoutScheduler.isSupported else { return ["state": "unsupported"] }
        let scheduler = WorkoutScheduler.shared
        var state = await scheduler.authorizationState
        if state == .notDetermined && ask { state = await scheduler.requestAuthorization() }
        switch state {
        case .authorized: break
        case .notDetermined: return ["state": "ask"]
        default: return ["state": "denied"]
        }

        let most = WorkoutScheduler.maxAllowedScheduledWorkoutCount
        var wanted = Set<UUID>()
        for p in list { if let id = UUID(uuidString: p.id) { wanted.insert(id) } }
        let calendar = Calendar(identifier: .gregorian), today = calendar.startOfDay(for: Date())
        let weekAgo = calendar.date(byAdding: .day, value: -7, to: today) ?? today
        var there = Set<UUID>(), behind: [ScheduledWorkoutPlan] = []
        for s in await scheduler.scheduledWorkouts {
            let day = calendar.date(from: s.date) ?? today
            // Done, or of a day behind: the watch's own list of the last seven days. After that it only takes up room.
            if s.complete || day < today {
                if day < weekAgo { await scheduler.remove(s.plan, at: s.date); continue }
                there.insert(s.plan.id)
                if day < today { behind.append(s) }
            } else if wanted.contains(s.plan.id) {
                there.insert(s.plan.id)
            } else {
                await scheduler.remove(s.plan, at: s.date)
            }
        }
        var lost: [String: [String]] = [:], refused: [String: String] = [:]
        for p in list {
            do {
                let made = try p.build()
                lost[p.id] = made.lost
                if there.contains(made.plan.id) { continue }
                // No room: a day behind makes way for one ahead.
                if there.count >= most, let old = behind.popLast() {
                    await scheduler.remove(old.plan, at: old.date)
                    there.remove(old.plan.id)
                }
                if there.count >= most { refused[p.id] = "full"; continue }
                await scheduler.schedule(made.plan, at: p.components)
                there.insert(made.plan.id)
            } catch { refused[p.id] = (error as? WatchRefusal)?.rawValue ?? "goal" }
        }
        // What is there is read back, not assumed: schedule() itself says nothing about failure.
        var now = Set<UUID>()
        for s in await scheduler.scheduledWorkouts { now.insert(s.plan.id) }
        var on: [String] = []
        for p in list { if let id = UUID(uuidString: p.id), now.contains(id) { on.append(p.id) } }
        var answer: [String: Any] = ["state": "ok"]
        answer["on"] = on
        answer["lost"] = lost
        answer["refused"] = refused
        answer["max"] = most
        if #available(iOS 18.0, *) { answer["named"] = true } else { answer["named"] = false }   // a step has a name of its own from iOS 18
        return answer
    }
}
