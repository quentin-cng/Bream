package com.bream.walk

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.ExerciseSegment
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant

/** What BreamWalkModule.swift is on the iPhone. What of a kept walk goes into Health Connect is settled in src/walk/workout.ts. */
class BreamWalkModule : Module() {
  private val say: () -> Unit = { sendEvent("onChange") }

  /** Another module may be listening by now: only its own ear is taken away. */
  private fun hush() { if (Walker.changed === say) Walker.changed = null }

  override fun definition() = ModuleDefinition {
    Name("BreamWalk")

    // onShow: the notification was touched while the app was there.
    Events("onChange", "onShow")

    OnCreate { appContext.reactContext?.let(Walker::wake) }

    OnStartObserving { Walker.changed = say }

    OnStopObserving { hush() }

    // When the app's code is loaded anew this is all the old module hears. The walk goes on; a word to a module that is gone ends the app.
    OnDestroy { hush() }

    Function("read") { Walker.read() }

    AsyncFunction("begin") { withPlace: Boolean, quiet: Boolean -> Walker.begin(withPlace, quiet) }.runOnQueue(Queues.MAIN)

    AsyncFunction("pause") { promise: Promise -> Walker.pause { promise.resolve(null) } }.runOnQueue(Queues.MAIN)

    AsyncFunction("resume") { -> Walker.resume() }.runOnQueue(Queues.MAIN)

    AsyncFunction("end") { promise: Promise ->
      Walker.end { walk -> if (walk != null) promise.resolve(walk) else promise.reject("ERR_WALK_NONE", "There is no walk to end.", null) }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("brisk") { -> Walker.brisk() }

    AsyncFunction("drop") { -> Walker.drop() }.runOnQueue(Queues.MAIN)

    // The same id again takes the place of what was there. segments: [from, to, type].
    AsyncFunction("write") Coroutine { id: String, title: String, start: Double, end: Double, segments: List<List<Double>> ->
      fun at(ms: Double) = Instant.ofEpochMilli(ms.toLong())
      HealthConnectClient.getOrCreate(requireNotNull(appContext.reactContext)).insertRecords(listOf(ExerciseSessionRecord(
        startTime = at(start), startZoneOffset = null, endTime = at(end), endZoneOffset = null,
        exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_WALKING, title = title,
        segments = segments.map { (from, to, type) -> ExerciseSegment(at(from), at(to), type.toInt()) },
        metadata = Metadata.activelyRecorded(Device(type = Device.TYPE_PHONE), id, 1),
      )))
      Unit
    }

    OnNewIntent { intent -> if (intent.getBooleanExtra(SHOW, false)) sendEvent("onShow") }

    OnActivityEntersForeground { Walker.front(true) }

    OnActivityEntersBackground { Walker.front(false) }
  }
}
