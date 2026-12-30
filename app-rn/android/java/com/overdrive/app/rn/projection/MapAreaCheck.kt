package com.overdrive.app.rn.projection

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.view.Display
import android.view.View
import android.view.WindowManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.R
import com.overdrive.app.ui.view.AaosMapAreaCheck
import com.overdrive.app.ui.view.AaosMapAreaCheck.MapArea
import com.overdrive.app.ui.view.AaosMapAreaCheck.ParkDecision
import com.overdrive.app.ui.view.AaosSelectedGearReader
import com.overdrive.app.util.AppLocaleContext
import com.overdrive.app.util.DaemonHttpClient
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * AaosMapAreaCheck without its dialogs: the outline on the cluster and the Park and map checks around it. The page
 * asks the questions. Same rules, limits and saved approvals. Main thread only.
 */
internal class MapAreaCheck(private val context: ReactApplicationContext) {
    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()
    private val displays = context.getSystemService(DisplayManager::class.java)
    private var gear: AaosSelectedGearReader? = null
    private var generation = 0L
    private var lastPark = 0L
    /** How long [lastPark] counts. */
    private var parkAge = 0L
    private var lastMapRequest = 0L
    private var mapDeadline = 0L
    private var window: WindowManager? = null
    private var marker: View? = null
    private var answer: ((String) -> Unit)? = null
    /** Layout and area of the last check that was shown to the end. */
    private var shown: Pair<String, MapArea>? = null

    private fun prefs(): SharedPreferences = context.getSharedPreferences("aaos_map_marker", Context.MODE_PRIVATE)

    private fun scope() = "v2.${Build.FINGERPRINT}.local:3"

    private fun target(): Display? = displays?.displays?.singleOrNull { AaosMapAreaCheck.isTarget(context, it) }

    private fun area(): MapArea = AaosMapAreaCheck.selectedArea(prefs().all, scope())

    fun snapshot(): WritableMap {
        val stored = prefs().all
        val area = area()
        val key = area.proofKey(scope())
        return Arguments.createMap().apply {
            putBoolean("available", target() != null)
            putBoolean("permission", Settings.canDrawOverlays(context))
            putString("selected", if (area == MapArea.RIGHT) "right" else "center")
            putBoolean("full", stored["$key.full"] == true)
            putBoolean("small", stored["$key.small"] == true)
        }
    }

    fun select(id: String) {
        cancel()
        val area = if (id == "right") MapArea.RIGHT else MapArea.CENTER
        prefs().edit().putString("${scope()}.selected", area.id).apply()
    }

    fun check(layout: String, confirmed: Boolean, done: (String) -> Unit) {
        cancel()
        val display = target()
        if (display == null || layout !in LAYOUTS || !Settings.canDrawOverlays(context)) return done("unavailable")
        answer = done
        val area = area()
        // A failed or interrupted check withdraws an earlier approval of this layout.
        prefs().edit().remove("${area.proofKey(scope())}.$layout").apply()
        poll(generation, display, layout, area, confirmed, checkMap = true)
    }

    fun confirm(layout: String): Boolean {
        val seen = shown
        shown = null
        val area = area()
        if (seen != layout to area || target() == null) return false
        prefs().edit().putBoolean("${area.proofKey(scope())}.$layout", true).apply()
        return true
    }

    fun cancel() = finish("cancelled")

    fun close() {
        cancel()
        io.execute { gear?.close() }
        io.shutdown()
    }

    private fun finish(result: String) {
        generation++
        lastPark = 0L
        parkAge = 0L
        lastMapRequest = 0L
        mapDeadline = 0L
        shown = null
        main.removeCallbacksAndMessages(null)
        marker?.let {
            it.visibility = View.GONE
            runCatching { window?.removeViewImmediate(it) }
        }
        marker = null
        window = null
        val done = answer
        answer = null
        done?.invoke(result)
    }

    private fun poll(token: Long, display: Display, layout: String, area: MapArea, confirmed: Boolean, checkMap: Boolean) {
        if (generation != token) return
        val beforeMarker = marker == null
        if (checkMap) lastMapRequest = SystemClock.elapsedRealtime()
        io.execute {
            val (gearAt, mapOpen, maxAge) = sample(checkMap, beforeMarker)
            main.post step@{
                if (generation != token) return@step
                if (target()?.displayId != display.displayId || !Settings.canDrawOverlays(context)) return@step finish("unavailable")
                val now = SystemClock.elapsedRealtime()
                val decision = AaosMapAreaCheck.parkDecision(gearAt, now, lastPark, confirmed, marker != null, maxAge, parkAge)
                if (decision == ParkDecision.STOP) return@step finish("park")
                if (checkMap && mapOpen != true && (mapOpen == false || marker == null)) return@step finish("map")
                if (decision == ParkDecision.ASK_OWNER) return@step finish("askOwner")
                if (decision == ParkDecision.AUTOMATIC) {
                    lastPark = requireNotNull(gearAt)
                    parkAge = maxAge
                    main.removeCallbacks(parkExpired)
                    main.postDelayed(parkExpired, lastPark + parkAge - now)
                }
                if (checkMap && mapOpen == true) {
                    main.removeCallbacks(mapExpired)
                    mapDeadline = now + MAP_DEADLINE_MS
                    main.postDelayed(mapExpired, MAP_DEADLINE_MS)
                }
                if (marker == null) {
                    if (!attach(display, area.bounds())) return@step finish("unavailable")
                    main.postDelayed({ end(display, layout, area, confirmed) }, SHOWN_MS)
                }
                // Between looks at the map only the gear is read.
                main.postDelayed({
                    val again = SystemClock.elapsedRealtime() - lastMapRequest >= MAP_RECHECK_MS
                    poll(token, display, layout, area, confirmed, again)
                }, POLL_MS)
            }
        }
    }

    private val parkExpired = Runnable { finish("park") }
    private val mapExpired = Runnable { finish("map") }

    /** The outline stood for its time: it must still be where it was asked, in Park, over the open map. */
    private fun end(display: Display, layout: String, area: MapArea, confirmed: Boolean) {
        val now = SystemClock.elapsedRealtime()
        if (now >= mapDeadline) return finish("map")
        if ((lastPark > 0L || !confirmed) && !AaosMapAreaCheck.parkSampleIsFresh(lastPark, now, parkAge)) return finish("park")
        val view = marker
        val at = IntArray(2).also { view?.getLocationOnScreen(it) }
        val want = area.bounds()
        if (view == null || !view.isAttachedToWindow || !view.isLaidOut || view.width != want.width() ||
            view.height != want.height() || at[0] != want.left || at[1] != want.top ||
            view.display?.displayId != display.displayId
        ) return finish("unavailable")
        val done = answer
        answer = null
        finish("shown")
        shown = layout to area
        done?.invoke("shown")
    }

    private fun attach(display: Display, bounds: Rect): Boolean = try {
        val wc = context.createDisplayContext(display)
            .createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null)
        val wm = wc.getSystemService(WindowManager::class.java)
        val view = Outline(wc, AppLocaleContext.of(context).getString(R.string.aaos_map_area_label))
        wm.addView(view, AaosMapAreaCheck.windowParams(bounds).apply { title = "OverDrive map area check" })
        window = wm
        marker = view
        true
    } catch (_: RuntimeException) {
        false
    }

    /** When Park was last seen (0 = another gear, null = unknown), whether the factory map is open, how long Park counts. */
    private fun sample(checkMap: Boolean, beforeMarker: Boolean): Triple<Long?, Boolean?, Long> {
        val data = daemonSample(checkMap, beforeMarker)
        val mapOpen = data?.opt("factoryMapOpen") as? Boolean
        val reportedAt = data?.optLong("observedAtElapsedMs", 0L) ?: 0L
        val fromDaemon = if (data?.optBoolean("gearKnown", false) == true && reportedAt > 0L) {
            if (data.optBoolean("parked", false)) reportedAt else 0L
        } else null
        if (fromDaemon == 0L) return Triple(0L, mapOpen, MAX_GEAR_AGE_MS)
        val fromCar = try {
            (gear ?: AaosSelectedGearReader(context.applicationContext).also { gear = it }).readParkSample()
        } catch (_: LinkageError) {
            null
        }
        // Either source can veto Park even when the other says P.
        val gear = AaosMapAreaCheck.combineGear(fromCar, fromDaemon)
        // The daemon says how long its own reading counts.
        val maxAge = data?.optLong("maxAgeMs", 0L)?.takeIf { it > 0L && gear != null && gear == fromDaemon }
        return Triple(gear, mapOpen, maxAge?.coerceAtMost(MAX_DAEMON_GEAR_AGE_MS) ?: MAX_GEAR_AGE_MS)
    }

    private fun daemonSample(checkMap: Boolean, beforeMarker: Boolean): JSONObject? = try {
        val readTimeout = when {
            !checkMap -> 350
            beforeMarker -> 3_200 // The daemon's first look at the cluster takes up to 2.5 s.
            else -> 650
        }
        val path = "/api/vehicle/cluster-park-sample" + if (checkMap) "?map=1" else ""
        val link = DaemonHttpClient.open(path, "GET", 350, readTimeout)
        try {
            if (link.responseCode == 200) JSONObject(link.inputStream.bufferedReader().use { it.readText() }) else null
        } finally {
            link.disconnect()
        }
    } catch (_: Exception) {
        null
    }

    private class Outline(context: Context, private val label: String) : View(context) {
        private val ink = Paint(Paint.ANTI_ALIAS_FLAG)

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            ink.style = Paint.Style.STROKE
            for ((stroke, color) in listOf(6f to Color.BLACK, 3f to Color.YELLOW)) {
                ink.color = color
                ink.strokeWidth = stroke
                canvas.drawRect(4f, 4f, width - 4f, height - 4f, ink)
            }
            ink.style = Paint.Style.FILL
            ink.textSize = 22f
            ink.textAlign = Paint.Align.CENTER
            ink.setShadowLayer(2f, 1f, 1f, Color.BLACK)
            canvas.drawText(label, width / 2f, height / 2f, ink)
        }
    }

    private companion object {
        val LAYOUTS = setOf("full", "small")
        const val MAX_GEAR_AGE_MS = 1_000L
        const val MAX_DAEMON_GEAR_AGE_MS = 5_000L
        const val MAP_RECHECK_MS = 650L
        const val MAP_DEADLINE_MS = 1_800L
        const val SHOWN_MS = 5_000L
        const val POLL_MS = 200L
    }
}
