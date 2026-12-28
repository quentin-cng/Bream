// The card of a walk on the lock screen and in the Dynamic Island. This file is the same in modules/bream-walk/ios and in ios/BreamWidget:
// the app starts the card, the widget draws it (tests/widget.test.cjs compares the two).
import ActivityKit
import Foundation

struct BreamWalkAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var since: Date // the time counts from here: the start, moved on by the pauses
    var stopped: Double? // the seconds walked, while it stands still
    var steps: Int? // nil: no step sensor has told any
    var metres: Double
    var told: Date // when these steps are from
    var live: Bool // the place is followed, so the app stays awake and goes on telling
  }

  var walk: Double // its start, seconds since 1970
  var name: String? // of the drawing that is painted
  var target: Int? // steps
  var gentle: Bool // no numbers of steps or of the way
  var words: [String: String]
}
