// What a walk is made of, as it is written down, and its rules. Only Foundation, no sensor and no screen, so that
// tests/walk-native.test.cjs can try it on a Mac. All moments are seconds since 1970.
import Foundation

/// From a start or a « Reprendre » to the next « Pause ». `steps` and `metres` are what the step sensor told of it; nil: nothing.
struct Stretch: Codable {
  var from: Double
  var to: Double?
  var steps: Int?
  var metres: Double?
}

struct Fix: Codable {
  var latitude: Double
  var longitude: Double
  var time: Double
}

/// What stood when the open stretch began: the way back to it when the walk has to be shortened.
struct Begun: Codable {
  var moving = 0.0
  var along = 0.0
  var points = 0 // of the way
}

/// How far the open stretch has been looked through for its first twenty minutes without a step. Kept in memory only.
struct Look {
  typealias Ask = (_ from: Double, _ to: Double, _ told: @escaping (Int?) -> Void) -> Void // the steps between; nil: no answer

  static let slice = 10.0 * 60 // two make the twenty minutes: these always hold one whole slice

  let from: Double // where the stretch began
  private(set) var to: Double // asked up to here, slice by slice
  private var walked: Double? // where the last slice with steps began
  private var last: Double? // the last step before an empty slice, while the twenty minutes after it are not over

  init(from: Double) {
    self.from = from
    to = from
  }

  /// Asks what is new, one question after the other, and gives the moment of the last step before the first long standstill, nil while there
  /// is none, with what was looked at so far. A question without an answer changes nothing. `mark`: when the walk was last written down.
  func on(_ now: Double, mark: Double, ask: @escaping Ask, done: @escaping (Look, Double?) -> Void) {
    if now - from > Tally.remembered { return done(self, mark) }
    guard now - from >= Tally.stillness else { return done(self, nil) }
    var next = self
    if let last {
      let after = last + Tally.stillness
      guard now >= after else { return done(self, nil) }
      return ask(last, after) { steps in
        guard let steps else { return done(self, nil) }
        if steps == 0 { return done(self, last) }
        next.last = nil // it was a shorter pause
        next.on(now, mark: mark, ask: ask, done: done)
      }
    }
    let (begin, end) = (to, to + Self.slice)
    guard end <= now else { return done(self, nil) }
    next.to = end
    ask(begin, end) { steps in
      guard let steps else { return done(self, nil) }
      if steps > 0 {
        next.walked = begin
        return next.on(now, mark: mark, ask: ask, done: done)
      }
      let found = { (moment: Double?) in
        guard let moment else { return done(self, nil) }
        next.last = moment
        next.on(now, mark: mark, ask: ask, done: done)
      }
      // No slice before this one had steps: nothing was walked since the beginning.
      if let walked = self.walked { Self.halve(walked, walked + Self.slice, walked + Self.slice, ask, found) } else { found(self.from) }
    }
  }

  /// The last step lies between `low` and `high`, and none from `high` to `end`: found by halving, to within half a minute.
  private static func halve(_ low: Double, _ high: Double, _ end: Double, _ ask: @escaping Ask, _ found: @escaping (Double?) -> Void) {
    guard high - low > 30 else { return found(high) }
    let middle = (low + high) / 2
    ask(middle, end) { steps in
      guard let steps else { return found(nil) }
      halve(steps > 0 ? middle : low, steps > 0 ? high : middle, end, ask, found)
    }
  }
}

struct Tally: Codable {
  static let stillness = 20.0 * 60 // so long without a step, and the walk pauses itself
  static let silence = 3.0 * 3600 // without a step sensor: so long since it was written down
  static let remembered = 6.5 * 86_400 // the pedometer keeps seven days: a stretch that began longer ago cannot be asked about

  var stretches: [Stretch] // the last one is open while walking
  var moving = 0.0 // seconds walked, counted up to `mark`
  var mark: Double
  var place: Bool // the walker wants the way drawn
  var along = 0.0 // metres along the way
  var route: [[Double]] = [] // latitude, longitude, second of moving time
  var last: Fix? // where the way was last; nil at the beginning of a stretch
  var begun: Begun? // nil: the open stretch is the first
  var rested: Double? // when it paused by itself

  init(at now: Double, place: Bool) {
    stretches = [Stretch(from: now)]
    mark = now
    self.place = place
  }

  var start: Double { stretches[0].from }
  var paused: Bool { stretches[stretches.count - 1].to != nil }
  var end: Double? { stretches[stretches.count - 1].to }

  /// Moving time, from dates and not from a timer. A clock that was set back adds nothing and takes nothing away.
  func seconds(_ now: Double) -> Double { moving + (paused ? 0 : max(0, now - mark)) }

  /// Called each time it is written down: what was walked until now stays, whatever the clock does later.
  mutating func bank(_ now: Double) {
    moving = seconds(now)
    mark = now
  }

  mutating func pause(_ now: Double) {
    guard !paused else { return }
    bank(now)
    stretches[stretches.count - 1].to = max(now, stretches[stretches.count - 1].from)
    last = nil // what is walked while it rests is not counted
  }

  mutating func resume(_ now: Double) {
    guard paused else { return }
    begun = Begun(moving: moving, along: along, points: route.count)
    rested = nil
    mark = now
    stretches.append(Stretch(from: now))
  }

  /// Nobody said « Pause » and nobody walks any more: the open stretch ends at `moment`, that of its last step, and loses the time and the
  /// way counted after it. `moment` at or before its beginning: it ends where it began.
  mutating func shorten(to moment: Double, now: Double) {
    guard !paused else { return }
    let from = stretches[stretches.count - 1].from
    let at = max(from, min(moment, now))
    let began = begun ?? Begun()
    moving = min(seconds(now), began.moving + (at - from))
    mark = now
    let spot = { (point: [Double]) in Fix(latitude: point[0], longitude: point[1], time: point[2]) }
    while route.count > began.points, route[route.count - 1][2] > moving + 0.05 { // the way's seconds are tenths
      let gone = route.removeLast()
      if route.count > began.points { along = max(began.along, along - Self.distance(spot(route[route.count - 1]), spot(gone))) }
    }
    stretches[stretches.count - 1].to = at
    rested = at
    last = nil
  }

  /// nil while no step sensor has answered: that is not 0.
  var steps: Int? {
    let told = stretches.compactMap(\.steps)
    return told.isEmpty ? nil : told.reduce(0, +)
  }

  /// The step sensor's distance, so that it agrees with Health; the way's only where there is no sensor.
  var metres: Double {
    let told = stretches.compactMap(\.metres)
    return told.isEmpty ? along : told.reduce(0, +)
  }

  /// The stretches it rested, [from, to] in milliseconds as the app hands them on. The end of a walk that is paused is none.
  var pauses: [[Double]] {
    // In small pieces, here and below: as one expression it is too much for the compiler of Xcode 26.1.
    var all: [[Double]] = []
    for (before, after) in zip(stretches, stretches.dropFirst()) {
      guard let from = before.to else { continue }
      let rest: [Double] = [(from * 1000).rounded(), (after.from * 1000).rounded()]
      all.append(rest)
    }
    return all
  }

  /// The whole minutes of walking, each stretch cut from its beginning: what is left over at its end is no minute.
  func minutes(_ now: Double) -> [(from: Double, to: Double)] {
    var all: [(from: Double, to: Double)] = []
    for stretch in stretches {
      let long: Double = max(0, (stretch.to ?? now) - stretch.from)
      for minute in 0..<Int(long / 60) {
        let from: Double = stretch.from + Double(minute) * 60
        all.append((from: from, to: from + 60))
      }
    }
    return all
  }

  /// How many of them were brisk, from the steps the sensor tells of each: 100 or more. nil when it could not tell of one.
  static func brisk(_ steps: [Int?]) -> Int? {
    let told = steps.compactMap { $0 }
    return told.count == steps.count ? told.filter { $0 >= 100 }.count : nil
  }

  /// One place the phone says it is. True when the way goes on to it. Thrown away: worse than 30 m, from before this stretch,
  /// standing still (slower or shorter than the noise of such a place), or faster than anyone walks or runs.
  mutating func take(latitude: Double, longitude: Double, accuracy: Double, speed: Double, at time: Double) -> Bool {
    guard place, !paused, accuracy >= 0, accuracy <= 30, time >= stretches[stretches.count - 1].from else { return false }
    let here = Fix(latitude: latitude, longitude: longitude, time: time)
    if let last {
      if speed >= 0 && speed < 0.4 { return false }
      let gone = Self.distance(last, here)
      guard time > last.time, gone >= max(5, accuracy / 2), gone / (time - last.time) <= 8 else { return false }
      along += gone
    }
    last = here
    route.append([latitude, longitude, (seconds(time) * 10).rounded() / 10])
    return true
  }

  static func distance(_ a: Fix, _ b: Fix) -> Double {
    let rad = Double.pi / 180
    let north = sin((b.latitude - a.latitude) * rad / 2)
    let east = sin((b.longitude - a.longitude) * rad / 2)
    let h = north * north + cos(a.latitude * rad) * cos(b.latitude * rad) * east * east
    return 2 * 6_371_000 * asin(min(1, h.squareRoot()))
  }
}
