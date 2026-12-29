package com.overdrive.app.rn.car

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.view.View
import com.overdrive.app.rn.core.background as worker
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.Proxy
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject

/** A glTF file: its description and the whole of it, as Filament takes it. */
internal class CarModelFile(val gltf: JSONObject, val glb: ByteBuffer) {
    companion object {
        private const val MAGIC = 0x46546C67

        /** [file] from the camera service. Filament reads no WebP, so its pictures become PNG, once per model. */
        fun load(context: Context, file: String, onPercent: (Int) -> Unit): CarModelFile {
            val packed = download("http://127.0.0.1:8080/shared/models/$file", onPercent)
            val hash = MessageDigest.getInstance("SHA-256").digest(packed).take(8).joinToString("") { "%02x".format(it) }
            val folder = File(context.cacheDir, "car-filament").apply { mkdirs() }
            val ready = File(folder, "$hash.glb")
            if (!ready.exists()) {
                val part = File(folder, "$hash.part")
                part.writeBytes(forFilament(packed))
                check(part.renameTo(ready))
            }
            val bytes = ready.readBytes()
            return CarModelFile(description(bytes), direct(bytes))
        }

        private fun download(address: String, onPercent: (Int) -> Unit): ByteArray {
            val link = URL(address).openConnection(Proxy.NO_PROXY).apply {
                connectTimeout = 5_000
                readTimeout = 30_000
            }
            val size = link.contentLength
            val out = ByteArrayOutputStream(maxOf(size, 1 shl 16))
            link.getInputStream().use { from ->
                val some = ByteArray(1 shl 16)
                while (true) {
                    val n = from.read(some)
                    if (n < 0) break
                    out.write(some, 0, n)
                    if (size > 0) onPercent(out.size() * 100 / size)
                }
            }
            return out.toByteArray()
        }

        private fun description(glb: ByteArray): JSONObject {
            val input = ByteBuffer.wrap(glb).order(ByteOrder.LITTLE_ENDIAN)
            require(glb.size > 20 && input.getInt(0) == MAGIC) { "not a glb" }
            return JSONObject(String(glb, 20, input.getInt(12), Charsets.UTF_8))
        }

        private fun forFilament(glb: ByteArray): ByteArray {
            val gltf = description(glb)
            val bin = 20 + ByteBuffer.wrap(glb).order(ByteOrder.LITTLE_ENDIAN).getInt(12) + 8
            val pictures = gltf.optJSONArray("images").objects()
                .filter { it.optString("mimeType") == "image/webp" }
                .associateBy { it.getInt("bufferView") }
            val data = ByteArrayOutputStream(glb.size * 4)
            gltf.getJSONArray("bufferViews").objects().forEachIndexed { i, view ->
                val from = bin + view.optInt("byteOffset")
                var bytes = glb.copyOfRange(from, from + view.getInt("byteLength"))
                pictures[i]?.let {
                    bytes = png(bytes)
                    it.put("mimeType", "image/png")
                }
                view.put("byteOffset", data.size()).put("byteLength", bytes.size)
                data.write(bytes)
                data.pad(0)
            }
            // Filament only gives back a material's name, and names may repeat.
            gltf.optJSONArray("materials").objects().forEachIndexed { i, m ->
                m.put("extras", JSONObject().put("name", m.optString("name"))).put("name", "$i")
            }
            return pack(gltf, data.toByteArray())
        }

        fun pack(gltf: JSONObject, data: ByteArray): ByteArray {
            gltf.put("buffers", JSONArray().put(JSONObject().put("byteLength", data.size)))
            // JSONObject writes "image\/png", which Filament takes as it is.
            val text = gltf.toString().replace("\\/", "/").toByteArray()
            val json = ByteArrayOutputStream().apply { write(text); pad(' '.code) }.toByteArray()
            val size = 28 + json.size + data.size
            return ByteBuffer.allocate(size).order(ByteOrder.LITTLE_ENDIAN)
                .putInt(MAGIC).putInt(2).putInt(size)
                .putInt(json.size).putInt(0x4E4F534A).put(json)
                .putInt(data.size).putInt(0x004E4942).put(data)
                .array()
        }

        fun direct(bytes: ByteArray): ByteBuffer = ByteBuffer.allocateDirect(bytes.size).put(bytes).apply { rewind() }

        private fun png(webp: ByteArray): ByteArray {
            val asIs = BitmapFactory.Options().apply { inPremultiplied = false }
            val bitmap = checkNotNull(BitmapFactory.decodeByteArray(webp, 0, webp.size, asIs)) { "picture" }
            val out = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            bitmap.recycle()
            return out.toByteArray()
        }

        private fun ByteArrayOutputStream.pad(with: Int) {
            while (size() % 4 != 0) write(with)
        }
    }
}

/** A car to show: its file, how far each side is stretched, and which materials are paint (CarPaint). */
internal class ReadyCar(val file: CarModelFile, val stretch: FloatArray, val shades: Map<Int, Float>) {
    companion object {
        /** [model] as in carSceneTypes.ts. Answers on the screen's thread; null when it cannot be had. */
        fun open(view: View, model: JSONObject, onPercent: (Int) -> Unit, done: (ReadyCar?) -> Unit) {
            val sides = model.optJSONArray("displayScale")
            val stretch = FloatArray(3) { sides?.optDouble(it, 1.0)?.toFloat()?.takeIf { s -> s > 0 } ?: 1f }
            val hint = if (model.isNull("paintMeshHint")) null else model.optString("paintMeshHint")
            worker.execute {
                val car = runCatching {
                    val file = CarModelFile.load(view.context, model.getString("file")) { view.post { onPercent(it) } }
                    ReadyCar(file, stretch, CarPaint.find(file.gltf, hint))
                }.getOrNull()
                view.post { done(car) }
            }
        }
    }
}

internal fun JSONArray?.objects(): List<JSONObject> = this?.let { a -> List(a.length(), a::getJSONObject) }.orEmpty()
