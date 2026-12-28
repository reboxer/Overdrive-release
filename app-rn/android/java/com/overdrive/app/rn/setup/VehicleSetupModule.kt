package com.overdrive.app.rn.setup

import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.camera.dilink5.DiLink5Platform
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.config.VehicleModelSelection
import com.overdrive.app.launcher.AdbDaemonLauncher
import com.overdrive.app.onboarding.OnboardingState
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.answer
import com.overdrive.app.rn.core.background
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.core.putText
import com.overdrive.app.setup.VehicleSetupJournal
import com.overdrive.app.setup.VehicleSetupPlan
import com.overdrive.app.setup.VehicleSetupProbe
import com.overdrive.app.setup.VehicleSetupSnapshot
import com.overdrive.app.ui.dialog.ScratchRootDialog
import com.overdrive.app.ui.model.DaemonType
import com.overdrive.app.util.ScratchRoot
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import org.json.JSONObject

/**
 * OverDriveVehicleSetup: what the vehicle setup assistant (classic VehicleSetupAssistant) needs from the app itself.
 * The steps and everything sent to the camera service are app-rn's; plan and journal are the classic classes.
 */
internal class VehicleSetupModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val app = context.applicationContext

    /** The last [probe], which [plan] is made from. */
    @Volatile private var snapshot: VehicleSetupSnapshot? = null
    private val storageRun = AtomicInteger()

    override fun getName() = "OverDriveVehicleSetup"

    /** The cars this build knows, readable before any service runs. */
    @ReactMethod
    fun cars(promise: Promise) = WORKER.answer(promise, "cars") {
        val json = app.assets.open("web/shared/models/manifest.json").bufferedReader().use { it.readText() }
        val models = JSONObject(json).getJSONArray("models")
        Arguments.createArray().apply {
            for (i in 0 until models.length()) {
                val entry = models.optJSONObject(i) ?: continue
                val id = entry.optString("id").ifEmpty { null } ?: continue
                pushMap(Arguments.createMap().apply {
                    putString("id", id)
                    putString("name", entry.optString("name", id))
                    val kwh = entry.optDouble("nominalKwh", Double.NaN)
                    if (kwh.isFinite() && kwh > 0.0) putDouble("nominalKwh", kwh) else putNull("nominalKwh")
                })
            }
        }
    }

    /** What this head unit is and what is set up on it. */
    @ReactMethod
    fun probe(promise: Promise) = WORKER.answer(promise, "probe") {
        val s = VehicleSetupProbe.collect().also { snapshot = it }
        Arguments.createMap().apply {
            putString("platform", s.detection.platform.name)
            putString("modelHint", s.detection.modelHint)
            putString("modelId", s.modelId)
            putString("runningCameraMode", s.runningCameraMode)
            putString("dilink5Mapping", s.dilink5Mapping)
            putBoolean("di5CameraLibrary", s.di5CameraLibrary)
            putBoolean("storageSplit", s.storageSplit)
        }
    }

    /** What setting up modelId would change; null is a car that isn't listed. cameraMode: chosen by hand, or null. */
    @ReactMethod
    fun plan(modelId: String?, cameraMode: String?, promise: Promise) {
        val s = snapshot ?: return promise.reject("plan", "Not probed yet")
        val plan = VehicleSetupPlan.build(
            modelId, s.detection, s.di5CameraLibrary, s.configuredCameraMode ?: s.appActiveCameraMode, s.modelId,
            s.alternateStorage, s.storageSplit, s.serviceReachable, cameraMode,
        )
        promise.resolve(Arguments.createMap().apply {
            putString("cameraMode", plan.cameraMode)
            putString("modeSource", plan.modeSource.name)
            putString("storage", plan.storage.name)
            putBoolean("changeModel", plan.changeModel)
            putBoolean("changeCameraMode", plan.changeCameraMode)
        })
    }

    /** The accepted setup that hasn't finished, or null. */
    @ReactMethod
    fun pending(promise: Promise) = WORKER.answer(promise, "pending") {
        VehicleSetupJournal.load(app)?.let { journal ->
            Arguments.createMap().apply {
                putString("modelId", journal.modelId)
                putString("cameraMode", journal.cameraMode)
                putString("storage", journal.storage.name)
                putBoolean("fromGuide", journal.fromOnboarding)
                val deferred = VehicleSetupJournal.deferred(app)
                putBoolean("deferred", deferred)
                // Only the start its own storage switch caused goes on without asking.
                putBoolean(
                    "goOn",
                    journal.storage != VehicleSetupPlan.Storage.NONE && !deferred && !ScratchRoot.usesLegacyDir() &&
                        VehicleSetupJournal.storageAttemptedWithin(app, GO_ON_WINDOW_MS),
                )
            }
        }
    }

    /** Remembers an accepted plan, so that it outlasts a restart. */
    @ReactMethod
    fun accept(plan: ReadableMap, promise: Promise) = WORKER.answer(promise, "accept") {
        VehicleSetupJournal(
            plan.getString("modelId"),
            plan.getString("cameraMode")!!,
            VehicleSetupPlan.Storage.valueOf(plan.getString("storage")!!),
            plan.getBoolean("fromGuide"),
        ).save(app)
    }

    /** The user goes on with a setup the ignition interrupted. */
    @ReactMethod
    fun goOn() = onWorker { VehicleSetupJournal.clearDeferred(app) }

    /** The car was switched on: the next start asks first. A storage switch that already runs is left to finish. */
    @ReactMethod
    fun interrupt() {
        storageRun.incrementAndGet()
        onWorker { if (VehicleSetupJournal.isPending(app)) VehicleSetupJournal.markDeferred(app) }
    }

    /** Done or given up: nothing is left to resume. */
    @ReactMethod
    fun finish(success: Boolean, fromGuide: Boolean, cameraMode: String?, promise: Promise) = WORKER.answer(promise, "finish") {
        VehicleSetupJournal.clear(app)
        val state = OnboardingState.get(app)
        if (success || fromGuide) state.vehicleStepDone = true
        // The guided camera walk-through only fits the legacy camera system.
        if (success && cameraMode != VehicleSetupPlan.MODE_DEFAULT) state.cameraStep = OnboardingState.CameraStep.SAVED_OK
        null
    }

    /** What is stored now, and whether the camera service still has to restart for it. */
    @ReactMethod
    fun saved(promise: Promise) = WORKER.answer(promise, "saved") {
        val config = runCatching { UnifiedConfigManager.loadConfig() }.getOrNull()
        fun text(section: String, key: String) = config?.optJSONObject(section)?.optString(key)?.ifEmpty { null }
        Arguments.createMap().apply {
            putString("modelId", VehicleModelSelection.resolvedModelId(text("vehicle", "modelId"), text("vehicle", "modelSource")))
            putString("cameraMode", DiLink5Platform.normalizeConfiguredMode(text("camera", "cameraMode")))
            putBoolean("restartOwed", VehicleSetupJournal.restartOwed(app))
        }
    }

    @ReactMethod
    fun setRestartOwed(owed: Boolean, promise: Promise) = WORKER.answer(promise, "setRestartOwed") {
        VehicleSetupJournal.setRestartOwed(app, owed)
    }

    /** The camera service's process ids; null when ADB doesn't answer. */
    @ReactMethod
    fun cameraPids(promise: Promise) = WORKER.answer(promise, "cameraPids") {
        withLauncher { launcher ->
            shell(launcher, "ps -A -o PID,S,ARGS", PS_TIMEOUT_S)?.let { out ->
                Arguments.createArray().apply { pidsIn(out).forEach(::pushString) }
            }
        }
    }

    /** The user asked for it: this also clears an earlier stop. */
    @ReactMethod
    fun startService() {
        UiThreadUtil.runOnUiThread {
            (reactApplicationContext.currentActivity as? ReactNativeActivity)
                ?.daemonsViewModel?.startDaemon(DaemonType.CAMERA_DAEMON, true)
        }
    }

    /**
     * Moves the daemons' folder when the standard one can't run the camera service. Resolves { state, detail }:
     * skipped, failed, stopped, or restarting, as the app then restarts by itself.
     */
    @ReactMethod
    fun switchStorage(storage: String, promise: Promise) {
        val run = storageRun.incrementAndGet()
        // Up to a few minutes of waiting on the shell.
        background.execute {
            val result = runCatching { runStorage(VehicleSetupPlan.Storage.valueOf(storage)) { run == storageRun.get() } }
                .getOrElse {
                    Log.w(TAG, "storage step failed", it)
                    outcome("failed", AppText.plain(it.message ?: it.javaClass.simpleName))
                }
            val restarting = result.getString("state") == "restarting"
            promise.resolve(result)
            // The switch is made: nothing but a restart leaves the app and the daemons on the same folder.
            if (restarting) UiThreadUtil.runOnUiThread {
                runCatching { ScratchRootDialog.restartApp(reactApplicationContext.currentActivity!!) }
                    .onFailure { Runtime.getRuntime().exit(0) }
            }
        }
    }

    private fun runStorage(storage: VehicleSetupPlan.Storage, live: () -> Boolean): WritableMap {
        fun failed(why: AppText) = outcome("failed", AppText("diagnostics.vehicle_setup_fail_storage", "error" to why))
        fun switched() = outcome(
            "skipped",
            if (VehicleSetupJournal.storageAttempted(app)) AppText("diagnostics.vehicle_setup_storage_switched") else null,
        )
        if (!ScratchRoot.usesLegacyDir()) return switched()
        // A switch that worked but left the app on the standard folder must not restart it again and again.
        if (VehicleSetupJournal.storageAttempted(app)) return failed(AppText("diagnostics.vehicle_setup_fail_storage_kept"))
        return withLauncher { launcher ->
            when (standardFolderWorks(launcher)) {
                true -> return@withLauncher outcome(
                    "skipped",
                    AppText(
                        if (storage == VehicleSetupPlan.Storage.REPAIR) "diagnostics.vehicle_setup_storage_repair_skipped"
                        else "diagnostics.vehicle_setup_storage_not_needed",
                    ),
                )
                null -> return@withLauncher outcome("failed", AppText("diagnostics.vehicle_setup_fail_storage_check"))
                false -> Unit
            }
            // One switch at a time in this process; from here on it is not interrupted.
            val waitUntil = System.currentTimeMillis() + SWITCH_WAIT_MS
            while (!SWITCHING.compareAndSet(false, true)) {
                if (!live()) return@withLauncher outcome("stopped", null)
                if (!ScratchRoot.usesLegacyDir()) return@withLauncher switched()
                if (System.currentTimeMillis() > waitUntil) {
                    return@withLauncher failed(AppText("diagnostics.vehicle_setup_storage_busy"))
                }
                Thread.sleep(500L)
            }
            try {
                if (!live()) return@withLauncher outcome("stopped", null)
                if (!ScratchRoot.usesLegacyDir()) return@withLauncher switched()
                val failure = runCatching { ScratchRootDialog.performSwitch(app, launcher, true) }
                    .map { it?.let(AppText::plain) }
                    .getOrElse { AppText("common.error_unknown") }
                if (failure != null) return@withLauncher failed(failure)
                VehicleSetupJournal.markStorageAttempted(app)
                outcome("restarting", null)
            } finally {
                SWITCHING.set(false)
            }
        }
    }

    private fun outcome(state: String, detail: AppText?): WritableMap = Arguments.createMap().apply {
        putString("state", state)
        putText("detail", detail)
    }

    /**
     * The camera service also needs bmmcamera.jar on the standard folder, so being able to write there isn't
     * enough. Null when ADB couldn't answer.
     */
    private fun standardFolderWorks(launcher: AdbDaemonLauncher): Boolean? {
        if (!File(BMM_CAMERA_JAR).isFile) return false
        val out = shell(launcher, PROBE_COMMAND, SHELL_TIMEOUT_S) ?: return null
        return when {
            out.contains(PROBE_OK) -> true
            out.contains(PROBE_LOCKED) -> false
            else -> null
        }
    }

    private fun pidsIn(ps: String): List<String> = ps.lineSequence().mapNotNull { line ->
        val parts = line.trim().split(WHITESPACE, limit = 3)
        parts[0].takeIf {
            parts.size == 3 && !parts[1].startsWith("Z") && it.all(Char::isDigit) && parts[2].contains("byd_cam_daemon")
        }
    }.toList()

    private fun <T> withLauncher(job: (AdbDaemonLauncher) -> T): T {
        val launcher = AdbDaemonLauncher(app)
        try {
            return job(launcher)
        } finally {
            runCatching { launcher.releasePerInstanceResources() }
        }
    }

    /** The command's output, waited for; null when it failed or took too long. */
    private fun shell(launcher: AdbDaemonLauncher, command: String, timeoutS: Long): String? {
        val done = CountDownLatch(1)
        val out = StringBuffer()
        val failed = AtomicBoolean()
        launcher.executeShellCommand(command, object : AdbDaemonLauncher.LaunchCallback {
            override fun onLog(message: String) {
                out.append(message).append('\n')
            }

            override fun onLaunched() = done.countDown()

            override fun onError(error: String) {
                failed.set(true)
                done.countDown()
            }
        })
        return if (done.await(timeoutS, TimeUnit.SECONDS) && !failed.get()) out.toString() else null
    }

    private fun onWorker(job: () -> Unit) = WORKER.execute { runCatching(job) }

    private companion object {
        const val TAG = "RnVehicleSetup"
        const val BMM_CAMERA_JAR = "/system/framework/bmmcamera.jar"
        const val PROBE_OK = "OD_LEGACY_OK"
        const val PROBE_LOCKED = "OD_LEGACY_LOCKED"

        // The standard folder by name: this asks whether that one can be used.
        const val PROBE_COMMAND = "f=/data/local/tmp/.od_setup_probe_\$\$; " +
            "if (echo x > \"\$f\") 2>/dev/null; then rm -f \"\$f\"; echo $PROBE_OK; else echo $PROBE_LOCKED; fi"
        val WHITESPACE = Regex("\\s+")
        const val SHELL_TIMEOUT_S = 25L
        const val PS_TIMEOUT_S = 10L
        const val SWITCH_WAIT_MS = 90_000L
        const val GO_ON_WINDOW_MS = 120_000L

        val SWITCHING = AtomicBoolean(false)
        val WORKER = inOrder("RnVehicleSetup")
    }
}
