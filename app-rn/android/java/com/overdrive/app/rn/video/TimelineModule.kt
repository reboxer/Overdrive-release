package com.overdrive.app.rn.video

import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.FrameLayout
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.overdrive.app.ui.timeline.TimelinePrefs

/** Brings the session's views into the page's slots, whichever of the two is there first. Main thread only. */
class TimelineStage {
    private val slots = arrayOfNulls<TimelineSlot>(2)
    var session: TimelineSession? = null
        set(value) {
            field = value
            fill()
        }

    fun attach(which: Int, slot: TimelineSlot) {
        slots[which] = slot
        fill()
    }

    fun detach(which: Int, slot: TimelineSlot) {
        if (slots[which] === slot) slots[which] = null
        slot.show(null)
    }

    private fun fill() {
        slots[VIDEO]?.show(session?.box)
        slots[STRIP]?.show(session?.stripView)
    }

    companion object {
        const val VIDEO = 0
        const val STRIP = 1
    }
}

class TimelineSlotManager(private val viewName: String, private val stage: TimelineStage, private val which: Int) :
    SimpleViewManager<TimelineSlot>() {
    override fun getName() = viewName

    override fun createViewInstance(context: ThemedReactContext) = TimelineSlot(context).also { stage.attach(which, it) }

    override fun onDropViewInstance(view: TimelineSlot) {
        stage.detach(which, view)
        super.onDropViewInstance(view)
    }
}

class TimelineSlot(context: ThemedReactContext) : FrameLayout(context) {
    // React Native lays this view out itself: a child asking for a layout gets it here.
    private val fit: Runnable? = Runnable {
        measure(
            MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
        )
        layout(left, top, right, bottom)
    }

    override fun requestLayout() {
        super.requestLayout()
        // Null when the superclass is still being set up.
        fit?.let {
            removeCallbacks(it)
            post(it)
        }
    }

    fun show(view: View?) {
        if (view != null && view.parent === this) return
        removeAllViews()
        if (view == null) return
        (view.parent as? FrameLayout)?.removeView(view)
        addView(view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    }
}

/** OverDriveTimeline: the Recordings timeline's actions and state; its picture and strip as two views. */
internal class TimelineModule(private val context: ReactApplicationContext, private val stage: TimelineStage) :
    ReactContextBaseJavaModule(context), LifecycleEventListener {
    override fun getName() = "OverDriveTimeline"

    private val main = Handler(Looper.getMainLooper())
    private val state = HashMap<String, Any?>()
    private val changed = LinkedHashMap<String, Any?>()
    private val flush = Runnable {
        val map = Arguments.makeNativeMap(mapOf("state" to HashMap(changed)))
        changed.clear()
        context.emitDeviceEvent(EVENT, map)
    }

    private val ui = object : TimelineSession.Ui {
        override fun set(key: String, value: Any?) {
            if (state.containsKey(key) && state[key] == value) return
            state[key] = value
            if (changed.isEmpty()) main.post(flush)
            changed[key] = value
        }

        override fun toast(text: String, kind: String) =
            context.emitDeviceEvent(EVENT, Arguments.makeNativeMap(mapOf("toast" to mapOf("text" to text, "kind" to kind))))

        override fun openLive() = context.emitDeviceEvent(EVENT, Arguments.makeNativeMap(mapOf("live" to true)))
    }

    init {
        context.addLifecycleEventListener(this)
    }

    private fun act(block: TimelineSession.() -> Unit) {
        main.post { stage.session?.block() }
    }

    /**
     * Starts at [at] and plays (0: where it was left, paused); [end] sets the zoom; [sound] is "on", "off" or ""
     * (no choice made: as clips are recorded). State follows as events.
     */
    @ReactMethod
    fun open(at: Double, end: Double, sound: String) {
        main.post {
            stage.session?.close()
            main.removeCallbacks(flush)
            state.clear()
            changed.clear()
            val session = TimelineSession(context.currentActivity ?: return@post, ui)
            session.start(at.toLong(), end.toLong(), if (sound.isEmpty()) null else sound == "off")
            stage.session = session
        }
    }

    @ReactMethod
    fun close() {
        main.post {
            stage.session?.close()
            stage.session = null
        }
    }

    /** False while the page or the timeline is out of sight: it pauses and stops asking the car. */
    @ReactMethod
    fun setShown(on: Boolean) = act { setShown(on) }

    @ReactMethod
    fun jump(at: Double, play: Boolean) = act { jumpTo(at.toLong(), play) }

    @ReactMethod
    fun pickDay(day: String) = act { pickDay(day) }

    @ReactMethod
    fun refreshDays() = act { refreshDays() }

    @ReactMethod
    fun togglePlay() = act { togglePlay() }

    @ReactMethod
    fun step(by: Int) = act { step(by) }

    @ReactMethod
    fun toNextFootage() = act { toNextFootage() }

    @ReactMethod
    fun switchSource() = act { switchSource() }

    @ReactMethod
    fun setFilter(key: String) = act { setFilter(key) }

    @ReactMethod
    fun setSpan(ms: Double) = act { setSpan(ms.toLong()) }

    @ReactMethod
    fun setSpeed(speed: Int) = act { setPlaybackSpeed(speed) }

    @ReactMethod
    fun setSkipQuiet(on: Boolean) = act { setSkipQuiet(on) }

    @ReactMethod
    fun setContinueNext(on: Boolean) = act { setContinueNext(on) }

    @ReactMethod
    fun setDashcamDefault(on: Boolean) = act { setDashcamDefault(on) }

    @ReactMethod
    fun setMenuOpen(open: Boolean) = act { setMenuOpen(open) }

    @ReactMethod
    fun keepControls() = act { keepControls() }

    @ReactMethod
    fun retry() = act { retry() }

    /** Opens the share sheet for the clip under the playhead. Resolves "" when it did, else why not. */
    @ReactMethod
    fun share(title: String, promise: Promise) {
        main.post {
            val session = stage.session ?: return@post promise.resolve("unavailable")
            session.clipToShare { file, problem ->
                if (file == null) return@clipToShare promise.resolve(problem ?: "failed")
                promise.resolve(runCatching {
                    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
                    val intent = Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    context.currentActivity!!.startActivity(Intent.createChooser(intent, title))
                    ""
                }.getOrDefault("failed"))
            }
        }
    }

    /** Whether Recordings opens as the timeline: the last choice of List | Timeline. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun remembered(): Boolean = TimelinePrefs.isTimelineRemembered(context)

    @ReactMethod
    fun remember(timeline: Boolean) = TimelinePrefs.setTimelineRemembered(context, timeline)

    override fun onHostPause() {
        stage.session?.onHostPause()
    }

    override fun onHostResume() {
        stage.session?.onHostResume()
    }

    override fun onHostDestroy() {
        stage.session?.close()
        stage.session = null
    }

    override fun invalidate() {
        context.removeLifecycleEventListener(this)
        main.post { onHostDestroy() }
        super.invalidate()
    }

    private companion object {
        const val EVENT = "OverDriveTimeline"
    }
}
