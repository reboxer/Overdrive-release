package com.overdrive.app.rn.car

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.auth.AuthManager
import com.overdrive.app.client.CameraDaemonClient
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.ui.vehicle.PaintedVehicleArt
import com.overdrive.app.util.DeviceIdGenerator
import java.io.File

/** OverDriveDashboard: what the classic Dashboard does in the app itself (access code, clipboard, car picture). */
internal class DashboardModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveDashboard"

    /** DeviceIdGenerator's ID and AuthManager's access code; the code is null until the daemon has written it. */
    @ReactMethod
    fun auth(promise: Promise) {
        WORKER.execute {
            runCatching {
                val state = AuthManager.getState() ?: AuthManager.initialize()
                Arguments.createMap().apply {
                    putString("deviceId", DeviceIdGenerator.generateDeviceId(reactApplicationContext))
                    if (state?.secret != null) putString("secret", state.secret) else putNull("secret")
                }
            }.onSuccess(promise::resolve).onFailure { promise.reject("auth", it) }
        }
    }

    /**
     * DashboardFragment.regenerateToken: a new access code from the daemon, then its session cache cleared. Resolves
     * the outcome and "success" or "warning".
     */
    @ReactMethod
    fun regenerateToken(promise: Promise) {
        WORKER.execute {
            val result = Arguments.createMap()
            if (AuthManager.regenerateToken() == null) {
                result.putString("outcome", "regenerate_failed")
                result.putString("kind", "warning")
            } else {
                val (outcome, kind) = if (AuthManager.lastRegenerateEndedSessions()) {
                    "regenerated_logged_out" to "success"
                } else try {
                    val client = CameraDaemonClient()
                    if (client.connect()) {
                        val ok = client.invalidateAuthCacheSync()
                        client.disconnect()
                        if (ok) "regenerated_logged_out" to "success"
                        else "regenerated_restart" to "warning"
                    } else {
                        "regenerated_no_notify" to "warning"
                    }
                } catch (_: Exception) {
                    "regenerated" to "success"
                }
                result.putString("outcome", outcome)
                result.putString("kind", kind)
            }
            promise.resolve(result)
        }
    }

    /** Puts [text] on the clipboard, named [label]. */
    @ReactMethod
    fun copy(label: String, text: String) {
        val clipboard = reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(label, text))
    }

    /**
     * The selected model in the owner's paint (PaintedVehicleArt), as a file URI in the cache; null when this build
     * has no renderer or it could not bake one.
     */
    @ReactMethod
    fun paintedArt(modelId: String, paintHex: String?, interiorHex: String?, widthPx: Double, night: Boolean, promise: Promise) {
        val ctx = reactApplicationContext
        runCatching {
            PaintedVehicleArt.request(ctx, modelId, paintHex, interiorHex, widthPx.toInt(), night) { bitmap ->
                if (bitmap == null) {
                    promise.resolve(null)
                    return@request
                }
                WORKER.execute {
                    runCatching {
                        val key = listOf(modelId, paintHex.orEmpty(), interiorHex.orEmpty(), night, widthPx.toInt())
                            .joinToString("_").replace(Regex("[^A-Za-z0-9_]"), "")
                        val file = File(ctx.cacheDir, "rn_painted_$key.png")
                        file.outputStream().use { bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it) }
                        "file://${file.absolutePath}"
                    }.onSuccess(promise::resolve).onFailure { promise.resolve(null) }
                }
            }
        }.onFailure { promise.resolve(null) }
    }

    private companion object {
        val WORKER = inOrder("RnDashboard")
    }
}
