package com.overdrive.app.rn.car

import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt
import org.json.JSONObject

/** Which materials of a car's model are its paint: the rule of components/car/web/paint.ts. */
internal object CarPaint {
    private class Part(val material: Int, val name: String, val color: FloatArray, val metal: Double, val picture: Boolean)

    private fun length(c: FloatArray) = sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2])

    /** Material number to how light it is beside the paint. */
    fun find(gltf: JSONObject, hint: String?): Map<Int, Float> {
        val parts = parts(gltf)
        val named = { what: String -> parts.filter { what in it.name } }
        if (!hint.isNullOrEmpty()) return named(hint.lowercase()).associate { it.material to 1f }
        val paint = named("paint")
        if (paint.isNotEmpty()) return companions(parts, paint) + paint.associate { it.material to 1f }
        return parts.filter {
            val bright = it.color[0] * 0.299f + it.color[1] * 0.587f + it.color[2] * 0.114f
            bright in 0.08f..0.85f && it.metal < 0.95
        }.associate { it.material to 1f }
    }

    /** Darker or lighter panels of the paint's colour follow it. */
    private fun companions(parts: List<Part>, paint: List<Part>): Map<Int, Float> {
        val p = paint[0].color
        val pl = length(p)
        val coloured = max(p[0], max(p[1], p[2])) - min(p[0], min(p[1], p[2])) > 0.08f
        if (pl <= 1e-4f || !coloured) return emptyMap()
        return parts.filter {
            val c = it.color
            val cl = length(c)
            !it.picture && it.metal <= 0.6 && cl >= 1e-4f &&
                (c[0] * p[0] + c[1] * p[1] + c[2] * p[2]) / (cl * pl) > 0.995f
        }.associate { it.material to length(it.color) / pl }
    }

    /** The solid parts, in the order of the file's tree. */
    private fun parts(gltf: JSONObject): List<Part> {
        val nodes = gltf.optJSONArray("nodes").objects()
        val meshes = gltf.optJSONArray("meshes").objects()
        val materials = gltf.optJSONArray("materials").objects()
        val found = mutableListOf<Part>()
        fun add(name: String, primitive: JSONObject) {
            val at = primitive.optInt("material", -1)
            val m = materials.getOrNull(at) ?: return
            val pbr = m.optJSONObject("pbrMetallicRoughness")
            val c = pbr?.optJSONArray("baseColorFactor")
            val color = FloatArray(4) { i -> c?.optDouble(i, 1.0)?.toFloat() ?: 1f }
            if (m.optString("alphaMode") == "BLEND" || color[3] <= 0.9f) return
            val own = m.optJSONObject("extras")?.optString("name").orEmpty()
            val metal = pbr?.optDouble("metallicFactor", 1.0) ?: 1.0
            found += Part(at, "$name $own".lowercase(), color, metal, pbr?.has("baseColorTexture") == true)
        }
        fun visit(node: JSONObject) {
            meshes.getOrNull(node.optInt("mesh", -1))?.let { mesh ->
                val parts = mesh.getJSONArray("primitives").objects()
                val name = mesh.optString("name")
                if (parts.size == 1) add(node.optString("name").ifEmpty { name }, parts[0])
                else parts.forEach { add(name, it) }
            }
            val children = node.optJSONArray("children") ?: return
            repeat(children.length()) { visit(nodes[children.getInt(it)]) }
        }
        val roots = gltf.optJSONArray("scenes").objects().getOrNull(gltf.optInt("scene"))?.optJSONArray("nodes")
        if (roots != null) repeat(roots.length()) { visit(nodes[roots.getInt(it)]) }
        return found
    }
}
