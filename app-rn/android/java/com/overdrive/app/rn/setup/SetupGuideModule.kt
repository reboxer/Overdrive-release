package com.overdrive.app.rn.setup

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.auth.PinSession
import com.overdrive.app.camera.DiLink100Platform
import com.overdrive.app.camera.dilink5.DiLink5Platform
import com.overdrive.app.overlay.OverlayPermissionChecker
import com.overdrive.app.overlay.SetupGuideDialog
import com.overdrive.app.overlay.StatusOverlayService
import com.overdrive.app.rn.core.background
import com.overdrive.app.services.AutoStartReapply
import com.overdrive.app.services.KeepAliveAccessibilityService
import com.overdrive.app.updater.AppUpdater
import com.overdrive.app.util.BydDataCacheWhitelist

/** OverDriveSetupGuide: what the "Getting Started" guide shows and does after an install or update (SetupGuideDialog). */
internal class SetupGuideModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val main = Handler(Looper.getMainLooper())
    // The classic guide's own: AutoStartReapply clears it to bring the guide back.
    private val prefs = context.getSharedPreferences("overdrive_setup", Context.MODE_PRIVATE)

    /** Since when the automatic re-apply's service isn't connected; 0: it is, or isn't needed. */
    @Volatile private var waitingSince = 0L

    override fun getName() = "OverDriveSetupGuide"

    /**
     * What to show for this install; null when the guide was finished or has nothing to say. {waiting: true} while the
     * automatic re-apply may still do the auto-start step instead (SetupGuidePolicy): ask again later.
     */
    @ReactMethod
    fun due(promise: Promise) {
        val installed = installTime()
        val seen = prefs.getLong(KEY_SEEN, 0L)
        if (installed in 1..seen) return promise.resolve(null)
        val update = seen > 0L
        val needed = autoStartNeeded()
        val overlay = OverlayPermissionChecker.isGranted(context)
        val done = AutoStartReapply.isDoneForCurrentInstall(context)
        if (update && overlay) {
            if (!needed || (done && reappliesItself(done))) {
                markSeen()
                return promise.resolve(null)
            }
            if (reapplyOnIt(done)) return promise.resolve(Arguments.createMap().apply { putBoolean("waiting", true) })
        }
        promise.resolve(Arguments.createMap().apply {
            putString("updatedTo", if (update) AppUpdater.getInstalledVersion() else null)
            putString(
                "autoStart",
                when {
                    !needed -> "notNeeded"
                    done -> "done"
                    else -> "open"
                },
            )
            if (needed && AutoStartReapply.isAvailable(context)) putBoolean("reapply", AutoStartReapply.isEnabled(context))
            else putNull("reapply")
            putBoolean("overlay", overlay)
            putBoolean("diLink5", DiLink5Platform.isSelected())
        })
    }

    /** DiLink 5: the start of the app does it once an earlier install had it. Elsewhere it is opted into. */
    private fun reappliesItself(done: Boolean) =
        if (DiLink5Platform.isSelected()) done || AutoStartReapply.wasDoneOnEarlierInstall(context)
        else AutoStartReapply.isEnabled(context) && AutoStartReapply.isAvailable(context)

    private fun reapplyOnIt(done: Boolean): Boolean {
        val di5 = DiLink5Platform.isSelected()
        val running = AutoStartReapply.isDiLink5ApplyRunning()
        val canAct = if (di5) running || !AutoStartReapply.didDiLink5ApplyFail() else AutoStartReapply.hasAttemptsLeft(context)
        if (done || !reappliesItself(done) || !canAct) return false
        if (if (di5) running else KeepAliveAccessibilityService.isRunning()) {
            waitingSince = 0L
            if (!di5) main.post { AutoStartReapply.ensureScheduled() }
            return true
        }
        val now = SystemClock.elapsedRealtime()
        if (waitingSince == 0L) waitingSince = now
        return now - waitingSince < REAPPLY_WAIT_MS
    }

    @ReactMethod
    fun overlayAllowed(promise: Promise) = promise.resolve(OverlayPermissionChecker.isGranted(context))

    /**
     * Lifts BYD's restriction and resolves {ok}. When that fails its settings open, to do it by hand; DiLink 5 has
     * none that open and says {reason} instead.
     */
    @ReactMethod
    fun enableAutoStart(promise: Promise) {
        PinSession.expectReturn(RETURN_GRACE_MS)
        // DiLink 5 has no auto-start manager: the camera service allows the app instead.
        if (DiLink5Platform.isSelected()) {
            background.execute {
                val ok = runCatching { BydDataCacheWhitelist.applyViaDaemonWhenReady() }.getOrDefault(false)
                val reason = if (ok) null else BydDataCacheWhitelist.getLastApplyFailure()
                main.post {
                    if (ok) AutoStartReapply.markDoneForCurrentInstall(context)
                    promise.resolve(outcome(ok, reason))
                }
            }
        } else {
            main.post { flipWhenBound(SystemClock.elapsedRealtime() + SERVICE_WAIT_MS, promise) }
        }
    }

    /** The accessibility service that flips the switch is bound a moment after the app starts. */
    private fun flipWhenBound(until: Long, promise: Promise) {
        val service = KeepAliveAccessibilityService.getInstance()
        when {
            service != null -> service.runAutoStartEnabler { ok, _ -> finishAutoStart(ok, promise) }
            SystemClock.elapsedRealtime() < until -> main.postDelayed({ flipWhenBound(until, promise) }, SERVICE_POLL_MS)
            else -> finishAutoStart(false, promise)
        }
    }

    private fun finishAutoStart(ok: Boolean, promise: Promise) {
        if (ok) {
            AutoStartReapply.markDoneForCurrentInstall(context)
        } else {
            PinSession.expectReturn(RETURN_GRACE_MS)
            openFirst(
                SetupGuideDialog.buildAppStartManagementIntent(),
                context.packageManager.getLaunchIntentForPackage(SetupGuideDialog.BYD_APPSTART_PKG),
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, appUri()),
                Intent(Settings.ACTION_APPLICATION_SETTINGS),
                Intent(Settings.ACTION_SETTINGS),
            )
        }
        promise.resolve(outcome(ok))
    }

    private fun outcome(ok: Boolean, reason: String? = null) = Arguments.createMap().apply {
        putBoolean("ok", ok)
        putString("reason", reason?.takeIf { it.isNotEmpty() })
    }

    @ReactMethod
    fun setReapply(on: Boolean) = AutoStartReapply.setEnabled(context, on)

    @ReactMethod
    fun openOverlaySettings() {
        PinSession.expectReturn(RETURN_GRACE_MS)
        openFirst(
            Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, appUri()),
            Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION),
            Intent(Settings.ACTION_SETTINGS),
        )
    }

    /** The guide stays away until the next install or update. */
    @ReactMethod
    fun finish() {
        markSeen()
        StatusOverlayService.startIfPermitted(context)
    }

    private fun autoStartNeeded(): Boolean {
        if (DiLink5Platform.isSelected() || !DiLink100Platform.isByd100f()) return true
        // A BYD100F holds nothing back unless it has the manager after all; unknown keeps the step.
        return runCatching {
            val pm = context.packageManager
            pm.resolveActivity(SetupGuideDialog.buildAppStartManagementIntent(), 0) != null ||
                pm.getLaunchIntentForPackage(SetupGuideDialog.BYD_APPSTART_PKG) != null
        }.getOrDefault(true)
    }

    private fun appUri() = Uri.parse("package:${context.packageName}")

    private fun openFirst(vararg intents: Intent?) {
        val from = context.currentActivity ?: context
        for (intent in intents) {
            intent ?: continue
            if (from === context) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { from.startActivity(intent) }
                .onSuccess { return }
                .onFailure { Log.w("RnSetupGuide", "can't open ${intent.action ?: intent.component}: ${it.message}") }
        }
    }

    private fun installTime(): Long =
        runCatching { context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime }.getOrDefault(0L)

    private fun markSeen() {
        val installed = installTime()
        if (installed > 0L) prefs.edit().putLong(KEY_SEEN, installed).apply()
    }

    private companion object {
        const val KEY_SEEN = "last_seen_install_time"
        /** Going to the car's settings and back doesn't ask for the PIN again. */
        const val RETURN_GRACE_MS = 3 * 60_000L
        const val SERVICE_WAIT_MS = 5000L
        const val SERVICE_POLL_MS = 200L
        /** How long a fresh start may take to connect the service before the guide shows instead. */
        const val REAPPLY_WAIT_MS = 60_000L
    }
}
