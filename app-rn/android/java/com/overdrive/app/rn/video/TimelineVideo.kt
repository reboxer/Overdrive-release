package com.overdrive.app.rn.video

import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.view.MotionEvent
import android.view.Surface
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
import com.overdrive.app.rn.core.background as worker
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.ui.timeline.ClipSpec
import com.overdrive.app.ui.timeline.ClipSpecLoader
import com.overdrive.app.ui.timeline.TimelineApiClient
import com.overdrive.app.ui.timeline.TlCameraLabelsView
import com.overdrive.app.ui.timeline.TlPlayerBox
import com.overdrive.app.ui.timeline.TlSegment
import com.overdrive.app.ui.timeline.TlWindow
import com.overdrive.app.ui.timeline.player.DashcamFollower
import com.overdrive.app.ui.timeline.player.PlaybackPlan
import com.overdrive.app.ui.timeline.player.TimelinePlayer
import com.overdrive.app.ui.timeline.view.TimelineVideoView
import com.overdrive.app.ui.view.PlaybackDewarp
import com.overdrive.app.ui.view.ZoomableVideoView.Quadrant
import org.json.JSONObject

/** OverDriveTimelineVideo: what plays the Recordings timeline (Engine.android.tsx). The page keeps the rules. */
class TimelineVideoManager : SimpleViewManager<TimelineVideo>() {
    override fun getName() = "OverDriveTimelineVideo"

    override fun createViewInstance(context: ThemedReactContext) = TimelineVideo(context)

    override fun onDropViewInstance(view: TimelineVideo) {
        view.close()
        super.onDropViewInstance(view)
    }

    @ReactProp(name = "shown")
    fun setShown(view: TimelineVideo, on: Boolean) = view.setShown(on)

    @ReactProp(name = "speed", defaultInt = 1)
    fun setSpeed(view: TimelineVideo, speed: Int) = view.setSpeed(speed)

    @ReactProp(name = "skipQuiet")
    fun setSkipQuiet(view: TimelineVideo, on: Boolean) = view.setSkipQuiet(on)

    @ReactProp(name = "continueNext")
    fun setContinueNext(view: TimelineVideo, on: Boolean) = view.player.setContinueAcrossGaps(on)

    @ReactProp(name = "prefer")
    fun setPrefer(view: TimelineVideo, type: String?) = view.setPrefer(type)

    @ReactProp(name = "compose")
    fun setCompose(view: TimelineVideo, on: Boolean) = view.setCompose(on)

    @ReactProp(name = "composable")
    fun setComposable(view: TimelineVideo, on: Boolean) = view.setComposable(on)

    @ReactProp(name = "muted")
    fun setMuted(view: TimelineVideo, on: Boolean) = view.player.setMuted(on)

    @ReactProp(name = "names")
    fun setNames(view: TimelineVideo, on: Boolean) = view.setNames(on)

    @ReactProp(name = "controls", defaultBoolean = true)
    fun setControls(view: TimelineVideo, on: Boolean) {
        view.controls = on
    }

    /** Front, right, rear, left. */
    @ReactProp(name = "cameraNames")
    fun setCameraNames(view: TimelineVideo, names: ReadableArray?) =
        view.labels.setNames(CAMERAS.withIndex().associate { (i, q) -> q to names?.getString(i).orEmpty() })

    override fun receiveCommand(view: TimelineVideo, command: String, args: ReadableArray?) =
        view.command(command, args)

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any> =
        mapOf("topEngine" to mapOf("registrationName" to "onEngine"))
}

private val CAMERAS = listOf(Quadrant.FRONT, Quadrant.RIGHT, Quadrant.REAR, Quadrant.LEFT)

/** The classic timeline's player and picture, with the dashcam view that joins two clips. Main thread only. */
class TimelineVideo(private val react: ThemedReactContext) : FrameLayout(react) {
    private val main = Handler(Looper.getMainLooper())
    private val specs = ClipSpecLoader()
    private val video = TimelineVideoView(react)
    val labels = TlCameraLabelsView(react)
    val player = TimelinePlayer(react, PlayerEvents())
    private val follower = createFollower()
    var controls = true

    private var closed = false
    private var segments: List<TlSegment> = emptyList()
    private var position = 0L
    private var state = TimelinePlayer.State.IDLE
    private var current: TlSegment? = null
    private var shown = false
    /** A move ended where there is no footage: showing it again must not run that move once more. */
    private var held = false
    private var surface: Surface? = null
    private var detached = false
    private var speed = 1
    private var skipQuiet = false
    private var families: List<String> = emptyList()
    private var family: String? = null
    private var camera = Quadrant.ALL
    private var missingIn: String? = null
    private var dewarp = -1

    // The dashcam view: the player shows the 360° clip, the follower adds the windshield clip.
    private var supported = false
    private var compose = false
    private var composable = false
    private var composing = DashcamFollower.Compose.PENDING
    private var prefer: String? = null
    private var preferApplied: String? = UNSET
    private var checkedAt = 0L
    private var sourcesSent: List<Any>? = null

    private val fadeIn = Runnable { labels.animate().alpha(1f).setDuration(FADE_MS).start() }
    // React Native lays this view out itself: a child asking for a layout gets it here.
    private val fit: Runnable? = Runnable {
        measure(
            MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
        )
        layout(left, top, right, bottom)
    }

    init {
        val match = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        val box = TlPlayerBox(react).apply { theater = true }
        box.setBackgroundColor(Color.BLACK)
        box.addView(video, match)
        box.addView(labels, match)
        addView(box, match)
        box.revealOnTap = { !controls }
        box.onTouchObserved = { if (it.actionMasked == MotionEvent.ACTION_DOWN) emit("touch") }
        video.onDecoderSurface = { next ->
            surface = next
            if (shown || !detached) player.setOutput(next)
        }
        video.onDecoderSurfaceLost = {
            surface = null
            player.setOutput(null)
        }
        video.onCameraTapped = ::onCameraTapped
        video.onTilesChanged = labels::setTiles
        video.onFollowerSurfaceLost = { follower.onSurfaceLost() }
        player.setFrameSink(video)
        player.setSpecProvider { specs.specFor(it) }
        worker.execute {
            val ok = DashcamFollower.supported()
            main.post {
                if (closed) return@post
                supported = ok
                applyCompose()
            }
        }
    }

    override fun requestLayout() {
        super.requestLayout()
        // Null when the superclass is still being set up.
        fit?.let {
            removeCallbacks(it)
            post(it)
        }
    }

    fun close() {
        if (closed) return
        closed = true
        main.removeCallbacksAndMessages(null)
        // Before the view: its decoder stops before the renderer frees the Surface it draws into.
        runCatching { follower.release() }
        video.onFollowerSurfaceLost = null
        runCatching { player.setFrameSink(null) }
        runCatching { player.release() }
        video.onDecoderSurface = null
        video.onDecoderSurfaceLost = null
        video.onCameraTapped = null
        video.onTilesChanged = null
        runCatching { video.release() }
        specs.release()
    }

    // ---- commands

    /** In the order they came, also when the data before them is still being read. */
    fun command(name: String, args: ReadableArray?) {
        if (name == "setData") {
            val json = args?.getString(0) ?: return
            READER.execute {
                val data = runCatching { Data(JSONObject(json)) }.getOrNull() ?: return@execute
                main.post { if (!closed) setData(data) }
            }
            return
        }
        val at = if (args != null && args.size() > 0) args.getDouble(0).toLong() else 0L
        val on = args != null && args.size() > 1 && args.getBoolean(1)
        READER.execute { main.post { if (!closed) run(name, at, on) } }
    }

    private fun run(name: String, at: Long, on: Boolean) {
        if (name != "pause") held = false
        when (name) {
            "seek" -> player.seekTo(at, true)
            "play" -> player.play()
            "pause" -> player.pause()
            "beginScrub" -> player.beginScrub(on)
            "endScrub" -> player.endScrub(at)
            "follow" -> player.followFrom(at, on)
            "playFrom" -> player.playFrom(at)
        }
    }

    private class Data(o: JSONObject) {
        val window: TlWindow = TimelineApiClient.parseWindow(o, 0L, 0L)
        val live = o.optBoolean("recording")
        val loaded: LongArray = o.getJSONArray("loaded").let { a -> LongArray(a.length()) { a.getLong(it) } }
    }

    private fun setData(d: Data) {
        segments = d.window.segments
        player.setLive(d.live)
        player.setLoadedSpans(d.loaded)
        player.setSegments(segments)
        follower.setSegments(segments)
        recheck(now = true)
        player.setQuietHints(d.window.marks, d.window.road)
        prefetch(position)
    }

    // ---- props

    fun setShown(on: Boolean) {
        if (on == shown) return
        shown = on
        // No windshield decoding out of sight.
        follower.setVisible(on)
        if (on) {
            if (detached) surface?.let { player.setOutput(it) }
            detached = false
            readDewarp()
        } else if (!held) {
            // The decoder goes after a short grace: the list may need it.
            detached = true
            player.setOutput(null)
        }
    }

    fun setSpeed(next: Int) {
        speed = next
        player.setSpeed(next)
        paceChanged()
    }

    fun setSkipQuiet(on: Boolean) {
        skipQuiet = on
        player.setSkipQuietDriving(on)
        paceChanged()
    }

    // The dashcam view is only for slow playback.
    private fun paceChanged() {
        tellFollower()
        recheck(now = true)
    }

    fun setPrefer(type: String?) {
        prefer = type
        applyPrefer()
        sendSources()
    }

    fun setCompose(on: Boolean) {
        compose = on
        applyCompose()
    }

    fun setComposable(on: Boolean) {
        composable = on
        applyCompose()
    }

    fun setNames(on: Boolean) {
        labels.visibility = if (on) View.VISIBLE else View.INVISIBLE
    }

    // ---- the dashcam view

    private val wanted get() = compose && supported

    private fun applyCompose() {
        follower.setEnabled(wanted)
        applyPrefer()
        sendSources()
    }

    /** The player shows the 360° clips where the two can be joined, else the chosen kind. */
    private fun applyPrefer() {
        val blocked = composing == DashcamFollower.Compose.BLOCKED
        val want = if (wanted && !blocked && joinableAt(position)) null else prefer
        if (want == preferApplied) return
        // From the windshield clip straight to the joined picture, without the 360° one in between.
        if (want == null && preferApplied == WINDSHIELD && wanted && isWindshield(family))
            video.holdForComposite(COMPOSITE_HOLD_MS)
        preferApplied = want
        player.setPreferredSource(want)
    }

    /** What can be joined changes with the playhead, and as clips' details are read: looked at once a second. */
    private fun recheck(now: Boolean = false) {
        val at = SystemClock.uptimeMillis()
        if (!now && at - checkedAt < CHECK_MS) return
        checkedAt = at
        applyPrefer()
        sendSources()
    }

    private val composed get() =
        wanted && !isWindshield(family) && composing == DashcamFollower.Compose.COMPOSING

    /**
     * A 360° clip and a windshield clip at [wall], both with exact times, in formats that run here together. The
     * short seam between clips counts only to stay in the view, so it can't flicker there.
     */
    private fun joinableAt(wall: Long): Boolean {
        if (!supported || !composable || speed > 2 || skipQuiet) return false
        val seam = if (composing == DashcamFollower.Compose.COMPOSING) PlaybackPlan.SEAM_MS else 0L
        var around = false
        var windshield = false
        for (s in segments) {
            val end = s.end ?: continue
            if (!s.available || wall < s.start - seam || wall >= end + seam || s.spanSrc != "writer") continue
            if (PlaybackPlan.oem(s)) {
                if (!follower.pairBlockedFor(s)) windshield = true
            } else if (specs.cached(s)?.grid != null) around = true
            if (around && windshield) return true
        }
        return false
    }

    private fun isWindshield(name: String?) = name?.contains("oem", ignoreCase = true) == true

    private fun sendSources() {
        val now = listOf(families.size > 1, isWindshield(family), joinableAt(position), composed, supported)
        if (now == sourcesSent) return
        sourcesSent = now
        emit("sources") {
            listOf("several", "windshield", "offered", "composed", "supported")
                .forEachIndexed { i, key -> putBoolean(key, now[i]) }
        }
    }

    private fun createFollower(): DashcamFollower {
        val output = object : DashcamFollower.Output {
            override fun open(onSurface: (Surface?) -> Unit) = video.openFollowerInput(onSurface)
            override fun close() = video.closeFollowerInput()
            override fun setShown(on: Boolean) = video.setFollowerShown(on)
            override fun setVideoSize(w: Int, h: Int) = video.setFollowerVideoSize(w, h)
            override fun frames() = video.followerFrames()
            override fun frameNs() = video.followerFrameNs()
        }
        val leader = object : DashcamFollower.Leader {
            override fun wallNowMs() = player.wallNowMs()
            override fun clockRunning() = player.clockRunning
            override fun codec() = player.decoderConfig()
        }
        return DashcamFollower(output, leader, object : DashcamFollower.Listener {
            override fun onUnavailable() = onUi {
                supported = false
                applyCompose()
            }

            override fun onCompose(state: DashcamFollower.Compose) = onUi {
                composing = state
                if (state == DashcamFollower.Compose.BLOCKED) video.cancelCompositeHold()
                applyPrefer()
                sendSources()
            }
        })
    }

    private fun tellFollower() {
        val leader = when (state) {
            TimelinePlayer.State.PLAYING -> DashcamFollower.LeaderState.PLAYING
            TimelinePlayer.State.PAUSED -> DashcamFollower.LeaderState.PAUSED
            TimelinePlayer.State.BUFFERING -> DashcamFollower.LeaderState.BUFFERING
            TimelinePlayer.State.SCRUBBING -> DashcamFollower.LeaderState.SCRUBBING
            TimelinePlayer.State.ENDED -> DashcamFollower.LeaderState.ENDED
            else -> DashcamFollower.LeaderState.OTHER
        }
        follower.setLeaderState(leader, speed.toFloat(), skipQuiet)
    }

    // ---- what the player says

    private inner class PlayerEvents : TimelinePlayer.Listener {
        override fun onPosition(wallMs: Long, playing: Boolean) = onUi {
            position = wallMs
            // Paused steps: the follower answers at once rather than on its next look.
            if (!playing && wanted) follower.poke()
            recheck()
            emit("position") {
                putDouble("t", wallMs.toDouble())
                putBoolean("playing", playing)
            }
        }

        override fun onState(state: TimelinePlayer.State) = onUi {
            this@TimelineVideo.state = state
            tellFollower()
            emit("state") { putString("state", state.name.lowercase()) }
        }

        override fun onItemChanged(seg: TlSegment?, spec: ClipSpec?) = onUi { onClip(seg, spec) }

        override fun onSources(families: List<String>, active: String?) = onUi {
            this@TimelineVideo.families = families
            family = active
            sendSources()
        }

        override fun onGap(fromWall: Long, toWall: Long) = onUi {
            emit("gap") {
                putDouble("from", fromWall.toDouble())
                putDouble("to", toWall.toDouble())
            }
        }

        override fun onSeekGap(atWall: Long, nextWall: Long) = onUi {
            held = true
            emit("held") {
                putDouble("at", atWall.toDouble())
                if (nextWall > atWall) putDouble("next", nextWall.toDouble()) else putNull("next")
            }
        }

        override fun onSeekGapSkipped(atWall: Long, nextWall: Long) = onUi {
            emit("skipped") {
                putDouble("at", atWall.toDouble())
                putDouble("next", nextWall.toDouble())
            }
        }

        override fun onError(seg: TlSegment?, message: String) = onUi {
            val gone = message == TimelinePlayer.MSG_GONE || message == TimelinePlayer.MSG_CHANGED
            emit("error") {
                putString("code", if (gone) "gone" else "media")
                putString("id", seg?.id)
            }
        }

        override fun onVideoSize(w: Int, h: Int) = onUi { video.setVideoSize(w, h) }
        override fun onFollowDropped() = onUi { emit("dropped") }
        // The picture that matters never loses to the added one.
        override fun onDecoderError() = onUi { follower.onLeaderDecoderError() }
    }

    private fun onClip(seg: TlSegment?, spec: ClipSpec?) {
        current = seg
        val known = spec ?: seg?.let(specs::cached)
        follower.setLeader(seg, known?.grid != null)
        recheck(now = true)
        if (seg != null) {
            val layout = known ?: ClipSpecLoader.fallback(seg)
            // While it plays the player changes the layout on the exact frame.
            val running = state == TimelinePlayer.State.PLAYING || state == TimelinePlayer.State.BUFFERING
            if (!running) video.setClipSpecNow(layout)
            if (layout.single && camera != Quadrant.ALL && missingIn != seg.id) {
                missingIn = seg.id
                emit("missing") { putString("cam", camera.name.lowercase()) }
            }
            prefetch(seg.start)
        }
        emit("clip") { putString("id", seg?.id) }
    }

    private fun prefetch(wall: Long) {
        if (wall <= 0L) return
        specs.prefetch(
            segments.asSequence()
                .filter { it.available && it.end != null && it.end >= wall - PREFETCH_BACK_MS }
                .take(PREFETCH_COUNT)
                .toList(),
        )
    }

    /** How strongly the lens is corrected is a setting, which may have changed meanwhile. */
    private fun readDewarp() = worker.execute {
        val next = PlaybackDewarp.liveStrength()
        main.post {
            if (closed) return@post
            val changed = dewarp >= 0 && next != dewarp
            dewarp = next
            video.setDewarpStrength(next)
            if (!changed) return@post
            specs.invalidate()
            val seg = current ?: return@post
            specs.load(seg) { if (!closed && current?.id == seg.id) video.setClipSpecNow(it) }
        }
    }

    private fun onCameraTapped(q: Quadrant) {
        camera = q
        main.removeCallbacks(fadeIn)
        labels.animate().cancel()
        labels.alpha = 0f
        val calm = Settings.Global.getFloat(react.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
        main.postDelayed(fadeIn, if (calm) 0L else CAMERA_SETTLE_MS)
    }

    private fun onUi(block: () -> Unit) {
        if (Looper.myLooper() != Looper.getMainLooper()) main.post { if (!closed) block() }
        else if (!closed) block()
    }

    private fun emit(type: String, fill: WritableMap.() -> Unit = {}) {
        val data = Arguments.createMap().apply {
            putString("type", type)
            fill()
        }
        UIManagerHelper.getEventDispatcherForReactTag(react, id)
            ?.dispatchEvent(EngineEvent(UIManagerHelper.getSurfaceId(this), id, data))
    }

    private companion object {
        val READER = inOrder("OverDriveTimeline")
        const val UNSET = "\u0000unset"
        const val WINDSHIELD = "oemDashcam"
        const val CHECK_MS = 1_000L
        const val COMPOSITE_HOLD_MS = 4_000L
        const val FADE_MS = 200L
        const val CAMERA_SETTLE_MS = 350L
        const val PREFETCH_BACK_MS = 60_000L
        const val PREFETCH_COUNT = 6
    }
}

private class EngineEvent(surface: Int, view: Int, private val data: WritableMap) : Event<EngineEvent>(surface, view) {
    override fun getEventName() = "topEngine"

    // Every one counts: none stands for a later one.
    override fun canCoalesce() = false

    override fun getEventData() = data
}
