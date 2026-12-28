package com.bream.walk

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The phone was restarted: a walk that was going goes on, and the sensor, which begins at 0 again, is listened to. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED) Walker.wake(context)
  }
}
