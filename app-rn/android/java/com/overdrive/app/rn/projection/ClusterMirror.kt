package com.overdrive.app.rn.projection

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Outline
import android.graphics.SurfaceTexture
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.overdrive.app.ui.view.ClusterViewMirrorClient
import com.overdrive.app.ui.view.ProjectionBoundsView
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/**
 * The live picture of the driver cluster, with the resize frame and the touches over it (ProjectionFragment's
 * TextureView and ProjectionBoundsView). The daemon draws into this view's Surface, so the order here is the
 * classic one: detach before a resize or release, a fresh Surface for every attach.
 */
@SuppressLint("ViewConstructor")
class ClusterMirror(private val context: ThemedReactContext) : FrameLayout(context), LifecycleEventListener {
    var report: (event: String, data: WritableMap) -> Unit = { _, _ -> }

    var active = false
        set(on) {
            if (field == on) return
            field = on
            refreshWanted()
        }
    var casting = false
        set(on) {
            if (field == on) return
            field = on
            if (!on) stop()
        }
    var hosted = false
    var scale = ClusterViewMirrorClient.SCALE_FIT
        set(mode) {
            if (field == mode) return
            field = mode
            // The mapping only changes with a full stop and a new attach.
            if (state == ClusterViewMirrorClient.STATE_ACTIVE) restart() else arm()
        }
    val frame = ProjectionBoundsView(context)
    private var panel: IntArray? = null
    private var box: IntArray? = null

    private val texture = TextureView(context)
    private val session = ClusterViewMirrorClient.newSessionId()
    private val main = Handler(Looper.getMainLooper())
    private val mirrorIo = Executors.newSingleThreadExecutor()
    private val keyIo = Executors.newSingleThreadExecutor()
    private val surfaceLock = Any()
    private val attaching = AtomicBoolean(false)
    private val attachAgain = AtomicBoolean(false)
    private var hostResumed = true
    private var pendingRestart: Runnable? = null
    private var receiving = false
    @Volatile private var closed = false
    @Volatile private var wanted = false
    @Volatile private var surface: Surface? = null
    @Volatile private var generation = 0L
    @Volatile private var state = ClusterViewMirrorClient.STATE_STOPPED

    /** The daemon hands its Binder over by broadcast when it can't register it; only it holds DUMP here. */
    private val binder = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            ClusterViewMirrorClient.offerBinder(intent?.extras?.getBinder(ClusterViewMirrorClient.EXTRA_BINDER))
            if (wanted && casting && !ClusterViewMirrorClient.isSessionActive(session)) armIfIdle()
        }
    }

    init {
        val radius = 8 * resources.displayMetrics.density
        outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) = outline.setRoundRect(0, 0, view.width, view.height, radius)
        }
        clipToOutline = true
        addView(texture, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        addView(frame, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        wireTexture()
        wireFrame()
        context.addLifecycleEventListener(this)
    }

    // ---- What the page asks ----

    fun setPanel(width: Int, height: Int) {
        panel = intArrayOf(width, height)
    }

    fun setBox(rect: IntArray?) {
        box = rect
    }

    /** The frame's size and place, once a whole set of props is in; a drag in progress keeps its own. */
    fun applyFrame() {
        panel?.let { frame.setClusterSize(it[0], it[1]) }
        if (!frame.isAdjusting()) box?.let { frame.setWindowRect(it[0], it[1], it[2], it[3]) }
    }

    /** Attaches again unless the picture is up (each status poll asks; a daemon restart ends the session). */
    fun check() {
        if (live()) return
        armIfIdle()
    }

    fun restart() {
        if (!wanted || !casting) return
        prepareForResize()
        scheduleRestart()
    }

    fun key(code: Int) {
        if (hosted || closed || code !in KEYS) return
        val at = SystemClock.uptimeMillis()
        val epoch = ClusterViewMirrorClient.currentInputEpoch()
        runCatching {
            keyIo.execute {
                if (!ClusterViewMirrorClient.key(session, code, at, epoch)) post { report("KeyRefused", Arguments.createMap()) }
            }
        }
    }

    fun close() {
        if (closed) return
        closed = true
        report = { _, _ -> }
        context.removeLifecycleEventListener(this)
        active = false
        main.removeCallbacksAndMessages(null)
        detachAndRelease()
        mirrorIo.shutdown()
        keyIo.shutdownNow()
    }

    override fun onHostResume() {
        hostResumed = true
        refreshWanted()
    }

    override fun onHostPause() {
        hostResumed = false
        refreshWanted()
    }

    override fun onHostDestroy() = Unit

    private fun refreshWanted() {
        val now = active && hostResumed && !closed
        if (now == wanted) return
        wanted = now
        listen(now)
        if (now) arm() else stop()
    }

    private fun stop() {
        cancelRestart()
        detach()
    }

    private fun listen(on: Boolean) {
        if (on == receiving) return
        try {
            if (on) {
                @Suppress("UnspecifiedRegisterReceiverFlag")
                context.registerReceiver(
                    binder, IntentFilter(ClusterViewMirrorClient.ACTION_PUBLISH), Manifest.permission.DUMP, null,
                )
            } else context.unregisterReceiver(binder)
            receiving = on
        } catch (t: Throwable) {
            Log.w(TAG, "mirror binder receiver failed", t)
            if (!on) receiving = false
        }
    }

    private fun live() =
        state == ClusterViewMirrorClient.STATE_ACTIVE && ClusterViewMirrorClient.isSessionActive(session)

    // ---- The picture ----

    private fun wireTexture() {
        texture.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(st: SurfaceTexture, w: Int, h: Int) {
                replaceSurface(st, w, h)
                arm()
            }

            override fun onSurfaceTextureSizeChanged(st: SurfaceTexture, w: Int, h: Int) {
                prepareForResize()
                // Only the buffer: the restart makes the new Surface at the settled size.
                pin(st, w, h)
                scheduleRestart()
            }

            override fun onSurfaceTextureDestroyed(st: SurfaceTexture): Boolean {
                cancelRestart()
                // Android may free it only once the daemon has let go; otherwise it is released after the detach.
                return detachAndRelease { runCatching { st.release() } }
            }

            override fun onSurfaceTextureUpdated(st: SurfaceTexture) = Unit
        }
    }

    private fun pin(st: SurfaceTexture, w: Int, h: Int) = st.setDefaultBufferSize(w.coerceAtLeast(1), h.coerceAtLeast(1))

    private fun replaceSurface(st: SurfaceTexture, w: Int, h: Int) {
        pin(st, w, h)
        generation++
        synchronized(surfaceLock) {
            surface?.let { runCatching { it.release() } }
            surface = Surface(st)
        }
    }

    /** Retries must not queue one that would tear down the picture an attach is about to bring up. */
    private fun armIfIdle() {
        // The running attach publishes its result before it clears the flag, so look again after it.
        if (attaching.get() || live()) return
        arm()
    }

    private fun arm() {
        if (!wanted || !casting || pendingRestart != null) return
        if (synchronized(surfaceLock) { surface?.isValid != true }) return
        val (w, h) = texture.width to texture.height
        if (w <= 0 || h <= 0) return
        val mode = if (hosted) ClusterViewMirrorClient.SCALE_FIT else scale
        val of = generation
        if (!attaching.compareAndSet(false, true)) {
            attachAgain.set(true)
            return
        }
        val queued = onMirror {
            try {
                if (!wanted || !casting || of != generation) return@onMirror
                val result = synchronized(surfaceLock) {
                    val out = surface
                    if (out != null && out.isValid && of == generation) {
                        ClusterViewMirrorClient.attach(session, out, 0, 0, w, h, mode)
                    } else ClusterViewMirrorClient.STATE_STOPPED
                }
                if (wanted && of == generation) {
                    state = result
                    main.post { if (wanted && of == generation) reportState(result) }
                }
            } finally {
                attaching.set(false)
                if (attachAgain.getAndSet(false)) main.post { arm() }
            }
        }
        if (!queued) attaching.set(false)
    }

    private fun reportState(value: Int) =
        report("Mirror", Arguments.createMap().apply { putInt("state", value) })

    /** Attaches still waiting see the new generation and do nothing. */
    private fun detach(wait: Boolean = false): Boolean {
        attachAgain.set(false)
        generation++
        state = ClusterViewMirrorClient.STATE_STOPPED
        val task = { ClusterViewMirrorClient.detach(session) }
        if (!wait) {
            onMirror(task)
            return true
        }
        return try {
            mirrorIo.submit(task).get(DETACH_TIMEOUT_MS, TimeUnit.MILLISECONDS)
            true
        } catch (t: Throwable) {
            Log.w(TAG, "mirror detach not confirmed", t)
            false
        }
    }

    /** True when the Surface was released here; otherwise its release waits behind the detach. */
    private fun detachAndRelease(also: () -> Unit = {}): Boolean {
        val release = {
            synchronized(surfaceLock) {
                surface?.let { runCatching { it.release() } }
                surface = null
            }
            also()
        }
        if (!mirrorIo.isShutdown && !detach(wait = true) && onMirror(release)) return false
        // Shut down: close() already queued the detach and the release of the Surface.
        if (mirrorIo.isShutdown && !awaitIdle()) return false
        release()
        return true
    }

    private fun awaitIdle() =
        runCatching { mirrorIo.awaitTermination(DETACH_TIMEOUT_MS, TimeUnit.MILLISECONDS) }.getOrDefault(false)

    private fun prepareForResize() {
        cancelRestart()
        if (wanted && casting) detach()
    }

    private fun scheduleRestart() {
        if (!wanted || !casting) return
        cancelRestart()
        val run = object : Runnable {
            override fun run() {
                if (pendingRestart !== this) return
                pendingRestart = null
                val st = texture.surfaceTexture ?: return
                if (!texture.isAvailable || texture.width <= 0 || texture.height <= 0) return
                replaceSurface(st, texture.width, texture.height)
                arm()
            }
        }
        pendingRestart = run
        main.postDelayed(run, RESTART_DELAY_MS)
    }

    private fun cancelRestart() {
        pendingRestart?.let(main::removeCallbacks)
        pendingRestart = null
    }

    private fun onMirror(task: () -> Unit): Boolean = try {
        mirrorIo.execute(task)
        true
    } catch (_: RejectedExecutionException) {
        false
    }

    // ---- The frame and touches ----

    private fun wireFrame() {
        frame.onWindowChanged = { l, t, r, b, commit ->
            report("Window", Arguments.createMap().apply {
                putInt("l", l)
                putInt("t", t)
                putInt("r", r)
                putInt("b", b)
                putBoolean("commit", commit)
            })
        }
        frame.onTap = { x, y ->
            report("Touch", Arguments.createMap().apply {
                putString("type", "tap")
                putDouble("sx", x * width)
                putDouble("sy", y * height)
            })
        }
        frame.onSwipe = { x1, y1, x2, y2, ms ->
            report("Touch", Arguments.createMap().apply {
                putString("type", "swipe")
                putDouble("sx", x1 * width)
                putDouble("sy", y1 * height)
                putDouble("sx2", x2 * width)
                putDouble("sy2", y2 * height)
                putInt("ms", ms)
            })
        }
        frame.onTouchFrame = stream@{ event ->
            val down = event.actionMasked == MotionEvent.ACTION_DOWN
            if (hosted || (down && !ClusterViewMirrorClient.supportsTouchStream(session))) return@stream false
            // A refused press stays claimed: it must not be sent again as a tap.
            ClusterViewMirrorClient.touch(session, event, frame.width, frame.height, 0, 0, width, height) || down
        }
        frame.onTouchCancel = { ClusterViewMirrorClient.cancelTouch(session) }
    }

    /** A touch the frame takes is not the page's: nothing around it scrolls or presses. */
    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        if (frame.mode != ProjectionBoundsView.Mode.IDLE) when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> NativeGestureUtil.notifyNativeGestureStarted(this, event)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> NativeGestureUtil.notifyNativeGestureEnded(this, event)
        }
        return super.dispatchTouchEvent(event)
    }

    private companion object {
        const val TAG = "RnClusterMirror"
        const val DETACH_TIMEOUT_MS = 1_000L
        const val RESTART_DELAY_MS = 250L
        val KEYS = setOf(
            KeyEvent.KEYCODE_BACK, KeyEvent.KEYCODE_HOME, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_VOLUME_UP,
        )
    }
}
