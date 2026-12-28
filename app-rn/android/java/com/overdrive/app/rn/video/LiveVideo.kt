package com.overdrive.app.rn.video

import android.content.Context
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.media.MediaFormat
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.Surface
import android.view.TextureView
import android.widget.FrameLayout
import com.overdrive.app.util.DaemonHttpClient
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString

/**
 * The live H.264 stream (/ws) on the hardware decoder, fitted inside the view. Reconnects by itself, as the browser's
 * player does (SotaPlayer.js). The connection and the decoder belong to one worker thread.
 */
class LiveVideo(context: Context) : FrameLayout(context), TextureView.SurfaceTextureListener {
    /** Frame (with its size), Lost or Fail; called on the main thread. */
    var report: (String, Int, Int) -> Unit = { _, _, _ -> }

    private val picture = TextureView(context)
    private val main = Handler(Looper.getMainLooper())
    private val thread = HandlerThread("LiveVideo").apply { start() }
    private val worker = Handler(thread.looper)
    private val waiting = AtomicInteger()

    // Main thread.
    private var ratio = 4f / 3f

    // Worker thread from here on.
    private var closed = false
    private var socket: WebSocket? = null
    private var attempts = 0
    private var surface: Surface? = null
    private var codec: MediaCodec? = null
    private val inputs = ArrayDeque<Int>()
    private val queue = ArrayDeque<ByteArray>()
    private var sps: ByteArray? = null
    private var pps: ByteArray? = null
    private var needKey = true
    private var announce = true
    private var errors = 0
    private var openedAt = 0L
    private var frameAt = 0L
    private var received = false
    private var shown = false

    private val connect = Runnable { open() }
    private val watch = object : Runnable {
        override fun run() {
            check()
            worker.postDelayed(this, WATCH_MS)
        }
    }

    init {
        picture.surfaceTextureListener = this
        addView(picture)
    }

    fun start() {
        worker.post(connect)
        worker.postDelayed(watch, WATCH_MS)
    }

    fun announceNext() {
        worker.post { announce = true }
    }

    fun close() {
        report = { _, _, _ -> }
        worker.post {
            closed = true
            worker.removeCallbacksAndMessages(null)
            socket?.cancel()
            socket = null
            dropCodec()
            surface?.release()
            surface = null
            thread.quitSafely()
        }
    }

    private fun tell(event: String, width: Int = 0, height: Int = 0) {
        main.post { report(event, width, height) }
    }

    // --- Layout: the whole picture, as large as fits ---

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) = fit(r - l, b - t)

    private fun fit(width: Int, height: Int) {
        val w = minOf(width, (height * ratio).toInt())
        val h = minOf(height, (width / ratio).toInt())
        val x = (width - w) / 2
        val y = (height - h) / 2
        picture.measure(
            MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY),
        )
        picture.layout(x, y, x + w, y + h)
    }

    // --- Connection ---

    private fun open() {
        if (closed) return
        val request = Request.Builder().url(DaemonHttpClient.webSocketUrl("/ws")).apply {
            DaemonHttpClient.sessionCookie()?.let { header("Cookie", it) }
        }.build()
        received = false
        openedAt = 0
        socket = HTTP.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) = on(webSocket) {
                attempts = 0
                openedAt = SystemClock.elapsedRealtime()
                frameAt = openedAt
                shown = false
                announce = true
                // A new connection starts with its own headers and a full picture.
                needKey = true
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                if (waiting.incrementAndGet() > MAX_WAITING) {
                    waiting.decrementAndGet()
                    on(webSocket) { needKey = true }
                    return
                }
                worker.post {
                    waiting.decrementAndGet()
                    if (!closed && socket === webSocket) take(bytes.toByteArray())
                }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                on(webSocket) { lost() }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) = on(webSocket) {
                // The session may have been replaced.
                if (response?.code == 401) DaemonHttpClient.invalidate()
                lost()
            }
        })
    }

    private fun on(from: WebSocket, block: () -> Unit) {
        worker.post { if (!closed && socket === from) block() }
    }

    private fun lost() {
        socket?.cancel()
        socket = null
        dropCodec()
        tell("Lost")
        worker.removeCallbacks(connect)
        worker.postDelayed(connect, minOf(MAX_WAIT_MS, FIRST_WAIT_MS shl minOf(attempts++, 4)))
    }

    /** An open connection whose pictures stopped starts over; pictures it could not show are a failure. */
    private fun check() {
        if (closed || socket == null || openedAt == 0L || surface == null) return
        if (SystemClock.elapsedRealtime() - frameAt < STALL_MS) return
        if (shown || !received) lost() else fail("no picture from the stream")
    }

    private fun fail(reason: String) {
        Log.w(TAG, "Live picture failed: $reason")
        socket?.cancel()
        socket = null
        dropCodec()
        tell("Fail")
    }

    // --- Decoder ---

    private fun take(data: ByteArray) {
        var key = false
        var picture = false
        var at = startCode(data, 0)
        while (at >= 0 && !picture) {
            val header = at + if (data[at + 2].toInt() == 1) 3 else 4
            if (header >= data.size) break
            val type = data[header].toInt() and 0x1F
            picture = type == 1 || type == 5
            key = type == 5
            val next = if (picture) -1 else startCode(data, header)
            if (type == 7 || type == 8) {
                val unit = data.copyOfRange(at, if (next < 0) data.size else next)
                if (type == 7 && !unit.contentEquals(sps)) {
                    // Another quality: another decoder.
                    sps = unit
                    dropCodec()
                } else if (type == 8) {
                    pps = unit
                }
            }
            at = next
        }
        if (picture) received = true
        if (!picture || (needKey && !key)) return
        // Too slow for now: go on from the next full picture.
        if (queue.size >= MAX_QUEUE || data.size > MAX_INPUT) {
            queue.clear()
            needKey = true
            return
        }
        needKey = false
        queue.addLast(data)
        feed()
    }

    /** Pictures wait here while the decoder or its surface is still getting ready. */
    private fun feed() {
        if (queue.isEmpty()) return
        val codec = codec ?: makeCodec() ?: return
        try {
            while (queue.isNotEmpty() && inputs.isNotEmpty()) {
                val data = queue.removeFirst()
                val index = inputs.removeFirst()
                val buffer = codec.getInputBuffer(index) ?: return
                buffer.clear()
                buffer.put(data)
                codec.queueInputBuffer(index, 0, data.size, System.nanoTime() / 1000, 0)
            }
        } catch (e: RuntimeException) {
            broken(e)
        }
    }

    private fun makeCodec(): MediaCodec? {
        val out = surface ?: return null
        val headers = listOf(sps ?: return null, pps ?: return null)
        val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, 1280, 960)
        headers.forEachIndexed { i, unit -> format.setByteBuffer("csd-$i", java.nio.ByteBuffer.wrap(unit)) }
        format.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, MAX_INPUT)
        if (Build.VERSION.SDK_INT >= 30) format.setInteger(MediaFormat.KEY_LOW_LATENCY, 1)
        var made: MediaCodec? = null
        return try {
            made = MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
            made.setCallback(callback, worker)
            made.configure(format, out, null, 0)
            codec = made
            made.start()
            made
        } catch (e: Exception) {
            made?.release()
            codec = null
            broken(e)
            null
        }
    }

    private val callback = object : MediaCodec.Callback() {
        override fun onInputBufferAvailable(c: MediaCodec, index: Int) {
            if (c !== codec) return
            inputs.addLast(index)
            feed()
        }

        override fun onOutputBufferAvailable(c: MediaCodec, index: Int, info: MediaCodec.BufferInfo) {
            if (c !== codec) return
            try {
                c.releaseOutputBuffer(index, info.size > 0)
            } catch (e: IllegalStateException) {
                return broken(e)
            }
            if (info.size == 0) return
            frameAt = SystemClock.elapsedRealtime()
            shown = true
            errors = 0
            if (announce) {
                announce = false
                val (w, h) = sizeOf(c.outputFormat)
                main.post { reshape(w, h) }
                tell("Frame", w, h)
            }
        }

        override fun onError(c: MediaCodec, e: MediaCodec.CodecException) {
            if (c === codec) broken(e)
        }

        override fun onOutputFormatChanged(c: MediaCodec, format: MediaFormat) {
            if (c === codec) announce = true
        }
    }

    private fun sizeOf(f: MediaFormat): Pair<Int, Int> =
        if (f.containsKey("crop-right") && f.containsKey("crop-bottom")) {
            f.getInteger("crop-right") - f.getInteger("crop-left") + 1 to
                f.getInteger("crop-bottom") - f.getInteger("crop-top") + 1
        } else {
            f.getInteger(MediaFormat.KEY_WIDTH) to f.getInteger(MediaFormat.KEY_HEIGHT)
        }

    private fun reshape(w: Int, h: Int) {
        if (w <= 0 || h <= 0) return
        ratio = w.toFloat() / h
        fit(width, height)
    }

    private fun broken(e: Exception) {
        dropCodec()
        if (++errors > MAX_ERRORS) fail(e.toString())
    }

    private fun dropCodec() {
        val old = codec
        codec = null
        inputs.clear()
        queue.clear()
        needKey = true
        runCatching { old?.stop() }
        runCatching { old?.release() }
    }

    // --- The surface it draws on ---

    override fun onSurfaceTextureAvailable(texture: SurfaceTexture, width: Int, height: Int) {
        worker.post {
            if (closed) return@post
            surface = Surface(texture)
            feed()
        }
    }

    override fun onSurfaceTextureSizeChanged(texture: SurfaceTexture, width: Int, height: Int) = Unit

    override fun onSurfaceTextureUpdated(texture: SurfaceTexture) = Unit

    /** The decoder lets go of it first. */
    override fun onSurfaceTextureDestroyed(texture: SurfaceTexture): Boolean = !worker.post {
        dropCodec()
        surface?.release()
        surface = null
        texture.release()
    }

    private companion object {
        const val TAG = "LiveVideo"
        const val MAX_WAITING = 30
        const val MAX_QUEUE = 30
        const val MAX_ERRORS = 5
        const val MAX_INPUT = 2 * 1024 * 1024
        const val WATCH_MS = 2000L
        const val STALL_MS = 8000L
        const val FIRST_WAIT_MS = 2000L
        const val MAX_WAIT_MS = 30_000L

        val HTTP: OkHttpClient by lazy {
            OkHttpClient.Builder().connectTimeout(10, TimeUnit.SECONDS).readTimeout(0, TimeUnit.SECONDS).build()
        }

        /** Where the next NAL unit's start code (00 00 01 or 00 00 00 01) begins; -1: none. */
        fun startCode(d: ByteArray, from: Int): Int {
            var i = from
            while (i + 3 < d.size) {
                if (d[i].toInt() == 0 && d[i + 1].toInt() == 0) {
                    if (d[i + 2].toInt() == 1) return i
                    if (d[i + 2].toInt() == 0 && d[i + 3].toInt() == 1) return i
                }
                i++
            }
            return -1
        }
    }
}
