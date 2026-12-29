package com.overdrive.app.rn.car

import android.graphics.Bitmap
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.view.Surface
import com.google.android.filament.Camera
import com.google.android.filament.ColorGrading
import com.google.android.filament.Engine
import com.google.android.filament.EntityManager
import com.google.android.filament.Filament
import com.google.android.filament.IndirectLight
import com.google.android.filament.LightManager
import com.google.android.filament.MaterialInstance
import com.google.android.filament.Renderer
import com.google.android.filament.SwapChain
import com.google.android.filament.SwapChainFlags
import com.google.android.filament.Texture
import com.google.android.filament.ToneMapper
import com.google.android.filament.View
import com.google.android.filament.Viewport
import com.google.android.filament.gltfio.AssetLoader
import com.google.android.filament.gltfio.FilamentAsset
import com.google.android.filament.gltfio.Gltfio
import com.google.android.filament.gltfio.ResourceLoader
import com.google.android.filament.gltfio.UbershaderProvider
import java.nio.ByteBuffer
import kotlin.math.PI
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.tan

/** A colour's parts as they are written: how the browser's scene gives them to lights and rings. */
internal fun rgb(hex: String): FloatArray =
    Color.parseColor(hex).let { floatArrayOf(Color.red(it) / 255f, Color.green(it) / 255f, Color.blue(it) / 255f) }

/** For the paint. */
internal fun linear(hex: String) =
    rgb(hex).map { if (it <= 0.04045f) it / 12.92f else ((it + 0.055f) / 1.055f).pow(2.4f) }.toFloatArray()

/**
 * Google's Filament with the light, camera and floor of the browser's scene (components/car/web/carScene.ts): a change
 * there belongs here too. [above]: only the car, seen from straight above, its front up.
 */
internal class FilamentStage(backend: Engine.Backend, private val above: Boolean = false) {
    class Shape(val asset: FilamentAsset, val material: MaterialInstance)

    private val engine = Engine.create(backend)
    private val entities = EntityManager.get()
    private val renderer = engine.createRenderer()
    private val scene = engine.createScene()
    private val view = engine.createView()
    private val eye = entities.create()
    private val camera = engine.createCamera(eye)
    private val materials = UbershaderProvider(engine)
    private val assets = AssetLoader(engine, materials, entities)
    private val resources = ResourceLoader(engine)
    private val shapeResources = ResourceLoader(engine)
    private val grading = ColorGrading.Builder().toneMapper(ToneMapper.ACESLegacy()).build(engine)
    private val lights = mutableListOf<Int>()
    private val sky: IndirectLight
    private val rim: Int?
    private val grid: Shape?
    private var swapChain: SwapChain? = null
    private var aspect = 1.0

    private var car: FilamentAsset? = null
    private var ready = false
    private var place = FloatArray(16)
    private var painted = emptyList<Pair<MaterialInstance, Float>>()

    init {
        if (above) {
            sky = dome("#FFFFFF", "#222244", 1.1f)
            sun(5f, 6f, 4f, 1.1f)
            far(floatArrayOf(-3f, 2f, -2f), rgb("#8899BB"), 0.5f)
            far(floatArrayOf(0.5f, 8f, 0.5f), rgb("#FFFFFF"), 0.8f)
            rim = null
        } else {
            sky = dome("#F2F4F8", "#26262C", 0.78f)
            sun(5f, 8f, 5f, 0.8f)
            far(floatArrayOf(-5f, 4f, -3f), rgb("#FDFDFF"), 0.4f)
            far(floatArrayOf(0f, 3f, -6f), rgb("#F6F6FA"), 0.22f)
            rim = light(LightManager.Type.POINT) { position(0f, -1.5f, 0f).intensityCandela(2.5f).falloff(15f) }
        }
        scene.indirectLight = sky
        view.scene = scene
        view.camera = camera
        view.colorGrading = grading
        // The background is not the car's: no light or exposure changes its colour.
        view.blendMode = View.BlendMode.TRANSLUCENT
        view.multiSampleAntiAliasingOptions = view.multiSampleAntiAliasingOptions.apply { enabled = true; sampleCount = 4 }
        view.antiAliasing = View.AntiAliasing.NONE
        view.setShadowingEnabled(false)
        renderer.clearOptions = Renderer.ClearOptions().apply { clear = true }
        camera.setExposure(1 / if (above) 1.1f else 0.95f)
        if (above) camera.lookAt(0.0, HEIGHT, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -1.0)
        grid = if (above) null else shape(CarShapes.grid())?.also {
            tint(it, rgb("#1A1A2E"), 0.15f)
            engine.transformManager.setTransform(engine.transformManager.getInstance(it.asset.root), at(0f, GROUND_Y, 0f, 1f))
        }
    }

    /** Light from the sky and the ground, as the two halves of its spherical harmonics. The browser's lights are PI
     *  times as strong as they say. */
    private fun dome(over: String, under: String, strength: Float): IndirectLight {
        val up = rgb(over)
        val down = rgb(under)
        val part = { sign: Int -> FloatArray(3) { (up[it] + sign * down[it]) / 2 * strength } }
        return IndirectLight.Builder().irradiance(2, part(1) + part(-1) + FloatArray(6)).intensity(1f).build(engine)
    }

    /** Filament has one; the others are lamps far away. */
    private fun sun(x: Float, y: Float, z: Float, strength: Float) =
        light(LightManager.Type.DIRECTIONAL) { direction(-x, -y, -z).intensity(strength * PI.toFloat()) }

    /** Behind the car, as it is written. */
    fun background(c: FloatArray) {
        renderer.clearOptions = renderer.clearOptions.apply { clearColor = DoubleArray(4) { i -> c.getOrElse(i) { 1f }.toDouble() } }
    }

    private fun light(type: LightManager.Type, set: LightManager.Builder.() -> LightManager.Builder): Int {
        val light = entities.create()
        LightManager.Builder(type).set().build(engine, light)
        scene.addEntity(light)
        lights += light
        return light
    }

    private fun far(towards: FloatArray, color: FloatArray, strength: Float) {
        val by = 50f / towards.reduce { a, b -> kotlin.math.hypot(a, b) }
        light(LightManager.Type.POINT) {
            position(towards[0] * by, towards[1] * by, towards[2] * by)
                .color(color[0], color[1], color[2]).intensityCandela(strength * PI.toFloat() * 2500).falloff(1000f)
        }
    }

    // ---- The surface

    fun attach(surface: Surface, flags: Long) {
        swapChain?.let(engine::destroySwapChain)
        swapChain = engine.createSwapChain(surface, flags)
    }

    fun detach() {
        swapChain?.let(engine::destroySwapChain)
        swapChain = null
        // The surface must not be drawn on after this returns.
        engine.flushAndWait()
    }

    fun resize(width: Int, height: Int) {
        view.viewport = Viewport(0, 0, width, height)
        aspect = width.toDouble() / height
        camera.setProjection(if (above) FOV_ABOVE else 45.0, aspect, 0.1, 100.0, Camera.Fov.VERTICAL)
    }

    fun look(x: Double, y: Double, z: Double) = camera.lookAt(x, y, z, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0)

    /** False when nothing could be drawn. */
    fun draw(time: Long): Boolean {
        val to = swapChain ?: return false
        if (!renderer.beginFrame(to, time)) return false
        renderer.render(view)
        renderer.endFrame()
        return true
    }

    /** Draws once, on no screen; [done] gets its pixels. */
    fun picture(width: Int, height: Int, done: (Bitmap) -> Unit) {
        val to = engine.createSwapChain(width, height, SwapChainFlags.CONFIG_TRANSPARENT)
        swapChain = to
        val pixels = ByteBuffer.allocateDirect(width * height * 4)
        val into = Texture.PixelBufferDescriptor(pixels, Texture.Format.RGBA, Texture.Type.UBYTE)
        into.setCallback(Handler(Looper.getMainLooper())) {
            pixels.rewind()
            val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            bitmap.copyPixelsFromBuffer(pixels)
            done(bitmap)
        }
        // There is no screen to keep up with, so no picture is ever to be left out.
        renderer.beginFrame(to, 0)
        renderer.render(view)
        renderer.readPixels(0, 0, width, height, into)
        renderer.endFrame()
        engine.flushAndWait()
    }

    // ---- The car

    /** False when Filament cannot read it. */
    fun load(from: ReadyCar): Boolean {
        unload()
        val made = assets.createAsset(from.file.glb) ?: return false
        car = made
        if (!resources.asyncBeginLoad(made)) {
            unload()
            return false
        }
        painted = made.instance.materialInstances.mapNotNull { m -> from.shades[m.name.toIntOrNull()]?.let { m to it } }
        fit(made, from.stretch)
        return true
    }

    /** True once, when the car is there to see. */
    fun arrive(): Boolean {
        val made = car ?: return false
        if (ready) return false
        resources.asyncUpdateLoad()
        if (resources.asyncGetLoadProgress() < 1f) return false
        ready = true
        made.releaseSourceData()
        scene.addEntities(made.entities)
        return true
    }

    private fun fit(car: FilamentAsset, stretch: FloatArray) {
        val middle = car.boundingBox.center
        val half = car.boundingBox.halfExtent
        val wide = 2 * half[0] * stretch[0]
        val long = 2 * half[2] * stretch[2]
        if (above) {
            val seen = (2 * HEIGHT * tan(Math.toRadians(FOV_ABOVE / 2))).toFloat()
            val by = 0.98f * min(seen * aspect.toFloat() / wide, seen / long)
            val (x, y, z) = FloatArray(3) { stretch[it] * by }
            // Half a turn: its front looks away from us in the file.
            place = floatArrayOf(
                -x, 0f, 0f, 0f, 0f, y, 0f, 0f, 0f, 0f, -z, 0f, middle[0] * x, -middle[1] * y, middle[2] * z, 1f,
            )
            return swell(1f)
        }
        val by = LENGTH / max(wide, long)
        val (x, y, z) = FloatArray(3) { stretch[it] * by }
        place = floatArrayOf(
            x, 0f, 0f, 0f, 0f, y, 0f, 0f, 0f, 0f, z, 0f,
            -middle[0] * x, GROUND_Y + (half[1] - middle[1]) * y, -middle[2] * z, 1f,
        )
        swell(1f)
    }

    /** Larger or smaller than it is, where it stands. */
    fun swell(by: Float) {
        val root = car?.root ?: return
        val now = place.copyOf()
        for (i in 0..10) now[i] *= by
        engine.transformManager.setTransform(engine.transformManager.getInstance(root), now)
    }

    /** The paint, on its way to [other] by [part]. */
    fun paint(color: FloatArray, other: FloatArray = color, part: Float = 0f) = painted.forEach { (material, shade) ->
        val (r, g, b) = FloatArray(3) { color[it] * shade * (1 - part) + other[it] * part }
        material.setParameter("baseColorFactor", r, g, b, 1f)
    }

    fun glowUnder(color: FloatArray) {
        val light = engine.lightManager.getInstance(rim ?: return)
        engine.lightManager.setColor(light, color[0], color[1], color[2])
    }

    fun unload() {
        val old = car ?: return
        car = null
        painted = emptyList()
        if (!ready) resources.asyncCancelLoad()
        ready = false
        resources.evictResourceData()
        scene.removeEntities(old.entities)
        assets.destroyAsset(old)
    }

    // ---- Shapes on it

    private fun shape(glb: ByteBuffer): Shape? {
        val made = assets.createAsset(glb) ?: return null
        shapeResources.loadResources(made)
        made.releaseSourceData()
        scene.addEntities(made.entities)
        return Shape(made, made.instance.materialInstances[0])
    }

    fun ring(inner: Float, outer: Float): Shape? {
        val root = car?.root ?: return null
        val ring = shape(CarShapes.ring(inner, outer)) ?: return null
        val at = engine.transformManager
        at.setParent(at.getInstance(ring.asset.root), at.getInstance(root))
        return ring
    }

    fun place(shape: Shape, to: FloatArray, scale: Float) = engine.transformManager.run {
        setTransform(getInstance(shape.asset.root), at(to[0], to[1], to[2], scale))
    }

    fun tint(shape: Shape, color: FloatArray, opacity: Float) =
        shape.material.setParameter("baseColorFactor", color[0], color[1], color[2], opacity)

    fun remove(shape: Shape) {
        scene.removeEntities(shape.asset.entities)
        assets.destroyAsset(shape.asset)
    }

    fun lamp(to: FloatArray, color: FloatArray): Int {
        val lamp = light(LightManager.Type.POINT) {
            position(to[0], to[1], to[2]).color(color[0], color[1], color[2]).intensityCandela(0.1f).falloff(2.5f)
        }
        val at = engine.transformManager
        at.create(lamp)
        car?.let { at.setParent(at.getInstance(lamp), at.getInstance(it.root)) }
        return lamp
    }

    fun removeLight(light: Int) {
        lights -= light
        scene.removeEntity(light)
        engine.destroyEntity(light)
        entities.destroy(light)
    }

    /** Everything goes by hand, and the engine last. */
    fun close() {
        unload()
        grid?.let(::remove)
        lights.toList().forEach(::removeLight)
        resources.destroy()
        shapeResources.destroy()
        assets.destroy()
        materials.destroyMaterials()
        materials.destroy()
        swapChain?.let(engine::destroySwapChain)
        engine.destroyIndirectLight(sky)
        engine.destroyColorGrading(grading)
        engine.destroyRenderer(renderer)
        engine.destroyView(view)
        engine.destroyScene(scene)
        engine.destroyCameraComponent(eye)
        entities.destroy(eye)
        engine.destroy()
    }

    private companion object {
        const val LENGTH = 5.25f
        const val GROUND_Y = -0.01f
        const val HEIGHT = 3.0
        const val FOV_ABOVE = 26.0

        fun at(x: Float, y: Float, z: Float, by: Float) =
            floatArrayOf(by, 0f, 0f, 0f, 0f, by, 0f, 0f, 0f, 0f, by, 0f, x, y, z, 1f)

        init {
            Filament.init()
            Gltfio.init()
        }
    }
}
