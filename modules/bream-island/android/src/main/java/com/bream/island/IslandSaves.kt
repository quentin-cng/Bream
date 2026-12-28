package com.bream.island

import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.file.Files
import java.nio.file.StandardCopyOption

/** Each island in a file of its own, written whole or not at all. Before the first new save after a start, the last one is put aside. */
internal class IslandSaves(private val folder: File) {
  /** { "saves": { "own": "…" }, "before": { "own": "…" } } as JSON. */
  fun all(): String {
    val saves = JSONObject()
    val before = JSONObject()
    for (file in folder.listFiles().orEmpty()) {
      val name = file.name.split('.')
      if (name.size != 2) continue
      val text = try { file.readText() } catch (error: IOException) { continue }
      if (name[1] == "json") saves.put(name[0], text)
      if (name[1] == "before") before.put(name[0], text)
    }
    return JSONObject().put("saves", saves).put("before", before).toString()
  }

  fun keep(island: String, slot: String) {
    if (slot.isEmpty() || !slot.all { it in 'a'..'z' || it in 'A'..'Z' }) return
    val file = File(folder, "$slot.json")
    try {
      folder.mkdirs()
      if (slot !in putAside && file.exists()) write(File(folder, "$slot.before"), file.readBytes())
      putAside.add(slot)
      write(file, island.toByteArray())
    } catch (error: IOException) {
      Log.e("Bream", "Bream could not keep the island", error)
    }
  }

  /** « Tout effacer »: no file of before stays, neither a save nor one put aside. What the page saves from now on belongs to the new
   *  island, so nothing is put aside before the next start. */
  fun erase() {
    folder.listFiles().orEmpty().forEach { it.delete() }
    putAside.addAll(listOf("own", "big"))
  }

  private fun write(file: File, bytes: ByteArray) {
    val aside = File(folder, "${file.name}.new") // three parts in its name: all() does not read it
    FileOutputStream(aside).use { it.write(bytes); it.fd.sync() }
    Files.move(aside.toPath(), file.toPath(), StandardCopyOption.ATOMIC_MOVE)
  }

  private companion object {
    // For as long as the app runs, also when Android makes the screen anew.
    val putAside = mutableSetOf<String>()
  }
}
