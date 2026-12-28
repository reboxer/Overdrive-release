package com.overdrive.app.rn.settings

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import android.widget.Toast
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.R
import com.overdrive.app.launcher.adb.DiLink5AdbRecoveryCoordinator
import com.overdrive.app.launcher.dilink5.enable.BydManualAdbModeAuthority
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.onMain
import com.overdrive.app.rn.core.showAppToast
import com.overdrive.app.util.AppLocaleContext

/** OverDriveAdbSettings: Settings → ADB, with the checks, questions and steps of the classic SettingsAdbFragment. */
internal class AdbSettingsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveAdbSettings"

    private val pane = AdbPane(context)
    private val questions = AdbQuestions()
    private val recovery = AdbRecovery(pane, questions)
    private val enablement = AdbEnablement(pane, questions)

    private fun host(): ReactNativeActivity? =
        (reactApplicationContext.currentActivity as? ReactNativeActivity)?.takeUnless { it.isFinishing || it.isDestroyed }

    /** The pane's snapshot after the classic onResume refresh. */
    @ReactMethod
    fun state(promise: Promise) = onMain {
        pane.observe()
        pane.refresh(done = { promise.resolve(pane.snapshot()) })
    }

    /** Resolves a question for the pane to ask, or null. */
    @ReactMethod
    fun setAutomaticRestore(enabled: Boolean, promise: Promise) = onMain {
        questions.during(promise) { recovery.setAutomatic(enabled) }
    }

    @ReactMethod
    fun setDialogAutoConfirm(enabled: Boolean) = onMain {
        if (!pane.tlsRecoveryAvailable) return@onMain
        val client = DiLink5AdbRecoveryCoordinator.get(pane.app)
        pane.io().execute {
            val saved = BydManualAdbModeAuthority.committedDiLink5RecoveryAvailable() && client.setDialogAutoConfirm(enabled)
            val enabledHere = saved && client.isDialogAutoConfirmEnabledForCurrentNetwork()
            pane.main.post {
                pane.dialogConfirm = enabledHere
                pane.send()
            }
        }
    }

    /** Resolves a question for the pane to ask, or null. */
    @ReactMethod
    fun action(name: String, promise: Promise) = onMain {
        questions.during(promise) {
            when (name) {
                "recover" -> recovery.recover()
                "cancelRecovery" -> recovery.cancel()
                "enable" -> enablement.enable()
                "developerPage" -> enablement.openDeveloperPage()
                "diagnostics" -> enablement.diagnostics()
                "restore" -> enablement.restore()
                "export" -> enablement.export()
                "classicRestart" -> enablement.restartClassic()
                "bydScreen" -> openBydAdb()
            }
        }
    }

    @ReactMethod
    fun answer(token: Int, confirmed: Boolean) = onMain { questions.answer(token, confirmed) }

    override fun invalidate() {
        pane.close()
        recovery.close()
        super.invalidate()
    }

    /** Open one of the head unit's built-in BYD configuration screens. */
    private fun launchBydScreen(packageName: String, activityName: String, verify: Boolean): Boolean {
        val intent = Intent().setComponent(ComponentName(packageName, activityName))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (verify) intent.putExtra("Development.verify.requestCode", true)
        return try {
            (host() ?: pane.app).startActivity(intent)
            true
        } catch (e: Exception) {
            android.util.Log.d(TAG, "BYD screen unavailable: $activityName", e)
            false
        }
    }

    private fun openBydAdb() {
        val packageName = "com.byd.byddevelopmenttools"
        if (launchBydScreen(packageName, "$packageName.MainActivity", true) ||
            launchBydScreen(packageName, "$packageName.VerificationActivity", true)
        ) return
        try {
            (host() ?: pane.app).startActivity(
                Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
            Toast.makeText(pane.app, AppLocaleContext.of(reactApplicationContext).getString(R.string.settings_security_byd_adb_hint), Toast.LENGTH_LONG).show()
        } catch (e: Exception) {
            reactApplicationContext.showAppToast(AppText("settings.security_byd_adb_unavailable"), "error")
        }
    }

    private companion object {
        const val TAG = "RnSettingsAdb"
    }
}
