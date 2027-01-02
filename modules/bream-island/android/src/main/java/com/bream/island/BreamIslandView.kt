package com.bream.island

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Build
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.WindowInsets
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.ScriptHandler
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactContext
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException

// An address of its own, which no one can own on the net: the page is an ordinary one with an origin.
private const val HOST = "appassets.androidplatform.net"
private const val ORIGIN = "https://$HOST"
private const val START = "$ORIGIN/game/index.html"
// Sent with every file of the page. A socket is not a request that could be refused below: this is what stops it.
private val OWN_ONLY = mapOf("Content-Security-Policy" to "connect-src 'self' data: blob:")
// What a closed island still has to say (what it saved, its picture) is said within this long. Then it is stopped altogether.
private const val REST = 5000L

/**
 * The island is the page in ../../game, shown full screen. This view gives it what a page cannot have by itself: its files, saves that
 * last, haptics, and word of the app going to sleep and waking up. It does what BreamIslandView.swift does on the iPhone.
 */
@SuppressLint("ViewConstructor")
class BreamIslandView(context: Context, appContext: AppContext) : ExpoView(context, appContext), LifecycleEventListener {
  private val onMessage by EventDispatcher()

  // A page that is made anew has to be laid out, which React Native does not do by itself.
  override val shouldUseAndroidLayout = true

  private val box = FrameLayout(context)
  private var web: WebView? = null
  private var script: ScriptHandler? = null
  private val saves = IslandSaves(File(context.filesDir, "islands"))
  private val video = File(context.cacheDir, "bream-film/film.mp4") // the last film that was made for sending
  private var ready = false // the page has said that it listens
  private val waiting = mutableListOf<String>()
  private var there = false // the page has drawn the island
  private var falls = emptyList<Long>() // when its process was ended, of the last minute
  private var opened = 0 // how often it was opened
  private var asleep = false // the app is not in front
  private var fitted = "" // what the page was last told of the screen
  private val rest = Runnable { web?.onPause(); web?.pauseTimers() }

  /** The island can be seen, in part or whole. It stays loaded while it cannot, and rests. */
  var isOpen = false
    set(value) {
      field = value
      if (value) rouse() else doze()
    }

  /** The game is on the screen. */
  var isFront = false
    set(value) {
      if (field == value) return
      field = value
      dress()
      if (value) tryAgain()
    }

  init {
    addView(box, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    open()
    (context as? ReactContext ?: appContext.reactContext as? ReactContext)?.addLifecycleEventListener(this)
  }

  /** Loads the page from its beginning, with the saves already in its hand. Nothing is seen of it until the page says that the island
   * is there, or for eight seconds: what the app draws behind the view shows through. */
  private fun open() {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
      Log.e("Bream", "This WebView is too old for the island")
      return
    }
    val page = web ?: make().also { web = it; box.addView(it) }
    ready = false
    there = false
    fitted = ""
    rouse()
    page.alpha = 0f
    opened += 1
    val number = opened
    postDelayed({ if (opened == number) appear() }, 8000)
    script?.remove()
    // shell: the page is one place of an app around it. android: the version of the phone, which decides what Santé Connect does by itself.
    script = WebViewCompat.addDocumentStartJavaScript(page, "window.BREAM = { ...${saves.all()}, shell: true, android: ${Build.VERSION.SDK_INT} };", setOf(ORIGIN))
    page.loadUrl(START)
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun make(): WebView {
    if (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)
    val files = WebViewAssetLoader.AssetsPathHandler(context)
    val loader = WebViewAssetLoader.Builder().addPathHandler("/game/") { path -> files.handle("game/$path") }.build()
    val page = WebView(context)
    page.settings.apply {
      javaScriptEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      blockNetworkLoads = true
      mediaPlaybackRequiresUserGesture = false // the island is entered by a touch of the app, not of the page
      textZoom = 100 // the page takes the phone's text size in its own measure: see fit()
      setSupportZoom(false)
    }
    page.setBackgroundColor(Color.TRANSPARENT)
    page.setLayerType(View.LAYER_TYPE_HARDWARE, null)
    page.overScrollMode = View.OVER_SCROLL_NEVER
    page.isVerticalScrollBarEnabled = false
    page.isHorizontalScrollBarEnabled = false
    page.isHapticFeedbackEnabled = false // no knock of its own under a finger that holds
    page.setOnLongClickListener { true } // and no selection
    page.webViewClient = object : WebViewClient() {
      // Every request is answered here, so none ever goes to the net: what is not one of the page's files is not there.
      override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
        (if (ours(request)) loader.shouldInterceptRequest(request.url)?.apply { responseHeaders = OWN_ONLY } else null)
          ?: WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

      // Nothing but the island opens here.
      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = !ours(request)

      // The phone ended the page's process, most likely for its memory. The app hears of it at once and lays its picture of the island there. The
      // page starts again from the last save, three times within a minute at most: then it is given up until somebody comes back to it.
      override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        onMessage(mapOf("data" to """{"type":"gone"}"""))
        val now = SystemClock.elapsedRealtime()
        falls = falls.filter { now - it < 60_000 } + now
        drop()
        if (falls.size <= 3) {
          open()
        } else {
          ready = false // what it is told meanwhile is for the page that comes next
          onMessage(mapOf("data" to """{"type":"back"}""")) // the way out of the game is a button of the page
        }
        return true
      }
    }
    // The page speaks through this: window.breamApp.
    WebViewCompat.addWebMessageListener(page, "breamApp", setOf(ORIGIN)) { _, message, _, isMainFrame, _ ->
      if (isMainFrame) message.data?.let(::hear)
    }
    return page
  }

  private fun ours(request: WebResourceRequest) = request.url.scheme == "https" && request.url.host == HOST

  private fun drop() {
    val page = web ?: return
    page.resumeTimers() // they are stopped for every web view of the app at once
    box.removeView(page)
    page.destroy()
    web = null
    script = null
  }

  private fun appear() {
    web?.animate()?.alpha(1f)?.setDuration(400)
  }

  private fun rouse() {
    removeCallbacks(rest)
    web?.resumeTimers()
    web?.onResume()
  }

  // A page that is still coming is left to come.
  private fun doze() {
    removeCallbacks(rest)
    if (there) postDelayed(rest, REST)
  }

  fun send(json: String) {
    if (runCatching { JSONObject(json).optString("type") }.getOrNull() == "renew") saves.erase()
    if (!ready) {
      if (waiting.size > 99) waiting.removeAt(0) // during a walk it is told of the steps every two seconds
      waiting.add(json)
      return
    }
    if (!isOpen || asleep) { rouse(); doze() } // what is said to a resting island is heard
    web?.evaluateJavascript("window.fromApp($json)", null)
  }

  override fun onHostPause() {
    asleep = true
    send("""{"type":"asleep"}""")
    doze()
  }

  override fun onHostResume() {
    dress()
    if (!asleep) return
    asleep = false
    if (isOpen) rouse()
    tryAgain()
    send("""{"type":"awake"}""")
  }

  // A page that had been given up is asked for once more.
  private fun tryAgain() {
    if (falls.size > 3) { falls = emptyList(); open() }
  }

  override fun onHostDestroy() {}

  fun end() {
    (context as? ReactContext ?: appContext.reactContext as? ReactContext)?.removeLifecycleEventListener(this)
    removeCallbacks(rest)
    opened += 1
    drop()
  }

  private fun hear(text: String) {
    val message = runCatching { JSONObject(text) }.getOrNull() ?: return
    when (message.optString("type")) {
      "ready" -> {
        ready = true
        fit()
        val held = waiting.toList()
        waiting.clear()
        held.forEach(::send)
      }
      "there" -> {
        appear()
        there = true
        if (!isOpen) doze()
        onMessage(mapOf("data" to text))
      }
      "restart" -> open()
      "save" -> {
        val slot = message.opt("slot") as? String
        val island = message.opt("island") as? String
        if (slot != null && island != null) saves.keep(island, slot)
      }
      "haptic" -> knock(message.optString("kind"))
      "film" -> collect(message)
      "openHealth" -> openHealth()
      else -> onMessage(mapOf("data" to text))
    }
  }

  /** The film comes in parts, and is no message for the app before it is whole: then it hears where it lies. */
  private fun collect(message: JSONObject) {
    try {
      val first = message.optBoolean("first")
      if (first) video.parentFile?.mkdirs()
      FileOutputStream(video, !first).use { it.write(Base64.decode(message.getString("part"), Base64.DEFAULT)) }
      if (message.optBoolean("last")) onMessage(mapOf("data" to JSONObject(mapOf("type" to "film", "file" to video.path)).toString()))
    } catch (error: IOException) {
      Log.e("Bream", "Bream could not keep the film", error)
    }
  }

  /** The small knocks of the phone. An unknown kind is silent. */
  private fun knock(kind: String) {
    performHapticFeedback(when (kind) {
      "selection" -> HapticFeedbackConstants.CLOCK_TICK
      "light", "soft" -> HapticFeedbackConstants.KEYBOARD_TAP
      "medium" -> HapticFeedbackConstants.VIRTUAL_KEY
      "rigid" -> HapticFeedbackConstants.LONG_PRESS
      "success" -> if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.LONG_PRESS
      else -> return
    })
  }

  private fun openHealth() {
    // Health Connect is part of Android since 14, an app of its own before.
    val action = if (Build.VERSION.SDK_INT >= 34) "android.health.connect.action.HEALTH_HOME_SETTINGS" else "androidx.health.ACTION_HEALTH_CONNECT_SETTINGS"
    try {
      appContext.currentActivity?.startActivity(Intent(action))
    } catch (error: ActivityNotFoundException) {
      Log.w("Bream", "Health Connect could not be opened", error)
    }
  }

  /**
   * The page reads what the phone keeps for itself above and below from #safe, and its text size from #letters. Android's web view does not
   * fill either by itself, so both are written there. In the page's points, which are Android's dp.
   */
  private fun fit() {
    if (!ready) return
    val insets = ViewCompat.getRootWindowInsets(this) ?: return
    val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
    val density = resources.displayMetrics.density
    val css = "#safe{padding:${bars.top / density}px 0 ${bars.bottom / density}px!important}" +
      "#letters{font-size:${17 * resources.configuration.fontScale}px!important}"
    if (css == fitted) return
    fitted = css
    web?.evaluateJavascript("document.head.appendChild(document.createElement('style')).textContent = '$css'", null)
  }

  override fun onApplyWindowInsets(insets: WindowInsets): WindowInsets {
    post(::fit)
    return super.onApplyWindowInsets(insets)
  }

  // React Native's pointerEvents does not reach a view like this one: behind the app's screens it takes no finger.
  override fun dispatchTouchEvent(event: MotionEvent) = isFront && super.dispatchTouchEvent(event)

  /** The handle below is light in the game, dark on the app's white. The bar is not hidden as the iPhone's fades: hidden, Android takes a
   * first swipe to bring it back, so that going back or home takes two. */
  private fun dress() {
    val window = appContext.currentActivity?.window ?: return
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = !isFront
  }
}
