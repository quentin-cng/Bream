// What the widgets show of a day: today.json of the app (src/rules/widget.ts), what was read from Health since, and the day it is now.
// Only Foundation, so that tests/widget.test.cjs can try it on a Mac. All numbers are written as src/numbers.ts writes them.
import Foundation

struct Today: Codable {
  struct Drawing: Codable {
    var id: String
    var name: String
    var price: Int
    var missing: Int
  }

  var v: Int
  var day: String // YYYY-MM-DD
  var at: Double // milliseconds since 1970
  var steps: Int? // nil: none is to be seen
  var goal: Int?
  var gentle: Bool
  var evening: Bool
  var drawing: Drawing?
  var words: [String: String]
}

/// The last steps that a widget itself read from Health.
struct Seen: Codable {
  var day: String
  var steps: Int
  var at: Double // milliseconds since 1970
}

/// What Health said to a widget that asked for today's steps.
enum Answer: Equatable {
  case steps(Int)
  case locked // the phone is locked, or no answer came in time
  case nothing // it failed, or was never asked
}

struct Face {
  var linked: Bool // false: nothing of steps is to be seen, and no 0 is shown
  var steps: Int? // nil: a new day of which nothing is known
  var goal: Int?
  var from: Date? // the number is of then: Health could not be asked now
  var missing: Int? // of the drawing
  var today: Today

  var gentle: Bool { today.gentle }
  var words: [String: String] { today.words }
  var sentence: String

  init(_ today: Today, day: String, seen: Seen? = nil, answer: Answer? = nil) {
    self.today = today
    goal = today.goal
    let same = today.day == day
    sentence = today.words[same ? "sentence" : "fresh"] ?? ""
    linked = today.steps != nil
    guard let written = today.steps else {
      missing = today.drawing?.missing
      return
    }
    // What is known of this day without asking: what the app wrote, or what a widget read since if that is more.
    var known: (steps: Int, at: Double)? = same ? (written, today.at) : nil
    if let seen, seen.day == day, seen.steps > known?.steps ?? -1 { known = (seen.steps, seen.at) }
    switch answer {
    case .steps(let read): steps = max(read, known?.steps ?? 0) // a walk that goes may be ahead of Health
    case .locked:
      steps = known?.steps
      from = known.map { Date(timeIntervalSince1970: $0.at / 1000) }
    default: steps = known?.steps
    }
    // What was walked since the app wrote is on its way into the drawing.
    missing = today.drawing.map { max(0, $0.missing - max(0, (steps ?? 0) - (same ? written : 0))) }
  }

  var share: Double { goal.map { min(1, Double(steps ?? 0) / Double($0)) } ?? 0 }
  var painted: Double { today.drawing.map { 1 - Double(missing ?? $0.missing) / Double(max(1, $0.price)) } ?? 0 }

  /// « encore 1 800 pas », « se termine »
  var left: String {
    guard let missing, missing > 0 else { return words["ending"] ?? "" }
    return (words["still"] ?? "").replacingOccurrences(of: "{n}", with: Numbers.whole(missing))
  }

  /// « La boulangerie : 1 800 », « La boulangerie : se termine »
  var short: String? {
    guard let drawing = today.drawing, let missing else { return nil }
    return (words["short"] ?? "").replacingOccurrences(of: "{name}", with: drawing.name)
      .replacingOccurrences(of: "{n}", with: missing > 0 ? Numbers.whole(missing) : words["ending"] ?? "")
  }

  /// « à 14:05 »
  var told: String? { from.map { Numbers.at($0, words) } }
}

enum Numbers {
  static let hard = "\u{a0}"

  /// « 6 240 »; a dash while nothing is known.
  static func whole(_ n: Int?) -> String {
    guard let n else { return "–" }
    var digits = String(n)
    var at = digits.count - 3
    while at > 0 {
      digits.insert(contentsOf: hard, at: digits.index(digits.startIndex, offsetBy: at))
      at -= 3
    }
    return digits
  }

  /// For a small ring: « 840 », « 6,2k », « 12k ». Never more than was counted.
  static func compact(_ n: Int?) -> String {
    guard let n else { return "–" }
    if n < 1000 { return String(n) }
    if n < 10_000 { return n % 1000 < 100 ? "\(n / 1000)k" : "\(n / 1000),\(n % 1000 / 100)k" }
    if n < 1_000_000 { return "\(n / 1000)k" }
    return "\(n / 1_000_000)M"
  }

  /// « 840 m », « 0,9 km »
  static func far(_ metres: Double) -> String {
    if metres < 1000 { return "\(Int(metres / 10) * 10)\(hard)m" }
    let tenths = Int(metres / 100)
    return "\(whole(tenths / 10)),\(tenths % 10)\(hard)km"
  }

  /// Of a walk that stands still: « 12:31 », « 1:02:03 »
  static func time(_ seconds: Double) -> String {
    let all = Int(seconds)
    let (hours, minutes, rest) = (all / 3600, all / 60 % 60, all % 60)
    return hours > 0 ? String(format: "%d:%02d:%02d", hours, minutes, rest) : String(format: "%d:%02d", minutes, rest)
  }

  static func at(_ moment: Date, _ words: [String: String], calendar: Calendar = .current) -> String {
    let parts = calendar.dateComponents([.hour, .minute], from: moment)
    return (words["at"] ?? "{t}").replacingOccurrences(of: "{t}", with: String(format: "%d:%02d", parts.hour!, parts.minute!))
  }

  /// The day as the app writes it, in the phone's own time zone.
  static func day(_ moment: Date) -> String {
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: moment)
    return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
  }
}
