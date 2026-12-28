package com.overdrive.app.rn.projection

import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.overdrive.app.ui.view.ProjectionBoundsView

class ClusterMirrorManager : SimpleViewManager<ClusterMirror>() {
    override fun getName() = "OverDriveClusterMirror"

    override fun createViewInstance(context: ThemedReactContext) = ClusterMirror(context).also { view ->
        view.report = { event, data ->
            UIManagerHelper.getEventDispatcherForReactTag(context, view.id)
                ?.dispatchEvent(MirrorEvent(UIManagerHelper.getSurfaceId(view), view.id, event, data))
        }
    }

    override fun onDropViewInstance(view: ClusterMirror) {
        view.close()
        super.onDropViewInstance(view)
    }

    /** The page is in front. */
    @ReactProp(name = "active")
    fun setActive(view: ClusterMirror, on: Boolean) {
        view.active = on
    }

    @ReactProp(name = "casting")
    fun setCasting(view: ClusterMirror, on: Boolean) {
        view.casting = on
    }

    /** The fixed map area: shown whole, and it takes no touches or keys. */
    @ReactProp(name = "hosted")
    fun setHosted(view: ClusterMirror, on: Boolean) {
        view.hosted = on
    }

    @ReactProp(name = "scaleMode")
    fun setScaleMode(view: ClusterMirror, mode: Int) {
        view.scale = mode
    }

    @ReactProp(name = "touchMode")
    fun setTouchMode(view: ClusterMirror, mode: String?) {
        view.frame.mode = when (mode) {
            "adjust" -> ProjectionBoundsView.Mode.ADJUST
            "control" -> ProjectionBoundsView.Mode.CONTROL
            else -> ProjectionBoundsView.Mode.IDLE
        }
    }

    @ReactProp(name = "aspectLocked")
    fun setAspectLocked(view: ClusterMirror, on: Boolean) = view.frame.setAspectLocked(on, notifyChange = false)

    /** The cluster's size in its own pixels. */
    @ReactProp(name = "panel")
    fun setPanel(view: ClusterMirror, size: ReadableArray?) {
        if (size != null && size.size() == 2) view.setPanel(size.getInt(0), size.getInt(1))
    }

    /** The app's window in cluster pixels: left, top, right, bottom. */
    @ReactProp(name = "box")
    fun setBox(view: ClusterMirror, rect: ReadableArray?) =
        view.setBox(rect?.takeIf { it.size() == 4 }?.let { r -> IntArray(4) { r.getInt(it) } })

    override fun onAfterUpdateTransaction(view: ClusterMirror) {
        super.onAfterUpdateTransaction(view)
        view.applyFrame()
    }

    override fun receiveCommand(view: ClusterMirror, command: String, args: ReadableArray?) {
        when (command) {
            "check" -> view.check()
            "restart" -> view.restart()
            "key" -> args?.getInt(0)?.let(view::key)
        }
    }

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        listOf("Mirror", "Window", "Touch", "KeyRefused").associate { "top$it" to mapOf("registrationName" to "on$it") }
}

private class MirrorEvent(surface: Int, view: Int, private val event: String, private val data: WritableMap) :
    Event<MirrorEvent>(surface, view) {
    override fun getEventName() = "top$event"

    // The released frame must not be replaced by, or replace, one before it.
    override fun canCoalesce() = false

    override fun getEventData(): WritableMap = data
}
