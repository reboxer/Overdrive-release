package com.overdrive.app.rn.settings

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.text.format.DateFormat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.rn.core.background
import java.io.File
import java.io.Reader
import java.util.Date
import org.json.JSONObject

/**
 * OverDriveBackup: the backup files of About's Export and Restore; app-rn builds and restores them through the car
 * service. Android's own file screens where the head unit has them. BYD ships none (only a photo picker), so there the files
 * live in Overdrive/backups and app-rn lists them.
 */
internal class BackupModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    /** Runs with the chosen file, or null when the file screen was closed. Main thread only. */
    private var onChosen: ((Uri?) -> Unit)? = null

    init {
        context.addActivityEventListener(object : BaseActivityEventListener() {
            override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
                if (requestCode != REQUEST) return
                val run = onChosen ?: return
                onChosen = null
                run(data?.data?.takeIf { resultCode == Activity.RESULT_OK })
            }
        })
    }

    override fun getName() = "OverDriveBackup"

    /** { status: saved | cancelled | failed, path? }; path only when it went to Overdrive/backups. */
    @ReactMethod
    fun save(text: String, promise: Promise) = work(promise) {
        val bundle = JSONObject(text)
        val pretty = bundle.toString(2)
        val name = fileName(bundle)
        val toFolder = {
            val file = File(folder(), name)
            file.writeText(pretty)
            result("saved") { putString("path", file.absolutePath) }
        }
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, name)
        choose(intent, orElse = { work(promise, toFolder) }) { uri ->
            if (uri == null) promise.resolve(result("cancelled"))
            else work(promise) {
                context.contentResolver.openOutputStream(uri)!!.use { it.write(pretty.toByteArray()) }
                result("saved")
            }
        }
        null
    }

    /** { status: read, text } | { status: list, folder, files: [{ path, label }] } | { status: cancelled | invalid | failed } */
    @ReactMethod
    fun pick(promise: Promise) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "*/*"))
        choose(intent, orElse = { work(promise, ::list) }) { uri ->
            if (uri == null) promise.resolve(result("cancelled"))
            else work(promise) { read(context.contentResolver.openInputStream(uri)!!.reader()) }
        }
    }

    /** One of the files pick() listed: as pick()'s read, invalid or failed. */
    @ReactMethod
    fun read(path: String, promise: Promise) = work(promise) {
        read(files().first { it.absolutePath == path }.reader())
    }

    /** Resolves what [job] returns, or failed; null when it answers later itself. */
    private fun work(promise: Promise, job: () -> WritableMap?) = background.execute {
        val answer = runCatching(job).getOrElse { result("failed") }
        if (answer != null) promise.resolve(answer)
    }

    private fun choose(intent: Intent, orElse: () -> Unit, then: (Uri?) -> Unit) = context.runOnUiQueueThread {
        intent.addCategory(Intent.CATEGORY_OPENABLE)
        val activity = context.currentActivity
        if (activity == null || !hasFileScreen(intent.action)) return@runOnUiQueueThread orElse()
        onChosen?.invoke(null)
        onChosen = then
        try {
            activity.startActivityForResult(intent, REQUEST)
        } catch (_: Exception) {
            onChosen = null
            orElse()
        }
    }

    private fun hasFileScreen(action: String?): Boolean {
        val json = Intent(action).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
        val app = context.packageManager.resolveActivity(json, 0)?.activityInfo?.packageName
        return app != null && app != BYD_PHOTO_PICKER
    }

    private fun read(input: Reader): WritableMap = input.use {
        val text = StringBuilder()
        val buffer = CharArray(8192)
        while (true) {
            val n = it.read(buffer)
            if (n < 0) break
            text.appendRange(buffer, 0, n)
            if (text.length > MAX_CHARS) return result("invalid")
        }
        result("read") { putString("text", text.toString()) }
    }

    private fun list() = result("list") {
        putString("folder", folder().absolutePath)
        putArray("files", Arguments.createArray().apply {
            val day = DateFormat.getDateFormat(context)
            val time = DateFormat.getTimeFormat(context)
            for (file in files()) pushMap(Arguments.createMap().apply {
                val at = Date(file.lastModified())
                putString("path", file.absolutePath)
                putString("label", "${file.name}\n${day.format(at)} ${time.format(at)}")
            })
        })
    }

    @Suppress("DEPRECATION")
    private fun files(): List<File> = listOf(
        folder(),
        File(Environment.getExternalStorageDirectory(), "Overdrive"),
        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
    )
        .flatMap { it.listFiles().orEmpty().asList() }
        .filter { it.isFile && it.name.endsWith(".json", ignoreCase = true) && it.length() in 1..MAX_CHARS }
        .sortedByDescending { it.lastModified() }

    @Suppress("DEPRECATION")
    private fun folder() = File(Environment.getExternalStorageDirectory(), "Overdrive/backups").apply { mkdirs() }

    private fun fileName(bundle: JSONObject): String {
        val manifest = bundle.optJSONObject("manifest")
        val parts = listOf("deviceModel", "appVersion")
            .map { manifest?.optString(it).orEmpty().replace(Regex("[^A-Za-z0-9._-]"), "") }
            .filter { it.isNotEmpty() }
        return (listOf("overdrive-backup") + parts).joinToString("-") + ".json"
    }

    private fun result(status: String, more: WritableMap.() -> Unit = {}): WritableMap =
        Arguments.createMap().apply { putString("status", status) }.apply(more)

    private companion object {
        const val REQUEST = 4801
        const val BYD_PHOTO_PICKER = "com.byd.auto_photo"
        /** As the car service's own limit for a backup. */
        const val MAX_CHARS = 32L * 1024 * 1024
    }
}
