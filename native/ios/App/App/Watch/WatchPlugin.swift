// OVERHUMAN — the way from the page to the watch's Workout app: a Capacitor plugin of our own (docs/native.md).
//   sync({ask, list})  makes what is planned on the watch equal to the list: adds, replaces and takes off. Only what
//                      this app put there is seen or touched; what was done on the watch stays.
//                      → {state, on: [ids read back from the phone], lost, refused, max, named}
// It lives only on iOS 17 and later (AppBridge.swift): on an older iPhone the page finds no such plugin and shows no row.
import Capacitor
import Foundation

@available(iOS 17.0, *)
@objc(WatchWorkoutsPlugin)
final class WatchWorkoutsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WatchWorkoutsPlugin"
    let jsName = "WatchWorkouts"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise)
    ]
    private let keeper = WatchKeeper()

    private func plans(_ call: CAPPluginCall) -> [WatchPlan]? {
        guard let list = call.getArray("list"), JSONSerialization.isValidJSONObject(list),
              let data = try? JSONSerialization.data(withJSONObject: list) else { return nil }
        return try? JSONDecoder().decode([WatchPlan].self, from: data)
    }

    @objc func sync(_ call: CAPPluginCall) {
        guard let list = plans(call) else { return call.reject("bad list", "bad") }
        let ask = call.getBool("ask") ?? false
        Task { call.resolve(await keeper.sync(list, ask: ask)) }
    }
}
