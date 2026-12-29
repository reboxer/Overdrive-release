package com.overdrive.app.rn.car

import android.annotation.SuppressLint
import android.content.Context
import android.view.Choreographer
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.Surface
import android.view.SurfaceView
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.google.android.filament.Engine
import com.google.android.filament.android.UiHelper
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin
import org.json.JSONArray
import org.json.JSONObject

/**
 * The 3D car that turns: messages, fingers and time. What is drawn is in [FilamentStage]. A SurfaceView goes straight to
 * the screen; a TextureView is copied into the app's own picture first.
 */
@SuppressLint("ViewConstructor")
internal class CarFilamentView(context: Context, backend: Engine.Backend, private var report: (String) -> Unit) :
    SurfaceView(context), CarDrawing, Choreographer.FrameCallback {
    private val stage = FilamentStage(backend)
    private val marks = CarMarks(stage)
    private val surface = UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK)
    private var closed = false
    private var ticking = false
    private var drawn = 0
    private var last = 0L
    private var now = 0.0

    /** Until then it turns and pulses; after that only what changes is drawn. */
    private var awakeUntil = 0.0
    private var stale = true

    private var loads = 0
    private var here = false
    private var loading = false
    private var still = false
    private var paint = linear("#E8E8EC")
    private var doors = emptySet<String>()
    private var windows = emptySet<String>()
    private var air = false
    private var seats = emptyList<String?>()
    private var flashing: Tween? = null
    private var pulsing: Tween? = null

    // Around, and down from straight above; what the finger asks for is followed softly.
    private var around = 0.654
    private var down = 1.216
    private var toAround = around
    private var toDown = down
    private var far = 8.062
    private var turning = true
    private var fingerX = 0f
    private var fingerY = 0f
    private val pinch = ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(detector: ScaleGestureDetector): Boolean {
                far = (far / detector.scaleFactor).coerceIn(3.0, 12.0)
                return true
            }
        },
    )

    init {
        // Else a drag soon after a tap or another drag would zoom too.
        pinch.isQuickScaleEnabled = false
        surface.renderCallback = object : UiHelper.RendererCallback {
            override fun onNativeWindowChanged(window: Surface) {
                stage.attach(window, surface.swapChainFlags)
                redraw()
            }

            override fun onDetachedFromSurface() = stage.detach()

            override fun onResized(width: Int, height: Int) {
                stage.resize(width, height)
                redraw()
            }
        }
        surface.attachTo(this)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (loads == 0) report("""{"state":"ready"}""")
        wake()
    }

    // ---- What it is told

    override fun post(text: String) {
        if (closed) return
        val message = JSONObject(text)
        message.optJSONObject("effect")?.let { if (here) play(it).also { wake() } }
        message.optJSONObject("set")?.let(::set)
    }

    private fun set(m: JSONObject) {
        if (m.has("color")) paint = linear(m.getString("color"))
        if (m.has("background")) stage.background(rgb(m.getString("background")))
        if (m.has("model")) load(m.optJSONObject("model"))
        if (m.has("color")) applyPaint()
        if (m.has("doors")) doors = m.getJSONArray("doors").texts().filterNotNull().toSet()
        if (m.has("windows")) windows = m.getJSONArray("windows").texts().filterNotNull().toSet()
        if (m.has("ac")) air = m.getBoolean("ac")
        if (m.has("seats")) seats = m.getJSONArray("seats").texts()
        if (m.has("still")) still = m.getBoolean("still")
        showMarks()
        wake()
    }

    private fun JSONArray.texts() = List(length()) { if (isNull(it)) null else getString(it) }

    private fun showMarks() {
        if (here) marks.show(doors, windows, air, seats)
    }

    private fun applyPaint() {
        flashing = null
        stage.paint(paint)
        stage.glowUnder(paint)
    }

    private fun load(model: JSONObject?) {
        val mine = ++loads
        marks.clear()
        flashing = null
        pulsing = null
        here = false
        stage.unload()
        loading = model != null
        if (model == null) return
        val current = { !closed && mine == loads }
        val fail = { why: String ->
            if (current()) {
                // Whatever still arrives is too late.
                loads++
                loading = false
                report("""{"state":"error","why":"$why"}""")
            }
        }
        postDelayed({ if (!here) fail("timeout") }, LOAD_MS)
        val percent = { percent: Int -> if (current()) report("""{"state":"progress","percent":$percent}""") }
        ReadyCar.open(this, model, percent) { car ->
            if (!current()) return@open
            if (car == null || !stage.load(car)) return@open fail("load")
            applyPaint()
            wake()
        }
    }

    // ---- Short effects

    private fun flash(color: FloatArray, seconds: Float, repeats: Int) {
        flashing = Tween(seconds, Tween.out, repeats, { stage.paint(paint) }) { stage.paint(paint, color, it) }
    }

    private fun pulse(by: Float, seconds: Float) {
        pulsing = Tween(seconds, Tween.out, 1) { stage.swell(1 + (by - 1) * it) }
    }

    private fun play(e: JSONObject) {
        val open = e.optBoolean("open")
        when (e.getString("kind")) {
            "unlock" -> { flash(WHITE, 0.12f, 3); pulse(1.02f, 0.2f) }
            "lock" -> { flash(linear("#FF0055"), 0.12f, 1); pulse(0.98f, 0.15f) }
            "lights" -> flash(WHITE, 0.08f, 5)
            "flash" -> flash(linear(e.getString("color")), e.getDouble("intensity").toFloat(), e.getInt("count"))
            "sonar" -> {
                val at = e.getJSONArray("at")
                marks.sonar(FloatArray(3) { at.getDouble(it).toFloat() }, rgb(e.getString("color")))
            }
            "trunk" -> {
                val at = floatArrayOf(0f, 0.8f, -2.2f)
                marks.sonar(at, if (open) paint else CarMarks.RED)
                if (open) postDelayed({ if (!closed && here) marks.sonar(at, paint) }, 200)
            }
            "window" -> CarMarks.WINDOWS[e.getString("area")]?.let { marks.sonar(it, if (open) CarMarks.BLUE else paint) }
        }
    }

    // ---- Time

    override fun onWindowVisibilityChanged(visibility: Int) {
        super.onWindowVisibilityChanged(visibility)
        wake()
    }

    private fun wake() {
        awakeUntil = now + AWAKE
        redraw()
    }

    private fun redraw() {
        stale = true
        tick()
    }

    private fun tick() {
        if (ticking || closed || windowVisibility != VISIBLE || (still && !loading)) return
        ticking = true
        Choreographer.getInstance().postFrameCallback(this)
    }

    override fun doFrame(time: Long) {
        ticking = false
        if (closed) return
        // Half the pictures: enough for a slow turn, and the car has other work.
        if (time - last < 32_000_000) return tick()
        val seconds = minOf((time - last) / 1e9, 0.1)
        last = time
        now += seconds
        if (stage.arrive()) {
            here = true
            loading = false
            showMarks()
            awakeUntil = now + AWAKE
            report("""{"state":"loaded"}""")
        }
        val awake = now < awakeUntil
        var moves = marks.step(now, awake) || awake || loading
        flashing?.let { if (!it.step(now) && flashing === it) flashing = null }
        pulsing?.let { if (!it.step(now) && pulsing === it) pulsing = null }
        moves = turn(seconds, awake) || moves || flashing != null || pulsing != null
        if (surface.isReadyToRender) {
            stale = !stage.draw(time)
            if (!stale && here && ++drawn == PROOF) FilamentSupport.works(context)
            moves = moves || stale
        }
        if (moves) tick()
    }

    /** False once it has come to rest. */
    private fun turn(seconds: Double, awake: Boolean): Boolean {
        if (turning && awake) toAround -= 2 * PI / 60 * 0.3 * seconds
        val near = 1 - exp(-seconds * 5)
        around += (toAround - around) * near
        down += (toDown - down) * near
        stage.look(far * sin(down) * sin(around), far * cos(down), far * sin(down) * cos(around))
        return abs(toAround - around) > 0.0005 || abs(toDown - down) > 0.0005
    }

    // ---- Fingers

    /** One turns the car, two bring it nearer, and nothing around it scrolls. */
    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        pinch.onTouchEvent(event)
        wake()
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                NativeGestureUtil.notifyNativeGestureStarted(this, event)
                turning = false
            }
            MotionEvent.ACTION_MOVE -> drag(event)
            MotionEvent.ACTION_UP -> {
                // A quick finger's last stretch comes with its leaving.
                drag(event)
                NativeGestureUtil.notifyNativeGestureEnded(this, event)
            }
            MotionEvent.ACTION_CANCEL -> NativeGestureUtil.notifyNativeGestureEnded(this, event)
        }
        // The finger that stays, when one of two leaves.
        val stays = if (event.actionMasked == MotionEvent.ACTION_POINTER_UP && event.actionIndex == 0) 1 else 0
        fingerX = event.getX(stays)
        fingerY = event.getY(stays)
        return true
    }

    private fun drag(event: MotionEvent) {
        if (event.pointerCount != 1 || height == 0) return
        toAround -= (event.x - fingerX) / height * 2 * PI
        // Never from straight above, never from below.
        toDown = (toDown - (event.y - fingerY) / height * 2 * PI).coerceIn(PI * 0.2, PI * 0.48)
    }

    override fun close() {
        if (closed) return
        closed = true
        report = {}
        Choreographer.getInstance().removeFrameCallback(this)
        marks.clear()
        surface.detach()
        stage.close()
    }

    private companion object {
        const val LOAD_MS = 60_000L
        const val PROOF = 30
        const val AWAKE = 20.0
        val WHITE = floatArrayOf(1f, 1f, 1f)
    }
}
