// The step sensor as the walker asks it. A build for developers has a false one too: the simulator counts no steps.
import CoreMotion
import Foundation

struct Counted {
  var steps: Int
  var metres: Double?
}

protocol StepSensor {
  var there: Bool { get } // it counts, and was not refused
  func live(from: Date, _ told: @escaping (Counted?) -> Void) // again and again, until `stop`
  func stop()
  func ask(from: Date, to: Date, _ told: @escaping (Counted?) -> Void) // nil: no answer
}

extension CMPedometer: StepSensor {
  var there: Bool { Self.isStepCountingAvailable() && ![.denied, .restricted].contains(Self.authorizationStatus()) }

  func live(from: Date, _ told: @escaping (Counted?) -> Void) {
    startUpdates(from: from) { data, _ in told(data.map(Counted.init)) }
  }

  func stop() { stopUpdates() }

  func ask(from: Date, to: Date, _ told: @escaping (Counted?) -> Void) {
    queryPedometerData(from: from, to: to) { data, _ in told(data.map(Counted.init)) }
  }
}

private extension Counted {
  init(_ data: CMPedometerData) { self.init(steps: data.numberOfSteps.intValue, metres: data.distance?.doubleValue) }
}

#if DEBUG
/// Stands in when the app starts with a file false-steps in its Application Support, three steps in two seconds while somebody walks: each
/// line « from to » (seconds since 1970) is a time of walking; without such a line somebody walks all the time.
final class FalseSensor: StepSensor {
  static let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("false-steps")
  private var beat: Timer?
  let there = true

  private func count(_ from: Date, _ to: Date) -> Counted {
    let written = (try? String(contentsOf: Self.file, encoding: .utf8)) ?? ""
    let times = written.split(separator: "\n").map { $0.split(separator: " ").compactMap { Double($0) } }.filter { $0.count == 2 }
    let walked = (times.isEmpty ? [[0, Double.greatestFiniteMagnitude]] : times).reduce(0.0) {
      $0 + max(0, min(to.timeIntervalSince1970, $1[1]) - max(from.timeIntervalSince1970, $1[0]))
    }
    let steps = Int(walked * 1.5)
    return Counted(steps: steps, metres: Double(steps) * 0.75)
  }

  func live(from: Date, _ told: @escaping (Counted?) -> Void) {
    stop()
    told(count(from, Date()))
    beat = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in if let self { told(self.count(from, Date())) } }
  }

  func stop() { beat?.invalidate() }

  func ask(from: Date, to: Date, _ told: @escaping (Counted?) -> Void) { told(count(from, to)) }
}
#endif

func stepSensor() -> StepSensor {
#if DEBUG
  if FileManager.default.fileExists(atPath: FalseSensor.file.path) { return FalseSensor() }
#endif
  return CMPedometer()
}
