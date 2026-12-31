package com.bream.walk

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener2
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.text.format.DateUtils
import android.util.Log
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.floor
import kotlin.math.roundToLong

internal const val SHOW = "bream.walk" // on the intent of a touched notification
internal const val PAUSE = "com.bream.walk.PAUSE"
internal const val RESUME = "com.bream.walk.RESUME"
internal const val NOTE = 1

private const val CHANNEL = "walk"
private const val BEAT = 10_000L
private const val NEWS = 3_000L // with the app in front its notification, which nobody looks at then, hears of steps no more often
private const val BATCH = 60_000_000 // microseconds: with the screen off the sensor may keep its words this long

/**
 * The walk that is going: the step sensor, the place, the notification, and the file that brings it back when the phone has ended the
 * app or was restarted. One for the whole process: the app, the service and the receivers speak to it.
 */
@SuppressLint("StaticFieldLeak") // it holds the context of the application alone
internal object Walker : SensorEventListener2, LocationListener {
  private lateinit var context: Context
  private var tally: Tally? = null
  private var listening = false
  private var front = false // the app is on the screen
  private var waking = false // a walk taken up again is not judged before the sensor has spoken
  private var written = 0L
  private var posted = 0L
  private var behind = false // the notification has fewer steps than were walked
  private val after = mutableListOf<() -> Unit>() // what waits for the sensor's last word
  private val main = Handler(Looper.getMainLooper())
  var standing = false // the service is in front, with its notification
  @Volatile var changed: (() -> Unit)? = null

  private val folder get() = File(context.filesDir, "private") // no backup takes it (android/app/src/main/res/xml)
  private val file get() = File(folder, "going.json")
  private val prefs get() = context.getSharedPreferences("bream-walk", Context.MODE_PRIVATE)
  private val sensors get() = context.getSystemService(SensorManager::class.java)
  private val places get() = context.getSystemService(LocationManager::class.java)

  val going @Synchronized get() = tally != null

  /** Once in a process: a walk that was going goes on. */
  @Synchronized
  fun wake(from: Context) {
    if (::context.isInitialized) return
    context = from.applicationContext
    tally = load()
    if (tally?.paused == false) {
      waking = true
      main.post {
        carryOn()
        // The sensor says where its count stands as soon as it is listened to.
        main.postDelayed({ settle { waking = false; forgotten(takenUp = true) } }, 3000)
      }
    }
  }

  @Synchronized
  fun read(): Map<String, Any?> {
    val tally = tally
      ?: return mapOf("phase" to "none", "start" to 0, "seconds" to 0, "metres" to 0, "steps" to null, "route" to emptyList<Any>(), "place" to way(), "about" to false, "rested" to null)
    return mapOf(
      "phase" to if (tally.paused) "paused" else "on", "start" to ms(tally.start), "seconds" to tally.seconds(now()), "metres" to tally.metres,
      "steps" to tally.steps, "route" to tally.route.toList(), "place" to if (tally.place) way() else "no", "about" to tally.about, "rested" to tally.rested?.let(::ms))
  }

  /** `quiet`: without the numbers, so the notification tells no steps. */
  @Synchronized
  fun begin(withPlace: Boolean, quiet: Boolean) {
    if (withPlace) prefs.edit().putBoolean("asked", true).apply()
    if (tally != null) return
    front = true // « C'est parti » is touched on the screen
    tally = Tally(now(), withPlace, quiet)
    write()
    carryOn()
  }

  fun pause(done: () -> Unit = {}) {
    val at = now()
    settle {
      synchronized(this) {
        if (!waking) forgotten(takenUp = false) // then it ends where it was forgotten, not at this press
        tally?.takeIf { !it.paused }?.let {
          it.pause(at)
          stop()
          write()
          post()
          tell()
        }
      }
      done()
    }
  }

  @Synchronized
  fun resume() {
    val tally = tally?.takeIf { it.paused } ?: return
    tally.resume(now())
    write()
    carryOn()
  }

  /** Stops the walk and gives it. It stays until `drop`, so that it is still there when the app is ended before the walker has decided. */
  fun end(done: (Map<String, Any?>?) -> Unit) {
    pause {
      val walk = synchronized(this) {
        tally?.let {
          mapOf(
            "id" to ms(it.start).toLong().toString(), "start" to ms(it.start), "end" to ms(it.end), "seconds" to floor(it.seconds(now())),
            "metres" to it.metres.roundToLong().toDouble(), "steps" to it.steps, "route" to it.route.toList(), "about" to it.about,
            "pauses" to it.pauses.map { pause -> pause.map(::ms) })
        }
      }
      context.stopService(Intent(context, WalkService::class.java))
      done(walk)
    }
  }

  @Synchronized
  fun brisk(): Int? = tally?.brisk(now())

  @Synchronized
  fun drop() {
    stop()
    tally = null
    file.delete()
    context.stopService(Intent(context, WalkService::class.java))
    tell()
  }

  fun front(isFront: Boolean) {
    front = isFront
    if (isFront) tell()
    synchronized(this) { if (tally?.paused != false) return }
    // What the sensor holds is taken first, then it is listened to at the new pace. The beat stands still while the phone sleeps,
    // so it is looked for a forgotten walk here too.
    settle {
      synchronized(this) {
        if (!waking) forgotten(takenUp = false)
        if (tally?.paused == false) {
          listen()
          follow()
          if (front) start() // a service begun from the back may not have the place yet
          main.removeCallbacks(beat)
          main.post(beat)
        }
      }
    }
  }

  private fun carryOn() {
    if (tally?.paused == false) { // it may have been found forgotten while it was taken up
      listen()
      follow()
      main.removeCallbacks(beat)
      main.postDelayed(beat, BEAT)
    }
    start()
    tell()
  }

  private fun stop() {
    main.removeCallbacks(beat)
    if (listening) sensors.unregisterListener(this)
    listening = false
    places.removeUpdates(this)
  }

  private val beat = object : Runnable {
    override fun run() {
      synchronized(Walker) {
        val tally = tally?.takeIf { !it.paused } ?: return
        if (!waking) {
          if (tally.overdue(now())) settle { forgotten(takenUp = false) }
          write()
          if (behind) post()
        }
        main.postDelayed(this, BEAT)
      }
    }
  }

  @Synchronized
  private fun forgotten(takenUp: Boolean) {
    if (tally?.rest(now(), counting(), takenUp) != true) return
    stop()
    write()
    post()
    tell()
  }

  // ---- the step sensor

  private fun granted(permission: String) = ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
  private fun mayCount() = Build.VERSION.SDK_INT < 29 || granted(Manifest.permission.ACTIVITY_RECOGNITION)
  private fun sensor() = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER, true) ?: sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)

  // In a debug build a feeder stands in for the sensor (src/debug).
  private fun counting() = mayCount() && (sensor() != null || context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)

  private fun listen() {
    if (listening) sensors.unregisterListener(this)
    listening = false
    val counter = sensor() ?: return
    if (mayCount()) listening = sensors.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL, if (front) 0 else BATCH, main)
  }

  /** `then` after whatever the sensor still holds has come; at once where it holds nothing. */
  private fun settle(then: () -> Unit) {
    if (!listening || !sensors.flush(this)) return then()
    after.add(then)
    main.postDelayed({ if (after.remove(then)) then() }, 2000)
  }

  override fun onFlushCompleted(sensor: Sensor?) {
    val due = after.toList()
    after.clear()
    due.forEach { it() }
  }

  override fun onSensorChanged(event: SensorEvent) = counted(event.values[0].toLong(), at(event.timestamp))

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

  /** For the debug build's feeder: what the sensor would have said, `ago` seconds back. Without the permission it says nothing. */
  fun fed(count: Long, ago: Double) {
    if (!mayCount()) return
    val now = now()
    counted(count, Moment(now.wall - ago, now.up - ago, now.boot))
  }

  @Synchronized
  private fun counted(count: Long, at: Moment) {
    val tally = tally ?: return
    if (!tally.stepped(count, at)) return
    if (tally.paused) { stop(); write() } else if (SystemClock.elapsedRealtime() - written > 5000) write()
    behind = true
    if (tally.paused || !front || SystemClock.elapsedRealtime() - posted > NEWS) post()
    tell()
  }

  // ---- the place, only when the way is to be drawn

  @SuppressLint("MissingPermission") // asked just above
  private fun follow() {
    places.removeUpdates(this)
    val tally = tally ?: return
    if (!tally.place || tally.paused || !granted(Manifest.permission.ACCESS_FINE_LOCATION)) return
    if (LocationManager.GPS_PROVIDER in places.allProviders) places.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, this, Looper.getMainLooper())
  }

  private fun way() = if (granted(Manifest.permission.ACCESS_FINE_LOCATION)) "yes" else if (prefs.getBoolean("asked", false)) "no" else "new"

  @Synchronized
  override fun onLocationChanged(location: Location) {
    val accuracy = if (location.hasAccuracy()) location.accuracy.toDouble() else -1.0
    val speed = if (location.hasSpeed()) location.speed.toDouble() else -1.0
    if (tally?.take(location.latitude, location.longitude, accuracy, speed, at(location.elapsedRealtimeNanos)) != true) return
    if (SystemClock.elapsedRealtime() - written > 5000) write()
    tell()
  }

  override fun onProviderEnabled(provider: String) {}
  override fun onProviderDisabled(provider: String) {}
  @Deprecated("Android 10 and older ask for it")
  override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}

  // ---- time

  private fun now() = Moment(System.currentTimeMillis() / 1000.0, SystemClock.elapsedRealtime() / 1000.0,
    Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0))

  /** A moment the phone names by its own clock, in nanoseconds since its start. */
  private fun at(nanos: Long): Moment {
    val now = now()
    val ago = (now.up - nanos / 1e9).coerceAtLeast(0.0)
    // Some phones count a sensor's time from elsewhere: what would lie before the start of the phone is taken as now.
    return if (ago > now.up) now else Moment(now.wall - ago, now.up - ago, now.boot)
  }

  private fun ms(seconds: Double) = (seconds * 1000).roundToLong().toDouble() // as JavaScript counts

  private fun tell() {
    main.post { changed?.invoke() }
  }

  // ---- the service and its notification

  /** The kinds of service the walk is, by what was allowed. Since Android 14 one without any of them may not stand in front. */
  @Synchronized
  fun types(): Int {
    var types = 0
    if (Build.VERSION.SDK_INT >= 34 && mayCount()) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH
    val here = granted(Manifest.permission.ACCESS_FINE_LOCATION) || granted(Manifest.permission.ACCESS_COARSE_LOCATION)
    if (Build.VERSION.SDK_INT >= 29 && tally?.place == true && here) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
    return types
  }

  private fun start() {
    if (Build.VERSION.SDK_INT >= 34 && types() == 0) return // the walk goes on all the same: its time is in the clocks
    try {
      ContextCompat.startForegroundService(context, Intent(context, WalkService::class.java))
    } catch (error: RuntimeException) {
      Log.w("Bream", "The walk has no service for now", error) // asked from the back: opening the app starts it
    }
  }

  private fun post() {
    posted = SystemClock.elapsedRealtime()
    behind = false
    if (standing) context.getSystemService(NotificationManager::class.java).notify(NOTE, notification())
  }

  /** One quiet line: the steps and the running time, and one key. Touching it opens the walk. */
  @Synchronized
  fun notification(): Notification {
    val manager = context.getSystemService(NotificationManager::class.java)
    val name = context.getString(R.string.walk_channel)
    manager.createNotificationChannel(NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
    val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)!!.putExtra(SHOW, true).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val note = Notification.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.bream_walk)
      .setContentTitle(name)
      .setContentIntent(PendingIntent.getActivity(context, 0, open, flags))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
    if (Build.VERSION.SDK_INT >= 31) note.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    val tally = tally ?: return note.build()
    val seconds = tally.seconds(now())
    tally.steps?.takeIf { !tally.quiet }?.let { note.setContentTitle(context.getString(R.string.walk_steps, NumberFormat.getIntegerInstance(Locale.FRANCE).format(it))) }
    if (tally.paused) {
      note.setContentText("${context.getString(R.string.walk_paused)} · ${DateUtils.formatElapsedTime(seconds.toLong())}").setShowWhen(false)
    } else {
      note.setContentText(context.getString(R.string.walk_on)).setShowWhen(true).setUsesChronometer(true).setWhen(System.currentTimeMillis() - (seconds * 1000).toLong())
    }
    val (label, does) = if (tally.paused) R.string.walk_resume to RESUME else R.string.walk_pause to PAUSE
    val press = PendingIntent.getService(context, 0, Intent(context, WalkService::class.java).setAction(does), flags)
    return note.addAction(Notification.Action.Builder(null as Icon?, context.getString(label), press).build()).build()
  }

  // ---- the file

  private fun write() {
    val tally = tally ?: return
    tally.bank(now())
    written = SystemClock.elapsedRealtime()
    try {
      folder.mkdirs()
      val aside = File(folder, "going.json.new")
      FileOutputStream(aside).use { it.write(JSONObject(tally.kept()).toString().toByteArray()); it.fd.sync() }
      if (!aside.renameTo(file)) throw IOException("could not move ${aside.name} into place")
    } catch (error: IOException) {
      Log.e("Bream", "Bream could not write its walk down", error)
    }
  }

  private fun load(): Tally? = try {
    val before = File(context.filesDir, "walk/going.json") // where the build before this one wrote it
    if (!file.exists() && before.exists()) { folder.mkdirs(); before.renameTo(file) }
    @Suppress("UNCHECKED_CAST")
    if (file.exists()) Tally.of(plain(JSONObject(file.readText())) as Map<String, Any?>) else null
  } catch (error: Exception) {
    Log.e("Bream", "Bream could not read its walk", error)
    null
  }

  private fun plain(value: Any?): Any? = when (value) {
    JSONObject.NULL -> null
    is JSONObject -> value.keys().asSequence().associateWith { plain(value.get(it)) }
    is JSONArray -> (0 until value.length()).map { plain(value.get(it)) }
    else -> value
  }
}
