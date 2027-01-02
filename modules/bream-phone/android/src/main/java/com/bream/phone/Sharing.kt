package com.bream.phone

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File

// A class of its own: another library may bring a FileProvider too, and two of one name cannot stand in one app.
class ShareProvider : FileProvider()

/** The system says here that a place for the files was chosen. It says nothing when the sheet is closed. */
class ShareChosen : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    chosen = true
  }

  companion object {
    @Volatile var chosen = false
  }
}

private fun folder(context: Context) = File(context.cacheDir, "bream-share")

// An export holds what Health Connect said: it does not stay. An hour is long enough for the app that was chosen to have read it.
internal fun forgetSent(context: Context) {
  folder(context).listFiles()?.forEach { if (it.lastModified() < System.currentTimeMillis() - 3_600_000) it.delete() }
}

/** The system's sheet for these files, written where the provider may give them out. */
internal fun chooser(context: Context, files: List<SharedFile>): Intent {
  val folder = folder(context)
  folder.deleteRecursively() // what was sent before has been read by now
  folder.mkdirs()
  val uris = ArrayList<Uri>(files.map { file ->
    val written = File(folder, File(file.name).name)
    val made = file.file?.let(::File)
    if (made == null) {
      written.writeBytes(file.base64?.let { Base64.decode(it, Base64.DEFAULT) } ?: requireNotNull(file.text) { "${file.name} has no content" }.toByteArray())
    } else if (!made.renameTo(written)) {
      made.copyTo(written)
      made.delete()
    }
    FileProvider.getUriForFile(context, "${context.packageName}.bream.share", written)
  })
  val send = Intent(if (uris.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
    type = files.map { it.type }.distinct().singleOrNull() ?: "*/*"
    if (uris.size == 1) putExtra(Intent.EXTRA_STREAM, uris[0]) else putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
    // The leave to read goes with what is in the clip, and the sheet shows the picture from it.
    clipData = ClipData.newRawUri("", uris[0]).apply { uris.drop(1).forEach { addItem(ClipData.Item(it)) } }
    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
  }
  ShareChosen.chosen = false
  val told = PendingIntent.getBroadcast(context, 0, Intent(context, ShareChosen::class.java), PendingIntent.FLAG_IMMUTABLE)
  return Intent.createChooser(send, null, told.intentSender)
}
