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
    safari.open(URL(string: url)!); sleep(12); shot("safari")
    if let s = any(safari, ["ShareButton", "Share"], 3) { s.tap() } else { any(safari, ["MoreMenuButton", "More", "Page Menu", "PageFormatMenuButton"], 5)?.tap(); sleep(2); shot("menu"); any(safari, ["ShareButton", "Share", "Share…"], 5)?.tap() }
    sleep(3); shot("share")
    var add = any(safari, ["Add to Home Screen"], 2)
    for _ in 0..<5 where add == nil { any(safari, ["View More", "More"], 1)?.tap(); safari.swipeUp(); sleep(1); add = any(safari, ["Add to Home Screen"], 2) }
    if add == nil { dump(safari, "no Add to Home Screen") }
    add?.tap(); sleep(3); shot("add")
    any(safari, ["Add"], 6)?.tap(); sleep(4)
    XCUIDevice.shared.press(.home); sleep(2); shot("home")
    var icon = board.icons["OVERHUMAN"]; if !icon.exists { board.swipeLeft(); sleep(1); icon = board.icons["OVERHUMAN"] }
    XCTAssertTrue(icon.waitForExistence(timeout: 10), "no icon"); if !icon.isHittable { board.swipeLeft(); sleep(1) }
    icon.tap(); sleep(15); shot("app"); print("webapp state \(web.state.rawValue)"); dump(web, "app")
    guard let b = any(web, tap, 20) else { shot("no-button"); return XCTFail("no button") }
    b.tap(); sleep(2); shot("tapped-2s"); sleep(6); shot("tapped-8s"); dump(web, "after the tap")
    if let c = any(web, ["Provider continue"], 10) { c.tap(); sleep(1); shot("back-1s"); sleep(3); shot("back-4s"); sleep(8); shot("back-12s"); dump(web, "after the provider") }
    if let d = any(web, ["Done", "Close", "xmark", "Cancel"], 3) { d.tap(); sleep(6); shot("window-closed"); dump(web, "window closed") }
    web.terminate(); sleep(2); XCUIDevice.shared.press(.home); sleep(2); icon.tap(); sleep(14); shot("app-again")
  }
}
