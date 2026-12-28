package com.overdrive.app.rn.video

import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.util.DaemonHttpClient
import java.io.File
import java.util.zip.ZipFile

/** OverDriveRecordings: sharing clips and evidence packs; OverDriveFactoryDvr; OverDriveVideo: the player's picture. */
internal class RecordingsModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveRecordings"

    /** Opens the share sheet for clip files; rejects when they can't be shared. */
    @ReactMethod
    fun share(paths: ReadableArray, title: String, promise: Promise) {
        try {
            val uris = ArrayList((0 until paths.size()).mapNotNull { paths.getString(it) }.map { uriFor(File(it)) })
            require(uris.isNotEmpty())
            val intent = if (uris.size == 1) {
                Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris[0])
            } else {
                Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
            }
            send(intent.setType("video/mp4"), title)
            promise.resolve(null)
        } catch (t: Throwable) {
            promise.reject("share", t.message ?: "", t)
        }
    }

    /**
     * Downloads an evidence pack to the app's cache and opens the share sheet. Resolves "" when it did, else what
     * went wrong: "download", "invalid", "storage" or "share".
     */
    @ReactMethod
    fun sharePack(id: String, title: String, promise: Promise) {
        WORKER.execute { promise.resolve(runCatching { packAndSend(id, title) }.getOrDefault("download")) }
    }

    /** Removes a clip's file when the car service can't be asked, as the classic library does. */
    @ReactMethod
    fun deleteFile(path: String, promise: Promise) {
        WORKER.execute {
            val file = File(path)
            val clip = file.name.endsWith(".mp4") && file.path.startsWith("/storage/") && !file.path.contains("/../")
            promise.resolve(runCatching { clip && file.isFile && file.delete() }.getOrDefault(false))
        }
    }

    private fun packAndSend(id: String, title: String): String {
        if (!PACK_ID.matches(id)) return "invalid"
        val dir = File(context.cacheDir, "incident-packs")
        if (!dir.isDirectory && !dir.mkdirs()) return "storage"
        dir.listFiles { f -> f.name.endsWith(".part") }?.forEach { it.delete() }
        val part = File(dir, "OverDrive-Incident-$id.part")
        val target = File(dir, "OverDrive-Incident-$id.zip")
        val conn = DaemonHttpClient.open("/api/genai/incidents/$id/download", "GET", 5000, 120000)
        try {
            conn.instanceFollowRedirects = false
            if (conn.responseCode != 200) return "download"
            conn.inputStream.use { input -> part.outputStream().use { input.copyTo(it) } }
            val valid = runCatching { ZipFile(part).use { it.size() > 0 } }.getOrDefault(false)
            if (!valid) return "invalid"
            target.delete()
            if (!part.renameTo(target)) return "storage"
        } finally {
            conn.disconnect()
            part.delete()
        }
        return runCatching {
            send(Intent(Intent.ACTION_SEND).setType("application/zip").putExtra(Intent.EXTRA_STREAM, uriFor(target)), title)
            ""
        }.getOrDefault("share")
    }

    private fun uriFor(file: File): Uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)

    private fun send(intent: Intent, title: String) {
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        val chooser = Intent.createChooser(intent, title)
        val activity = context.currentActivity
        if (activity != null) activity.startActivity(chooser)
        else context.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    private companion object {
        val PACK_ID = Regex("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")
        val WORKER = inOrder("OverDriveRecordings")
    }
}
