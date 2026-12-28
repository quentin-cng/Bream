package com.bream.app

import android.app.Activity
import android.graphics.Typeface
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

/** Why Bream reads Health Connect, in a few words: Health Connect's own screens lead here. */
class PrivacyActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val density = resources.displayMetrics.density
    fun words(id: Int, size: Float, font: String) = TextView(this).apply {
      setText(id)
      textSize = size
      typeface = Typeface.createFromAsset(assets, "fonts/$font.ttf")
      setTextColor(getColor(R.color.ink))
    }
    val page = android.widget.LinearLayout(this).apply {
      orientation = android.widget.LinearLayout.VERTICAL
      val side = (22 * density).toInt()
      setPadding(side, side, side, side)
      addView(words(R.string.privacy_title, 27f, "Figtree-Bold"))
      addView(words(R.string.privacy_text, 17f, "Figtree-Regular").apply { setPadding(0, side, 0, 0) })
    }
    setContentView(ScrollView(this).apply { fitsSystemWindows = true; setBackgroundColor(getColor(R.color.page)); addView(page) })
  }
}
