package com.overdrive.app.rn.car

import kotlin.math.PI
import kotlin.math.cos

/** A value that goes from 0 to 1 in [seconds], and back and again [repeat] times (-1: for ever). */
internal class Tween(
    private val seconds: Float,
    private val ease: (Float) -> Float,
    private var repeat: Int = 0,
    private val done: () -> Unit = {},
    private val update: (Float) -> Unit,
) {
    private var began = Double.NaN

    /** False once it is over. */
    fun step(now: Double): Boolean {
        if (began.isNaN()) began = now
        val turns = ((now - began) / seconds).toFloat()
        if (repeat >= 0 && turns >= repeat + 1) {
            update(ease(if (repeat % 2 == 0) 1f else 0f))
            done()
            return false
        }
        val part = turns % 1
        update(ease(if (turns.toInt() % 2 == 0) part else 1 - part))
        return true
    }

    /** To where it began, and no further. */
    fun finish(now: Double) {
        val turns = if (began.isNaN()) 0 else ((now - began) / seconds).toInt()
        repeat = turns or 1
    }

    companion object {
        val even = { t: Float -> t }
        val out = { t: Float -> 1 - (1 - t) * (1 - t) * (1 - t) }
        val sine = { t: Float -> ((1 - cos(PI * t)) / 2).toFloat() }
    }
}

/** Rings and glows on the car: components/car/web/marks.ts. */
internal class CarMarks(private val stage: FilamentStage) {
    private class Repeat(val key: String, val every: Double, val make: () -> Unit, var next: Double = 0.0)

    private class Glow(val ring: FilamentStage.Shape, val lamp: Int, val color: FloatArray) {
        /** None: it rests at its brightest. */
        var pulse: Tween? = null
        var ending = false
    }

    private val tweens = mutableListOf<Tween>()
    private val rings = mutableSetOf<FilamentStage.Shape>()
    private val repeats = mutableMapOf<String, Repeat>()
    private val glows = mutableMapOf<String, Glow>()

    /** False when nothing moves any more: without [awake] no wave starts and the glows come to rest. */
    fun step(now: Double, awake: Boolean): Boolean {
        if (awake) repeats.values.forEach {
            if (now < it.next) return@forEach
            it.next = now + it.every
            it.make()
        }
        tweens.toList().forEach { if (!it.step(now)) tweens -= it }
        glows.values.forEach { pulse(it, now, awake) }
        return tweens.isNotEmpty() || glows.values.any { it.pulse != null }
    }

    private fun pulse(glow: Glow, now: Double, awake: Boolean) {
        if (glow.pulse == null && awake) {
            glow.ending = false
            glow.pulse = Tween(1f, Tween.sine, repeat = -1) { t -> stage.tint(glow.ring, glow.color, 0.85f - 0.55f * t) }
        }
        val tween = glow.pulse ?: return
        if (!awake && !glow.ending) {
            glow.ending = true
            tween.finish(now)
        }
        if (!tween.step(now)) glow.pulse = null
    }

    fun sonar(at: FloatArray, color: FloatArray) = wave(0.1f, 0.15f, color, 1f, at, 1.2f, 6f)

    /** Grows and fades. */
    private fun wave(
        inner: Float, outer: Float, color: FloatArray, opacity: Float, at: FloatArray, seconds: Float, by: Float,
    ) = fade(inner, outer, color, opacity, seconds, Tween.out) { ring, t -> stage.place(ring, at, 1 + (by - 1) * t) }

    private fun fade(
        inner: Float, outer: Float, color: FloatArray, opacity: Float, seconds: Float, ease: (Float) -> Float,
        move: (FilamentStage.Shape, Float) -> Unit,
    ) {
        val ring = stage.ring(inner, outer) ?: return
        rings += ring
        tweens += Tween(seconds, ease, done = { rings -= ring; stage.remove(ring) }) { t ->
            move(ring, t)
            stage.tint(ring, color, opacity * (1 - t))
        }
    }

    private fun repeat(name: String, key: String?, every: Double, make: () -> Unit) {
        if (repeats[name]?.key == key) return
        if (key == null) repeats -= name else repeats[name] = Repeat(key, every, make)
    }

    private fun glow(name: String, on: Boolean, at: FloatArray, color: FloatArray) {
        if (!on) return dim(name)
        if (name in glows) return
        val ring = stage.ring(0.08f, 0.14f) ?: return
        stage.place(ring, at, 1f)
        stage.tint(ring, color, 0.85f)
        glows[name] = Glow(ring, stage.lamp(at, color), color)
    }

    private fun dim(name: String) {
        val glow = glows.remove(name) ?: return
        stage.remove(glow.ring)
        stage.removeLight(glow.lamp)
    }

    fun show(doors: Set<String>, windows: Set<String>, air: Boolean, seats: List<String?>) {
        DOORS.forEach { (area, at) -> glow("door_$area", area in doors, at, AMBER) }
        WINDOWS.forEach { (area, at) -> glow("window_$area", area in windows, at, BLUE) }
        repeat("ac", if (air) "on" else null, 2.0) {
            fade(0.1f, 0.15f, BLUE, 0.8f, 1.5f, Tween.even) { ring, t ->
                stage.place(ring, floatArrayOf(0f, 0.5f, 1.5f - 3.5f * t), 1f)
            }
        }
        listOf(0.5f, -0.5f).forEachIndexed { i, x ->
            val color = seats.getOrNull(i)
            repeat("seat$i", color, 1.5) {
                wave(0.08f, 0.12f, rgb(color!!), 0.8f, floatArrayOf(x, 0.4f, 0.2f), 1f, 4f)
            }
        }
    }

    fun clear() {
        tweens.clear()
        repeats.clear()
        glows.keys.toList().forEach(::dim)
        rings.forEach(stage::remove)
        rings.clear()
    }

    companion object {
        // The car faces -Z in its file, but these are where the classic page puts them.
        private val DOORS = mapOf(
            "lf" to floatArrayOf(1f, 0.6f, 0.5f),
            "rf" to floatArrayOf(-1f, 0.6f, 0.5f),
            "lr" to floatArrayOf(1f, 0.6f, -0.5f),
            "rr" to floatArrayOf(-1f, 0.6f, -0.5f),
        )
        val WINDOWS = mapOf(
            "lf" to floatArrayOf(1f, 0.9f, 0.5f),
            "rf" to floatArrayOf(-1f, 0.9f, 0.5f),
            "lr" to floatArrayOf(1f, 0.9f, -0.5f),
            "rr" to floatArrayOf(-1f, 0.9f, -0.5f),
            "sunroof" to floatArrayOf(0f, 1.4f, -0.5f),
            "sunshade" to floatArrayOf(0f, 1.4f, -0.5f),
        )
        private val AMBER = rgb("#F59E0B")
        val BLUE = rgb("#38BDF8")
        val RED = rgb("#FF0055")
    }
}
