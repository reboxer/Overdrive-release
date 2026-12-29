package com.overdrive.app.rn.car

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import org.json.JSONArray
import org.json.JSONObject

/** Flat, unlit, see-through shapes as small glTF files, so that Filament needs no material of our own. */
internal object CarShapes {
    private const val LINES = 1
    private const val STRIP = 5

    /** Lying flat, like all rings on the car. */
    fun ring(inner: Float, outer: Float): ByteBuffer {
        val points = (0..32).flatMap { i ->
            val a = i / 32.0 * 2 * PI
            listOf(inner, outer).flatMap { r -> listOf((cos(a) * r).toFloat(), 0f, (sin(a) * r).toFloat()) }
        }
        return shape(STRIP, points, outer)
    }

    /** 20 by 20 metres, a line every half. */
    fun grid(): ByteBuffer {
        val points = (0..40).flatMap { i ->
            val at = i / 2f - 10
            listOf(-10f, 0f, at, 10f, 0f, at, at, 0f, -10f, at, 0f, 10f)
        }
        return shape(LINES, points, 10f)
    }

    private fun shape(mode: Int, points: List<Float>, reach: Float): ByteBuffer {
        val data = ByteBuffer.allocate(points.size * 4).order(ByteOrder.LITTLE_ENDIAN)
        points.forEach(data::putFloat)
        val gltf = JSONObject(
            """{"asset":{"version":"2.0"},"extensionsUsed":["KHR_materials_unlit"],"scene":0,"scenes":[{"nodes":[0]}],
            "nodes":[{"mesh":0}],"meshes":[{"primitives":[{"mode":$mode,"attributes":{"POSITION":0},"material":0}]}],
            "materials":[{"alphaMode":"BLEND","doubleSided":true,"pbrMetallicRoughness":{"baseColorFactor":[1,1,1,0]},
            "extensions":{"KHR_materials_unlit":{}}}],"bufferViews":[{"buffer":0,"byteLength":${data.capacity()}}]}""",
        )
        val accessor = JSONObject("""{"bufferView":0,"componentType":5126,"count":${points.size / 3},"type":"VEC3"}""")
            .put("min", JSONArray(listOf(-reach, 0f, -reach)))
            .put("max", JSONArray(listOf(reach, 0f, reach)))
        gltf.put("accessors", JSONArray().put(accessor))
        return CarModelFile.direct(CarModelFile.pack(gltf, data.array()))
    }
}
