// Safari's engine for page.mjs --safari: a web view of this Mac in a window outside the screen, driven by lines of JSON on stdin.
// It understands the few Chrome DevTools calls page.mjs makes and answers in their shape; the finger is a real mouse press.
import AppKit
import WebKit

func say(_ message: [String: Any]) {
  guard let data = try? JSONSerialization.data(withJSONObject: message) else { return }
  FileHandle.standardOutput.write(data + Data([10]))
}

final class Driver: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
  let window = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: 402, height: 874), styleMask: .borderless, backing: .buffered, defer: false)
  let view: WKWebView

  override init() {
    let settings = WKWebViewConfiguration()
    settings.websiteDataStore = .nonPersistent()
    let errors = """
      for (const kind of ['error', 'assert']) { const old = console[kind]; console[kind] = (...a) => {
        if (kind === 'error' || !a[0]) webkit.messageHandlers.note.postMessage('console: ' + a.map(String).join(' ')); old.apply(console, a); }; }
      // A page that is opened anew lets go of the pictures still on their way, which is no fault of theirs: a moment later it is gone, and tells nothing.
      { const note = (what) => webkit.messageHandlers.note.postMessage(what);
      addEventListener('error', (e) => (e.message ? note('uncaught: ' + e.message + ' ' + e.filename + ':' + e.lineno) : setTimeout(note, 100, 'not loaded: ' + (e.target.src || e.target.href))), true); }
      addEventListener('unhandledrejection', (e) => webkit.messageHandlers.note.postMessage('uncaught: ' + e.reason));
      """
    settings.userContentController.addUserScript(WKUserScript(source: errors, injectionTime: .atDocumentStart, forMainFrameOnly: false))
    view = WKWebView(frame: NSRect(x: 0, y: 0, width: 402, height: 874), configuration: settings)
    super.init()
    settings.userContentController.add(self, name: "note")
    settings.userContentController.add(self, name: "bream") // the app's own line, for tests/island/app.js to take over; what it says is not heard here
    view.navigationDelegate = self
    window.contentView = view
    // WebKit stops drawing in a window nobody can see. These two are its own switches for tests.
    set("_setWindowOcclusionDetectionEnabled:", false)
    window.orderBack(nil)
  }

  func set(_ name: String, _ value: Bool) {
    let selector = Selector((name))
    guard view.responds(to: selector) else { return say(["note": "no \(name) in this WebKit"]) }
    unsafeBitCast(view.method(for: selector), to: (@convention(c) (AnyObject, Selector, Bool) -> Void).self)(view, selector, value)
  }

  func scale(_ value: CGFloat) {
    let selector = Selector(("_setOverrideDeviceScaleFactor:"))
    guard view.responds(to: selector) else { return say(["note": "no \(selector) in this WebKit"]) }
    unsafeBitCast(view.method(for: selector), to: (@convention(c) (AnyObject, Selector, CGFloat) -> Void).self)(view, selector, value)
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { if message.name == "note" { say(["note": "\(message.body)"]) } }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { say(["note": "the page died (out of memory, or a crash in WebKit)"]) }

  var held = false
  var at = NSPoint.zero
  func finger(_ type: String, _ point: [String: Any]?) {
    if let x = point?["x"] as? Double, let y = point?["y"] as? Double { at = NSPoint(x: x, y: view.frame.height - y) }
    let kind: NSEvent.EventType = type == "touchStart" ? .leftMouseDown : type == "touchMove" ? .leftMouseDragged : .leftMouseUp
    if kind == .leftMouseUp && !held { return }
    held = kind != .leftMouseUp
    if let event = NSEvent.mouseEvent(with: kind, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
                                      context: nil, eventNumber: 0, clickCount: 1, pressure: held ? 1 : 0) { window.sendEvent(event) }
  }

  func handle(_ id: Int, _ method: String, _ p: [String: Any]) {
    let answer = { (result: [String: Any]) in say(["id": id, "result": result]) }
    switch method {
    case "Emulation.setDeviceMetricsOverride":
      let size = NSSize(width: p["width"] as? Double ?? 402, height: p["height"] as? Double ?? 874)
      window.setContentSize(size)
      view.frame = NSRect(origin: .zero, size: size)
      scale(p["deviceScaleFactor"] as? Double ?? 3)
      answer([:])
    case "Emulation.setUserAgentOverride":
      view.customUserAgent = p["userAgent"] as? String
      answer([:])
    case "Page.navigate":
      view.load(URLRequest(url: URL(string: p["url"] as! String)!))
      answer([:])
    case "Page.reload":
      view.reload()
      answer([:])
    case "Page.addScriptToEvaluateOnNewDocument":
      view.configuration.userContentController.addUserScript(WKUserScript(source: p["source"] as? String ?? "", injectionTime: .atDocumentStart, forMainFrameOnly: false))
      answer([:])
    case "Input.dispatchTouchEvent":
      finger(p["type"] as? String ?? "", (p["touchPoints"] as? [[String: Any]])?.first)
      answer([:])
    case "Runtime.evaluate":
      // As in a console: statements, the last value, a promise is waited for.
      view.callAsyncJavaScript("const v = await (0, eval)(code); return JSON.stringify({ v });", arguments: ["code": p["expression"] as? String ?? ""], in: nil, in: .page) { outcome in
        switch outcome {
        case .success(let text):
          let value = ((text as? String)?.data(using: .utf8)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
          answer(["result": value?["v"].map { ["value": $0] } ?? [:]])
        case .failure(let error):
          let told = (error as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String
          answer(["result": [:] as [String: Any], "exceptionDetails": ["text": told ?? error.localizedDescription]])
        }
      }
    case "Page.captureScreenshot":
      let shot = WKSnapshotConfiguration()
      shot.afterScreenUpdates = true
      view.takeSnapshot(with: shot) { image, error in
        guard let bits = image?.tiffRepresentation.flatMap({ NSBitmapImageRep(data: $0) }) else { return say(["id": id, "error": ["message": "no picture: \(String(describing: error))"]]) }
        let jpeg = p["format"] as? String == "jpeg"
        answer(["data": bits.representation(using: jpeg ? .jpeg : .png, properties: jpeg ? [.compressionFactor: 0.9] : [:])!.base64EncodedString()])
      }
    default: answer([:])
    }
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let driver = Driver()
Thread.detachNewThread {
  while let line = readLine() {
    guard let message = line.data(using: .utf8).flatMap({ try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }),
          let id = message["id"] as? Int, let method = message["method"] as? String else { continue }
    DispatchQueue.main.async { driver.handle(id, method, message["params"] as? [String: Any] ?? [:]) }
  }
  exit(0) // page.mjs is gone
}
say(["ready": true])
app.run()
