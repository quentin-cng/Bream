package com.bream.phone

import android.Manifest
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.HapticFeedbackConstants
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import kotlin.concurrent.thread

class SharedFile : Record {
  @Field var name: String = ""
  @Field var type: String = ""
  @Field var base64: String? = null
  @Field var text: String? = null
  @Field var file: String? = null // where it lies already; it is taken from there
}

class Reminder : Record {
  @Field var id: String = ""
  @Field var at: Double = 0.0 // milliseconds since 1970
  @Field var title: String = ""
  @Field var text: String = ""
}

private const val PICK = 7301

/** What BreamPhoneModule.swift does on the iPhone, and two things that only Health Connect makes necessary. */
class BreamPhoneModule : Module() {
  private var picking: Promise? = null // main thread
  private var sharing: Promise? = null // main thread
  private val context: Context get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("BreamPhone")

    Events("onRemind")

    OnCreate { forgetSent(context) }

    // A reminder was touched while the app was there. One that starts the app needs no word: it starts at the first screen.
    OnNewIntent { intent -> if (intent.hasExtra(TOUCHED)) sendEvent("onRemind") }

    Function("app") { context.packageName }

    // What Health says, and the walks, lie in a folder the backup leaves behind (android/app/src/main/res/xml); made when it is asked
    // for. null when it cannot be: then the app keeps everything in its documents.
    Function("privateFolder") { setApart(context.filesDir)?.let { "${Uri.fromFile(it)}/" } }

    // 'light' under a button, 'tick' for one step of a choice, 'done' when something is achieved. The window's view knocks, so that the
    // phone's own setting holds.
    Function("feel") { kind: String ->
      val knock = when (kind) {
        "light" -> HapticFeedbackConstants.KEYBOARD_TAP
        "tick" -> HapticFeedbackConstants.CLOCK_TICK
        "done" -> if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.LONG_PRESS
        else -> null
      }
      val activity = appContext.currentActivity
      if (knock != null) activity?.runOnUiThread { activity.window.decorView.performHapticFeedback(knock) }
    }

    // Resolves true when a place for the files was chosen, false when the sheet was closed without that.
    AsyncFunction("share") { files: List<SharedFile>, promise: Promise ->
      val activity = appContext.currentActivity
      if (sharing != null || activity == null) return@AsyncFunction promise.resolve(false)
      val chooser = chooser(context, files)
      sharing = promise
      activity.startActivity(chooser)
    }.runOnQueue(Queues.MAIN)

    // Back in the app: the sheet is gone. The word of what was chosen may still be on its way.
    OnActivityEntersForeground {
      Handler(Looper.getMainLooper()).postDelayed({
        sharing?.resolve(ShareChosen.chosen)
        sharing = null
      }, 500)
    }

    // One picture of the library as a data: address, or null. The system's picker shows the library itself: no permission is needed.
    AsyncFunction("pick") { promise: Promise ->
      val activity = appContext.currentActivity
      if (picking != null || activity == null) return@AsyncFunction promise.resolve(null)
      val ask = PickVisualMedia().createIntent(context, PickVisualMediaRequest(PickVisualMedia.ImageOnly))
      picking = promise
      activity.startActivityForResult(ask, PICK)
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { _, result ->
      val promise = picking
      if (result.requestCode != PICK || promise == null) return@OnActivityResult
      picking = null
      val chosen = PickVisualMedia().parseResult(result.resultCode, result.data)
      if (chosen == null) {
        promise.resolve(null)
      } else {
        thread {
          try {
            promise.resolve(jpegAddress(context, chosen))
          } catch (error: Exception) {
            promise.reject("ERR_PICK", "The picture could not be read.", error)
          }
        }
      }
    }

    AsyncFunction("mayRemind") { Reminders.may(context) }

    AsyncFunction("askToRemind") { promise: Promise ->
      Reminders.channel(context)
      val permissions = appContext.permissions
      // Before Android 13 there is nothing to ask: what the settings say is the answer.
      if (Build.VERSION.SDK_INT < 33 || Reminders.may(context) == "yes" || permissions == null) {
        return@AsyncFunction promise.resolve(if (Reminders.may(context) == "yes") "yes" else "no")
      }
      permissions.askForPermissions(PermissionsResponseListener {
        note(context, "reminders")
        promise.resolve(if (Reminders.may(context) == "yes") "yes" else "no")
      }, Manifest.permission.POST_NOTIFICATIONS)
    }

    AsyncFunction("plan") { list: List<Reminder> -> Reminders.plan(context, list) }

    // ---- Health Connect: what react-native-health-connect cannot say

    // Whether what was written more than 30 days before the first yes may be read. "none": this Health Connect has no such permission.
    AsyncFunction("healthHistory") Coroutine { ->
      if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) return@Coroutine "none"
      val health = HealthConnectClient.getOrCreate(context)
      when {
        health.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY) != HealthConnectFeatures.FEATURE_STATUS_AVAILABLE -> "none"
        HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY in health.permissionController.getGrantedPermissions() -> "yes"
        else -> "no"
      }
    }

    // Health Connect keeps no word of whether a question was put, and shows its screens again after a first no.
    Function("asked") { what: String -> asked(context, what) }
    Function("noteAsked") { what: String -> note(context, what) }
  }
}

// Where the phone's backup does not look: on a new phone the question is open again.
private fun mark(context: Context, what: String) = File(context.noBackupFilesDir, "asked-$what")

internal fun asked(context: Context, what: String) = mark(context, what).exists()

internal fun note(context: Context, what: String) {
  mark(context, what).createNewFile()
}
