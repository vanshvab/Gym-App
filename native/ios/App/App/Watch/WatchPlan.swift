// OVERHUMAN — a planned workout as a custom workout of the watch's own Workout app (WorkoutKit).
// The page sends the steps already worked out (public/js/domain/watch-workout.js); here they become Apple's types.
// What a sport or a system version does not take is asked of WorkoutKit itself (supportsGoal, supportsAlert), never
// assumed: a target it does not take goes into the step's name, and is reported back so that the page can say so.
// WorkoutKit: iOS 17; swimming and names of steps: iOS 18. The app itself stays at iOS 16.
// The same file is compiled for the Mac by native/ios/watch-check, where every template is built for real.
import Foundation
import HealthKit
import WorkoutKit

struct WatchPlan: Decodable {
    struct Target: Decodable { let t: String; let lo: Double; let hi: Double }
    struct Step: Decodable {
        let work: Bool
        let sec: Double?
        let m: Double?
        let tgt: Target?
        let name: String?
        let say: String?          // the target in words, for a watch that cannot alert by it
    }
    struct Block: Decodable { let n: Int; let steps: [Step] }
    struct Day: Decodable { let y: Int; let m: Int; let d: Int; let h: Int; let min: Int }
    let id: String                // changes with anything the watch would show, so "the same id" is "the same workout"
    let name: String
    let sport: String
    let on: Day
    let warm: Step?
    let blocks: [Block]
    let cool: Step?
}

enum WatchRefusal: String, Error { case sport, goal, id }

@available(iOS 17.0, macOS 15.0, *)
extension WatchPlan {
    static let activities: [String: HKWorkoutActivityType] = ["bike": .cycling, "run": .running, "swim": .swimming]

    var components: DateComponents {
        DateComponents(calendar: Calendar(identifier: .gregorian), year: on.y, month: on.m, day: on.d, hour: on.h, minute: on.min)
    }

    /// The plan, and the kinds of targets this system does not take for this sport ("power", "hr", "speed", "cad").
    func build() throws -> (plan: WorkoutPlan, lost: [String]) {
        guard let uuid = UUID(uuidString: id) else { throw WatchRefusal.id }
        guard let activity = Self.activities[sport], CustomWorkout.supportsActivity(activity) else { throw WatchRefusal.sport }
        // A swim here is a pool swim. Elsewhere indoors or outdoors is chosen on the watch.
        let place: HKWorkoutSessionLocationType = sport == "swim" ? .indoor : .unknown
        var lost: [String] = []

        func step(_ s: Step) throws -> WorkoutStep {
            let goal: WorkoutGoal = s.sec.map { .time($0, .seconds) } ?? s.m.map { .distance($0, .meters) } ?? .open
            guard CustomWorkout.supportsGoal(goal, activity: activity, location: place) else { throw WatchRefusal.goal }
            var alert: (any WorkoutAlert)?
            if let t = s.tgt {
                alert = Self.alert(t)
                if let a = alert, !CustomWorkout.supportsAlert(a, activity: activity, location: place) { alert = nil }
                if alert == nil, !lost.contains(t.t) { lost.append(t.t) }
            }
            if #available(iOS 18.0, *) {
                let words = [s.name, s.tgt != nil && alert == nil ? s.say : nil].compactMap { $0 }.joined(separator: " · ")
                return WorkoutStep(goal: goal, alert: alert, displayName: words.isEmpty ? nil : words)
            }
            return WorkoutStep(goal: goal, alert: alert)
        }

        let warmup = try warm.map(step), cooldown = try cool.map(step)
        let list = try blocks.map { b in
            IntervalBlock(steps: try b.steps.map { IntervalStep($0.work ? .work : .recovery, step: try step($0)) }, iterations: b.n)
        }
        let workout = CustomWorkout(activity: activity, location: place, displayName: name.isEmpty ? nil : name,
                                    warmup: warmup, blocks: list, cooldown: cooldown)
        return (WorkoutPlan(.custom(workout), id: uuid), lost)
    }

    private static func alert(_ t: Target) -> (any WorkoutAlert)? {
        guard t.lo <= t.hi, t.lo.isFinite, t.hi.isFinite else { return nil }
        let perMinute = WorkoutAlertMetric.countPerMinute
        switch t.t {
        case "power":
            return PowerRangeAlert(target: Measurement(value: t.lo, unit: UnitPower.watts)...Measurement(value: t.hi, unit: UnitPower.watts))
        case "hr":
            return HeartRateRangeAlert(target: Measurement(value: t.lo, unit: perMinute)...Measurement(value: t.hi, unit: perMinute))
        case "speed":
            return SpeedRangeAlert(target: Measurement(value: t.lo, unit: UnitSpeed.metersPerSecond)...Measurement(value: t.hi, unit: UnitSpeed.metersPerSecond), metric: .current)
        case "cad":
            return CadenceRangeAlert(target: Measurement(value: t.lo, unit: perMinute)...Measurement(value: t.hi, unit: perMinute))
        default: return nil
        }
    }
}
