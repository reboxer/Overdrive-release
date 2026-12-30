package com.overdrive.app.rn.settings

import com.overdrive.app.launcher.adb.AdbRecoveryManager
import com.overdrive.app.launcher.adb.AdbTlsShell
import com.overdrive.app.launcher.adb.DiLink5AdbRecoveryCoordinator
import com.overdrive.app.launcher.adb.DiLink5ClassicAdbRestart
import com.overdrive.app.launcher.dilink5.enable.DiLink5AdbEnableCoordinator
import com.overdrive.app.launcher.dilink5.enable.DiLink5AdbEnableStateStore
import com.overdrive.app.launcher.dilink5.enable.DiLink5DeveloperToolsExport
import com.overdrive.app.launcher.dilink5.enable.DiLink5LogToolProtocol
import com.overdrive.app.launcher.dilink5.enable.DiLink5StrategyServiceClient
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.ui.fragment.settings.DiLink5AdbResultText

/** What the ADB tools' results read as. */
internal object AdbTexts {
    val NO_ATTEMPT = AppText("settings.dilink5_adb_no_attempt")

    fun of(result: AdbRecoveryManager.Result): AppText {
        val message = if (result.outcome == AdbRecoveryManager.Outcome.CANCELLED) {
            if (result.wirelessResult?.rollbackPartial == true) {
                "settings.dilink5_adb_recovery_rollback_partial"
            } else "settings.dilink5_adb_recovery_cancelled"
        } else result.wirelessResult?.let { recoveryKey(it) } ?: when (result.outcome) {
            AdbRecoveryManager.Outcome.AUTHENTICATED -> "settings.dilink5_adb_status_authorized"
            AdbRecoveryManager.Outcome.SETTING_ENABLED -> "settings.adb_recovery_setting_enabled"
            AdbRecoveryManager.Outcome.MISSING_PERMISSION -> "settings.adb_recovery_permission_missing"
            AdbRecoveryManager.Outcome.SETTING_FAILED -> "settings.adb_recovery_setting_failed"
            AdbRecoveryManager.Outcome.MODE_UNAVAILABLE -> "settings.adb_tools_unavailable"
            AdbRecoveryManager.Outcome.CANCELLED -> "settings.dilink5_adb_recovery_cancelled"
        }
        val verdict = AppText(message)
        return if (result.settingEnabled && !result.authenticated &&
            (result.wirelessResult != null || result.outcome == AdbRecoveryManager.Outcome.CANCELLED)
        ) {
            AppText.of(listOf(AppText("settings.adb_recovery_setting_enabled"), verdict), between = "\n\n")
        } else verdict
    }

    fun recovery(result: DiLink5AdbRecoveryCoordinator.Result) = AppText(recoveryKey(result))

    private fun recoveryKey(result: DiLink5AdbRecoveryCoordinator.Result): String {
        if (result.rollbackPartial) return "settings.dilink5_adb_recovery_rollback_partial"
        return when (result.outcome) {
            DiLink5AdbRecoveryCoordinator.Outcome.CLASSIC_USABLE ->
                if (result.helperHealthy) "settings.dilink5_adb_recovery_not_needed"
                else "settings.dilink5_adb_recovery_helper_unhealthy"
            DiLink5AdbRecoveryCoordinator.Outcome.RESTORED -> when {
                AdbTlsShell.isAnswering() -> "settings.adb_wireless_note"
                result.helperHealthy -> "settings.dilink5_adb_recovery_restored"
                else -> "settings.dilink5_adb_recovery_helper_unhealthy"
            }
            DiLink5AdbRecoveryCoordinator.Outcome.NEEDS_DIALOG ->
                "settings.dilink5_adb_recovery_needs_dialog"
            DiLink5AdbRecoveryCoordinator.Outcome.MISSING_PERMISSION ->
                "settings.dilink5_adb_recovery_missing_permission"
            DiLink5AdbRecoveryCoordinator.Outcome.NO_VALIDATED_WIFI ->
                "settings.dilink5_adb_recovery_no_wifi"
            DiLink5AdbRecoveryCoordinator.Outcome.NO_LISTENER ->
                "settings.dilink5_adb_recovery_no_listener"
            DiLink5AdbRecoveryCoordinator.Outcome.AUTHORIZATION_REJECTED,
            DiLink5AdbRecoveryCoordinator.Outcome.TRUST_LOST ->
                "settings.dilink5_adb_recovery_auth_rejected"
            DiLink5AdbRecoveryCoordinator.Outcome.TLS_FAILURE ->
                "settings.dilink5_adb_recovery_tls_failed"
            DiLink5AdbRecoveryCoordinator.Outcome.CANCELLED ->
                "settings.dilink5_adb_recovery_cancelled"
            DiLink5AdbRecoveryCoordinator.Outcome.UNSUPPORTED_API ->
                "settings.dilink5_adb_recovery_unsupported"
            DiLink5AdbRecoveryCoordinator.Outcome.BUSY ->
                "settings.dilink5_adb_result_busy"
            DiLink5AdbRecoveryCoordinator.Outcome.MODE_UNAVAILABLE,
            DiLink5AdbRecoveryCoordinator.Outcome.TRANSPORT_FAILURE ->
                "settings.dilink5_adb_recovery_transport_failed"
        }
    }

    fun of(result: DiLink5ClassicAdbRestart.Result): AppText = when (result.outcome) {
        DiLink5ClassicAdbRestart.Outcome.RESTORED -> AppText("settings.dilink5_adb_classic_restored")
        DiLink5ClassicAdbRestart.Outcome.PORT_OPEN_NOT_CONNECTED ->
            AppText("settings.dilink5_adb_classic_port_open")
        DiLink5ClassicAdbRestart.Outcome.PORT_STILL_CLOSED ->
            AppText("settings.dilink5_adb_classic_port_closed")
        DiLink5ClassicAdbRestart.Outcome.NOT_VERIFIED ->
            // Only the property labels and values: the sentence already says they were not kept.
            AppText(
                "settings.dilink5_adb_classic_not_verified",
                "values" to result.detail.removePrefix("not verified:").trim(),
            )
        DiLink5ClassicAdbRestart.Outcome.NOT_RESTARTED ->
            AppText("settings.dilink5_adb_classic_not_restarted")
        DiLink5ClassicAdbRestart.Outcome.SERVICE_UNAVAILABLE ->
            AppText("settings.dilink5_adb_classic_unavailable")
        DiLink5ClassicAdbRestart.Outcome.DENIED -> AppText("settings.dilink5_adb_classic_denied")
        // The detail is English diagnostics; DiLink5ClassicAdbRestart already logs it.
        DiLink5ClassicAdbRestart.Outcome.FAILED -> AppText("settings.dilink5_adb_classic_failed_logged")
        DiLink5ClassicAdbRestart.Outcome.NOT_NEEDED -> AppText("settings.dilink5_adb_classic_not_needed")
        DiLink5ClassicAdbRestart.Outcome.RECORDING -> AppText("settings.dilink5_adb_classic_recording")
        DiLink5ClassicAdbRestart.Outcome.BUSY -> AppText("settings.dilink5_adb_classic_busy")
        DiLink5ClassicAdbRestart.Outcome.MODE_UNAVAILABLE -> AppText("settings.adb_tools_unavailable")
    }

    fun of(result: DiLink5DeveloperToolsExport.Result) = AppText(
        when (result.outcome) {
            DiLink5DeveloperToolsExport.Outcome.EXPORTED_BASE_APK -> "settings.dilink5_adb_export_complete"
            DiLink5DeveloperToolsExport.Outcome.UNSUPPORTED -> "settings.dilink5_adb_export_unsupported"
            DiLink5DeveloperToolsExport.Outcome.PACKAGE_UNAVAILABLE ->
                "settings.dilink5_adb_export_package_unavailable"
            DiLink5DeveloperToolsExport.Outcome.FAILED -> "settings.dilink5_adb_export_failed"
            DiLink5DeveloperToolsExport.Outcome.FAILED_CLEANUP -> "settings.dilink5_adb_export_cleanup_failed"
        },
    )

    fun summary(result: DiLink5AdbEnableCoordinator.Result?, late: List<DiLink5AdbEnableCoordinator.Detail>): AppText =
        result?.let { of(DiLink5AdbResultText.displayStage(it, late)) } ?: NO_ATTEMPT

    /** Everything known about the last attempt, a line each. */
    fun details(result: DiLink5AdbEnableCoordinator.Result?, late: List<DiLink5AdbEnableCoordinator.Detail>): AppText {
        val lines = buildList {
            if (result != null) {
                add(summary(result, late))
                result.prerequisiteStage?.let { add(AppText("settings.dilink5_adb_prerequisite", "result" to of(it))) }
                result.mutationWorker?.let {
                    add(AppText(
                        "settings.dilink5_adb_mutation_target",
                        "process" to it,
                        "path" to result.mutationPath.orEmpty(),
                    ))
                }
            }
            (result?.details.orEmpty() + late).forEach { add(of(it)) }
            if (result != null) add(AppText(
                if (result.authenticatedAdb) "settings.dilink5_adb_authenticated_yes"
                else "settings.dilink5_adb_authenticated_no",
            ))
        }
        return if (lines.isEmpty()) NO_ATTEMPT else AppText.of(lines)
    }

    private fun of(stage: DiLink5AdbEnableCoordinator.Stage) = AppText(when (stage) {
        DiLink5AdbEnableCoordinator.Stage.FLAG_CONFIRMED -> "settings.dilink5_adb_result_flag_confirmed"
        DiLink5AdbEnableCoordinator.Stage.FLAG_ACCEPTED -> "settings.dilink5_adb_result_flag_accepted"
        DiLink5AdbEnableCoordinator.Stage.FLAG_ALREADY_ENABLED -> "settings.dilink5_adb_result_flag_already_enabled"
        DiLink5AdbEnableCoordinator.Stage.FLAG_UNCERTAIN_TRANSITION -> "settings.dilink5_adb_result_flag_uncertain"
        DiLink5AdbEnableCoordinator.Stage.FLAG_REPLY_LOST -> "settings.dilink5_adb_detail_worker_write_unconfirmed"
        DiLink5AdbEnableCoordinator.Stage.FLAG_EXISTS_ONLY -> "settings.dilink5_adb_result_flag_exists"
        DiLink5AdbEnableCoordinator.Stage.FLAG_CONTENT_ZERO -> "settings.dilink5_adb_result_flag_zero"
        DiLink5AdbEnableCoordinator.Stage.LOG_TOOL_CONFIRMED -> "settings.dilink5_adb_result_log_confirmed"
        DiLink5AdbEnableCoordinator.Stage.LOG_TOOL_NOT_CONFIRMED -> "settings.dilink5_adb_result_log_unconfirmed"
        DiLink5AdbEnableCoordinator.Stage.STRATEGY_CONFIRMED -> "settings.dilink5_adb_result_strategy_confirmed"
        DiLink5AdbEnableCoordinator.Stage.STRATEGY_NOT_CONFIRMED -> "settings.dilink5_adb_result_strategy_unconfirmed"
        DiLink5AdbEnableCoordinator.Stage.DIAGNOSTICS -> "settings.dilink5_adb_result_diagnostics"
        DiLink5AdbEnableCoordinator.Stage.CANCELLED -> "settings.dilink5_adb_result_cancelled"
        DiLink5AdbEnableCoordinator.Stage.BUSY -> "settings.dilink5_adb_result_busy"
        DiLink5AdbEnableCoordinator.Stage.UNAVAILABLE -> "settings.dilink5_adb_result_unavailable"
        DiLink5AdbEnableCoordinator.Stage.RESTORED -> "settings.dilink5_adb_result_restored"
        DiLink5AdbEnableCoordinator.Stage.PARTIAL_RESTORATION -> "settings.dilink5_adb_result_partial_restoration"
        DiLink5AdbEnableCoordinator.Stage.PAGE_REQUEST_ACCEPTED -> "settings.dilink5_adb_result_page_accepted"
        DiLink5AdbEnableCoordinator.Stage.PAGE_REQUEST_UNAVAILABLE -> "settings.dilink5_adb_result_page_unavailable"
    })

    private fun of(detail: DiLink5AdbEnableCoordinator.Detail): AppText = when (detail) {
        is DiLink5AdbEnableCoordinator.Detail.CandidateAvailability -> packageAvailability(
            detail.packageName,
            detail.installed,
        )
        is DiLink5AdbEnableCoordinator.Detail.PackageAvailability -> packageAvailability(
            detail.packageName,
            detail.installed,
        )
        is DiLink5AdbEnableCoordinator.Detail.WorkerTimeout -> AppText(
            "settings.dilink5_adb_detail_worker_timeout",
            "app" to detail.packageName,
        )
        is DiLink5AdbEnableCoordinator.Detail.WorkerAttempt -> AppText(
            "settings.dilink5_adb_detail_worker_result",
            "app" to detail.packageName,
            "result" to AppText(workerOutcome(detail.outcome)),
        )
        is DiLink5AdbEnableCoordinator.Detail.FlagOwnership -> AppText(
            when (detail.source) {
                DiLink5AdbEnableStateStore.OwnershipSource.ORDINARY ->
                    "settings.dilink5_adb_mutation_target"
                DiLink5AdbEnableStateStore.OwnershipSource.DISCONNECT_RETAINED ->
                    if (detail.certainty == DiLink5AdbEnableStateStore.MutationCertainty.CONFIRMED) {
                        "settings.dilink5_adb_detail_ownership_retained"
                    } else {
                        "settings.dilink5_adb_mutation_target"
                    }
                DiLink5AdbEnableStateStore.OwnershipSource.LATE_RESULT ->
                    if (detail.certainty == DiLink5AdbEnableStateStore.MutationCertainty.CONFIRMED) {
                        "settings.dilink5_adb_detail_late_confirmed"
                    } else {
                        "settings.dilink5_adb_detail_late_uncertain"
                    }
            },
            "process" to detail.workerProcess,
            "path" to detail.path,
        )
        DiLink5AdbEnableCoordinator.Detail.LogToolUnavailable ->
            AppText("settings.dilink5_adb_detail_log_unavailable")
        is DiLink5AdbEnableCoordinator.Detail.PropertyRequest -> AppText(
            when {
                detail.outcome == DiLink5LogToolProtocol.Outcome.CONFIRMED ->
                    "settings.dilink5_adb_detail_property_confirmed"
                detail.outcome == DiLink5LogToolProtocol.Outcome.REJECTED ->
                    "settings.dilink5_adb_detail_property_rejected"
                detail.outcome == DiLink5LogToolProtocol.Outcome.UNKNOWN_REPLY ->
                    "settings.dilink5_adb_detail_property_unknown"
                detail.requestSent -> "settings.dilink5_adb_detail_property_sent_unconfirmed"
                else -> "settings.dilink5_adb_detail_property_unavailable"
            },
        )
        is DiLink5AdbEnableCoordinator.Detail.DeveloperActivityRequest -> AppText(
            when (detail.outcome) {
                DiLink5LogToolProtocol.Outcome.CONFIRMED ->
                    "settings.dilink5_adb_detail_activity_confirmed"
                DiLink5LogToolProtocol.Outcome.REJECTED ->
                    "settings.dilink5_adb_detail_activity_rejected"
                DiLink5LogToolProtocol.Outcome.UNKNOWN_REPLY ->
                    "settings.dilink5_adb_detail_activity_unknown"
                DiLink5LogToolProtocol.Outcome.UNAVAILABLE,
                DiLink5LogToolProtocol.Outcome.CANCELLED ->
                    "settings.dilink5_adb_detail_activity_unavailable"
            },
        )
        DiLink5AdbEnableCoordinator.Detail.StrategyFallback ->
            AppText("settings.dilink5_adb_detail_strategy_fallback")
        is DiLink5AdbEnableCoordinator.Detail.StrategyChange -> AppText(
            when (detail.outcome) {
                DiLink5StrategyServiceClient.Outcome.CONFIRMED ->
                    "settings.dilink5_adb_result_strategy_confirmed"
                DiLink5StrategyServiceClient.Outcome.CONNECTED_NOT_CONFIRMED ->
                    "settings.dilink5_adb_detail_strategy_connected_unconfirmed"
                DiLink5StrategyServiceClient.Outcome.NOT_DISPATCHED,
                DiLink5StrategyServiceClient.Outcome.UNAVAILABLE,
                DiLink5StrategyServiceClient.Outcome.CANCELLED ->
                    "settings.dilink5_adb_detail_strategy_unavailable"
            },
        )
        is DiLink5AdbEnableCoordinator.Detail.FlagRestoration -> AppText(
            when (detail.outcome) {
                DiLink5AdbEnableCoordinator.RestorationOutcome.CONFIRMED ->
                    "settings.dilink5_adb_detail_flag_restored"
                DiLink5AdbEnableCoordinator.RestorationOutcome.NOT_CONFIRMED ->
                    "settings.dilink5_adb_detail_flag_restore_unconfirmed"
                DiLink5AdbEnableCoordinator.RestorationOutcome.UNSUPPORTED ->
                    "settings.dilink5_adb_detail_flag_restore_unsupported"
            },
            "process" to detail.workerProcess,
            "path" to detail.path,
        )
        is DiLink5AdbEnableCoordinator.Detail.StrategyRestoration -> AppText(
            when (detail.outcome) {
                DiLink5AdbEnableCoordinator.RestorationOutcome.CONFIRMED ->
                    "settings.dilink5_adb_detail_strategy_restored"
                DiLink5AdbEnableCoordinator.RestorationOutcome.NOT_CONFIRMED,
                DiLink5AdbEnableCoordinator.RestorationOutcome.UNSUPPORTED ->
                    "settings.dilink5_adb_detail_strategy_restore_unconfirmed"
            },
        )
        DiLink5AdbEnableCoordinator.Detail.PropertyNotRestorable ->
            AppText("settings.dilink5_adb_detail_property_not_restorable")
        DiLink5AdbEnableCoordinator.Detail.NoOwnedRestorableChange ->
            AppText("settings.dilink5_adb_detail_no_owned_change")
        DiLink5AdbEnableCoordinator.Detail.OwnershipNotDurable ->
            AppText("settings.byd_adb_ownership_not_durable")
        is DiLink5AdbEnableCoordinator.Detail.PageRequest -> AppText(
            when (detail.result) {
                DiLink5AdbEnableCoordinator.PageResult.TARGETED_INTENT_ACCEPTED ->
                    "settings.dilink5_adb_detail_page_targeted"
                DiLink5AdbEnableCoordinator.PageResult.GENERIC_INTENT_ACCEPTED ->
                    "settings.dilink5_adb_detail_page_generic"
                DiLink5AdbEnableCoordinator.PageResult.UNAVAILABLE ->
                    "settings.dilink5_adb_result_page_unavailable"
            },
        )
        is DiLink5AdbEnableCoordinator.Detail.AdbStatusSnapshot -> AppText(
            when (detail.status) {
                DiLink5AdbEnableCoordinator.AdbStatus.CONNECTED_AUTHORIZED ->
                    "settings.dilink5_adb_status_authorized"
                DiLink5AdbEnableCoordinator.AdbStatus.AUTHORIZATION_PENDING ->
                    "settings.dilink5_adb_status_pending"
                DiLink5AdbEnableCoordinator.AdbStatus.DISCONNECTED ->
                    "settings.dilink5_adb_status_disconnected"
                DiLink5AdbEnableCoordinator.AdbStatus.PORT_CLOSED ->
                    "settings.dilink5_adb_status_port_closed"
            },
        )
        is DiLink5AdbEnableCoordinator.Detail.DeviceSnapshot -> AppText(
            "settings.dilink5_adb_detail_device",
            "model" to detail.model,
            "build" to detail.build,
            "sdk" to detail.sdk,
        )
    }

    private fun packageAvailability(packageName: String, installed: Boolean) = AppText(
        if (installed) "settings.dilink5_adb_detail_package_installed"
        else "settings.dilink5_adb_detail_package_missing",
        "app" to packageName,
    )

    private fun workerOutcome(outcome: DiLink5AdbEnableCoordinator.WorkerOutcome): String = when (outcome) {
        DiLink5AdbEnableCoordinator.WorkerOutcome.WRITE_AND_VALUE_CONFIRMED ->
            "settings.dilink5_adb_result_flag_confirmed"
        DiLink5AdbEnableCoordinator.WorkerOutcome.WRITE_ACCEPTED ->
            "settings.dilink5_adb_result_flag_accepted"
        DiLink5AdbEnableCoordinator.WorkerOutcome.UNCERTAIN_TRANSITION ->
            "settings.dilink5_adb_result_flag_uncertain"
        DiLink5AdbEnableCoordinator.WorkerOutcome.WRITE_REPLY_LOST ->
            "settings.dilink5_adb_detail_worker_write_unconfirmed"
        DiLink5AdbEnableCoordinator.WorkerOutcome.ALREADY_ENABLED ->
            "settings.dilink5_adb_result_flag_already_enabled"
        DiLink5AdbEnableCoordinator.WorkerOutcome.CONTENT_ZERO ->
            "settings.dilink5_adb_result_flag_zero"
        DiLink5AdbEnableCoordinator.WorkerOutcome.EXISTS_VALUE_UNKNOWN ->
            "settings.dilink5_adb_result_flag_exists"
        DiLink5AdbEnableCoordinator.WorkerOutcome.TRANSPORT_FAILED ->
            "settings.dilink5_adb_detail_worker_transport_failed"
        DiLink5AdbEnableCoordinator.WorkerOutcome.WRITE_NOT_CONFIRMED ->
            "settings.dilink5_adb_detail_worker_write_unconfirmed"
    }
}
