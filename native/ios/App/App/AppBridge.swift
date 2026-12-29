import Capacitor
import UIKit

// The web view's controller, with the plugins that live in the app itself: one line for each.
class AppBridge: CAPBridgeViewController {
    override func capacitorDidLoad() {
        if #available(iOS 17.0, *) { bridge?.registerPluginInstance(WatchWorkoutsPlugin()) }   // Watch/WatchPlugin.swift
    }
}
