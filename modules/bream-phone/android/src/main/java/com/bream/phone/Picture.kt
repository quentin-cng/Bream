package com.bream.phone

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.util.Base64
import java.io.ByteArrayOutputStream

private const val LONGEST = 1600

/** A JPEG of at most 1 600 pixels the long side, turned the way the camera was held, on white where it was see-through. */
internal fun jpegAddress(context: Context, uri: Uri): String {
  val picture = if (Build.VERSION.SDK_INT >= 28) decoded(context, uri) else decodedBefore28(context, uri)
  val flat = Bitmap.createBitmap(picture.width, picture.height, Bitmap.Config.ARGB_8888)
  Canvas(flat).apply { drawColor(Color.WHITE); drawBitmap(picture, 0f, 0f, null) }
  val jpeg = ByteArrayOutputStream()
  flat.compress(Bitmap.CompressFormat.JPEG, 90, jpeg)
  return "data:image/jpeg;base64," + Base64.encodeToString(jpeg.toByteArray(), Base64.NO_WRAP)
}

// Turns it by itself.
@androidx.annotation.RequiresApi(28)
private fun decoded(context: Context, uri: Uri): Bitmap =
  ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    val long = maxOf(info.size.width, info.size.height)
    if (long > LONGEST) decoder.setTargetSize(maxOf(1, info.size.width * LONGEST / long), maxOf(1, info.size.height * LONGEST / long))
  }

private fun decodedBefore28(context: Context, uri: Uri): Bitmap {
  fun stream() = requireNotNull(context.contentResolver.openInputStream(uri)) { "no stream" }
  val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  stream().use { BitmapFactory.decodeStream(it, null, size) }
  val long = maxOf(size.outWidth, size.outHeight)
  val small = BitmapFactory.Options().apply { inSampleSize = maxOf(1, Integer.highestOneBit(maxOf(1, long / LONGEST))) }
  val picture = requireNotNull(stream().use { BitmapFactory.decodeStream(it, null, small) }) { "not a picture" }
  val scale = minOf(1f, LONGEST / maxOf(picture.width, picture.height).toFloat())
  val turned = Matrix().apply {
    setScale(scale, scale)
    when (stream().use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1) }) {
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> postScale(-1f, 1f)
      ExifInterface.ORIENTATION_ROTATE_180 -> postRotate(180f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { postRotate(90f); postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_ROTATE_90 -> postRotate(90f)
      ExifInterface.ORIENTATION_TRANSVERSE -> { postRotate(270f); postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_ROTATE_270 -> postRotate(270f)
    }
  }
  return Bitmap.createBitmap(picture, 0, 0, picture.width, picture.height, turned, true)
}
