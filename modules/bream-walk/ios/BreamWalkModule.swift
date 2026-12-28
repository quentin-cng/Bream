import ExpoModulesCore
import HealthKit

struct Noted: Record {
  @Field var id: String = ""
  @Field var start: Double = 0 // milliseconds since 1970, as JavaScript counts
  @Field var end: Double = 0
  @Field var metres: Double = 0
  @Field var pauses: [[Double]] = [] // as `end` gave them: [from, to]
}

struct Shown: Record {
  @Field var name: String?
  @Field var target: Int?
  @Field var picture: String?
  @Field var gentle: Bool = false
  @Field var words: [String: String] = [:]
}

public final class BreamWalkModule: Module {
  private let health = HKHealthStore()

  public func definition() -> ModuleDefinition {
    Name("BreamWalk")

    Events("onChange")

    OnCreate {
      DispatchQueue.main.async { Walker.shared.restore() }
    }

    OnStartObserving { [weak self] in
      DispatchQueue.main.async { Walker.shared.changed = { self?.sendEvent("onChange") } }
    }

    OnStopObserving {
      DispatchQueue.main.async { Walker.shared.changed = nil }
    }

    Function("read") { () -> [String: Any] in Walker.shared.read() }

    AsyncFunction("begin") { (withPlace: Bool) in Walker.shared.begin(withPlace) }.runOnQueue(.main)

    // What the walk that goes is for, told once: the card on the lock screen begins with it.
    AsyncFunction("show") { (what: Shown) in Walker.shared.show(what) }.runOnQueue(.main)

    AsyncFunction("pause") { () in Walker.shared.pause() }.runOnQueue(.main)

    AsyncFunction("resume") { () in Walker.shared.resume() }.runOnQueue(.main)

    AsyncFunction("end") { (promise: Promise) in
      Walker.shared.end { walk in
        if let walk { promise.resolve(walk) } else { promise.reject("ERR_WALK_NONE", "There is no walk to end.") }
      }
    }.runOnQueue(.main)

    AsyncFunction("brisk") { (promise: Promise) in
      Walker.shared.brisk { promise.resolve($0) }
    }.runOnQueue(.main)

    AsyncFunction("drop") { () in Walker.shared.drop() }.runOnQueue(.main)

    // One workout « marche » into Health; true when it is there. It carries its distance in itself (the older initialiser, as
    // HKWorkoutBuilder takes a distance only from samples): no step and no distance sample of ours, so nothing is counted twice.
    AsyncFunction("save") { (walk: Noted, promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable() else { return promise.resolve(false) }
      let type = HKObjectType.workoutType()
      // Apple's sheet the first time; later it answers at once.
      self.health.requestAuthorization(toShare: [type], read: []) { _, _ in
        guard self.health.authorizationStatus(for: type) == .sharingAuthorized else { return promise.resolve(false) }
        let moment = { (seconds: Double) in Date(timeIntervalSince1970: seconds) }
        // The walk brings its pauses with it: the walker has forgotten it by now.
        let events = walk.pauses.filter { $0.count == 2 }.flatMap { pause in
          [HKWorkoutEvent(type: .pause, dateInterval: DateInterval(start: moment(pause[0] / 1000), duration: 0), metadata: nil),
           HKWorkoutEvent(type: .resume, dateInterval: DateInterval(start: moment(pause[1] / 1000), duration: 0), metadata: nil)]
        }
        let workout = HKWorkout(
          activityType: .walking, start: moment(walk.start / 1000), end: moment(walk.end / 1000), workoutEvents: events,
          totalEnergyBurned: nil, totalDistance: walk.metres > 0 ? HKQuantity(unit: .meter(), doubleValue: walk.metres) : nil,
          device: .local(), metadata: [HKMetadataKeySyncIdentifier: "bream-walk-\(walk.id)", HKMetadataKeySyncVersion: 1])
        self.health.save(workout) { saved, _ in promise.resolve(saved) }
      }
    }.runOnQueue(.main)
  }
}
