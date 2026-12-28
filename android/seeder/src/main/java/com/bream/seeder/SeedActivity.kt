package com.bream.seeder

import android.app.Activity
import android.content.pm.PackageManager
import android.os.Bundle
import android.util.Log
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.FloorsClimbedRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateGroupByDurationRequest
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId

private const val WALK = 1000 // steps in one stretch that make it an exercise session
private val METRICS = setOf(
  StepsRecord.COUNT_TOTAL, DistanceRecord.DISTANCE_TOTAL, FloorsClimbedRecord.FLOORS_CLIMBED_TOTAL,
  ExerciseSessionRecord.EXERCISE_DURATION_TOTAL, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL,
)
private val KINDS = listOf(StepsRecord::class, DistanceRecord::class, FloorsClimbedRecord::class, ExerciseSessionRecord::class, ActiveCaloriesBurnedRecord::class)

// Asked for on Health Connect's own screen, which droid.mjs answers: only an app that was allowed there counts in a total. What was
// granted by `pm grant` is written and then left out.
private val NEEDED = arrayOf("STEPS", "DISTANCE", "FLOORS_CLIMBED", "EXERCISE", "ACTIVE_CALORIES_BURNED")
  .flatMap { listOf("android.permission.health.READ_$it", "android.permission.health.WRITE_$it") }
  .plus("android.permission.health.READ_HEALTH_DATA_HISTORY")
  .toTypedArray()

/**
 * droid.mjs lays files/order.json here, { id, samples: [[start s, end s, steps, metres, flights, kcal]] }, and starts this. What was
 * written before is deleted, the samples are written, and what Health Connect then holds goes to files/answer.json.
 */
class SeedActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (NEEDED.any { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }) requestPermissions(NEEDED, 1) else start()
  }

  // Refused: droid.mjs sees that no answer comes.
  override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
    if (results.isNotEmpty() && results.all { it == PackageManager.PERMISSION_GRANTED }) start() else finish()
  }

  private fun start() {
    val order = File(filesDir, "order.json")
    if (!order.exists()) return finish()
    CoroutineScope(Dispatchers.IO).launch {
      val asked = JSONObject(order.readText())
      order.delete()
      val answer = try {
        fill(HealthConnectClient.getOrCreate(this@SeedActivity), asked.getJSONArray("samples"))
      } catch (error: Exception) {
        Log.e("BreamSeeder", "could not fill", error)
        JSONObject().put("error", error.toString())
      }
      File(filesDir, "answer.json").writeText(answer.put("id", asked.getString("id")).toString())
      finish()
    }
  }

  private suspend fun fill(health: HealthConnectClient, samples: JSONArray): JSONObject {
    val zone = ZoneId.systemDefault()
    val ever = TimeRangeFilter.between(Instant.EPOCH, Instant.now())
    for (kind in KINDS) health.deleteRecords(kind, ever) // only what this app wrote can be deleted

    val records = mutableListOf<Record>()
    var first = LocalDate.now()
    for (i in 0 until samples.length()) {
      val row = samples.getJSONArray(i)
      val start = Instant.ofEpochMilli((row.getDouble(0) * 1000).toLong())
      val end = Instant.ofEpochMilli((row.getDouble(1) * 1000).toLong())
      val from = zone.rules.getOffset(start)
      val to = zone.rules.getOffset(end)
      val meta = Metadata.manualEntry()
      first = minOf(first, start.atZone(zone).toLocalDate())
      records.add(StepsRecord(start, from, end, to, row.getLong(2), meta))
      records.add(DistanceRecord(start, from, end, to, Length.meters(row.getDouble(3)), meta))
      if (row.getDouble(4) > 0) records.add(FloorsClimbedRecord(start, from, end, to, row.getDouble(4), meta))
      if (row.getDouble(5) > 0) records.add(ActiveCaloriesBurnedRecord(start, from, end, to, Energy.kilocalories(row.getDouble(5)), meta))
      if (row.getLong(2) >= WALK) records.add(ExerciseSessionRecord(start, from, end, to, meta, ExerciseSessionRecord.EXERCISE_TYPE_WALKING))
    }
    records.chunked(1000).forEach { health.insertRecords(it) }

    val since = first.atStartOfDay()
    val all = read(health, since, emptySet())
    return JSONObject()
      .put("saved", records.size)
      .put("own", read(health, since, setOf(DataOrigin(packageName))))
      .put("all", all)
  }

  private suspend fun read(health: HealthConnectClient, since: LocalDateTime, origins: Set<DataOrigin>): JSONObject {
    val days = JSONArray()
    val hours = JSONArray()
    val others = mutableSetOf<String>()
    val now = LocalDateTime.now()
    for (group in health.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(METRICS, TimeRangeFilter.between(since, now), Period.ofDays(1), origins))) {
      val total = group.result
      others.addAll(total.dataOrigins.map { it.packageName }.filter { it != packageName })
      days.put(JSONObject()
        .put("day", group.startTime.toLocalDate().toString())
        .put("steps", total[StepsRecord.COUNT_TOTAL] ?: 0)
        .put("metres", total[DistanceRecord.DISTANCE_TOTAL]?.inMeters ?: 0.0)
        .put("flights", total[FloorsClimbedRecord.FLOORS_CLIMBED_TOTAL] ?: 0.0)
        .put("kcal", total[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories ?: 0.0)
        .put("minutes", (total[ExerciseSessionRecord.EXERCISE_DURATION_TOTAL] ?: Duration.ZERO).seconds / 60.0))
    }
    val week = LocalDate.now().minusDays(7).atStartOfDay()
    for (group in health.aggregateGroupByDuration(AggregateGroupByDurationRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(week, now), Duration.ofHours(1), origins))) {
      val steps = group.result[StepsRecord.COUNT_TOTAL] ?: continue
      val hour = LocalDateTime.ofInstant(group.startTime, ZoneId.systemDefault()).toString().substring(0, 13)
      hours.put(JSONObject().put("hour", "$hour:00").put("steps", steps))
    }
    return JSONObject().put("days", days).put("hours", hours).put("others", JSONArray(others.toList()))
  }
}
