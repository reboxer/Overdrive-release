package com.overdrive.app.rn.core

import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.widget.Toast
import com.overdrive.app.R
import com.overdrive.app.launcher.AdbDaemonLauncher
import com.overdrive.app.launcher.AdbShellExecutor
import com.overdrive.app.onboarding.OnboardingHost
import com.overdrive.app.onboarding.OnboardingState
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.ui.daemon.DaemonStartupManager
import com.overdrive.app.updater.AppUpdater
import com.overdrive.app.updater.UpdateLifecycle
import com.overdrive.app.util.DeviceIdGenerator
import java.util.concurrent.atomic.AtomicBoolean

/** Starts the daemons with the app and after an update, as MainActivity does. */
internal class DaemonStartup(private val activity: ReactNativeActivity) {
    val manager = DaemonStartupManager(activity, activity.daemonsViewModel)
        .also(activity.daemonsViewModel::setStartupManager)

    // One startup pass at a time; the watchdog is tracked so [stop] can cancel it.
    private val lock = Any()
    @Volatile private var inFlight = false
    private var pendingWatchdog: Runnable? = null
    private var watchdogHandler: Handler? = null

    /** As in MainActivity: a real exit hands daemon supervision to the boot-scoped manager. */
    fun stop() {
        synchronized(lock) {
            pendingWatchdog?.let { watchdogHandler?.removeCallbacks(it) }
            pendingWatchdog = null
            watchdogHandler = null
        }
        try { manager.onHostDestroyed(activity.isChangingConfigurations) } catch (t: Throwable) {
            Log.w(TAG, "daemon supervision handoff failed: ${t.message}")
        }
    }

    fun listenForAuthorization() {
        AdbShellExecutor.setAuthCallback(object :
            AdbShellExecutor.AdbAuthCallback {
            override fun onAuthPending() = Unit
            override fun onAuthGranted() {
                activity.runOnUiThread {
                    OnboardingState.get(activity).daemonAuthorized = true
                    Handler(Looper.getMainLooper()).postDelayed({
                        manager.initializeOnAppLaunch()
                        OnboardingHost.flushPendingOperatingMode(activity.applicationContext)
                        Handler(Looper.getMainLooper()).postDelayed({
                            manager.checkAllDaemonStatuses()
                        }, 3000)
                    }, 500)
                }
            }
            override fun onAuthFailed(error: String) = Unit
        })
    }

    fun run(intent: Intent?, fromOnCreate: Boolean) {
        val marked = UpdateLifecycle.isPostUpdateLaunch(activity, intent)
        if (intent?.getBooleanExtra(UpdateLifecycle.EXTRA_POST_UPDATE, false) == true) {
            intent.removeExtra(UpdateLifecycle.EXTRA_POST_UPDATE)
            activity.intent = intent
        }
        // Daemons are already up from onCreate; only a post-update launch restarts them.
        if (!fromOnCreate && !marked) return

        synchronized(lock) {
            if (inFlight) {
                Log.i(TAG, "startup: another startup pass is in flight — skipping")
                return
            }
            inFlight = true
        }
        manager.clearStaleSentinels()

        Handler(Looper.getMainLooper()).postDelayed({
            background.execute {
                try {
                    try {
                        DeviceIdGenerator.syncDeviceIdToFileSync(activity)
                    } catch (e: Exception) {
                        Log.e(TAG, "Device ID sync error: ${e.message}")
                    }
                    val startDaemons = Runnable {
                        activity.runOnUiThread {
                            manager.initializeOnAppLaunch()
                            Handler(Looper.getMainLooper()).postDelayed({
                                manager.checkAllDaemonStatuses()
                            }, 3000)
                        }
                    }
                    // Also an app installed by hand, which leaves the previous version's daemons running.
                    if (marked || UpdateLifecycle.claimManualInstall(activity)) {
                        // If the hard reset never calls back, start the daemons anyway after 30 s.
                        val callbackFired = AtomicBoolean(false)
                        val mainHandler = Handler(Looper.getMainLooper())
                        val watchdog = Runnable {
                            if (!callbackFired.compareAndSet(false, true)) return@Runnable
                            if (!activity.isFinishing && !activity.isDestroyed) {
                                Log.w(TAG, "startup: hardResetDaemons callback never fired within 30s")
                                try { showUpdateOutcome() } catch (_: Exception) {}
                                startDaemons.run()
                            }
                            synchronized(lock) {
                                inFlight = false
                                pendingWatchdog = null
                            }
                        }
                        synchronized(lock) {
                            pendingWatchdog = watchdog
                            watchdogHandler = mainHandler
                        }
                        mainHandler.postDelayed(watchdog, 30_000)
                        UpdateLifecycle.hardResetDaemons(activity) {
                            if (!callbackFired.compareAndSet(false, true)) return@hardResetDaemons
                            synchronized(lock) {
                                pendingWatchdog?.let {
                                    watchdogHandler?.removeCallbacks(it)
                                }
                                pendingWatchdog = null
                            }
                            try {
                                if (!activity.isFinishing && !activity.isDestroyed) {
                                    try { showUpdateOutcome() } finally { startDaemons.run() }
                                }
                            } finally {
                                synchronized(lock) { inFlight = false }
                            }
                        }
                    } else {
                        startDaemons.run()
                        synchronized(lock) { inFlight = false }
                    }
                } catch (e: Exception) {
                    Log.e(TAG, "startup error: ${e.message}", e)
                    synchronized(lock) { inFlight = false }
                }
            }
        }, 1000)
    }

    // The detached install script records the storage error in English.
    private fun updateErrorText(error: String): String =
        if (AppUpdater.isStorageError(error)) activity.getString(R.string.update_storage_low) else error

    /** "Updated to vX" or "install failed", once. Resolves the version it updated to, if it did. */
    fun showUpdateToasts(): String? {
        AppUpdater.consumeFailedUpdateError(activity)?.let {
            toast(activity.getString(R.string.toast_update_install_failed, updateErrorText(it)))
        }
        val updated = AppUpdater.consumeJustUpdatedVersion(activity) ?: return null
        val shown = updated.ifEmpty { AppUpdater.getDisplayVersion(activity) }
        toast(activity.getString(R.string.toast_updated_to, shown))
        return shown
    }

    private fun toast(text: String) =
        activity.runOnUiThread { Toast.makeText(activity, text, Toast.LENGTH_LONG).show() }

    /** The toasts after a post-update reset, and the Telegram post-update hint. */
    private fun showUpdateOutcome() {
        val shown = showUpdateToasts() ?: return
        try {
            val hintFile = UpdateLifecycle.TELEGRAM_POST_UPDATE_HINT_FILE
            manager.adbLauncher.executeShellCommand("echo '$shown' > $hintFile", SILENT)
        } catch (e: Exception) {
            Log.w(TAG, "Failed to plant Telegram post-update hint: ${e.message}")
        }
    }

    companion object {
        private const val TAG = "DaemonStartup"

        val SILENT = object : AdbDaemonLauncher.LaunchCallback {
            override fun onLog(message: String) = Unit
            override fun onLaunched() = Unit
            override fun onError(error: String) = Unit
        }
    }
}
