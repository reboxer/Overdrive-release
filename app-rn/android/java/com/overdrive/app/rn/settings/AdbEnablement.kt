package com.overdrive.app.rn.settings

import com.overdrive.app.launcher.adb.DiLink5ClassicAdbRestart
import com.overdrive.app.launcher.dilink5.enable.DiLink5AdbEnableCoordinator
import com.overdrive.app.launcher.dilink5.enable.DiLink5DeveloperToolsExport
import com.overdrive.app.rn.settings.AdbPane.Companion.SCHEDULER
import com.overdrive.app.rn.settings.AdbPane.Companion.lastClassic
import com.overdrive.app.rn.settings.AdbPane.Companion.lastEnable
import com.overdrive.app.rn.settings.AdbPane.Companion.lastExport
import com.overdrive.app.rn.settings.AdbPane.Companion.lastRecovery

/** Settings → ADB: the car maker's own ways to turn ADB on, and what they changed back. */
internal class AdbEnablement(private val pane: AdbPane, private val questions: AdbQuestions) {
    fun diagnostics() = run { client, _ -> client.diagnostics() }

    fun enable() {
        val authority = pane.authority ?: return
        questions.ask(
            "settings.dilink5_adb_enable_confirm_title",
            "settings.dilink5_adb_enable_confirm_body",
            "settings.adb_enable",
        ) { run(authority) { client, admitted -> client.enable(admitted) } }
    }

    fun openDeveloperPage() {
        val authority = pane.authority ?: return
        questions.ask(
            "settings.dilink5_adb_enable_confirm_title",
            "settings.dilink5_adb_enable_confirm_body",
            "settings.adb_developer_page",
        ) { run(authority) { client, admitted -> client.requestDeveloperPage(admitted) } }
    }

    fun restore() {
        val authority = pane.authority ?: return
        questions.ask(
            "settings.dilink5_adb_restore_confirm_title",
            "settings.dilink5_adb_restore_confirm_body",
            "settings.adb_restore",
        ) { run(authority) { client, admitted -> client.restore(admitted) } }
    }

    private fun run(
        expectedModeAuthority: String? = pane.authority,
        operation: (DiLink5AdbEnableCoordinator, String) -> DiLink5AdbEnableCoordinator.Result,
    ) {
        if (!pane.enablementVisible) return
        val admittedAuthority = expectedModeAuthority ?: return
        val client = pane.coordinator()
        val accepted = SCHEDULER.submit(
            operation = { operation(client, admittedAuthority) },
            onComplete = { result ->
                lastEnable = result
                pane.refresh()
                if (result == null) {
                    pane.show("settings.dilink5_adb_operation_failed")
                } else {
                    pane.showResult(result)
                    pane.send()
                }
            },
        )
        if (!accepted) {
            pane.showBusy()
            return
        }
        lastExport = null
        lastRecovery = null
        lastClassic = null
        pane.setControls(false)
        pane.show("settings.dilink5_adb_running")
    }

    fun export() {
        if (!pane.enablementVisible) return
        lastRecovery = null
        lastClassic = null
        val appContext = pane.app
        val accepted = SCHEDULER.submit(
            operation = { DiLink5DeveloperToolsExport.export(appContext) },
            onComplete = { result ->
                lastExport = result
                if (result == null) {
                    pane.show("settings.dilink5_adb_export_failed")
                } else {
                    pane.show(AdbTexts.of(result))
                }
            },
        )
        if (!accepted) {
            pane.showBusy()
            return
        }
        lastEnable = null
        lastExport = null
        lastRecovery = null
        pane.setControls(false)
        pane.show("settings.dilink5_adb_running")
    }

    fun restartClassic() {
        if (!pane.classicRestartAvailable) return
        questions.ask(
            "settings.dilink5_adb_classic_confirm_title",
            "settings.dilink5_adb_classic_confirm_body",
            "settings.dilink5_adb_classic_restart",
        ) { runClassicRestart() }
    }

    private fun runClassicRestart() {
        val restart = DiLink5ClassicAdbRestart.forContext(pane.app)
        lastClassic = null
        lastExport = null
        lastRecovery = null
        val accepted = SCHEDULER.submit(
            operation = { restart.run() },
            onComplete = { result ->
                lastClassic = result
                    ?: DiLink5ClassicAdbRestart.Result(DiLink5ClassicAdbRestart.Outcome.FAILED, "no result")
                pane.refresh()
            },
        )
        if (!accepted) {
            pane.show("settings.dilink5_adb_result_busy")
            return
        }
        pane.setControls(false)
        pane.show("settings.dilink5_adb_running")
    }
}
