package com.overdrive.app.rn.settings

import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.R
import com.overdrive.app.camera.DiLink100Platform
import com.overdrive.app.launcher.AdbShellExecutor
import com.overdrive.app.launcher.DiLink5OemAdbEnableClient
import com.overdrive.app.launcher.adb.AdbRecoveryManager
import com.overdrive.app.launcher.adb.AdbTlsShell
import com.overdrive.app.launcher.adb.DiLink5AdbRecoveryCoordinator
import com.overdrive.app.launcher.adb.DiLink5ClassicAdbRestart
import com.overdrive.app.launcher.adb.WirelessAdbHeadUnit
import com.overdrive.app.launcher.dilink5.enable.BydManualAdbCapabilities
import com.overdrive.app.launcher.dilink5.enable.BydManualAdbModeAuthority
import com.overdrive.app.launcher.dilink5.enable.DiLink5AdbEnableCoordinator
import com.overdrive.app.launcher.dilink5.enable.DiLink5DeveloperToolsExport
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.core.putText
import com.overdrive.app.ui.fragment.settings.AdbSettingsAvailability
import com.overdrive.app.ui.fragment.settings.DiLink5AdbOperationScheduler
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * What Settings → ADB shows: the copy of SettingsAdbFragment's views and checks, sent to the pane after each change.
 * [AdbRecovery] and [AdbEnablement] do the work. Main thread only, except [io].
 */
internal class AdbPane(private val context: ReactApplicationContext) {
    val app: Context get() = context.applicationContext
    val main = Handler(Looper.getMainLooper())
    val recovery: AdbRecoveryManager get() = AdbRecoveryManager.get(app)
    private var ioExecutor: ExecutorService? = null

    var enablementVisible = false
        private set
    private var recoveryVisible = false
    private var tlsVisible = false
    private var classicVisible = false
    private var manualVisible = false
    private var permissionNoteVisible = false
    var keysKept = false
        private set
    var autoRestore = false
    private var autoRestoreEnabled = false
    var dialogConfirm = false
    private var dialogConfirmEnabled = false
    private var status = "settings.dilink5_adb_status_disconnected"
    private var controlsEnabled = emptyMap<String, Boolean>()
    private var cancelVisible = false
    private var summary = AdbTexts.NO_ATTEMPT
    private var details = AdbTexts.NO_ATTEMPT

    private var manualAdbCapabilities = BydManualAdbCapabilities.NONE
    private var manualAdbModeAvailable = false
    var authority: String? = null
        private set
    /** For the automatic restore and Recover ADB now; a BYD100F may have only this one. */
    var recoveryAuthority: String? = null
        private set
    var tlsRecoveryAvailable = false
        private set
    var classicRestartAvailable = false
        private set
    private var generation = 0L

    private var running: AutoCloseable? = null
    private val onDetail: () -> Unit = {
        main.post {
            showResult(lastEnable)
            send()
        }
    }

    /** The classic onViewCreated observers, from the pane's first read (nothing probes at app start). */
    fun observe() {
        if (running != null) return
        running = SCHEDULER.observeRunning {
            main.post {
                val busy = SCHEDULER.isRunning()
                setControls(!busy)
                if (!busy) refresh() else send()
            }
        }
        DETAIL_OBSERVERS += onDetail
    }

    fun close() {
        running?.close()
        running = null
        DETAIL_OBSERVERS -= onDetail
        generation++
        ioExecutor?.shutdownNow()
        ioExecutor = null
    }

    fun snapshot(): WritableMap = Arguments.createMap().apply {
        putBoolean("enablementVisible", enablementVisible)
        putBoolean("recoveryVisible", recoveryVisible)
        putBoolean("tlsVisible", tlsVisible)
        putBoolean("classicVisible", classicVisible)
        putBoolean("manualVisible", manualVisible)
        putBoolean("permissionNoteVisible", permissionNoteVisible)
        putBoolean("keysKept", keysKept)
        putBoolean("autoRestore", autoRestore)
        putBoolean("autoRestoreEnabled", autoRestoreEnabled)
        putBoolean("dialogConfirm", dialogConfirm)
        putBoolean("dialogConfirmEnabled", dialogConfirmEnabled)
        putText("status", AppText(status))
        putBoolean("cancelVisible", cancelVisible)
        putMap("enabled", Arguments.createMap().apply { controlsEnabled.forEach { (k, v) -> putBoolean(k, v) } })
        putText("summary", summary)
        putText("details", details)
    }

    fun send() {
        if (!context.hasActiveReactInstance()) return
        context.emitDeviceEvent(STATE_EVENT, snapshot())
    }

    fun show(key: String) = show(AppText(key))

    fun show(text: AppText) {
        summary = text
        details = text
        send()
    }

    fun showResult(result: DiLink5AdbEnableCoordinator.Result?) {
        val late = coordinator().lateDetails()
        summary = AdbTexts.summary(result, late)
        details = AdbTexts.details(result, late)
    }

    /** Another ADB job is still running. */
    fun showBusy() {
        val busy = DiLink5AdbEnableCoordinator.Result(
            DiLink5AdbEnableCoordinator.Stage.BUSY,
            AdbShellExecutor.isConnected(),
            emptyList(),
        )
        lastEnable = busy
        showResult(busy)
        send()
    }

    fun refresh(afterRefresh: () -> Unit = {}, done: (() -> Unit)? = null) {
        val refresh = ++generation
        val app = app
        io().execute {
            val capabilities = BydManualAdbCapabilities.forContext(app)
            val committedDiLink5 = BydManualAdbModeAuthority.committedDiLink5RecoveryAvailable()
            val offer = AdbSettingsAvailability.of(
                manualAuthority = BydManualAdbModeAuthority.currentScope()?.authority(),
                byd100f = DiLink100Platform.isByd100f(),
                tls = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && WirelessAdbHeadUnit.recoveryAvailable(),
                classic = committedDiLink5 && DiLink5OemAdbEnableClient.isClassicAdbServiceAvailable(app),
                manualTools = capabilities.available,
                recoveryOwned = AdbRecoveryManager.get(app).hasManualRecoveryOwner(),
            )
            val coordinator = DiLink5AdbRecoveryCoordinator.get(app)
            val recovery = coordinator.recoverySettingsSnapshot()
            val keepsKeys = offer.tls && coordinator.keepsKeys()
            val settingsPermission = app.checkSelfPermission(
                android.Manifest.permission.WRITE_SECURE_SETTINGS,
            ) == android.content.pm.PackageManager.PERMISSION_GRANTED
            val dialogEnabledHere = offer.tls && coordinator.isDialogAutoConfirmEnabledForCurrentNetwork()
            main.post {
                if (refresh != generation) {
                    done?.invoke()
                    return@post
                }
                manualAdbCapabilities = capabilities
                manualAdbModeAvailable = offer.manualAuthority != null
                authority = offer.manualAuthority
                recoveryAuthority = offer.recoveryAuthority
                tlsRecoveryAvailable = offer.tls
                enablementVisible = offer.enablementVisible
                recoveryVisible = offer.recoveryVisible
                tlsVisible = offer.tls
                classicRestartAvailable = offer.classic
                classicVisible = offer.classic
                manualVisible = offer.manualToolsVisible
                keysKept = keepsKeys
                permissionNoteVisible = !settingsPermission
                autoRestore = recovery?.automaticRestore == true
                dialogConfirm = dialogEnabledHere
                autoRestoreEnabled = offer.automaticSwitchEnabled(recovery?.automaticRestore)
                dialogConfirmEnabled = offer.tls
                status = when {
                    AdbShellExecutor.isConnected() -> "settings.dilink5_adb_status_authorized"
                    AdbTlsShell.isAnswering() -> "settings.adb_status_wireless"
                    AdbShellExecutor.isAuthPending() -> "settings.dilink5_adb_status_pending"
                    AdbShellExecutor.wasDiLink5PortClosed() -> "settings.dilink5_adb_status_port_closed"
                    else -> "settings.dilink5_adb_status_disconnected"
                }
                setControls(!SCHEDULER.isRunning())
                if (!enablementVisible) {
                    show("settings.adb_tools_unavailable")
                    done?.invoke()
                    return@post
                }
                val exportResult = lastExport
                val recovered = lastRecovery
                val classic = lastClassic
                val automatic = coordinator.lastAutomaticResult()?.takeUnless { AdbShellExecutor.isConnected() }
                if (classic != null) {
                    show(AdbTexts.of(classic))
                } else if (recovered != null) {
                    show(AdbTexts.of(recovered))
                } else if (automatic != null && lastEnable == null && exportResult == null) {
                    show(AdbTexts.recovery(automatic))
                } else if (exportResult == null) {
                    showResult(lastEnable)
                } else {
                    show(AdbTexts.of(exportResult))
                }
                afterRefresh()
                send()
                done?.invoke()
            }
        }
    }

    fun setControls(enabled: Boolean) {
        val localBusy = recovery.hasLocalManualRequest()
        val base = manualAdbModeAvailable && manualAdbCapabilities.available
        fun on(compatible: Boolean) = enabled && compatible && !localBusy
        controlsEnabled = mapOf(
            "recover" to on(recoveryAuthority != null),
            "enable" to on(manualAdbModeAvailable && manualAdbCapabilities.canEnable),
            "developerPage" to on(manualAdbModeAvailable && manualAdbCapabilities.developerPage),
            "diagnostics" to on(base),
            "restore" to on(base),
            "export" to on(manualAdbModeAvailable && manualAdbCapabilities.developerToolsExport),
            "classicRestart" to on(classicRestartAvailable),
        )
        // Manual OEM work must not remove cancellation access to an independent TLS owner.
        cancelVisible = recovery.hasManualRecoveryOwner()
    }

    fun coordinator(): DiLink5AdbEnableCoordinator = synchronized(OWNER_LOCK) {
        shared ?: DiLink5AdbEnableCoordinator.forContext(app) {
            DETAIL_OBSERVERS.forEach { observer -> observer() }
        }.also { shared = it }
    }

    fun io(): ExecutorService =
        ioExecutor ?: Executors.newSingleThreadExecutor { runnable ->
            Thread(runnable, "RnSettingsAdbIO").apply {
                isDaemon = true
                priority = Thread.NORM_PRIORITY - 1
            }
        }.also { ioExecutor = it }

    companion object {
        const val STATE_EVENT = "OverDriveAdbState"
        private val OWNER_LOCK = Any()
        private val DETAIL_OBSERVERS = CopyOnWriteArraySet<() -> Unit>()
        @Volatile private var shared: DiLink5AdbEnableCoordinator? = null

        // The last results outlive the pane.
        @Volatile var lastEnable: DiLink5AdbEnableCoordinator.Result? = null
        @Volatile var lastExport: DiLink5DeveloperToolsExport.Result? = null
        @Volatile var lastRecovery: AdbRecoveryManager.Result? = null
        @Volatile var lastClassic: DiLink5ClassicAdbRestart.Result? = null

        /** One manual job at a time. */
        val SCHEDULER = DiLink5AdbOperationScheduler(
            inOrder("RnDiLink5ManualAdb"),
            java.util.concurrent.Executor { command -> Handler(Looper.getMainLooper()).post(command) },
        )
    }
}
