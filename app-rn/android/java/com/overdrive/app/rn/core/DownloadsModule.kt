package com.overdrive.app.rn.core

import android.os.Environment
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.util.DaemonHttpClient
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection

/** OverDriveDownloads: saves small exports from the daemon to Download/OverDrive (the classic downloadToFile). */
internal class DownloadsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveDownloads"

    /** Fetches a daemon path into a file called [name]; resolves the saved path, or "" when it could not be saved. */
    @ReactMethod
    fun save(path: String, name: String, promise: Promise) {
        WORKER.execute { promise.resolve(runCatching { fetch(path, name) }.getOrDefault("")) }
    }

    private fun fetch(path: String, name: String): String {
        if (!path.startsWith("/")) return ""
        var conn: HttpURLConnection? = null
        try {
            conn = DaemonHttpClient.open(path, "GET", 5000, 20000)
            conn.instanceFollowRedirects = false
            if (conn.responseCode != 200 || conn.contentLengthLong > MAX_BYTES) return ""
            return conn.inputStream.use { write(it, name) }
        } finally {
            conn?.disconnect()
        }
    }

    /** Writes beside the target first, so a broken transfer never replaces an earlier export. */
    private fun write(input: InputStream, name: String): String {
        @Suppress("DEPRECATION")
        val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "OverDrive")
        if (!dir.isDirectory && !dir.mkdirs()) return ""
        // One worker thread, so any part file still here was left by a process that died.
        dir.listFiles { f -> f.name.startsWith(PART_PREFIX) }?.forEach { it.delete() }
        val safeName = name.replace(Regex("[^A-Za-z0-9._-]"), "_").trimStart('.').take(96).ifEmpty { "download" }
        val target = File(dir, safeName)
        val part = File.createTempFile(PART_PREFIX, ".part", dir)
        try {
            part.outputStream().use { out ->
                val buffer = ByteArray(16 * 1024)
                var total = 0L
                while (true) {
                    val n = input.read(buffer)
                    if (n < 0) break
                    total += n
                    if (total > MAX_BYTES) return ""
                    out.write(buffer, 0, n)
                }
                out.fd.sync()
            }
            return if (part.renameTo(target)) target.absolutePath else ""
        } finally {
            part.delete()
        }
    }

    private companion object {
        const val MAX_BYTES = 32L * 1024 * 1024
        const val PART_PREFIX = ".od-rn-export-"
        val WORKER = inOrder("OverDriveDownloads")
    }
}
