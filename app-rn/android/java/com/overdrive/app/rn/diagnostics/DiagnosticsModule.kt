package com.overdrive.app.rn.diagnostics

import android.content.Context
import android.net.ConnectivityManager
import android.net.wifi.WifiManager
import android.os.StatFs
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.byd.TrafficMonitorPolicy
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.launcher.AdbDaemonLauncher
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.answer
import com.overdrive.app.rn.core.background
import com.overdrive.app.setup.VehicleSetupDetector
import com.overdrive.app.setup.VehicleSetupJournal
import com.overdrive.app.setup.VehicleSetupProbe
import com.overdrive.app.setup.VehicleSetupSnapshot
import com.overdrive.app.ui.dialog.ScratchRootDialog
import com.overdrive.app.ui.model.DaemonStatus
import com.overdrive.app.ui.model.DaemonType
import com.overdrive.app.ui.util.RecordingScanner
import com.overdrive.app.util.ScratchRoot
import java.io.File
import java.util.Locale
import java.util.Properties
import org.json.JSONObject

/** OverDriveDiagnostics: what the classic Diagnostics page (DiagnosticsFragment) reads in the app itself. */
internal class DiagnosticsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveDiagnostics"

    /** The network, the tunnel and the 360 camera, as the Health tiles show them. */
    @ReactMethod
    fun health(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val vm = (reactApplicationContext.currentActivity as? ReactNativeActivity)?.daemonsViewModel
            val states = vm?.daemonStates?.value.orEmpty()
            val urls = listOf(
                vm?.cloudflaredController?.tunnelUrl?.value,
                vm?.zrokController?.tunnelUrl?.value,
                vm?.tailscaleController?.tunnelUrl?.value,
            )
            val hasUrl = urls.any { !it.isNullOrEmpty() }
            val starting = TUNNELS.any { states[it]?.status == DaemonStatus.STARTING }
            val camera = states[DaemonType.CAMERA_DAEMON]?.status
            background.answer(promise, "health") {
                Arguments.createMap().apply {
                    val ssid = wifiName()
                    putString("wifi", ssid)
                    putString("network", if (ssid != null) "wifi" else activeNetwork())
                    putString("tunnel", if (hasUrl) "online" else if (starting) "connecting" else "offline")
                    putString("cameraService", camera?.name)
                    val config = runCatching { UnifiedConfigManager.loadConfig().optJSONObject("camera") }.getOrNull()
                    putInt("cameraId", config?.optInt("probedCameraId", -1) ?: -1)
                    putBoolean("cameraManual", config?.optBoolean("manualOverride", false) ?: false)
                }
            }
        }
    }

    /** Clips on disk (recordings, sentry and proximity) and the space left beside them. */
    @ReactMethod
    fun storage(promise: Promise) = background.answer(promise, "storage") {
        val ctx = reactApplicationContext
        val recordings = RecordingScanner.getRecordingsDir(ctx)
        val sentry = RecordingScanner.getSentryEventsDir(ctx)
        val clips = listOf(recordings, sentry, RecordingScanner.getProximityEventsDir(ctx))
            .flatMap { it.listFiles().orEmpty().toList() }
            .filter { it.isFile && it.name.endsWith(".mp4") }
            .map { it.length() }
            .filter { it > 0 }
        val volume = listOf(recordings, sentry).firstOrNull { it.exists() }
        Arguments.createMap().apply {
            putInt("clips", clips.size)
            putDouble("usedBytes", clips.sum().toDouble())
            putDouble(
                "freeBytes",
                volume?.let { runCatching { StatFs(it.absolutePath).availableBytes }.getOrNull() }?.toDouble() ?: 0.0,
            )
        }
    }

    /** What the battery estimate's file says about itself; null values where it has none. Never the health number. */
    @ReactMethod
    fun batteryFile(promise: Promise) = background.answer(promise, "batteryFile") {
        val props = Properties()
        val file = File(ScratchRoot.path("abrp_soh_estimate.properties"))
        if (file.exists()) runCatching { file.inputStream().use(props::load) }
        fun number(key: String) = props.getProperty(key)?.toDoubleOrNull()?.takeIf { it > 0 }
        Arguments.createMap().apply {
            putNumber("calibration", number("calibration_soh"))
            putNumber("nominalKwh", number("nominal_capacity_kwh"))
            putNumber("updatedMs", number("last_updated"))
            putString("nominalSource", props.getProperty("nominal_source"))
        }
    }

    /** What this head unit looks like and what is configured (VehicleSetupProbe), with the card's verdict. */
    @ReactMethod
    fun vehicleSetup(promise: Promise) = background.answer(promise, "vehicleSetup") {
        val s = VehicleSetupProbe.collect()
        val names = modelNames()
        setupMap(s).apply {
            putString("modelName", s.modelId?.let { names[normalize(it)] ?: it })
            putString("modelHintName", s.detection.modelHint?.let { names[normalize(it)] ?: it })
            putBoolean("pending", VehicleSetupJournal.isPending(reactApplicationContext))
        }
    }

    /** Whether this firmware has BYD's traffic monitor at all. */
    @ReactMethod
    fun hasTrafficMonitor(promise: Promise) {
        promise.resolve(
            runCatching { reactApplicationContext.packageManager.getPackageInfo(TrafficMonitorPolicy.PACKAGE, 0) }.isSuccess,
        )
    }

    /** "enabled", "disabled" or "unknown"; rejects when the shell can't be reached. */
    @ReactMethod
    fun trafficMonitorState(promise: Promise) =
        shell(sharedLauncher(), TrafficMonitorPolicy.stateProbeCommand(), promise) { out ->
            promise.resolve(TrafficMonitorPolicy.probeState(out))
        }

    /**
     * Turns it on or off and reads it back: { state, saved, blocked } (blocked: this firmware forbids it). The choice is only stored (so the car service
     * keeps it off after a firmware update) once the change is seen to have happened.
     */
    @ReactMethod
    fun setTrafficMonitor(enable: Boolean, promise: Promise) =
        shell(sharedLauncher(), TrafficMonitorPolicy.applyThenProbeCommand(!enable), promise) { out ->
            val state = TrafficMonitorPolicy.stateAfterApply(out)
            val wanted = if (enable) TrafficMonitorPolicy.STATE_ENABLED else TrafficMonitorPolicy.STATE_DISABLED
            background.answer(promise, "setTrafficMonitor") {
                Arguments.createMap().apply {
                    putString("state", state)
                    putBoolean("blocked", TrafficMonitorPolicy.isChangeBlocked(out))
                    putBoolean("saved", state == wanted && TrafficMonitorPolicy.setDisableRequested(!enable))
                }
            }
        }

    // The console's own launcher: a command that never ends must not hold up the app's shared one.
    private var console: AdbDaemonLauncher? = null

    /** Runs a console command; resolves its output, rejects with the reason. */
    @ReactMethod
    fun runCommand(command: String, promise: Promise) {
        val launcher = synchronized(this) {
            console ?: AdbDaemonLauncher(reactApplicationContext.applicationContext).also { console = it }
        }
        shell(launcher, command, promise) { promise.resolve(it) }
    }

    /** Leaving the console: drops its launcher and whatever still runs in it. */
    @ReactMethod
    fun closeConsole() {
        val launcher = synchronized(this) { console.also { console = null } }
        launcher?.releasePerInstanceResources()
    }

    /** The daemons' working folder now, the two to choose from, and which one is chosen. */
    @ReactMethod
    fun daemonStorage(promise: Promise) = background.answer(promise, "daemonStorage") {
        Arguments.createMap().apply {
            putString("folder", ScratchRoot.dir())
            putString("standard", ScratchRoot.LEGACY_DIR)
            putString("alternate", ScratchRoot.ALT_DIR)
            putBoolean("useAlternate", ScratchRoot.isAlternateSelected(reactApplicationContext))
        }
    }

    /** Stops the daemons and switches their folder. Resolves null, or why it failed; [restartApp] finishes it. */
    @ReactMethod
    fun switchDaemonStorage(alternate: Boolean, promise: Promise) {
        val context = reactApplicationContext.applicationContext
        // Up to 50 s of waiting on the shell: not on the two threads the page reads with.
        background.execute {
            val launcher = AdbDaemonLauncher(context)
            runCatching { ScratchRootDialog.performSwitch(context, launcher, alternate) }
                .onSuccess(promise::resolve)
                .onFailure { promise.reject("switchDaemonStorage", it) }
            runCatching { launcher.releasePerInstanceResources() }
        }
    }

    @ReactMethod
    fun restartApp() {
        UiThreadUtil.runOnUiThread { reactApplicationContext.currentActivity?.let(ScratchRootDialog::restartApp) }
    }

    override fun invalidate() {
        closeConsole()
        super.invalidate()
    }

    private fun sharedLauncher(): AdbDaemonLauncher? =
        (reactApplicationContext.currentActivity as? ReactNativeActivity)
            ?.daemonsViewModel?.daemonStartupManager?.adbLauncher

    private fun shell(launcher: AdbDaemonLauncher?, command: String, promise: Promise, done: (String) -> Unit) {
        if (launcher == null) return promise.reject("shell", "Not ready")
        var output = ""
        launcher.executeShellCommand(command, object : AdbDaemonLauncher.LaunchCallback {
            override fun onLog(message: String) {
                output = message
            }

            override fun onLaunched() = done(output)

            override fun onError(error: String) = promise.reject("shell", error)
        })
    }

    private fun setupMap(s: VehicleSetupSnapshot): WritableMap = Arguments.createMap().apply {
        val d = s.detection
        putString("vehicleType", s.vehicleType)
        putString("manufacturer", s.manufacturer)
        putString("model", s.model)
        putString("product", s.product)
        putString("device", s.device)
        putString("androidRelease", s.androidRelease)
        putInt("sdkInt", s.sdkInt)
        putBoolean("di5CameraLibrary", s.di5CameraLibrary)
        putBoolean("aisClientVisible", s.aisClientVisible)
        putBoolean("bmmCameraJar", s.bmmCameraJar)
        putString("storageDir", s.storageDir)
        putBoolean("altMarkerPresent", s.altMarkerPresent)
        putBoolean("alternateStorage", s.alternateStorage)
        putBoolean("storageSplit", s.storageSplit)
        putString("configuredCameraMode", s.configuredCameraMode)
        putString("appActiveCameraMode", s.appActiveCameraMode)
        putString("runningCameraMode", s.runningCameraMode)
        putString("dilink5Mapping", s.dilink5Mapping)
        putString("modelId", s.modelId)
        putString("modelSource", s.modelSource)
        putNumber("nominalKwh", s.nominalKwh)
        putBoolean("serviceReachable", s.serviceReachable)
        putString("platform", d.platform.name)
        putString("confidence", d.confidence.name)
        putString("recommendedCameraMode", d.recommendedCameraMode)
        putString("modelHint", d.modelHint)
        putBoolean("sharedFirmwareFamily", d.sharedFirmwareFamily)
        putString(
            "verdict",
            VehicleSetupDetector.verdict(
                s.storageSplit, s.serviceReachable, d.recommendedCameraMode,
                s.configuredCameraMode ?: s.appActiveCameraMode, s.runningCameraMode,
            ).name,
        )
        putBoolean(
            "sharkStorageHint",
            VehicleSetupDetector.sharkStorageHint(
                d, s.modelId, s.alternateStorage, s.storageSplit, s.serviceReachable,
            ),
        )
    }

    /** The connected Wi-Fi's name without the quotes Android puts around it, or null. */
    private fun wifiName(): String? = runCatching {
        val wifi = reactApplicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        @Suppress("DEPRECATION")
        val info = wifi?.connectionInfo
        @Suppress("DEPRECATION")
        info?.ssid
            ?.takeIf { info.networkId != -1 && it != WifiManager.UNKNOWN_SSID && it != "0x" }
            ?.let { if (it.length >= 2 && it.startsWith("\"") && it.endsWith("\"")) it.substring(1, it.length - 1) else it }
            ?.takeIf { it.isNotBlank() }
    }.getOrNull()

    /** Off Wi-Fi: "mobile" or "ethernet"; a Wi-Fi without a readable name counts as offline, as in classic. */
    @Suppress("DEPRECATION")
    private fun activeNetwork(): String = runCatching {
        val cm = reactApplicationContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val active = cm?.activeNetworkInfo?.takeIf { it.isConnected }
        when (active?.type) {
            ConnectivityManager.TYPE_MOBILE -> "mobile"
            ConnectivityManager.TYPE_ETHERNET -> "ethernet"
            else -> "offline"
        }
    }.getOrDefault("offline")

    private fun modelNames(): Map<String, String> = runCatching {
        val json = reactApplicationContext.assets.open("web/shared/models/manifest.json").bufferedReader()
            .use { it.readText() }
        val models = JSONObject(json).optJSONArray("models") ?: return emptyMap()
        (0 until models.length()).mapNotNull(models::optJSONObject)
            .filter { it.optString("name").isNotEmpty() }
            .associate { normalize(it.optString("id")) to it.optString("name") }
    }.getOrDefault(emptyMap())

    private fun normalize(id: String) = id.lowercase(Locale.US).filter(Char::isLetterOrDigit)

    private fun WritableMap.putNumber(key: String, value: Double?) =
        if (value == null) putNull(key) else putDouble(key, value)

    private companion object {
        val TUNNELS =
            listOf(DaemonType.CLOUDFLARED_TUNNEL, DaemonType.ZROK_TUNNEL, DaemonType.TAILSCALE_TUNNEL)
    }
}
