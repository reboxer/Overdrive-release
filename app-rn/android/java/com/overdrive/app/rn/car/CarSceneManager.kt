package com.overdrive.app.rn.car

import android.content.Context
import android.view.View
import android.widget.FrameLayout
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event

/** OverDriveCarScene: the 3D car. It only draws; the app and it exchange JSON (app-rn/src/components/car). */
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

    override fun receiveCommand(view: CarScene, command: String, args: ReadableArray?) {
        if (command == "post") args?.getString(0)?.let { view.drawing?.post(it) }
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

/** What draws the car, with Filament: it reports {"state":"ready"} and then takes the messages of carSceneTypes.ts. */
internal interface CarDrawing {
    fun post(text: String)

    fun close()
}

/** Where the car goes: turning, or [fromAbove] as one picture. */
class CarScene(context: Context) : FrameLayout(context) {
    internal var report: (String) -> Unit = {}
    internal var fromAbove = false
    internal var drawing: CarDrawing? = null
        private set
    private var opened = false

    /** Not before it is on screen: React Native also makes views it then does not use. */
    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (opened) return
        opened = true
        val tell = { text: String -> report(text) }
        val view: View? = FilamentSupport.start(context) { backend ->
            if (fromAbove) CarPictureView(context, backend, tell) else CarFilamentView(context, backend, tell)
        }
        if (view == null) return tell("""{"state":"error","why":"engine"}""")
        drawing = view as CarDrawing
        addView(view)
    }

    fun close() {
        opened = true
        if (drawing != null) FilamentSupport.rest(context)
        drawing?.close()
        drawing = null
        report = {}
    }

    // React Native lays out its own views only.
    override fun onSizeChanged(width: Int, height: Int, oldWidth: Int, oldHeight: Int) = fill(width, height)

    override fun onViewAdded(child: View) = fill(width, height)

    private fun fill(width: Int, height: Int) {
        val child = getChildAt(0) ?: return
        child.measure(
            MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
        )
        child.layout(0, 0, width, height)
    }
}
