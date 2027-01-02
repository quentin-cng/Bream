import ExpoModulesCore
import UIKit
import WebKit

/// The island is the page in ../game, as large as the phone. This view gives it what a page cannot have by itself: its files, saves that
/// last, haptics, and word of the app going to sleep and waking up. It is clear where the page draws nothing: the app's own sky is behind it.
public final class BreamIslandView: ExpoView {
  let onMessage = EventDispatcher()

  /// Posted when the app has said otherwise of the clock or the game. Whoever hears it asks `wantsLightClock` and `isInFront`.
  public static let screenChanged = Notification.Name("BreamIslandScreenChanged")
  private static let views = NSHashTable<BreamIslandView>.weakObjects()
  public static var wantsLightClock = false { didSet { NotificationCenter.default.post(name: screenChanged, object: nil) } }
  public static var isInFront: Bool { views.allObjects.contains { $0.front && $0.window != nil } }

  /// What the app says: the game itself is seen. Behind the app's screens nothing of the page is there for a finger or a screen reader.
  var front = false {
    didSet {
      web.accessibilityElementsHidden = !front
      if front { tryAgain() }
      NotificationCenter.default.post(name: Self.screenChanged, object: nil)
    }
  }

  private let web: WKWebView
  private let files = IslandFiles()
  private let saves = IslandSaves()
  private let haptics = IslandHaptics()
  private var ready = false // the page has said that it listens
  private var waiting: [String] = []
  private var falls: [Date] = [] // when its process was ended, of the last minute
  private var opened = 0 // how often it was opened

  public required init(appContext: AppContext? = nil) {
    let configuration = WKWebViewConfiguration()
    configuration.setURLSchemeHandler(files, forURLScheme: IslandFiles.scheme)
    configuration.dataDetectorTypes = []
    configuration.mediaTypesRequiringUserActionForPlayback = [] // the island is entered by a touch of the app, not of the page
    configuration.preferences.isTextInteractionEnabled = false // no magnifier, no selection under a finger that holds
    web = IslandWeb(frame: .zero, configuration: configuration)
    super.init(appContext: appContext)

    web.isOpaque = false
    web.backgroundColor = .clear
    web.underPageBackgroundColor = .clear
    web.scrollView.backgroundColor = .clear
    web.accessibilityElementsHidden = true
    web.scrollView.isScrollEnabled = false
    web.scrollView.bounces = false
    web.scrollView.contentInsetAdjustmentBehavior = .never
    if #available(iOS 26.0, *) { // no mist under the clock: there is a sky
      for edge in [web.scrollView.topEdgeEffect, web.scrollView.bottomEdgeEffect] { edge.isHidden = true }
    }
    web.allowsLinkPreview = false
    web.navigationDelegate = self
#if DEBUG
    web.isInspectable = true
#endif
    configuration.userContentController.add(IslandEar(self), name: "bream")
    addSubview(web)
    Self.views.add(self)
    open()

    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(sleep), name: UIApplication.willResignActiveNotification, object: nil)
    center.addObserver(self, selector: #selector(wake), name: UIApplication.didBecomeActiveNotification, object: nil)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    web.frame = bounds
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    NotificationCenter.default.post(name: Self.screenChanged, object: nil)
  }

  /// Loads the page from its beginning, with the saves already in its hand. It is not seen until it says that the island is there, or for
  /// eight seconds: the app shows a picture of the island meanwhile.
  private func open() {
    ready = false
    web.alpha = 0
    opened += 1
    let this = opened
    DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
      if let self, self.opened == this { self.appear() }
    }
    let controller = web.configuration.userContentController
    controller.removeAllUserScripts()
    // shell: the page is one place of an app around it.
    controller.addUserScript(WKUserScript(source: "window.BREAM = { ...\(saves.all()), shell: true };", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web.load(URLRequest(url: IslandFiles.start))
  }

  private func appear() {
    UIView.animate(withDuration: 0.4) { self.web.alpha = 1 }
  }

  func send(_ json: String) {
    // « Tout effacer »: the files go at once, also when the app is ended before the page has heard of it.
    if (try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: String])?["type"] == "renew" { saves.erase() }
    guard ready else {
      waiting = Array(waiting.suffix(99)) + [json] // during a walk it is told of the steps every two seconds
      return
    }
    web.evaluateJavaScript("window.fromApp(\(json))")
  }

  @objc private func sleep() { send(#"{"type":"asleep"}"#) }
  @objc private func wake() {
    tryAgain()
    send(#"{"type":"awake"}"#)
  }

  /// A page that had been given up is asked for once more.
  private func tryAgain() {
    if falls.count > 3 { falls = []; open() }
  }

  fileprivate func hear(_ text: String) {
    guard let message = (try? JSONSerialization.jsonObject(with: Data(text.utf8))) as? [String: Any], let type = message["type"] as? String else { return }
    switch type {
    case "ready":
      ready = true
      let held = waiting
      waiting = []
      held.forEach(send)
    case "there":
      appear()
      onMessage(["data": text])
    case "restart":
      open()
    case "save":
      if let slot = message["slot"] as? String, let island = message["island"] as? String { saves.keep(island, in: slot) }
    case "haptic":
      if let kind = message["kind"] as? String { haptics.play(kind) }
    case "film":
      collect(message)
    default:
      onMessage(["data": text])
    }
  }
}

extension BreamIslandView {
  /// The film comes in parts, and is no message for the app before it is whole: then it hears where it lies.
  private func collect(_ message: [String: Any]) {
    guard let part = (message["part"] as? String).flatMap({ Data(base64Encoded: $0) }) else { return }
    let film = FileManager.default.temporaryDirectory.appendingPathComponent("bream-film.mp4")
    do {
      if message["first"] as? Bool == true {
        try part.write(to: film)
      } else {
        let end = try FileHandle(forWritingTo: film)
        defer { try? end.close() }
        try end.seekToEnd()
        try end.write(contentsOf: part)
      }
      if message["last"] as? Bool == true {
        onMessage(["data": String(decoding: try JSONSerialization.data(withJSONObject: ["type": "film", "file": film.path]), as: UTF8.self)])
      }
    } catch {
      NSLog("Bream could not keep the film: %@", error.localizedDescription)
    }
  }
}

extension BreamIslandView: WKNavigationDelegate {
  /// The phone ended the page's process, most likely for its memory. The app hears of it at once and lays its picture of the island there. The
  /// page starts again from the last save, three times within a minute at most: then it is given up until somebody comes back to it.
  public func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    onMessage(["data": #"{"type":"gone"}"#])
    falls = falls.filter { $0.timeIntervalSinceNow > -60 } + [Date()]
    if falls.count <= 3 { return open() }
    ready = false // what it is told meanwhile is for the page that comes next
    onMessage(["data": #"{"type":"back"}"#]) // the way out of the game is a button of the page
  }

  /// Nothing but the island opens here.
  public func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    decisionHandler(action.request.url?.scheme == IslandFiles.scheme ? .allow : .cancel)
  }
}

/// A page as large as the phone. The app moves it up with what is scrolled above it, and UIKit would then tell it of other margins, so that
/// it laid its whole picture out again in the middle of the scroll.
private final class IslandWeb: WKWebView {
  override var safeAreaInsets: UIEdgeInsets { window?.safeAreaInsets ?? super.safeAreaInsets }
}

/// The page speaks through this. It does not hold the view, which holds the page.
private final class IslandEar: NSObject, WKScriptMessageHandler {
  private weak var view: BreamIslandView?
  init(_ view: BreamIslandView) { self.view = view }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    if let text = message.body as? String { view?.hear(text) }
  }
}

/// Serves the folder game/ of the app under an address of its own, so that the page is an ordinary one with an origin.
private final class IslandFiles: NSObject, WKURLSchemeHandler {
  static let scheme = "bream-island"
  static let start = URL(string: "\(scheme)://game/index.html")!
  private let folder = Bundle.main.bundleURL.appendingPathComponent("game", isDirectory: true).standardizedFileURL
  private let kinds = ["html": "text/html", "js": "text/javascript", "webp": "image/webp", "txt": "text/plain", "ttf": "font/ttf", "mp3": "audio/mpeg"]

  func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
    let file = folder.appendingPathComponent(url.path).standardizedFileURL
    guard file.path.hasPrefix(folder.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
      return task.didFailWithError(URLError(.fileDoesNotExist))
    }
    let kind = kinds[file.pathExtension] ?? "application/octet-stream"
    let headers = ["Content-Type": kind == "text/html" || kind == "text/javascript" ? "\(kind); charset=utf-8" : kind, "Content-Length": "\(data.count)", "Cache-Control": "no-store"]
    guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers) else {
      return task.didFailWithError(URLError(.cannotParseResponse))
    }
    task.didReceive(response)
    task.didReceive(data)
    task.didFinish()
  }

  func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// The small knocks of the phone. An unknown kind is silent.
private final class IslandHaptics {
  private let impacts: [String: UIImpactFeedbackGenerator] = ["light": .init(style: .light), "medium": .init(style: .medium), "soft": .init(style: .soft), "rigid": .init(style: .rigid)]
  private let selection = UISelectionFeedbackGenerator()
  private let notice = UINotificationFeedbackGenerator()

  func play(_ kind: String) {
    switch kind {
    case "selection":
      selection.selectionChanged()
      selection.prepare()
    case "success":
      notice.notificationOccurred(.success)
    default:
      impacts[kind]?.impactOccurred()
      impacts[kind]?.prepare()
    }
  }
}
