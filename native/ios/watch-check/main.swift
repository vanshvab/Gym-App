// The planned workouts of the app (plans.json, written by test/watch-workout.test.js --write) made into real WorkoutKit
// workouts on the Mac of native.yml, with the very file the iPhone app is built from.
//   swiftc WatchPlan.swift main.swift && ./watch-check plans.json
// Fails when a workout is refused, when a step is lost, or when what WorkoutKit takes is no longer what the page's
// stand-in in the tests assumes.
import Foundation
import HealthKit
import WorkoutKit

struct Case: Decodable { let key: String; let plan: WatchPlan; let steps: Int; let lost: [String] }

guard #available(macOS 15.0, *) else { print("needs macOS 15"); exit(1) }

// What WorkoutKit takes, for the log.
let places: [(String, HKWorkoutSessionLocationType)] = [("unknown", .unknown), ("indoor", .indoor), ("outdoor", .outdoor)]
let w = UnitPower.watts, v = UnitSpeed.metersPerSecond, c = WorkoutAlertMetric.countPerMinute
let alerts: [(String, any WorkoutAlert)] = [
    ("power", PowerRangeAlert(target: Measurement(value: 200, unit: w)...Measurement(value: 220, unit: w))),
    ("hr", HeartRateRangeAlert(target: Measurement(value: 130, unit: c)...Measurement(value: 150, unit: c))),
    ("speed", SpeedRangeAlert(target: Measurement(value: 1, unit: v)...Measurement(value: 1.2, unit: v), metric: .current)),
    ("cad", CadenceRangeAlert(target: Measurement(value: 80, unit: c)...Measurement(value: 90, unit: c)))
]
for (sport, a) in WatchPlan.activities.sorted(by: { $0.key < $1.key }) {
    for (name, place) in places {
        let goals = [("time", WorkoutGoal.time(60, .seconds)), ("distance", .distance(100, .meters)), ("open", .open)]
            .filter { CustomWorkout.supportsGoal($0.1, activity: a, location: place) }.map(\.0)
        let takes = alerts.filter { CustomWorkout.supportsAlert($0.1, activity: a, location: place) }.map(\.0)
        print("takes \(sport) \(name): custom \(CustomWorkout.supportsActivity(a)), goals \(goals), alerts \(takes)")
    }
}
print("at most", WorkoutScheduler.maxAllowedScheduledWorkoutCount, "scheduled at a time")

var bad = 0
if CommandLine.arguments.count > 1 {
    let cases = try JSONDecoder().decode([Case].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
    for k in cases {
        do {
            let made = try k.plan.build()
            guard case .custom(let x) = made.plan.workout else { throw WatchRefusal.goal }
            let steps = (x.warmup == nil ? 0 : 1) + (x.cooldown == nil ? 0 : 1) + x.blocks.reduce(0) { $0 + $1.iterations * $1.steps.count }
            // Written out the way Apple exports a workout: it validates the whole of it.
            let bytes = try made.plan.dataRepresentation.count
            let ok = steps == k.steps && made.lost.sorted() == k.lost.sorted() && x.displayName == k.plan.name
            print(ok ? "PASS" : "FAIL", k.key, "steps \(steps)/\(k.steps) lost \(made.lost) \(bytes) bytes")
            if !ok { bad += 1 }
        } catch { print("FAIL", k.key, "\(error)"); bad += 1 }
    }
    print("\(cases.count - bad) passed, \(bad) failed")
    if cases.isEmpty { bad = 1 }
}
exit(bad == 0 ? 0 : 1)
