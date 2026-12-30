package com.overdrive.app.rn.video

import android.net.Uri
import android.widget.FrameLayout
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.events.Event
import com.overdrive.app.ui.view.PlaybackDewarp
import com.overdrive.app.ui.view.ZoomableVideoView
import com.overdrive.app.ui.view.ZoomableVideoView.Layout
import com.overdrive.app.ui.view.ZoomableVideoView.Quadrant
import org.json.JSONObject

/** OverDriveVideo: the classic player's camera-zoom video surface. React Native draws every control over it. */
class RecordingVideoManager : SimpleViewManager<RecordingVideo>() {
    override fun getName() = "OverDriveVideo"

    override fun createViewInstance(context: ThemedReactContext) = RecordingVideo(context)

    override fun onDropViewInstance(view: RecordingVideo) {
        view.close()
        super.onDropViewInstance(view)
    }

    @ReactProp(name = "source")
    fun setSource(view: RecordingVideo, source: String?) = view.open(source)

    /** Where the source set with it begins, and whether it plays: the other camera of the same moment. */
    @ReactProp(name = "start")
    fun setStart(view: RecordingVideo, start: ReadableMap?) {
        view.begin = start?.let { it.getInt("at") to it.getBoolean("play") }
    }

    override fun onAfterUpdateTransaction(view: RecordingVideo) {
        super.onAfterUpdateTransaction(view)
        view.prime()
    }

    /** The clip's event file: how its cameras are laid out, and its lens. */
    @ReactProp(name = "sidecar")
    fun setSidecar(view: RecordingVideo, json: String?) = view.describe(json)

    @ReactProp(name = "quadrant")
    fun setQuadrant(view: RecordingVideo, name: String?) =
        view.video.setQuadrant(Quadrant.entries.find { it.name == name } ?: Quadrant.ALL)

    @ReactProp(name = "muted")
    fun setMuted(view: RecordingVideo, muted: Boolean) = view.video.setPlaybackVolume(if (muted) 0f else 1f)

    /** False while its page is not the one on screen: the clip waits and goes on afterwards. */
    @ReactProp(name = "active", defaultBoolean = true)
    fun setActive(view: RecordingVideo, active: Boolean) = view.setActive(active)

    override fun receiveCommand(view: RecordingVideo, command: String, args: ReadableArray?) {
        when (command) {
            "play" -> view.video.start()
            "pause" -> view.video.pause()
            "seek" -> view.video.seekTo(args?.getInt(0) ?: 0)
            "retry" -> view.retry()
        }
        view.report()
    }

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        EVENTS.associate { "top$it" to mapOf("registrationName" to "on$it") }

    private companion object {
        val EVENTS = listOf("Ready", "Time", "End", "Fail", "Press", "Pick")
    }
}

class RecordingVideo(private val reactContext: ThemedReactContext) : FrameLayout(reactContext), LifecycleEventListener {
    val video = ZoomableVideoView(reactContext)
    private var source: String? = null
    private var active = true
    private var hostResumed = true
    private var waiting = false
    var begin: Pair<Int, Boolean>? = null
    private var opened = false
    private val tick = object : Runnable {
        override fun run() {
            report()
            postDelayed(this, TICK_MS)
        }
    }

    init {
        addView(video, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        video.setOnPreparedListener {
            emit("Ready", state())
            // Not on screen: it starts when it is.
            if (!active || !hostResumed) waiting = true
            else if (video.shouldAutoResume()) video.start()
        }
        video.setOnCompletionListener { emit("End", state()) }
        video.setOnErrorListener { _, _, _ ->
            emit("Fail", null)
            true
        }
        video.setOnClickListener { emit("Press", null) }
        video.setOnDoubleTapListener { q -> emit("Pick", Arguments.createMap().apply { putString("quadrant", q.name) }) }
        reactContext.addLifecycleEventListener(this)
        postDelayed(tick, TICK_MS)
    }

    fun open(next: String?) {
        if (next == source) return
        source = next
        waiting = false
        video.stopPlayback()
        video.setLayout(Layout.STANDARD)
        video.resetLensDewarp()
        if (next != null) video.setVideoURI(Uri.parse(next))
        opened = next != null
    }

    /** Before the new source is ready, so its first picture is the right one. */
    fun prime() {
        if (!opened) return
        opened = false
        begin?.let { (at, play) -> video.primeResume(at, play) }
    }

    fun describe(json: String?) {
        val sidecar = json?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return
        video.setLayout(if (sidecar.optString("layout") == "dashcam") Layout.DASHCAM else Layout.STANDARD)
        video.setLensDewarp(PlaybackDewarp.specFor(sidecar))
    }

    fun retry() {
        val uri = source ?: return
        video.stopPlayback()
        video.setVideoURI(Uri.parse(uri))
    }

    fun setActive(next: Boolean) {
        if (next == active) return
        active = next
        if (next) goOn() else rest()
    }

    private fun rest() {
        if (waiting) return
        waiting = video.isPlaying
        video.snapshotPlayingState()
        video.pause()
    }

    private fun goOn() {
        if (!active || !hostResumed || !waiting) return
        waiting = false
        video.start()
    }

    fun report() {
        if (source != null) emit("Time", state())
    }

    private fun state(): WritableMap = Arguments.createMap().apply {
        putInt("position", video.currentPosition)
        putInt("duration", video.duration)
        putBoolean("playing", video.isPlaying)
    }

    private fun emit(name: String, data: WritableMap?) {
        val surface = UIManagerHelper.getSurfaceId(this)
        UIManagerHelper.getEventDispatcherForReactTag(reactContext, id)?.dispatchEvent(VideoEvent(surface, id, name, data))
    }

    fun close() {
        removeCallbacks(tick)
        reactContext.removeLifecycleEventListener(this)
        video.stopPlayback()
    }

    override fun onHostPause() {
        hostResumed = false
        rest()
    }

    override fun onHostResume() {
        hostResumed = true
        goOn()
    }

    override fun onHostDestroy() = close()

    private companion object {
        const val TICK_MS = 250L
    }
}

private class VideoEvent(surface: Int, view: Int, private val event: String, private val data: WritableMap?) :
    Event<VideoEvent>(surface, view) {
    override fun getEventName() = "top$event"

    override fun getEventData(): WritableMap = data ?: Arguments.createMap()
}
