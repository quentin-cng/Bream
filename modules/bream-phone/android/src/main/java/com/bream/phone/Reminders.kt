package com.bream.phone

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId

/** On the intent of a touched reminder. */
internal const val TOUCHED = "bream.reminder"

private const val CHANNEL = "bream-reminders"
private const val SOON = 10 * 60_000L // ms: Android 12 and later take no shorter one without a permission of its own
private const val NOTE = 7401 // one reminder at a time: today's takes the place of one that was never touched

/** When and what is the app's to say (src/rules/reminders.ts). The phone keeps the list and shows each one when it is due. */
internal object Reminders {
  // [{ id, on: the time on the wall, title, text }]: it stays 18 h 00 in another time zone.
  private fun file(context: Context) = File(context.noBackupFilesDir, "reminders.json")

  private fun kept(context: Context): List<JSONObject> = runCatching {
    val list = JSONArray(file(context).readText())
    (0 until list.length()).map(list::getJSONObject)
  }.getOrDefault(emptyList())

  private fun keep(context: Context, list: List<JSONObject>) {
    val aside = File(context.noBackupFilesDir, "reminders.json.new")
    FileOutputStream(aside).use { it.write(JSONArray(list).toString().toByteArray()); it.fd.sync() }
    Files.move(aside.toPath(), file(context).toPath(), StandardCopyOption.ATOMIC_MOVE)
  }

  /** Two for each reminder: one that may come up to an hour late, but also wakes a phone that has lain still for long, and one that comes
   *  within ten minutes, but not then. The first of them shows it, the other finds nothing left to show. */
  private fun alarms(context: Context, id: String): List<PendingIntent> = (0..1).map {
    PendingIntent.getBroadcast(
      context, it, Intent(context, ReminderReceiver::class.java).setData(Uri.fromParts("bream", id, null)),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  @Synchronized
  fun plan(context: Context, list: List<Reminder>) {
    val alarms = context.getSystemService(AlarmManager::class.java)
    for (one in kept(context)) alarms(context, one.getString("id")).forEach(alarms::cancel)
    keep(context, list.map { one ->
      val on = LocalDateTime.ofInstant(Instant.ofEpochMilli(one.at.toLong()), ZoneId.systemDefault())
      JSONObject().put("id", one.id).put("on", on.toString()).put("title", one.title).put("text", one.text)
    })
    if (list.isNotEmpty()) channel(context)
    set(context)
  }

  /** Sets the alarms of every kept reminder that is still to come. Again after all that loses or moves them. */
  @Synchronized
  fun set(context: Context) {
    val alarms = context.getSystemService(AlarmManager::class.java)
    for (one in kept(context)) {
      val at = LocalDateTime.parse(one.getString("on")).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
      val (still, soon) = alarms(context, one.getString("id"))
      if (at > System.currentTimeMillis()) {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, still)
        alarms.setWindow(AlarmManager.RTC_WAKEUP, at, SOON, soon)
      } else {
        alarms.cancel(still)
        alarms.cancel(soon)
      }
    }
  }

  fun channel(context: Context) {
    val channel = NotificationChannel(CHANNEL, context.getString(R.string.bream_reminders), NotificationManager.IMPORTANCE_DEFAULT)
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }

  fun may(context: Context): String {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (manager.areNotificationsEnabled() && manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE) return "yes"
    val open = Build.VERSION.SDK_INT >= 33 &&
      context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && !asked(context, "reminders")
    return if (open) "new" else "no"
  }

  @Synchronized
  fun show(context: Context, id: String) {
    val list = kept(context)
    val one = list.find { it.getString("id") == id } ?: return
    keep(context, list - one)
    alarms(context, id).forEach(context.getSystemService(AlarmManager::class.java)::cancel)
    if (may(context) != "yes") return
    channel(context)
    val app = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    val note = Notification.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.bream_reminder)
      .setColor(0xFF2E8B47.toInt())
      .setContentTitle(one.getString("title"))
      .setContentText(one.getString("text"))
      .setStyle(Notification.BigTextStyle().bigText(one.getString("text")))
      .setContentIntent(PendingIntent.getActivity(context, 0, app.putExtra(TOUCHED, true), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      .setAutoCancel(true)
      .setShowWhen(true)
      .build()
    context.getSystemService(NotificationManager::class.java).notify(NOTE, note)
  }
}

/** One of its alarms, or word of the system that all have to be set anew: a restart, another clock or time zone, an update of the app. */
class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.data?.takeIf { it.scheme == "bream" }?.schemeSpecificPart
    if (id != null) Reminders.show(context, id) else Reminders.set(context)
  }
}
