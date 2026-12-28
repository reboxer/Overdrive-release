package com.overdrive.app.rn.daemons

import android.content.ClipData
import android.content.Intent
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.BuildConfig
import com.overdrive.app.R
import com.overdrive.app.launcher.AdbDaemonLauncher
import com.overdrive.app.logging.DaemonLogPaths
import com.overdrive.app.logging.LogUploader
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.background
import com.overdrive.app.rn.core.onMain
import com.overdrive.app.server.DaemonIpcClient
import com.overdrive.app.ui.adapter.DaemonAdapter
import com.overdrive.app.ui.model.DaemonType
import com.overdrive.app.ui.model.localizedName
import com.overdrive.app.util.AppLocaleContext
import java.io.File
import java.text.DateFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import org.json.JSONObject

/** OverDriveDaemonLogs: a service's log, shared as a file or uploaded for a short code (DaemonsFragment's log action). */
internal class DaemonLogsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveDaemonLogs"

    /** What the send dialog says about the service, and whether this build can upload. */
    @ReactMethod
    fun about(id: String, promise: Promise) {
        // The key its guidance goes by (logs_desc_<key>_…); null when there is none.
        val key = DaemonAdapter.daemonLogKey(DaemonType.valueOf(id))?.takeIf { DaemonLogPaths.descriptionFor(it) != null }
        promise.resolve(Arguments.createMap().apply {
            putString("key", key)
            putBoolean("canUpload", LogUploader.isUploadConfigured())
        })
    }

    /** {code} for support, or {error} (null: no answer). The daemon redacts and sends it; that can take half a minute. */
    @ReactMethod
    fun upload(id: String, promise: Promise) {
        background.execute {
            val request = JSONObject().put("command", "UPLOAD_LOG").put("daemon", DaemonAdapter.daemonLogKey(DaemonType.valueOf(id)))
            val reply = runCatching { DaemonIpcClient.send(request, UPLOAD_TIMEOUT_MS) }.getOrNull()
            promise.resolve(Arguments.createMap().apply {
                if (reply?.optBoolean("success", false) == true) {
                    putString("code", reply.optString("code"))
                } else {
                    // "message" is in the app's language, "error" is the daemon's English detail.
                    val error = reply?.optString("message")?.ifEmpty { null } ?: reply?.optString("error")?.ifEmpty { null }
                    putString("error", error)
                }
            })
        }
    }

    /** Opens the share sheet with the log's last lines. Resolves the message to show when it can't, else null. */
    @ReactMethod
    fun share(id: String, promise: Promise) = onMain {
        val type = DaemonType.valueOf(id)
        val path = DaemonAdapter.getLogFilePath(type)
            ?: return@onMain promise.resolve(NOT_FOUND.toMap())
        val adb = (reactApplicationContext.currentActivity as? ReactNativeActivity)
            ?.daemonsViewModel?.daemonStartupManager?.adbLauncher
            ?: return@onMain promise.resolve(AppText("daemons.toast_daemon_manager_unavailable").toMap())
        adb.executeShellCommand(
            "wc -l < $path 2>/dev/null; echo '$SEPARATOR'; tail -$MAX_LINES $path 2>/dev/null",
            object : AdbDaemonLauncher.LaunchCallback {
                override fun onLog(message: String) = promise.resolve(
                    try {
                        writeAndSend(type, path, message)
                    } catch (e: Exception) {
                        AppText("daemons.toast_log_save_failed", "error" to (e.message ?: ""))
                    }?.toMap(),
                )

                override fun onLaunched() {}

                override fun onError(error: String) = promise.resolve(NOT_FOUND.toMap())
            },
        )
    }

    private fun writeAndSend(type: DaemonType, path: String, output: String): AppText? {
        if (output.isBlank()) return AppText("daemons.toast_log_empty_or_missing")
        val parts = output.split(SEPARATOR, limit = 2)
        val lines = parts[0].trim().toIntOrNull() ?: 0
        val log = parts.getOrNull(1)?.trimStart('\n') ?: output
        if (log.isBlank()) return AppText("daemons.toast_log_empty")

        // The file's own lines and the share sheet are Android's.
        val ctx = AppLocaleContext.of(reactApplicationContext)
        val name = type.localizedName(ctx)
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        val file = File(File(ctx.cacheDir, "logs").apply { mkdirs() }, "${type.displayName.replace(" ", "_").lowercase()}_$stamp.log")
        val exported = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.MEDIUM, ctx.resources.configuration.locales[0])
            .format(Date())
        file.writeText(buildString {
            appendLine(ctx.getString(R.string.log_header_title, name))
            appendLine(ctx.getString(R.string.log_header_source, path))
            appendLine(ctx.getString(R.string.log_header_exported, exported))
            if (lines > MAX_LINES) appendLine(ctx.getString(R.string.log_header_truncated, lines))
            appendLine("===")
            appendLine()
            append(log)
        })

        val app = reactApplicationContext
        val uri = FileProvider.getUriForFile(app, "${app.packageName}.fileprovider", file)
        val send = Intent(Intent.ACTION_SEND).setType("text/plain")
            .putExtra(Intent.EXTRA_STREAM, uri)
            .putExtra(Intent.EXTRA_SUBJECT, ctx.getString(R.string.log_share_title, name, stamp))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        // Lets the chooser and the picked app read the file.
        send.clipData = ClipData.newRawUri(null, uri)
        val activity = app.currentActivity ?: return AppText("daemons.toast_log_save_failed", "error" to "")
        activity.startActivity(Intent.createChooser(send, ctx.getString(R.string.log_share_chooser, name)))
        return null
    }

    companion object {
        /** Only builds that keep daemon log files offer them. */
        fun available(type: DaemonType): Boolean =
            (BuildConfig.DEBUG || BuildConfig.LOG_CAPTURE) && DaemonAdapter.getLogFilePath(type) != null

        private val NOT_FOUND = AppText("daemons.toast_log_not_found")
        private const val SEPARATOR = "---SEPARATOR---"
        private const val MAX_LINES = 10000

        // Longer than the uploader's own worst case (24 s).
        private const val UPLOAD_TIMEOUT_MS = 35_000
    }
}
