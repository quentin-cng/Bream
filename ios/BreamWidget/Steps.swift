// The files of the app group, and Health, as a widget sees them.
import Foundation
import HealthKit

enum Shared {
  static let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.bream.app")?
    .appendingPathComponent("widget", isDirectory: true)

  static func read<T: Decodable>(_ type: T.Type, _ name: String) -> T? {
    folder.flatMap { try? Data(contentsOf: $0.appendingPathComponent(name)) }.flatMap { try? JSONDecoder().decode(type, from: $0) }
  }

  static func keep(_ seen: Seen) {
    guard let folder, let data = try? JSONEncoder().encode(seen) else { return }
    do { try data.write(to: folder.appendingPathComponent("read.json"), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
    catch { NSLog("Bream's widget could not keep what it read: %@", error.localizedDescription) }
  }
}

/// Passes on the first answer, and only that.
private final class First {
  private let lock = NSLock()
  private var give: ((Answer) -> Void)?

  init(_ give: @escaping (Answer) -> Void) { self.give = give }

  func callAsFunction(_ answer: Answer) {
    lock.lock()
    let give = give
    self.give = nil
    lock.unlock()
    give?(answer)
  }
}

private let health = HKHealthStore() // one that lives on: a query of a store that is gone may never answer

/// Today's steps, asked as the app asks them (modules/bream-health/ios, getDays), so that both give the same number. The leave to read
/// is the app's: a widget asks nobody. Health may leave a question unanswered; the phone gives a widget half a minute and then leaves it
/// empty, so after four seconds what the app told last has to do.
func askSteps(_ now: Date, _ give: @escaping (Answer) -> Void) {
  guard HKHealthStore.isHealthDataAvailable() else { return give(.nothing) }
  let done = First(give)
  DispatchQueue.global().asyncAfter(deadline: .now() + 4) { done(.locked) }
  var calendar = Calendar(identifier: .gregorian)
  calendar.timeZone = .current
  let start = calendar.startOfDay(for: now)
  let end = calendar.startOfDay(for: calendar.date(byAdding: .day, value: 1, to: start)!)
  let query = HKStatisticsCollectionQuery(quantityType: HKQuantityType(.stepCount), quantitySamplePredicate: HKQuery.predicateForSamples(withStart: start, end: end),
                                          options: .cumulativeSum, anchorDate: start, intervalComponents: DateComponents(day: 1))
  query.initialResultsHandler = { _, collection, error in
    guard let collection else {
      switch (error as? HKError)?.code {
      case .errorDatabaseInaccessible: done(.locked)
      case .errorNoData: done(.steps(0))
      default: done(.nothing)
      }
      return
    }
    var sum = 0.0
    collection.enumerateStatistics(from: start, to: end.addingTimeInterval(-1)) { statistics, _ in
      sum += statistics.sumQuantity()?.doubleValue(for: .count()) ?? 0
    }
    done(.steps(Int((sum + 1e-6).rounded(.down))))
  }
  health.execute(query)
}
