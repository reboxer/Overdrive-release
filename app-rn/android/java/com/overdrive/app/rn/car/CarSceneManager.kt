package com.overdrive.app.rn.car

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.view.MotionEvent
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.NativeGestureUtil
import java.io.IOException
import java.net.HttpURLConnection
import java.net.Proxy
import java.net.URL
import org.json.JSONObject

/** OverDriveCarScene: the 3D car's own page (app-rn/web/public/scene). It only draws; the app and it exchange JSON. */
class CarSceneManager : SimpleViewManager<CarScene>() {
    override fun getName() = "OverDriveCarScene"

    override fun createViewInstance(context: ThemedReactContext) = CarScene(context).also { view ->
        view.report = { text ->
            UIManagerHelper.getEventDispatcherForReactTag(context, view.id)
                ?.dispatchEvent(SceneEvent(UIManagerHelper.getSurfaceId(view), view.id, text))
        }
    }

    /** Not "top": that is a layout property. */
    @ReactProp(name = "fromAbove")
    fun setFromAbove(view: CarScene, fromAbove: Boolean) {
        view.fromAbove = fromAbove
    }

    override fun onAfterUpdateTransaction(view: CarScene) {
        super.onAfterUpdateTransaction(view)
        view.open()
    }

    override fun receiveCommand(view: CarScene, command: String, args: ReadableArray?) {
        if (command == "post") args?.getString(0)?.let(view::post)
    }

    override fun onDropViewInstance(view: CarScene) {
        view.close()
        super.onDropViewInstance(view)
    }

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        mapOf("topMessage" to mapOf("registrationName" to "onMessage"))
}

private class SceneEvent(surface: Int, view: Int, private val text: String) : Event<SceneEvent>(surface, view) {
    override fun getEventName() = "topMessage"

    // Every message counts: the newest must not replace the one before it.
    override fun canCoalesce() = false

    override fun getEventData(): WritableMap = Arguments.createMap().apply { putString("text", text) }
}

@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
class CarScene(context: Context) : WebView(context) {
    var report: (String) -> Unit = {}
    var fromAbove = false
    private var opened = false
    private var closed = false

    init {
        // Without these the page is laid out as high as its content: nothing.
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        setBackgroundColor(Color.TRANSPARENT)
        isVerticalScrollBarEnabled = false
        isHorizontalScrollBarEnabled = false
        overScrollMode = OVER_SCROLL_NEVER
        settings.javaScriptEnabled = true
        addJavascriptInterface(Host(), "CarHost")
        webViewClient = Client()
    }

    fun open() {
        if (opened) return
        opened = true
        loadUrl("$ORIGIN/scene/car.html" + if (fromAbove) "?view=top" else "")
    }

    fun post(text: String) {
        if (!closed) evaluateJavascript("window.carScene&&carScene(${JSONObject.quote(text)})", null)
    }

    fun close() {
        if (closed) return
        closed = true
        report = {}
        stopLoading()
        destroy()
    }

    /** From above it is a picture; otherwise the finger turns the car and nothing around it scrolls. */
    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (fromAbove) return false
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                requestDisallowInterceptTouchEvent(true)
                NativeGestureUtil.notifyNativeGestureStarted(this, event)
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> NativeGestureUtil.notifyNativeGestureEnded(this, event)
        }
        return super.onTouchEvent(event)
    }

    private inner class Host {
        @JavascriptInterface
        fun post(text: String) {
            this@CarScene.post { report(text) }
        }
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

        /** The page and its libraries come from the app, the cars from the camera service (never through a proxy). */
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val path = request.url.path.orEmpty()
            if (!request.url.toString().startsWith("$ORIGIN/") || ".." in path) return missing()
            return try {
                WebResourceResponse(mime(path), null, context.assets.open("web$path"))
            } catch (_: IOException) {
                if (path.startsWith("/shared/models/")) download(path) else missing()
            }
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            report("""{"state":"error","why":"engine"}""")
            close()
            return true
        }
    }

    private fun download(path: String): WebResourceResponse = try {
        val link = URL(ORIGIN + path).openConnection(Proxy.NO_PROXY) as HttpURLConnection
        link.connectTimeout = 5_000
        link.readTimeout = 30_000
        if (link.responseCode == 200) {
            val size = link.contentLength
            WebResourceResponse(mime(path), null, link.inputStream).apply {
                if (size > 0) responseHeaders = mapOf("Content-Length" to "$size")
            }
        } else {
            link.disconnect()
            missing()
        }
    } catch (_: IOException) {
        missing()
    }

    private fun missing() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())

    private fun mime(path: String) = when (path.substringAfterLast('.')) {
        "html" -> "text/html"
        "js" -> "text/javascript"
        "wasm" -> "application/wasm"
        else -> "application/octet-stream"
    }

    private companion object {
        /** The camera service's address, so the cars are the page's own files. */
        const val ORIGIN = "http://127.0.0.1:8080"
    }
}
