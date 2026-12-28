package com.bream.walk

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Settings

/**
 * Debug builds only: the emulator has no step sensor that walks. This keeps a count as a sensor does, from 0 after each restart, and
 * `adb shell am broadcast -n com.bream.app/com.bream.walk.DebugFeed --ei steps 100` says it has gone up by so many
 * (`--ei ago 600`: ten minutes ago).
 */
class DebugFeed : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val prefs = context.getSharedPreferences("bream-feed", Context.MODE_PRIVATE)
    val boot = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)
    val count = (if (prefs.getInt("boot", -1) == boot) prefs.getLong("count", 0) else 0) + intent.getIntExtra("steps", 0)
    prefs.edit().putLong("count", count).putInt("boot", boot).commit()
    Walker.wake(context)
    Walker.fed(count, intent.getIntExtra("ago", 0).toDouble())
    resultData = "counter $count"
  }
}
