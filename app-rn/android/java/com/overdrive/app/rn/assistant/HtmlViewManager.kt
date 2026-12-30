package com.overdrive.app.rn.assistant

import android.graphics.Color
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event

/** OverDriveHtml: a piece of HTML shown as it came, without scripts. Its links open outside it. */
class HtmlViewManager : SimpleViewManager<HtmlView>() {
    override fun getName() = "OverDriveHtml"

    override fun createViewInstance(context: ThemedReactContext) = HtmlView(context)

    override fun onDropViewInstance(view: HtmlView) {
        super.onDropViewInstance(view)
        view.destroy()
    }

    @ReactProp(name = "html")
    fun setHtml(view: HtmlView, html: String?) =
        view.loadDataWithBaseURL(null, html.orEmpty(), "text/html", "utf-8", null)

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        listOf("Tall", "Link").associate { "top$it" to mapOf("registrationName" to "on$it") }
}

class HtmlView(private val reactContext: ThemedReactContext) : WebView(reactContext) {
    init {
        setBackgroundColor(Color.TRANSPARENT)
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String?) = measureContent(0)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (request.hasGesture() && url.scheme in listOf("http", "https"))
                    emit("Link", Arguments.createMap().apply { putString("url", url.toString()) })
                return true
            }
        }
    }

    /** The content is laid out a moment after the page says it is finished. */
    private fun measureContent(tries: Int) {
        val tall = contentHeight * resources.displayMetrics.density
        if (tall > 0f) emit("Tall", Arguments.createMap().apply { putDouble("height", PixelUtil.toDIPFromPixel(tall).toDouble()) })
        else if (tries < 20) postDelayed({ measureContent(tries + 1) }, 100)
    }

    private fun emit(name: String, data: WritableMap) {
        val surface = UIManagerHelper.getSurfaceId(this)
        UIManagerHelper.getEventDispatcherForReactTag(reactContext, id)?.dispatchEvent(HtmlEvent(surface, id, name, data))
    }
}

private class HtmlEvent(surface: Int, view: Int, private val event: String, private val data: WritableMap) :
    Event<HtmlEvent>(surface, view) {
    override fun getEventName() = "top$event"
    override fun getEventData() = data
}
