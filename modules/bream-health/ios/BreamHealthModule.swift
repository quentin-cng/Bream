import ExpoModulesCore
import HealthKit

public final class BreamHealthModule: Module {
  private let healthStore = HKHealthStore()
  private let stepType = HKQuantityType(.stepCount)
  private let weightType = HKQuantityType(.bodyMass)
  // What a day is made of, under the names JavaScript knows. Steps first: only their failure is told (see getDays).
  private let kinds: [(name: String, type: HKQuantityType, unit: HKUnit)] = [
    ("steps", HKQuantityType(.stepCount), .count()),
    ("metres", HKQuantityType(.distanceWalkingRunning), .meter()),
    ("floors", HKQuantityType(.flightsClimbed), .count()),
    ("minutes", HKQuantityType(.appleExerciseTime), .minute()),
    ("kcal", HKQuantityType(.activeEnergyBurned), .kilocalorie()),
  ]
  private var listening = false // JavaScript waits for onChange; this and the observer are touched on the main queue only
  private var observer: HKObserverQuery?

  public func definition() -> ModuleDefinition {
    Name("BreamHealth")

    Events("onChange")

    OnStartObserving {
      DispatchQueue.main.async {
        self.listening = true
        self.observe()
      }
    }

    OnStopObserving {
      DispatchQueue.main.async {
        self.listening = false
        self.observe()
      }
    }

    OnDestroy {
      DispatchQueue.main.async {
        self.listening = false
        self.observe()
      }
    }

    AsyncFunction("isAvailable") { () -> Bool in
      HKHealthStore.isHealthDataAvailable()
    }

    // This is authorization REQUEST status, never read-permission status.
    // HealthKit deliberately does not disclose whether read access was denied.
    // About steps alone: another kind in this question would make a linked phone look as if it had never been asked.
    AsyncFunction("getAuthorizationStatus") { (promise: Promise) in
      self.requestStatus([self.stepType], promise)
    }

    // The same about all that is read: a phone linked when Bream read steps only was never asked for the others.
    AsyncFunction("getKindsStatus") { (promise: Promise) in
      self.requestStatus(Set(self.kinds.map(\.type)), promise)
    }

    AsyncFunction("requestAuthorization") { (promise: Promise) in
      guard self.available(promise) else { return }

      // Reading only: no write permissions and no background delivery.
      self.healthStore.requestAuthorization(toShare: [], read: Set(self.kinds.map(\.type))) { completed, error in
        if let error {
          promise.reject(error)
          return
        }
        guard completed else {
          promise.reject("ERR_HEALTH_AUTHORIZATION", "The Apple Health authorization request did not complete.")
          return
        }
        DispatchQueue.main.async { self.observe() }
        // Successful completion does not mean the user allowed reading anything.
        promise.resolve()
      }
    }.runOnQueue(.main)

    // Body weight has a question of its own, put when its page is opened and never with the others.
    AsyncFunction("requestWeightAuthorization") { (promise: Promise) in
      guard self.available(promise) else { return }
      self.healthStore.requestAuthorization(toShare: [self.weightType], read: [self.weightType]) { completed, error in
        if let error {
          promise.reject(error)
          return
        }
        guard completed else {
          promise.reject("ERR_HEALTH_AUTHORIZATION", "The Apple Health authorization request did not complete.")
          return
        }
        promise.resolve()
      }
    }.runOnQueue(.main)

    // Every weighing of the last two years, the oldest first: { at (milliseconds since 1970), kg }.
    AsyncFunction("getWeights") { (promise: Promise) in
      guard self.available(promise) else { return }
      let from = Calendar(identifier: .gregorian).date(byAdding: .year, value: -2, to: Date())!
      let query = HKSampleQuery(sampleType: self.weightType, predicate: HKQuery.predicateForSamples(withStart: from, end: nil),
                                limit: HKObjectQueryNoLimit,
                                sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { _, samples, error in
        if let error, !Self.isNothing(error) {
          self.reject(promise, error)
          return
        }
        promise.resolve((samples as? [HKQuantitySample] ?? []).map { sample -> [String: Double] in
          ["at": (sample.startDate.timeIntervalSince1970 * 1000).rounded(), "kg": sample.quantity.doubleValue(for: .gramUnit(with: .kilo))]
        })
      }
      self.healthStore.execute(query)
    }

    // One weighing of now. False when writing was refused.
    AsyncFunction("saveWeight") { (kg: Double, promise: Promise) in
      guard self.available(promise) else { return }
      let now = Date()
      let sample = HKQuantitySample(type: self.weightType, quantity: HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: kg), start: now, end: now)
      self.healthStore.save(sample) { saved, error in
        switch (error as? HKError)?.code {
        case .errorAuthorizationDenied, .errorAuthorizationNotDetermined: promise.resolve(false)
        default:
          if let error { self.reject(promise, error) } else { promise.resolve(saved) }
        }
      }
    }

    // Takes back a weighing that Bream wrote, of the moment getWeights told (milliseconds since 1970; the sample itself is finer, hence
    // the hair on both sides). True when it is gone; false when there is none of ours, or Health refuses.
    AsyncFunction("removeWeight") { (at: Double, promise: Promise) in
      guard self.available(promise) else { return }
      let moment = Date(timeIntervalSince1970: at / 1000)
      let ours = NSCompoundPredicate(andPredicateWithSubpredicates: [
        HKQuery.predicateForSamples(withStart: moment.addingTimeInterval(-0.001), end: moment.addingTimeInterval(0.001), options: .strictStartDate),
        HKQuery.predicateForObjects(from: .default()),
      ])
      self.healthStore.deleteObjects(of: self.weightType, predicate: ours) { done, count, _ in
        promise.resolve(done && count > 0)
      }
    }

    // Every step from a moment on (milliseconds since 1970), also of days on which the app stayed closed. A fixed moment, not days: a
    // journey through time zones would count steps twice, and a step that a watch hands in late would be lost.
    AsyncFunction("getStepsSince") { (moment: Double, promise: Promise) in
      guard self.available(promise) else { return }
      self.countSteps(from: Date(timeIntervalSince1970: moment / 1000), to: Date(), promise) { steps in ["steps": steps as Any? ?? NSNull()] }
    }

    // { date, steps, metres, floors, minutes, kcal } for every day from the one to the other, both included. A value is null when there is
    // no sample. The five kinds are asked side by side.
    AsyncFunction("getDays") { (from: String, to: String, promise: Promise) in
      guard self.available(promise) else { return }
      let days = LocalDays()
      guard let first = days.start(from), let last = days.start(to), first <= last else {
        promise.reject("ERR_HEALTH_DATE", "getDays needs two days written YYYY-MM-DD, the first not after the second.")
        return
      }
      let end = days.after(last)
      let group = DispatchGroup()
      let turn = DispatchQueue(label: "bream.health.days")
      var found = [Result<[(Date, Double)], Error>](repeating: .success([]), count: self.kinds.count)
      for (index, kind) in self.kinds.enumerated() {
        group.enter()
        self.sums(kind.type, kind.unit, from: first, to: end, every: DateComponents(day: 1)) { result in
          turn.async {
            found[index] = result
            group.leave()
          }
        }
      }
      group.notify(queue: turn) {
        var values: [String: [String: Int]] = [:]
        for (index, kind) in self.kinds.enumerated() {
          switch found[index] {
          case .success(let sums):
            for (date, value) in sums { values[days.name(date), default: [:]][kind.name] = Self.whole(value) }
          case .failure(let error):
            // The phone was locked: what did come is not all there is. Otherwise only steps are worth failing for.
            if index == 0 || Self.isLocked(error) {
              self.reject(promise, error)
              return
            }
          }
        }
        var answer: [[String: Any]] = []
        var date = first
        while date < end {
          let name = days.name(date)
          var day: [String: Any] = ["date": name]
          for kind in self.kinds { day[kind.name] = values[name]?[kind.name] as Any? ?? NSNull() }
          answer.append(day)
          date = days.after(date)
        }
        promise.resolve(answer)
      }
    }

    // The steps of each of the 24 hours of a day, or null. The hour that comes twice in October is one, the one that March leaves out is null.
    AsyncFunction("getHours") { (day: String, promise: Promise) in
      guard self.available(promise) else { return }
      let days = LocalDays()
      guard let start = days.start(day) else {
        promise.reject("ERR_HEALTH_DATE", "getHours needs a day written YYYY-MM-DD.")
        return
      }
      self.sums(self.stepType, .count(), from: start, to: days.after(start), every: DateComponents(hour: 1)) { result in
        switch result {
        case .success(let sums):
          var hours = [Double?](repeating: nil, count: 24)
          for (date, value) in sums {
            let hour = days.calendar.component(.hour, from: date)
            hours[hour] = (hours[hour] ?? 0) + value
          }
          promise.resolve(hours.map { $0.map(Self.whole) as Any? ?? NSNull() })
        case .failure(let error):
          self.reject(promise, error)
        }
      }
    }

    // The day of the earliest step sample that may be read, or null.
    AsyncFunction("getFirstDay") { (promise: Promise) in
      guard self.available(promise) else { return }
      let permitted = self.healthStore.earliestPermittedSampleDate()
      let query = HKSampleQuery(sampleType: self.stepType, predicate: HKQuery.predicateForSamples(withStart: permitted, end: nil), limit: 1,
                                sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { _, samples, error in
        if let sample = samples?.first {
          promise.resolve(LocalDays().name(max(sample.startDate, permitted)))
        } else if let error, !Self.isNothing(error) {
          self.reject(promise, error)
        } else {
          promise.resolve(nil)
        }
      }
      self.healthStore.execute(query)
    }
  }

  private func requestStatus(_ types: Set<HKObjectType>, _ promise: Promise) {
    guard HKHealthStore.isHealthDataAvailable() else {
      promise.resolve("unavailable")
      return
    }
    healthStore.getRequestStatusForAuthorization(toShare: [], read: types) { status, error in
      if let error {
        promise.reject(error)
        return
      }
      switch status {
      case .shouldRequest:
        promise.resolve("should-request")
      case .unnecessary:
        promise.resolve("unnecessary")
      case .unknown:
        promise.resolve("unknown")
      @unknown default:
        promise.resolve("unknown")
      }
    }
  }

  /// False, and the promise rejected, on a device without Health.
  private func available(_ promise: Promise) -> Bool {
    if HKHealthStore.isHealthDataAvailable() { return true }
    promise.reject("ERR_HEALTH_UNAVAILABLE", "Apple Health is unavailable on this device.")
    return false
  }

  /// Runs an observer of steps while JavaScript listens, and none otherwise. One that was made before Health was ever asked ends at once
  /// and for good, so this runs again after the question.
  private func observe() {
    if let observer { healthStore.stop(observer) }
    observer = nil
    guard listening, HKHealthStore.isHealthDataAvailable() else { return }
    let query = HKObserverQuery(sampleType: stepType, predicate: nil) { [weak self] _, completion, error in
      if error == nil { self?.sendEvent("onChange") }
      completion()
    }
    observer = query
    healthStore.execute(query)
  }

  /// No sample at all, or a kind that was never asked for: there is nothing to see, which is no failure.
  private static func isNothing(_ error: Error) -> Bool {
    switch (error as? HKError)?.code {
    case .errorNoData, .errorAuthorizationNotDetermined, .errorAuthorizationDenied: return true
    default: return false
    }
  }

  private static func isLocked(_ error: Error) -> Bool { (error as? HKError)?.code == .errorDatabaseInaccessible }

  private func reject(_ promise: Promise, _ error: Error) {
    if Self.isLocked(error) {
      promise.reject("ERR_HEALTH_LOCKED", "Apple Health cannot be read while the iPhone is locked.")
    } else {
      promise.reject(error)
    }
  }

  /// Rounded down. A sum of parts of samples can end a hair under the whole number that it is.
  private static func whole(_ value: Double) -> Int { Int((value + 1e-6).rounded(.down)) }

  /// The sum of one kind in every stretch of `interval` from `start` (a local midnight) to `end`, each with the moment its stretch begins;
  /// stretches without a sample are left out. Health does the adding, so that a watch and a phone do not count the same walk twice. A day
  /// is a day of the calendar: it can have 23 or 25 hours.
  private func sums(_ type: HKQuantityType, _ unit: HKUnit, from start: Date, to end: Date, every interval: DateComponents,
                    done: @escaping (Result<[(Date, Double)], Error>) -> Void) {
    let query = HKStatisticsCollectionQuery(quantityType: type, quantitySamplePredicate: HKQuery.predicateForSamples(withStart: start, end: end),
                                            options: .cumulativeSum, anchorDate: start, intervalComponents: interval)
    query.initialResultsHandler = { _, collection, error in
      guard let collection else {
        if let error, !Self.isNothing(error) { done(.failure(error)) } else { done(.success([])) }
        return
      }
      var found: [(Date, Double)] = []
      // The interval that holds `to` is given too: hence a second less.
      collection.enumerateStatistics(from: start, to: end.addingTimeInterval(-1)) { statistics, _ in
        if let sum = statistics.sumQuantity() { found.append((statistics.startDate, sum.doubleValue(for: unit))) }
      }
      done(.success(found))
    }
    healthStore.execute(query)
  }

  /// Resolves with `answer` of the steps taken in that time, or of nil when none can be seen: that may mean no data or no permission to
  /// read, and Apple does not say which.
  private func countSteps(from start: Date, to end: Date, _ promise: Promise, answer: @escaping (Int?) -> [String: Any]) {
    let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
    // HealthKit merges overlapping prioritized sources; summing raw iPhone
    // and Apple Watch samples ourselves would double-count steps.
    let query = HKStatisticsQuery(quantityType: stepType, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, statistics, error in
      guard let quantity = statistics?.sumQuantity() else {
        // A query over a time without a single sample ends with "no data": that is no failure.
        if let error, (error as? HKError)?.code != .errorNoData { self.reject(promise, error) } else { promise.resolve(answer(nil)) }
        return
      }
      let total = quantity.doubleValue(for: .count())
      guard total.isFinite, total >= 0, total <= 9_007_199_254_740_991 else {
        promise.reject("ERR_HEALTH_INVALID_STEPS", "Apple Health returned an invalid step total.")
        return
      }
      promise.resolve(answer(Int(total.rounded(.down))))
    }
    healthStore.execute(query)
  }
}

/// Days of the Gregorian calendar in the phone's own time zone, written YYYY-MM-DD as JavaScript does.
private struct LocalDays {
  let calendar: Calendar
  private let formatter = DateFormatter()

  init() {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone.current
    self.calendar = calendar
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.calendar = calendar
    formatter.timeZone = calendar.timeZone
    formatter.dateFormat = "yyyy-MM-dd"
  }

  func name(_ date: Date) -> String { formatter.string(from: date) }

  /// The first moment of a day, or nil when the words are no day. Found from its noon: in some countries the clocks skip a midnight.
  func start(_ name: String) -> Date? {
    let parts = name.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3, let noon = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12)),
          self.name(noon) == name else { return nil }
    return calendar.startOfDay(for: noon)
  }

  /// The first moment of the next day, by the calendar and not 24 hours later.
  func after(_ date: Date) -> Date { calendar.startOfDay(for: calendar.date(byAdding: .day, value: 1, to: date)!) }
}
