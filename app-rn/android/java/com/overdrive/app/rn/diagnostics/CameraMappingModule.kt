package com.overdrive.app.rn.diagnostics

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.overdrive.app.camera.CameraConfigResolver
import com.overdrive.app.camera.ConcurrentAvmProbe
import com.overdrive.app.camera.DecoupledEncoderLanePolicy
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.launcher.AdbDaemonLauncher
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.answer
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.surveillance.RecordingEngine
import org.json.JSONObject

/**
 * OverDriveCameraMapping: the camera settings the app keeps itself (the camera service has no API for them), the
 * camera service's restart, and the ignition, for the Camera mapping dialog (MainActivity.showCameraMappingDialog).
 */
internal class CameraMappingModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveCameraMapping"

    @ReactMethod
    fun settings(promise: Promise) = WORKER.answer(promise, "settings") {
        // The camera service writes this file too, as another user.
        UnifiedConfigManager.forceReload()
        val camera = UnifiedConfigManager.loadConfig().optJSONObject("camera") ?: JSONObject()
        Arguments.createMap().apply {
            putInt(
                "dashcamId",
                if (camera.optBoolean("oemDashcamManualOverride", false)) camera.optInt("oemDashcamCameraId", -1) else -1,
            )
            putBoolean("dashcamManual", camera.optBoolean("oemDashcamManualOverride", false))
            putInt("resolvedDashcamId", UnifiedConfigManager.resolveOemDashcamId())
            putBoolean("concurrentProbe", camera.optBoolean("concurrentAvmProbeEnabled", false))
            putBoolean("encoderLane", DecoupledEncoderLanePolicy.resolve(camera))
            putBoolean("recordOnCpu", RecordingEngine.prefersCpu())
            putBoolean("fastAiCopy", CameraConfigResolver.isFastAiFrameCopyEnabled())
        }
    }

    /** cameraId -1 is Auto. Resolves the camera now used (-1: none), or rejects when it wasn't saved. */
    @ReactMethod
    fun saveDashcam(cameraId: Int, concurrentProbe: Boolean, promise: Promise) = WORKER.answer(promise, "saveDashcam") {
        check(CameraConfigResolver.saveLegacyOemCameraSettings(cameraId >= 0, cameraId, concurrentProbe)) { "not saved" }
        // The last dual-camera test was about the old pair.
        runCatching { ConcurrentAvmProbe.invalidate() }
        UnifiedConfigManager.resolveOemDashcamId()
    }

    /** These three resolve whether it was saved; each is read when the camera starts. */
    @ReactMethod
    fun saveEncoderLane(on: Boolean, promise: Promise) =
        WORKER.answer(promise, "saveEncoderLane") { CameraConfigResolver.saveDecoupledEncoderLane(on) }

    @ReactMethod
    fun saveRecordOnCpu(on: Boolean, promise: Promise) =
        WORKER.answer(promise, "saveRecordOnCpu") { CameraConfigResolver.saveRecordingEngine(on) }

    @ReactMethod
    fun saveFastAiCopy(on: Boolean, promise: Promise) =
        WORKER.answer(promise, "saveFastAiCopy") { CameraConfigResolver.saveFastAiFrameCopy(on) }

    /**
     * Stops the camera service and starts it again. Only after /api/surveillance/prepare-restart said yes, or a
     * recording is cut off. Resolves once it is stopped; rejects when it couldn't be.
     */
    @ReactMethod
    fun restartCameraService(promise: Promise) {
        val activity = reactApplicationContext.currentActivity as? ReactNativeActivity
        val manager = activity?.daemonsViewModel?.daemonStartupManager
            ?: return promise.reject("restart", "Not ready")
        manager.adbLauncher.killDaemon(object : AdbDaemonLauncher.LaunchCallback {
            override fun onLog(message: String) = Unit

            override fun onLaunched() {
                promise.resolve(null)
                val main = Handler(Looper.getMainLooper())
                // BYD's camera needs 3 to 5 s to be free again after the process is gone.
                main.postDelayed({
                    if (activity.isFinishing || activity.isDestroyed) return@postDelayed
                    manager.restartCameraAfterSettingsChange()
                    main.postDelayed({
                        if (!activity.isFinishing && !activity.isDestroyed) manager.checkAllDaemonStatuses()
                    }, 5000)
                }, 5000)
            }

            override fun onError(error: String) = promise.reject("restart", error)
        })
    }

    private var ignition: BroadcastReceiver? = null

    /** While on, "OverDriveIgnitionOn" is sent when the car is switched on: the live preview must not stay up. */
    @ReactMethod
    @Synchronized
    fun watchIgnition(on: Boolean) {
        val context = reactApplicationContext
        ignition?.let { runCatching { context.unregisterReceiver(it) } }
        ignition = null
        if (!on) return
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("OverDriveIgnitionOn", null)
            }
        }
        val filter = IntentFilter("com.byd.action.ACC_ON").apply { addAction("com.byd.action.IGN_ON") }
        runCatching { ContextCompat.registerReceiver(context, receiver, filter, ContextCompat.RECEIVER_EXPORTED) }
            .onSuccess { ignition = receiver }
    }

    override fun invalidate() {
        watchIgnition(false)
        super.invalidate()
    }

    private companion object {
        // One: saves rewrite the whole settings file, in the order they were pressed.
        val WORKER = inOrder("RnCameraMapping")
    }
}
