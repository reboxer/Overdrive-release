package com.overdrive.app.rn.settings

import com.overdrive.app.launcher.adb.AdbRecoveryAuthority
import com.overdrive.app.launcher.adb.AdbRecoveryManager
import com.overdrive.app.launcher.adb.DiLink5AdbRecoveryCoordinator
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.settings.AdbPane.Companion.SCHEDULER
import com.overdrive.app.rn.settings.AdbPane.Companion.lastClassic
import com.overdrive.app.rn.settings.AdbPane.Companion.lastRecovery
import java.util.concurrent.ExecutorService

/** Settings → ADB: bringing ADB back, now or by itself. */
internal class AdbRecovery(private val pane: AdbPane, private val questions: AdbQuestions) {
    private var controlExecutor: ExecutorService? = null

    fun setAutomatic(enabled: Boolean) {
        val client = pane.recovery
        if (!enabled) {
            // Off also lets Android forget this app's key where port 5555 stays closed: asked first.
            if (pane.keysKept) questions.ask("settings.adb_off_title", "settings.adb_off_body", "common.dialog_ok") { switchOff() }
            else switchOff()
            return
        }
        val authority = pane.recoveryAuthority ?: return
        pane.autoRestore = false
        pane.send()
        questions.ask(
            "settings.dilink5_adb_enable_confirm_title",
            "settings.adb_recovery_confirm_body",
            "settings.adb_automatic_restore",
        ) {
            pane.io().execute {
                val saved = AdbRecoveryAuthority.isCurrent(authority) &&
                    client.setAutomaticRestore(true)
                pane.main.post {
                    pane.autoRestore = saved
                    pane.send()
                    if (!saved) pane.show("settings.adb_recovery_save_failed")
                }
            }
        }
    }

    private fun switchOff() {
        val client = pane.recovery
        pane.io().execute {
            val saved = client.setAutomaticRestore(false)
            pane.main.post {
                pane.refresh()
                if (!saved) pane.show("settings.adb_recovery_save_failed")
            }
        }
    }

    fun recover() {
        val authority = pane.recoveryAuthority ?: return
        val client = pane.recovery
        questions.ask(
            "settings.dilink5_adb_recover_confirm_title",
            "settings.adb_recovery_confirm_body",
            "settings.adb_recover",
        ) {
            lastClassic = null
            pane.show("settings.dilink5_adb_running")
            val accepted = client.recoverManualAsync(authority) { result ->
                lastRecovery = result
                pane.main.post {
                    pane.refresh(afterRefresh = {
                        pane.show(AdbTexts.of(result))
                    })
                }
            }
            if (!accepted) {
                pane.show("settings.dilink5_adb_operation_failed")
            }
            pane.setControls(!SCHEDULER.isRunning())
            pane.send()
        }
    }

    fun cancel() {
        val client = pane.recovery
        control().execute {
            val prior = lastRecovery ?: client.lastResult()
            val rolledBack = client.cancelManual()
            val cleanupPending = !rolledBack && client.hasManualRecoveryOwner()
            val wireless = (prior?.wirelessResult ?: DiLink5AdbRecoveryCoordinator.Result(
                DiLink5AdbRecoveryCoordinator.Outcome.CANCELLED,
            )).copy(
                outcome = DiLink5AdbRecoveryCoordinator.Outcome.CANCELLED,
                authenticated = false,
                transportRestored = false,
                helperHealthy = false,
                settingOwned = cleanupPending,
                rollbackPartial = cleanupPending,
            )
            val cancelled = (prior ?: AdbRecoveryManager.Result(
                AdbRecoveryManager.Outcome.CANCELLED,
            )).copy(
                outcome = AdbRecoveryManager.Outcome.CANCELLED,
                authenticated = false,
                wirelessResult = wireless,
            )
            lastRecovery = cancelled
            lastClassic = null
            pane.main.post {
                pane.setControls(!SCHEDULER.isRunning())
                pane.show(AdbTexts.of(cancelled))
            }
        }
    }

    fun close() {
        controlExecutor?.shutdownNow()
        controlExecutor = null
    }

    // Apart from pane.io(), so a recovery can be cancelled while that waits.
    private fun control(): ExecutorService =
        controlExecutor ?: inOrder("RnAdbRecoveryControl").also { controlExecutor = it }
}
