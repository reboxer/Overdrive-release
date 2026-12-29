package com.overdrive.app.rn.car

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.util.Base64
import android.view.Choreographer
import android.view.View
import com.google.android.filament.Engine
import java.io.ByteArrayOutputStream
import org.json.JSONObject

/** One picture of the car from above, as large as this view, which itself shows nothing. */
@SuppressLint("ViewConstructor")
internal class CarPictureView(context: Context, backend: Engine.Backend, private var report: (String) -> Unit) :
    View(context), CarDrawing, Choreographer.FrameCallback {
    private val stage = FilamentStage(backend, above = true)
    private var paint = linear("#E8E8EC")
    private var asked = false
    private var closed = false

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (!asked) report("""{"state":"ready"}""")
    }

    /** The app makes a new view for another car or colour. */
    override fun post(text: String) {
        val set = JSONObject(text).optJSONObject("set") ?: return
        if (set.has("color")) paint = linear(set.getString("color"))
        val model = set.optJSONObject("model") ?: return
        if (asked || closed) return
        asked = true
        ReadyCar.open(this, model, {}) { car ->
            if (closed) return@open
            stage.resize(maxOf(width, 1), maxOf(height, 1))
            if (car == null || !stage.load(car)) return@open report("""{"state":"error","why":"load"}""")
            stage.paint(paint)
            Choreographer.getInstance().postFrameCallback(this)
        }
    }

    /** Until its textures are there. */
    override fun doFrame(time: Long) {
        if (closed) return
        if (!stage.arrive()) return Choreographer.getInstance().postFrameCallback(this)
        stage.picture(maxOf(width, 1), maxOf(height, 1)) { if (!closed) tell(it) }
    }

    private fun tell(picture: Bitmap) {
        val out = ByteArrayOutputStream()
        picture.compress(Bitmap.CompressFormat.PNG, 100, out)
        picture.recycle()
        val url = "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        report(JSONObject().put("state", "picture").put("url", url).toString())
    }

    override fun close() {
        if (closed) return
        closed = true
        report = {}
        Choreographer.getInstance().removeFrameCallback(this)
        stage.close()
    }
}
