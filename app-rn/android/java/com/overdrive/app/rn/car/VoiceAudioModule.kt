package com.overdrive.app.rn.car

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.AutomaticGainControl
import android.media.audiofx.NoiseSuppressor
import android.util.Base64
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.ArrayDeque
import kotlin.concurrent.thread

/** OverDriveVoiceAudio: microphone and speaker for the Assistant's spoken conversation, 16-bit mono both ways. */
internal class VoiceAudioModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private var session: VoiceSession? = null

    override fun getName() = "OverDriveVoiceAudio"

    /** app-rn has the microphone permission by now. Sound arrives as OverDriveVoiceSound events, in base64. */
    @ReactMethod
    fun start(inputRate: Int, outputRate: Int, promise: Promise) {
        synchronized(this) {
            session?.close()
            session = null
            try {
                session = VoiceSession(inputRate, outputRate) { pcm ->
                    reactApplicationContext.emitDeviceEvent(
                        "OverDriveVoiceSound", Base64.encodeToString(pcm, Base64.NO_WRAP))
                }
                promise.resolve(null)
            } catch (e: Exception) {
                promise.reject("voice_audio", e.message, e)
            }
        }
    }

    @ReactMethod
    fun play(sound: String) {
        synchronized(this) { session?.play(Base64.decode(sound, Base64.DEFAULT)) }
    }

    /** What plays from here on belongs to a new answer. */
    @ReactMethod
    fun newAnswer() {
        synchronized(this) { session?.newAnswer() }
    }

    /** Drops what hasn't been heard; resolves how much of the answer was heard, in ms. */
    @ReactMethod
    fun silence(promise: Promise) {
        promise.resolve(synchronized(this) { session?.silence() ?: 0 })
    }

    @ReactMethod
    fun stop() {
        synchronized(this) {
            session?.close()
            session = null
        }
    }

    override fun invalidate() {
        stop()
        super.invalidate()
    }
}

/** Records and plays from its creation until [close]. */
@SuppressLint("MissingPermission")
private class VoiceSession(inputRate: Int, private val outputRate: Int, onSound: (ByteArray) -> Unit) {
    private val lock = Object()
    private val queue = ArrayDeque<ByteArray>()
    private var queued = 0
    @Volatile private var closed = false

    // Frames of the current answer written to the track, and the track's position where it began.
    private var answerFrames = 0L
    private var answerAt = -1L
    private var written = 0L

    private val recorder = openRecorder(inputRate)
    private val effects = listOfNotNull(
        runCatching { AcousticEchoCanceler.create(recorder.audioSessionId) }.getOrNull(),
        runCatching { NoiseSuppressor.create(recorder.audioSessionId) }.getOrNull(),
        runCatching { AutomaticGainControl.create(recorder.audioSessionId) }.getOrNull(),
    ).onEach { runCatching { it.enabled = true } }
    private val track: AudioTrack

    init {
        try {
            track = openTrack()
            recorder.startRecording()
            check(recorder.recordingState == AudioRecord.RECORDSTATE_RECORDING) { "The microphone is in use" }
            track.play()
        } catch (e: Exception) {
            effects.forEach { it.release() }
            recorder.release()
            throw e
        }
        thread(name = "OverDriveVoiceMic") {
            // About 40 ms at a time.
            val block = ByteArray(inputRate / 25 * 2)
            while (!closed) {
                val n = recorder.read(block, 0, block.size)
                if (n < 0) break
                if (n > 0 && !closed) onSound(block.copyOf(n))
            }
            effects.forEach { it.release() }
            recorder.release()
        }
        thread(name = "OverDriveVoiceSpeaker") {
            while (true) {
                synchronized(lock) {
                    while (queue.isEmpty() && !closed) lock.wait()
                    if (!closed) writeSome()
                }
                if (closed) break
                // Lets silence() in between writes; the track holds far more than this.
                Thread.sleep(5)
            }
            track.release()
        }
    }

    private fun openRecorder(rate: Int): AudioRecord {
        val least = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        check(least > 0) { "The microphone has no $rate Hz" }
        val opened = AudioRecord(
            MediaRecorder.AudioSource.VOICE_COMMUNICATION, rate,
            AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(least, rate / 2))
        if (opened.state != AudioRecord.STATE_INITIALIZED) {
            opened.release()
            error("The microphone could not be opened")
        }
        return opened
    }

    private fun openTrack(): AudioTrack {
        val least = AudioTrack.getMinBufferSize(
            outputRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        return AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build())
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(outputRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build())
            .setBufferSizeInBytes(maxOf(least, outputRate / 2))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
    }

    /** Never blocks, so a silence() is not kept waiting. Holds [lock]. */
    private fun writeSome() {
        val next = queue.peek() ?: return
        val n = track.write(next, 0, next.size, AudioTrack.WRITE_NON_BLOCKING)
        if (n <= 0) return
        if (answerAt < 0) answerAt = written
        written += n / 2
        answerFrames += n / 2
        queued -= n
        queue.remove()
        if (n < next.size) queue.addFirst(next.copyOfRange(n, next.size))
    }

    fun play(pcm: ByteArray) {
        // Providers send answers faster than they are spoken; a minute ahead is more than any of them does.
        val whole = pcm.size and 1.inv()
        synchronized(lock) {
            if (whole == 0 || closed || queued > outputRate * 2 * MAX_QUEUED_S) return
            queue.add(if (whole == pcm.size) pcm else pcm.copyOf(whole))
            queued += whole
            lock.notifyAll()
        }
    }

    fun newAnswer() {
        synchronized(lock) {
            answerFrames = 0
            answerAt = -1
        }
    }

    fun silence(): Int = synchronized(lock) {
        val position = track.playbackHeadPosition.toLong() and 0xffffffffL
        val heard = if (answerAt < 0) 0 else (position - answerAt).coerceIn(0, answerFrames)
        queue.clear()
        queued = 0
        if (!closed) {
            // Also puts the track's position back to 0.
            track.pause()
            track.flush()
            track.play()
        }
        written = 0
        newAnswer()
        (heard * 1000 / outputRate).toInt()
    }

    /** The two threads release what they use. */
    fun close() {
        synchronized(lock) {
            if (closed) return
            closed = true
            queue.clear()
            runCatching { track.pause() }
            runCatching { track.flush() }
            lock.notifyAll()
        }
        runCatching { recorder.stop() }
    }

    private companion object {
        const val MAX_QUEUED_S = 60
    }
}
