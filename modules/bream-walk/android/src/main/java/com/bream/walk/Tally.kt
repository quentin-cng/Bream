// What a walk is made of, as it is written down, and its rules: modules/bream-walk/ios/Tally.swift and what Android adds to it. No
// Android here, so that tests/walk-android.test.cjs can try it on a Mac. All lengths of time are seconds.
package com.bream.walk

import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/** One moment by both clocks. `wall` can be set by anyone; `up` runs from the start of the phone; `boot` counts those starts. */
data class Moment(val wall: Double, val up: Double, val boot: Int) {
  /** From this one to another: by the clock no one can set, unless the phone was restarted in between. Below 0: `later` is earlier. */
  fun to(later: Moment) = if (later.boot == boot) later.up - up else later.wall - wall

  fun list() = listOf(wall, up, boot)

  companion object {
    fun of(kept: Any?) = (kept as List<*>).map { (it as Number).toDouble() }.let { Moment(it[0], it[1], it[2].toInt()) }
  }
}

const val STILL = 20 * 60.0 // without one step, or within NEAR metres, for so long: the walk was forgotten
const val LOST = 3 * 3600.0 // with neither to go by: after so long away it is not believed to have gone on
const val NEAR = 50.0 // metres
private const val SOME = 100 // so many steps after a long silence were walked during it: the sensor only told late
private const val BRISK = 100 // steps a minute, as src/rules/brisk.ts
private const val STRIDE = 0.7 // metres a step, where there is no way

private data class Fix(val latitude: Double, val longitude: Double, val at: Moment) {
  fun metres(other: Fix): Double {
    val rad = Math.PI / 180
    val north = sin((other.latitude - latitude) * rad / 2)
    val east = sin((other.longitude - longitude) * rad / 2)
    val h = north * north + cos(latitude * rad) * cos(other.latitude * rad) * east * east
    return 2 * 6_371_000 * asin(min(1.0, sqrt(h)))
  }

  fun list() = listOf(latitude, longitude, at.wall, at.up, at.boot)

  companion object {
    fun of(kept: Any?) = (kept as List<*>?)?.map { (it as Number).toDouble() }?.let { Fix(it[0], it[1], Moment(it[2], it[3], it[4].toInt())) }
  }
}

class Tally private constructor(val start: Double, private var mark: Moment, val place: Boolean, val quiet: Boolean) {
  private var span = 0.0 // from the start to `mark`: the end is start + span, so it is never before the start, whatever the clock does
  private var moving = 0.0 // seconds walked, counted up to `mark`
  private var since = 0.0 // `moving` when this stretch began
  private var begun = mark // of this stretch
  var paused = false
    private set
  /** When it paused by itself, because nobody walked any more; null: nobody had to. */
  var rested: Double? = null
    private set
  /** The pauses that were ended, [from, to]: the walk that rests at its end ends there, and has none. */
  val pauses = mutableListOf<List<Double>>()
  /** null while no step sensor has said anything: that is not 0. */
  var steps: Int? = null
    private set
  private var counter: Long? = null // what the sensor said last in this stretch: its count runs from the start of the phone
  private var counterBoot = 0
  private var stirred = mark // the last step, or the start of the stretch
  private var stirredSecond = 0.0 // of walking
  private val minutes = mutableListOf<Double>() // the steps of each minute of walking
  private var along = 0.0 // metres along the way
  val route = mutableListOf<List<Double>>() // latitude, longitude, second of walking
  private var last: Fix? = null // where the way was last
  private var anchor: Fix? = null // where one was, and since when one has not been NEAR metres from it

  constructor(now: Moment, place: Boolean, quiet: Boolean = false) : this(now.wall, now, place, quiet)

  /** Walking time, from the clocks and not from a timer. */
  fun seconds(now: Moment) = if (paused) moving else moving + max(0.0, mark.to(now))

  val end: Double get() = start + span // of a walk that rests
  val metres: Double get() = if (along > 0) along else (steps ?: 0) * STRIDE
  /** The metres are only reckoned from the steps. */
  val about: Boolean get() = along <= 0 && (steps ?: 0) > 0

  /** Called each time it is written down: what was walked until now stays. A walk that rests ends where it was paused. */
  fun bank(now: Moment) {
    if (paused) return
    val gone = max(0.0, mark.to(now))
    span += gone
    moving += gone
    mark = now
  }

  /** « Pause ». */
  fun pause(now: Moment) {
    if (paused) return
    bank(now) // first: a clock set back over a restart must not take away what was walked
    halt(now)
  }

  /** A walk that was forgotten ends at its last sign of walking, which lies behind. */
  private fun forget(at: Moment) {
    halt(at)
    rested = end
  }

  private fun halt(at: Moment) {
    val gone = mark.to(at)
    moving = max(since, moving + gone)
    span = max(moving, span + gone)
    mark = at
    paused = true
    counter = null // what is walked while it rests is not counted
    last = null
  }

  fun resume(now: Moment) {
    if (!paused) return
    val from = end
    span += max(0.0, mark.to(now)) // the pause lies between start and end
    pauses.add(listOf(from, end))
    rested = null
    mark = now
    paused = false
    since = moving
    begun = now
    stirred = now
    stirredSecond = moving
    anchor = null
  }

  /** The sensor's count, as it stood at `at`. True when the walk is another for it. */
  fun stepped(count: Long, at: Moment): Boolean {
    if (paused) return false
    val from = counter
    val more = if (from != null && at.boot == counterBoot && count >= from) count - from else count // a restart began it anew
    counter = count
    counterBoot = at.boot
    if (steps == null) steps = 0
    if (from == null || more <= 0) return from == null // the first word of a stretch is what is counted from
    if (more < SOME && stirred.to(at) >= STILL) { forget(stirred); return true } // one stood, long: these few are no part of it
    val second = max(stirredSecond, max(since, moving + mark.to(at)))
    spread(more.toDouble(), stirredSecond, second)
    steps = (steps ?: 0) + more.toInt()
    stirred = at
    stirredSecond = second
    return true
  }

  // Over the minutes between two words of the sensor alike: a stretch that nobody watched is judged by its average, as watched() does.
  private fun spread(walked: Double, from: Double, to: Double) {
    while (minutes.size <= floor(to / 60).toInt()) minutes.add(0.0)
    if (to - from < 1) { minutes[floor(to / 60).toInt()] += walked; return }
    for (minute in floor(from / 60).toInt()..floor(to / 60).toInt()) {
      minutes[minute] += walked * max(0.0, min(to, (minute + 1) * 60.0) - max(from, minute * 60.0)) / (to - from)
    }
  }

  /** Whole minutes of walking with 100 steps or more; null: nobody counted them. */
  fun brisk(now: Moment): Int? = if (steps == null) null else (0 until floor(seconds(now) / 60).toInt()).count { (minutes.getOrNull(it) ?: 0.0).roundToInt() >= BRISK }

  /**
   * One place the phone says it is. True when the way goes on to it. Thrown away for the way, as on the iPhone: worse than 30 m, from
   * before this stretch, standing still (slower or shorter than the noise of such a place), or faster than anyone walks or runs.
   */
  fun take(latitude: Double, longitude: Double, accuracy: Double, speed: Double, at: Moment): Boolean {
    if (paused || accuracy < 0 || accuracy > 30 || begun.to(at) < 0) return false
    val here = Fix(latitude, longitude, at)
    if (anchor.let { it == null || it.metres(here) > NEAR }) anchor = here
    if (!place) return false
    last?.let {
      if (speed >= 0 && speed < 0.4) return false
      val gone = it.metres(here)
      val took = it.at.to(at)
      if (took <= 0 || gone < max(5.0, accuracy / 2) || gone / took > 8) return false
      along += gone
    }
    last = here
    route.add(listOf(latitude, longitude, (max(since, moving + mark.to(at)) * 10).roundToInt() / 10.0))
    return true
  }

  /** Whether there is a reason to look if it was forgotten. */
  fun overdue(now: Moment) = !paused && (stirred.to(now) >= STILL || (anchor?.at?.to(now) ?: 0.0) >= STILL)

  /**
   * A walk that was forgotten pauses itself, at the last moment there was a sign of walking: with a step sensor its last step; with
   * the place only, when one came to where one has stayed; with neither, only when it is taken up again after hours, at the last
   * moment that was written down. `counting`: the sensor is there to be heard.
   */
  fun rest(now: Moment, counting: Boolean, takenUp: Boolean): Boolean {
    if (paused) return false
    val stayed = anchor?.at
    val at = if (counting && steps != null) stirred.takeIf { it.to(now) >= STILL }
      else if (place && stayed != null) stayed.takeIf { it.to(now) >= STILL }
      else mark.takeIf { takenUp && it.to(now) > LOST }
    if (at == null) return false
    forget(at)
    return true
  }

  fun kept(): Map<String, Any?> = mapOf(
    "start" to start, "mark" to mark.list(), "place" to place, "quiet" to quiet, "span" to span, "moving" to moving, "since" to since,
    "begun" to begun.list(), "paused" to paused, "rested" to rested, "pauses" to pauses.toList(), "steps" to steps, "counter" to counter, "counterBoot" to counterBoot,
    "stirred" to stirred.list(), "stirredSecond" to stirredSecond, "minutes" to minutes.toList(), "along" to along,
    "route" to route.toList(), "last" to last?.list(), "anchor" to anchor?.list())

  companion object {
    fun of(kept: Map<String, Any?>): Tally {
      fun number(name: String) = (kept[name] as Number).toDouble()
      val tally = Tally(number("start"), Moment.of(kept["mark"]), kept["place"] as Boolean, kept["quiet"] == true)
      tally.span = number("span")
      tally.moving = number("moving")
      tally.since = number("since")
      tally.begun = Moment.of(kept["begun"])
      tally.paused = kept["paused"] as Boolean
      tally.rested = (kept["rested"] as Number?)?.toDouble() // a walk written down before has neither
      tally.pauses.addAll((kept["pauses"] as List<*>?).orEmpty().map { pause -> (pause as List<*>).map { (it as Number).toDouble() } })
      tally.steps = (kept["steps"] as Number?)?.toInt()
      tally.counter = (kept["counter"] as Number?)?.toLong()
      tally.counterBoot = number("counterBoot").toInt()
      tally.stirred = Moment.of(kept["stirred"])
      tally.stirredSecond = number("stirredSecond")
      tally.minutes.addAll((kept["minutes"] as List<*>).map { (it as Number).toDouble() })
      tally.along = number("along")
      tally.route.addAll((kept["route"] as List<*>).map { point -> (point as List<*>).map { (it as Number).toDouble() } })
      tally.last = Fix.of(kept["last"])
      tally.anchor = Fix.of(kept["anchor"])
      return tally
    }
  }
}
