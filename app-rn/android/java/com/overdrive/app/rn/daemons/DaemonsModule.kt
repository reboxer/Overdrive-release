package com.overdrive.app.rn.daemons

import android.content.ActivityNotFoundException
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.R
import com.overdrive.app.config.CloudflaredPaidConfig
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.core.putText
import com.overdrive.app.rn.core.showAppToast
import com.overdrive.app.ui.daemon.WireGuardImport
import com.overdrive.app.ui.model.DaemonState
import com.overdrive.app.ui.model.DaemonStatus
import com.overdrive.app.ui.model.DaemonType
import com.overdrive.app.ui.viewmodel.DaemonsViewModel
import com.overdrive.app.util.AppLocaleContext
import com.overdrive.app.util.DaemonHttpClient
import java.io.File
import org.json.JSONObject

/**
 * OverDriveDaemons: what the classic Background services screen (DaemonsFragment) does in the app itself: the
 * daemon cards from the activity's DaemonsViewModel, start and stop, the tunnel setup work (TunnelSettings) and the Wi-Fi switch.
 */
internal class DaemonsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveDaemons"

    private fun host(): ReactNativeActivity? =
        (reactApplicationContext.currentActivity as? ReactNativeActivity)?.takeUnless { it.isFinishing || it.isDestroyed }

    /** The cards as DaemonAdapter shows them, in DaemonType order, and how many run. */
    @ReactMethod
    fun list(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val vm = host()?.daemonsViewModel ?: return@runOnUiThread promise.resolve(null)
            val states = vm.daemonStates.value.orEmpty().values.sortedBy { it.type.ordinal }
            val rows = Arguments.createArray()
            states.forEach { rows.pushMap(card(it)) }
            promise.resolve(Arguments.createMap().apply {
                putArray("daemons", rows)
                putInt("running", states.count { it.status == DaemonStatus.RUNNING })
            })
        }
    }

    /** DaemonsFragment.onViewCreated: a fresh status read and the Zrok token check. */
    @ReactMethod
    fun refresh() {
        UiThreadUtil.runOnUiThread {
            val activity = host() ?: return@runOnUiThread
            val vm = activity.daemonsViewModel
            vm.refreshAllStatuses()
            vm.zrokController.hasEnableToken { hasToken ->
                if (!hasToken) UiThreadUtil.runOnUiThread {
                    // Android's text, as DaemonsViewModel sets the others.
                    vm.updateZrokNeedsConfig(AppLocaleContext.of(activity).getString(R.string.daemon_config_no_token))
                }
            }
        }
    }

    /**
     * DaemonsFragment.onDaemonToggled. A second public tunnel asks first: this resolves the question (switch, run
     * both or cancel) for the screen to ask, and [answerToggle] carries the choice back. Otherwise null.
     */
    @ReactMethod
    fun toggle(id: String, enabled: Boolean, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val activity = host() ?: return@runOnUiThread promise.resolve(null)
            val type = typeOf(id) ?: return@runOnUiThread promise.resolve(null)
            val vm = activity.daemonsViewModel
            val running = if (enabled) vm.activePublicTunnelSibling(type) else null
            if (running == null) {
                apply(vm, type, enabled)
                return@runOnUiThread promise.resolve(null)
            }
            val token = NEXT_QUESTION++
            CONFLICTS[token] = { choice ->
                when (choice) {
                    "both" -> apply(vm, type, true)
                    "switch" -> {
                        apply(vm, running, false)
                        apply(vm, type, true)
                    }
                }
            }
            promise.resolve(Arguments.createMap().apply {
                putInt("token", token)
                putString("running", running.name)
            })
        }
    }

    /** The screen's answer to a tunnel conflict: "both", "switch", or anything else to cancel. */
    @ReactMethod
    fun answerToggle(token: Int, choice: String?) {
        UiThreadUtil.runOnUiThread {
            CONFLICTS.remove(token)?.invoke(choice)
        }
    }

    private fun apply(vm: DaemonsViewModel, type: DaemonType, enabled: Boolean) {
        vm.daemonStartupManager?.onDaemonToggled(type, enabled)
        if (enabled) vm.startDaemon(type) else vm.stopDaemon(type)
    }

    // ---- Cloudflared settings ----

    /** {isPaid, token} as stored; the token is shown in its field, as in the classic dialog. */
    @ReactMethod
    fun cloudflared(promise: Promise) {
        WORKER.execute {
            runCatching { TunnelSettings.cloudflared() }
                .onSuccess { (paid, token) ->
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("isPaid", paid)
                        putString("token", token)
                    })
                }
                .onFailure { promise.reject("cloudflared", "Could not read the Cloudflared settings") }
        }
    }

    /** Resolves CloudflaredPaidConfig.SaveResult's name; a saved change is applied to the tunnel afterwards. */
    @ReactMethod
    fun saveCloudflared(paid: Boolean, token: String, promise: Promise) {
        val vm = host()?.daemonsViewModel
        WORKER.execute {
            val result = runCatching { CloudflaredPaidConfig.save(paid, token) }
                .getOrDefault(CloudflaredPaidConfig.SaveResult.SAVE_FAILED)
            promise.resolve(result.name)
            if (result == CloudflaredPaidConfig.SaveResult.SAVED && vm != null) TunnelSettings.applyCloudflared(vm)
        }
    }

    // ---- WireGuard setup ----

    /** The dashboard option changed: wgproxy takes it at start, so a running tunnel restarts. */
    @ReactMethod
    fun restartWireGuard() = withViewModel { it.restartWireGuard() }

    @ReactMethod
    fun wireGuardSaved(running: Boolean) = withViewModel { TunnelSettings.wireGuardSaved(it, running) }

    @ReactMethod
    fun wireGuardDeleted() = withViewModel { TunnelSettings.wireGuardDeleted(it) }

    /** Resolves the clipboard's text, or null when it is empty. */
    @ReactMethod
    fun pasteWireGuard(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            promise.resolve(runCatching { TunnelSettings.takeConfigFromClipboard(reactApplicationContext) }.getOrNull())
        }
    }

    /** The .conf files to choose from, or null when the system document picker can show them itself. */
    @ReactMethod
    fun wireGuardFiles(promise: Promise) {
        WORKER.execute {
            if (WireGuardImport.hasDocumentPicker(reactApplicationContext)) return@execute promise.resolve(null)
            val files = Arguments.createArray()
            runCatching { WireGuardImport.findConfigFiles() }.getOrDefault(emptyList()).forEach {
                files.pushMap(Arguments.createMap().apply {
                    putString("path", it.path)
                    putString("name", it.name)
                    putString("folder", it.parent)
                })
            }
            promise.resolve(files)
        }
    }

    /** Opens the system picker for [type] and resolves the read file; null when nothing was picked. */
    @ReactMethod
    fun pickWireGuardFile(type: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val activity = host() ?: return@runOnUiThread promise.resolve(null)
            activity.onWireGuardFilePicked?.invoke(null)
            activity.onWireGuardFilePicked = { uri -> if (uri == null) promise.resolve(null) else read(uri, promise) }
            try {
                activity.wireGuardImportLauncher.launch(arrayOf(type))
            } catch (_: ActivityNotFoundException) {
                activity.onWireGuardFilePicked = null
                promise.resolve(outcome("no_picker", null))
            }
        }
    }

    /** Reads one of [wireGuardFiles]. */
    @ReactMethod
    fun readWireGuardFile(path: String, promise: Promise) = read(Uri.fromFile(File(path)), promise)

    private fun read(uri: Uri, promise: Promise) {
        WORKER.execute {
            val (result, text) = runCatching { TunnelSettings.readConfig(reactApplicationContext, uri) }
                .getOrDefault("unreadable" to null)
            promise.resolve(outcome(result, text))
        }
    }

    private fun outcome(result: String, text: String?): WritableMap = Arguments.createMap().apply {
        putString("result", result)
        putString("text", text)
    }

    /** The dashboard's address for a phone, or null when the car has none. */
    @ReactMethod
    fun dashboardUrl(promise: Promise) {
        val vm = host()?.daemonsViewModel ?: return promise.resolve(null)
        WORKER.execute { promise.resolve(runCatching { TunnelSettings.dashboardUrl(vm) }.getOrNull()) }
    }

    private fun withViewModel(block: (DaemonsViewModel) -> Unit) {
        UiThreadUtil.runOnUiThread { host()?.daemonsViewModel?.let(block) }
    }

    /** The Wi-Fi switch's saved state (DaemonsFragment.refreshWifiAutoEnable). */
    @ReactMethod
    fun wifi(promise: Promise) {
        WORKER.execute {
            promise.resolve(
                runCatching {
                    UnifiedConfigManager.forceReload()
                    UnifiedConfigManager.isWifiAutoEnableEnabled()
                }.getOrDefault(true),
            )
        }
    }

    /**
     * DaemonsFragment.persistWifiAutoEnable: the radio through the daemon, then the saved state, which the switch
     * shows. A failure toasts as there.
     */
    @ReactMethod
    fun setWifi(enabled: Boolean, promise: Promise) {
        WORKER.execute {
            val applied = setWifiThroughDaemon(enabled)
            val saved = runCatching {
                UnifiedConfigManager.forceReload()
                UnifiedConfigManager.isWifiAutoEnableEnabled()
            }.getOrDefault(!enabled)
            if (!applied || saved != enabled) UiThreadUtil.runOnUiThread {
                reactApplicationContext.showAppToast(AppText("daemons.wifi_auto_enable_save_failed"), "error")
            }
            promise.resolve(saved)
        }
    }

    private fun setWifiThroughDaemon(enabled: Boolean): Boolean {
        var connection: java.net.HttpURLConnection? = null
        return try {
            connection = DaemonHttpClient.open("/api/keymap/fire", "POST", 2000, 7000)
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            val payload = JSONObject().put("kind", "radio").put("radio", "wifi").put("enable", enabled)
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            if (connection.responseCode !in 200..299) return false
            JSONObject(connection.inputStream.bufferedReader().use { it.readText() }).optBoolean("success", false)
        } catch (_: Throwable) {
            false
        } finally {
            connection?.disconnect()
        }
    }

    /** One card, worded and coloured as DaemonAdapter.bind does. */
    private fun card(state: DaemonState): WritableMap = Arguments.createMap().apply {
        putString("id", state.type.name)
        putText("line", statusLine(state))
        putString(
            "tone",
            when {
                state.needsConfiguration -> "pending"
                state.status == DaemonStatus.RUNNING -> "running"
                state.status == DaemonStatus.STOPPED -> "stopped"
                state.status == DaemonStatus.ERROR -> "error"
                else -> "pending"
            },
        )
        // ON means "enabled": a failing or retrying daemon stays ON so the user can switch it off.
        putBoolean(
            "checked",
            !state.needsConfiguration && (state.status == DaemonStatus.RUNNING || state.userEnabled),
        )
        putBoolean(
            "enabled",
            !state.needsConfiguration &&
                state.status != DaemonStatus.STARTING && state.status != DaemonStatus.STOPPING,
        )
        putBoolean("needsConfig", state.needsConfiguration)
        putBoolean("configurable", state.type in CONFIGURABLE)
        putBoolean("hasLog", DaemonLogsModule.available(state.type))
        val subs = Arguments.createArray()
        if (state.type != DaemonType.CLOUDFLARED_TUNNEL) state.subprocesses.forEach {
            subs.pushMap(Arguments.createMap().apply {
                putString("name", it.name)
                putString("pid", it.pid.toString())
                putString("uptime", it.uptime)
            })
        }
        putArray("subprocesses", subs)
    }

    private fun statusLine(state: DaemonState): AppText {
        if (state.needsConfiguration) {
            return state.configurationMessage?.let(AppText::plain) ?: AppText("daemons.configuration_required")
        }
        return when (state.status) {
            DaemonStatus.RUNNING -> {
                val extra = state.statusText
                val uptime = state.uptime
                when {
                    isEndpointStatus(extra) && !uptime.isNullOrEmpty() -> AppText.plain("$extra • $uptime")
                    isEndpointStatus(extra) -> AppText.plain(extra)
                    !uptime.isNullOrEmpty() -> AppText("daemons.status_running_uptime", "uptime" to uptime)
                    else -> AppText("daemons.status_running")
                }
            }
            DaemonStatus.STOPPED -> AppText("daemons.status_stopped")
            DaemonStatus.STARTING -> AppText("daemons.status_starting")
            DaemonStatus.STOPPING -> AppText("daemons.status_stopping")
            DaemonStatus.ERROR ->
                if (state.statusText.isEmpty()) AppText("daemons.status_error") else AppText.plain(state.statusText)
            else -> AppText.plain(state.statusText)
        }
    }

    private fun isEndpointStatus(text: String): Boolean =
        text.isNotBlank() && (text.contains("://") || text.contains("Proxy", ignoreCase = true) || IPV4.containsMatchIn(text))

    private fun typeOf(id: String): DaemonType? = runCatching { DaemonType.valueOf(id) }.getOrNull()

    companion object {
        private val WORKER = inOrder("OverDriveDaemons")
        private val IPV4 = Regex("""\d{1,3}(?:\.\d{1,3}){3}""")

        // Tunnel-conflict choices waiting on the screen's answer, by token (main thread only).
        private val CONFLICTS = HashMap<Int, (String?) -> Unit>()
        private var NEXT_QUESTION = 1

        private val CONFIGURABLE = setOf(
            DaemonType.CLOUDFLARED_TUNNEL,
            DaemonType.ZROK_TUNNEL,
            DaemonType.TAILSCALE_TUNNEL,
            DaemonType.WIREGUARD_TUNNEL,
        )
    }
}
