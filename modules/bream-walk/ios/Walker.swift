import ActivityKit
import CoreLocation
import ImageIO
import UIKit

/// The walk that is going: the step sensor, the place, and the file that brings it back when the phone has ended the app.
/// Everything changes on the main queue; `read` may be called from any.
final class Walker: NSObject, CLLocationManagerDelegate {
  static let shared = Walker()

  private let lock = NSLock()
  private var tally: Tally?
  private var allowed = CLAuthorizationStatus.notDetermined
  private var exact = true // « Precise location » off leaves no way worth drawing
  private var manager: CLLocationManager?
  private let sensor: StepSensor = stepSensor()
  private var beat: Timer?
  private var looked = 0.0 // when it was last asked whether somebody still walks
  private var looking = false
  private var seen: Look? // how far the open stretch has been looked through
  private let card = Card()
  var changed: (() -> Void)?

  private let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("walk/going.json")

  override init() {
    super.init()
    if let data = try? Data(contentsOf: file), let kept = try? JSONDecoder().decode(Tally.self, from: data), !kept.stretches.isEmpty {
      tally = kept
    }
    for name in [UIApplication.didEnterBackgroundNotification, UIApplication.willTerminateNotification] {
      NotificationCenter.default.addObserver(self, selector: #selector(write), name: name, object: nil)
    }
    NotificationCenter.default.addObserver(self, selector: #selector(back), name: UIApplication.didBecomeActiveNotification, object: nil)
  }

  /// At the start of the app: a walk that was going goes on, and the step sensor is asked for the time between.
  func restore() {
    card.adopt(tally?.start) // and the card of a walk that is gone, goes
    watchPlace()
    guard let tally else { return }
    for (i, stretch) in tally.stretches.enumerated() where stretch.to != nil && stretch.steps == nil { ask(i) }
    standstill(atStart: true)
    if self.tally?.paused == false { carryOn() }
  }

  func read() -> [String: Any] {
    lock.lock()
    defer { lock.unlock() }
    let may = allowed == .authorizedWhenInUse || allowed == .authorizedAlways
    let way = allowed == .notDetermined ? "new" : may && exact ? "yes" : "no"
    guard let tally else {
      return ["phase": "none", "start": 0, "seconds": 0, "metres": 0, "steps": NSNull(), "route": [[Double]](), "place": way, "rested": NSNull()]
    }
    return [
      "phase": tally.paused ? "paused" : "on",
      "start": (tally.start * 1000).rounded(),
      "seconds": tally.seconds(now()),
      "metres": tally.metres,
      "steps": tally.steps as Any? ?? NSNull(),
      "route": tally.route,
      "place": tally.place ? way : "no",
      "rested": tally.rested.map { ($0 * 1000).rounded() } as Any? ?? NSNull(),
    ]
  }

  func begin(_ withPlace: Bool) {
    guard tally == nil else { return }
    change { $0 = Tally(at: now(), place: withPlace) }
    write()
    watchPlace()
    carryOn()
  }

  func pause() { halt { $0?.pause(now()) } }

  /// The card of this walk, on the lock screen and in the Dynamic Island. It can only begin while the app is in front.
  func show(_ what: Shown) {
    guard let tally, let state = shown() else { return }
    let attributes = BreamWalkAttributes(walk: tally.start, name: what.name, target: what.target, gentle: what.gentle, words: what.words)
    DispatchQueue.global(qos: .userInitiated).async {
      Card.keep(what.picture)
      DispatchQueue.main.async {
        if self.tally?.start == attributes.walk { self.card.show(attributes, self.shown() ?? state) }
      }
    }
  }

  private func shown() -> BreamWalkAttributes.ContentState? {
    guard let tally else { return nil }
    let seconds = tally.seconds(now())
    return .init(since: Date(timeIntervalSince1970: now() - seconds), stopped: tally.paused ? seconds : nil, steps: tally.steps, metres: tally.metres,
                 told: Date(), live: tally.place && (allowed == .authorizedWhenInUse || allowed == .authorizedAlways))
  }

  private func halt(_ how: (inout Tally?) -> Void) {
    guard let going = tally, !going.paused else { return }
    change(how)
    rest()
    ask(tally!.stretches.count - 1)
    write()
    tell()
  }

  func resume() {
    guard let going = tally, going.paused else { return }
    change { $0?.resume(now()) }
    write()
    carryOn()
  }

  /// Stops the walk and gives it, once the sensor has said its last word. It stays until `drop`, so that it is still there when the
  /// app is ended before the walker has decided.
  func end(_ done: @escaping ([String: Any]?) -> Void) {
    pause()
    guard let going = tally else { return done(nil) }
    ask(going.stretches.count - 1) {
      guard let tally = self.tally, let end = tally.end else { return done(nil) }
      self.card.end()
      done([
        "id": String(Int64((tally.start * 1000).rounded())),
        "start": (tally.start * 1000).rounded(),
        "end": (end * 1000).rounded(),
        "seconds": tally.moving.rounded(.down),
        "metres": tally.metres.rounded(),
        "steps": tally.steps as Any? ?? NSNull(),
        "route": tally.route,
        "pauses": tally.pauses,
      ])
    }
  }

  /// The brisk minutes of the walk that goes or was just ended, asked of the sensor's own record, which also has what was walked with a
  /// locked phone. nil where it cannot tell.
  func brisk(_ done: @escaping (Int?) -> Void) {
    guard sensor.there, let tally else { return done(nil) }
    let minutes = tally.minutes(now())
    var steps = [Int?](repeating: nil, count: minutes.count)
    let group = DispatchGroup()
    for (i, minute) in minutes.enumerated() {
      group.enter()
      counted(minute.from, minute.to) { told in
        steps[i] = told?.steps
        group.leave()
      }
    }
    group.notify(queue: .main) { done(Tally.brisk(steps)) }
  }

  func drop() {
    card.end()
    rest()
    change { $0 = nil }
    try? FileManager.default.removeItem(at: file)
    tell()
  }

  private func now() -> Double { Date().timeIntervalSince1970 }

  private func change(_ does: (inout Tally?) -> Void) {
    lock.lock()
    does(&tally)
    lock.unlock()
  }

  private func carryOn() {
    follow()
    count()
    beat?.invalidate()
    beat = Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in
      guard let self else { return }
      self.write()
      self.shown().map(self.card.update) // also without a new number: it is not to look left behind
      if self.now() - self.looked >= 60 { self.standstill() }
    }
    tell()
  }

  private func rest() {
    beat?.invalidate()
    beat = nil
    if sensor.there { sensor.stop() } // where nothing counts (a simulator) stopping it asks for leave, over the summary
    manager?.stopUpdatingLocation()
  }

  @objc private func write() {
    change { $0?.bank(now()) }
    guard let tally else { return }
    do {
      var folder = file.deletingLastPathComponent()
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true // what the sensor counted is not for iCloud (App Review 5.1.3)
      try folder.setResourceValues(values)
      try JSONEncoder().encode(tally).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    } catch {
      NSLog("Bream could not write its walk down: %@", error.localizedDescription)
    }
  }

  @objc private func back() {
    tell()
    standstill()
  }

  /// Nobody looks at the screens while the app is in the pocket; the card on the lock screen is looked at then.
  private func tell() {
    shown().map(card.update)
    if UIApplication.shared.applicationState != .background { changed?() }
  }

  // The step sensor counts by itself, also while the app is not there: it is asked from the moment the stretch began.
  private func count() {
    guard sensor.there, let tally, !tally.paused else { return }
    let start = tally.start
    let i = tally.stretches.count - 1
    sensor.live(from: Date(timeIntervalSince1970: tally.stretches[i].from)) { [weak self] told in
      DispatchQueue.main.async {
        guard let self, let now = self.tally, now.start == start, now.stretches.count > i, now.stretches[i].to == nil else { return }
        self.told(i, told)
      }
    }
  }

  /// What the sensor knows of a stretch that is over.
  private func ask(_ i: Int, then done: @escaping () -> Void = {}) {
    guard sensor.there, let tally, let to = tally.stretches[i].to else { return done() }
    let start = tally.start
    counted(tally.stretches[i].from, to) { [weak self] told in
      if let self, self.tally?.start == start {
        self.told(i, told)
        self.write()
      }
      done()
    }
  }

  private func counted(_ from: Double, _ to: Double, _ told: @escaping (Counted?) -> Void) {
    sensor.ask(from: Date(timeIntervalSince1970: from), to: Date(timeIntervalSince1970: to)) { counted in
      DispatchQueue.main.async { told(counted) }
    }
  }

  private func told(_ i: Int, _ counted: Counted?) {
    guard let counted else { return }
    change {
      $0?.stretches[i].steps = counted.steps
      $0?.stretches[i].metres = counted.metres
    }
    tell()
  }

  /// A walk that nobody ended pauses itself at the last step before its first twenty minutes without one (Look). Asked at the start of the
  /// app, when it comes to the front and once a minute while it is alive.
  private func standstill(atStart: Bool = false) {
    looked = now()
    guard !looking, let going = tally, !going.paused else { return }
    let start = going.start
    let stretches = going.stretches.count
    let from = going.stretches[stretches - 1].from
    guard sensor.there else {
      // Nothing tells then whether somebody walks, only a long silence of the app does.
      if atStart && now() - going.mark > Tally.silence { halt { $0?.shorten(to: going.mark, now: now()) } }
      return
    }
    looking = true
    let ask: Look.Ask = { from, to, told in self.counted(from, to) { told($0?.steps) } }
    (seen?.from == from ? seen! : Look(from: from)).on(now(), mark: going.mark, ask: ask) { further, moment in
      self.looking = false
      self.seen = further
      guard let moment, self.tally?.start == start, self.tally?.stretches.count == stretches else { return }
      self.halt { $0?.shorten(to: moment, now: self.now()) }
    }
  }

  private func watchPlace() {
    guard manager == nil else { return }
    let manager = CLLocationManager()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyBest
    manager.activityType = .fitness
    manager.pausesLocationUpdatesAutomatically = false // it would not start again in a pocket
    manager.allowsBackgroundLocationUpdates = true
    manager.showsBackgroundLocationIndicator = true
    self.manager = manager
    look(manager)
  }

  private func look(_ manager: CLLocationManager) {
    lock.lock()
    allowed = manager.authorizationStatus
    exact = manager.accuracyAuthorization == .fullAccuracy
    lock.unlock()
  }

  /// The place, only when this walk is to be drawn. The question is asked here the first time.
  private func follow() {
    guard let tally, !tally.paused, tally.place, let manager else { return }
    switch manager.authorizationStatus {
    case .notDetermined: manager.requestWhenInUseAuthorization()
    case .authorizedWhenInUse, .authorizedAlways: manager.startUpdatingLocation()
    default: break
    }
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    look(manager)
    follow()
    tell()
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    var went = false
    change { tally in
      for fix in locations {
        if tally?.take(latitude: fix.coordinate.latitude, longitude: fix.coordinate.longitude, accuracy: fix.horizontalAccuracy,
                       speed: fix.speed, at: fix.timestamp.timeIntervalSince1970) == true { went = true }
      }
    }
    if went { tell() }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {} // no place now: the next one may come
}

/// The Live Activity of the walk (the widget draws it, ios/BreamWidget). Used on the main queue. Where Live Activities are switched off
/// there is none, and nothing else changes.
private final class Card {
  private var activity: Activity<BreamWalkAttributes>?
  private var sent: BreamWalkAttributes.ContentState?
  private var last: Task<Void, Never>? // one after the other: the end must not be overtaken by a number

  func show(_ attributes: BreamWalkAttributes, _ state: BreamWalkAttributes.ContentState) {
    adopt(attributes.walk)
    guard activity == nil else { return update(state) }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    do {
      activity = try Activity.request(attributes: attributes, content: content(state), pushType: nil)
      sent = state
    } catch {
      NSLog("Bream could not show its walk on the lock screen: %@", error.localizedDescription)
    }
  }

  /// Takes up the card of this walk, which may be left from before the app was ended, and ends every other. nil: there is no walk.
  func adopt(_ walk: Double?) {
    for one in Activity<BreamWalkAttributes>.activities {
      if one.attributes.walk == walk { activity = one } else { end(one) }
    }
    if walk == nil { activity = nil }
  }

  /// At most every five seconds; a pause, its end, and what the sensor says after it, at once.
  func update(_ state: BreamWalkAttributes.ContentState) {
    guard let activity else { return }
    if let sent {
      let turned = (sent.stopped == nil) != (state.stopped == nil) || (state.stopped != nil && (sent.steps != state.steps || sent.metres != state.metres))
      if !turned && (state.stopped != nil || state.told.timeIntervalSince(sent.told) < 5) { return }
    }
    sent = state
    let content = content(state)
    after { await activity.update(content) }
  }

  func end() {
    if let activity { end(activity) }
    activity = nil
    sent = nil
  }

  private func end(_ one: Activity<BreamWalkAttributes>) {
    after { await one.end(nil, dismissalPolicy: .immediate) }
  }

  private func after(_ does: @escaping () async -> Void) {
    let before = last
    last = Task {
      await before?.value
      await does()
    }
  }

  // Two minutes without a word and it says from when its numbers are. A walk that is paused has none to wait for.
  private func content(_ state: BreamWalkAttributes.ContentState) -> ActivityContent<BreamWalkAttributes.ContentState> {
    ActivityContent(state: state, staleDate: state.stopped == nil ? state.told.addingTimeInterval(120) : nil)
  }

  /// The picture of the card lies where the widget can read it.
  static func keep(_ address: String?) {
    guard var folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.bream.app")?
      .appendingPathComponent("widget", isDirectory: true) else { return }
    let file = folder.appendingPathComponent("walk.png")
    try? FileManager.default.removeItem(at: file)
    let wanted = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 240] as CFDictionary
    guard let address, let url = URL(string: address), let data = try? Data(contentsOf: url),
          let source = CGImageSourceCreateWithData(data as CFData, nil),
          let small = CGImageSourceCreateThumbnailAtIndex(source, 0, wanted), let png = UIImage(cgImage: small).pngData() else { return }
    do {
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      try folder.setResourceValues(values)
      try png.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    } catch {
      NSLog("Bream could not keep the picture of its walk: %@", error.localizedDescription)
    }
  }
}
