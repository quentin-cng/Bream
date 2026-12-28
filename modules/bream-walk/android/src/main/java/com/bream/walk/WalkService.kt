package com.bream.walk

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.util.Log
import androidx.core.app.ServiceCompat

/** Keeps the app's process while a walk goes, with its notification; the walk itself is Walker's. Ended by the system, it is begun anew. */
class WalkService : Service() {
  override fun onBind(intent: Intent?) = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Walker.wake(this)
    if (!stand() || !Walker.going) {
      stopSelf()
      return START_NOT_STICKY
    }
    Walker.standing = true
    when (intent?.action) {
      PAUSE -> Walker.pause()
      RESUME -> Walker.resume()
    }
    return START_STICKY
  }

  // Started from the back (after a restart, or anew by the system) the place may not be had: then as much as is allowed.
  private fun stand(): Boolean {
    val types = Walker.types()
    for (kinds in listOf(types, types and ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH).distinct()) {
      try {
        ServiceCompat.startForeground(this, NOTE, Walker.notification(), kinds)
        return true
      } catch (error: RuntimeException) {
        Log.w("Bream", "The walk's service may not stand in front", error)
      }
    }
    return false
  }

  override fun onDestroy() {
    Walker.standing = false
  }
}
