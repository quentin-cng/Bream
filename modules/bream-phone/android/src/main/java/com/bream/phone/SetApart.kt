package com.bream.phone

import java.io.File

/**
 * The folder in [files] that the backup leaves behind (android/app/src/main/res/xml), made when it is asked for. null when it cannot be:
 * then the app keeps everything in its documents. Plain Kotlin, so that a test can compile it.
 */
internal fun setApart(files: File): File? {
  val folder = File(files, "private")
  if (!folder.isDirectory && !folder.mkdirs()) return null
  // The build before this one kept these beside the rest: they move in, and nothing newer is written over.
  for (name in listOf("health.json", "walks.json").flatMap { listOf(it, "$it.new", "$it.before") }) {
    val old = File(files, name)
    if (old.exists() && !File(folder, name).exists()) old.renameTo(File(folder, name))
  }
  return folder
}
