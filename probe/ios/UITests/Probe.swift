import XCTest
final class Probe: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), board = XCUIApplication(bundleIdentifier: "com.apple.springboard"), web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  var n = 0
  func shot(_ name: String) { n += 1; let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = String(format: "%02d-%@", n, name); a.lifetime = .keepAlways; add(a) }
  func env(_ k: String) -> String { ProcessInfo.processInfo.environment[k] ?? "" }
  func any(_ app: XCUIApplication, _ words: [String], _ wait: TimeInterval = 8) -> XCUIElement? {
    let p = NSPredicate(format: "label IN %@ OR identifier IN %@", words, words), end = Date().addingTimeInterval(wait)
    repeat { for q in [app.buttons, app.links, app.cells, app.staticTexts, app.otherElements] { let e = q.matching(p).allElementsBoundByIndex.first { $0.exists && $0.isHittable }; if let e { return e } }; usleep(400_000) } while Date() < end
    return nil }
  func dump(_ app: XCUIApplication, _ t: String) { print("==== \(t)\n" + app.debugDescription.split(separator: "\n").filter { $0.contains("label:") || $0.contains("identifier:") }.prefix(90).joined(separator: "\n")) }

  func testFlow() throws {
    continueAfterFailure = true
    let url = env("PROBE_URL"), tap = env("PROBE_TAP").components(separatedBy: "|")
    safari.launch(); sleep(4)
    any(safari, ["Continue", "Not Now", "Close"], 3)?.tap()
    safari.open(URL(string: url)!); _ = safari.buttons["Send code"].waitForExistence(timeout: 120); sleep(2); shot("safari")
    /* Safari puts a tip over its menu on a first run: closed, and the menu asked for again, until the share sheet is up. */
    let sheet = safari.cells.matching(identifier: "actionGroupCell").firstMatch
    for _ in 0..<5 where !sheet.exists {
      if let s = any(safari, ["ShareButton", "Share", "Share…"], 2) { s.tap() } else {
        any(safari, ["Close", "xmark"], 1)?.tap(); any(safari, ["MoreMenuButton"], 5)?.tap(); sleep(3); shot("menu"); any(safari, ["ShareButton", "Share", "Share…"], 4)?.tap() }
      _ = sheet.waitForExistence(timeout: 8) }
    sleep(3); shot("share")
    var add = any(safari, ["Add to Home Screen"], 2)
    /* The actions' own "View More", not the row of apps above it, which has a "More" too. */
    let more = safari.cells.matching(NSPredicate(format: "identifier == 'actionGroupCell' AND label CONTAINS 'More'")).firstMatch
    if add == nil, more.waitForExistence(timeout: 5) { more.tap(); sleep(3); shot("more") }
    for _ in 0..<4 where add == nil { add = any(safari, ["Add to Home Screen"], 2); if add == nil { safari.swipeUp(); sleep(1) } }
    if add == nil { dump(safari, "no Add to Home Screen") }
    add?.tap(); sleep(3); shot("add")
    any(safari, ["Add"], 6)?.tap(); sleep(4)
    XCUIDevice.shared.press(.home); sleep(2); shot("home")
    var icon = board.icons.matching(identifier: "OVERHUMAN").firstMatch; if !icon.exists { board.swipeLeft(); sleep(1); icon = board.icons.matching(identifier: "OVERHUMAN").firstMatch }
    guard icon.waitForExistence(timeout: 10) else { return XCTFail("no icon") }; if !icon.isHittable { board.swipeLeft(); sleep(1) }
    icon.tap(); _ = web.buttons[tap[0]].firstMatch.waitForExistence(timeout: 90); sleep(5); shot("app"); print("webapp state \(web.state.rawValue)"); dump(web, "app")
    let b = web.buttons[tap[0]].firstMatch; guard b.exists else { return XCTFail("no button") }
    b.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2); shot("tapped-2s"); sleep(6); shot("tapped-8s"); dump(web, "after the tap")
    if let c = any(web, ["Provider continue"], 10) { c.tap(); sleep(1); shot("back-1s"); sleep(3); shot("back-4s"); sleep(8); print("PROVIDER DONE"); shot("back-12s"); dump(web, "after the provider") }
    if let d = any(web, ["Done", "Close", "xmark", "Cancel"], 3) { d.tap(); sleep(6); shot("window-closed"); dump(web, "window closed") }
    web.terminate(); sleep(2); XCUIDevice.shared.press(.home); sleep(2); icon.tap(); sleep(14); shot("app-again")
  }
}
