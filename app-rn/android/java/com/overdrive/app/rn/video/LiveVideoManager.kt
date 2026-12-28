package com.overdrive.app.rn.video

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event

/** OverDriveLiveVideo: the camera service's live stream. It connects while it is on screen; the page does the rest. */
class LiveVideoManager : SimpleViewManager<LiveVideo>() {
    override fun getName() = "OverDriveLiveVideo"

    override fun createViewInstance(context: ThemedReactContext) = LiveVideo(context).also { view ->
        view.report = { event, width, height ->
            val data = Arguments.createMap().apply {
                putInt("width", width)
                putInt("height", height)
            }
            UIManagerHelper.getEventDispatcherForReactTag(context, view.id)
                ?.dispatchEvent(LiveEvent(UIManagerHelper.getSurfaceId(view), view.id, event, data))
        }
        view.start()
    }

    override fun onDropViewInstance(view: LiveVideo) {
        view.close()
        super.onDropViewInstance(view)
    }

    /** Each change asks for one Frame event, at the next picture. */
    @ReactProp(name = "round")
    fun setRound(view: LiveVideo, round: Int) = view.announceNext()

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        listOf("Frame", "Lost", "Fail").associate { "top$it" to mapOf("registrationName" to "on$it") }
}

private class LiveEvent(surface: Int, view: Int, private val event: String, private val data: WritableMap) :
    Event<LiveEvent>(surface, view) {
    override fun getEventName() = "top$event"

    override fun getEventData(): WritableMap = data
}
