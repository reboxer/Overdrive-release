package com.overdrive.app.rn.settings

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.overdrive.app.auth.PinManager
import com.overdrive.app.byd.dilink5.NativeVehicleAction
import com.overdrive.app.byd.dilink5.NativeVehicleProfileAvailability
import com.overdrive.app.byd.routing.VehicleCommandRouter
import com.overdrive.app.camera.dilink5.DiLink5Platform
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.rn.core.inOrder
import java.util.concurrent.ExecutorService

/**
 * What the React Native Security pane's dialogs do (a copy of SettingsSecurityFragment's work, kept apart from
 * it): the PIN, auto-lock, the BYD country code tool and the native vehicle profile. No UI: the pane asks in
 * its own dialogs. Every call blocks, so run it on [executor].
 */
object SecurityActions {
    /**
     * PBKDF2 is ~150ms on the BYD CPU and UnifiedConfigManager.updateSection is a full JSON read/rewrite; one
     * worker also keeps the pane's reads after its writes.
     */
    val executor: ExecutorService = inOrder("SettingsPinIO", Thread.NORM_PRIORITY - 1)

    const val MIN_PIN = PinManager.MIN_PIN_LEN
    const val MAX_PIN = PinManager.MAX_PIN_LEN

    /** "ok" or "persist" (could not be saved). */
    fun setPin(pin: String): String =
        if (runCatching { PinManager.setPin(pin) }.getOrNull() == PinManager.SetResult.OK) "ok" else "persist"

    /** "ok", "wrong", "locked" or "not_enabled". */
    fun verifyPin(pin: String): String = verifyText(runCatching { PinManager.verify(pin) }.getOrNull())

    /** Verifies, then turns the lock off: the [verifyPin] answers, or "persist" when turning it off failed. */
    fun disablePin(pin: String): String {
        val verify = runCatching { PinManager.verify(pin) }.getOrNull()
        if (verify != PinManager.VerifyResult.OK) return verifyText(verify)
        return if (runCatching { PinManager.disable() }.getOrDefault(false)) "ok" else "persist"
    }

    private fun verifyText(result: PinManager.VerifyResult?): String = when (result) {
        PinManager.VerifyResult.OK -> "ok"
        PinManager.VerifyResult.WRONG -> "wrong"
        PinManager.VerifyResult.LOCKED_OUT -> "locked"
        PinManager.VerifyResult.NOT_ENABLED -> "not_enabled"
        null -> "wrong"
    }

    fun autoLockMs(): Long = runCatching { PinManager.getAutoLockMs() }.getOrDefault(PinManager.DEFAULT_AUTOLOCK_MS)

    /** Saves it; the pane shows the choice at once, as the classic one does. */
    fun setAutoLock(ms: Long) {
        runCatching { PinManager.setAutoLockMs(ms) }
    }

    /** Opens BYD's country code tool; false when the head unit has none. */
    fun openCountryCodeTool(ctx: Context): Boolean = try {
        ctx.startActivity(
            Intent().setComponent(
                ComponentName("com.byd.countrycodetool", "com.byd.countrycodetool.MainActivity"),
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
        true
    } catch (e: Exception) {
        android.util.Log.d("SettingsSecurity", "BYD screen unavailable: country code tool", e)
        false
    }

    fun isNativeVehicleProfileAvailable(): Boolean = try {
        DiLink5Platform.refreshActiveMode()
        NativeVehicleProfileAvailability.visible(DiLink5Platform.isSelected())
    } catch (_: Throwable) {
        false
    }

    fun nativeVehicleProfileEnabled(): Boolean =
        runCatching { UnifiedConfigManager.isNativeVehicleManualProfileEnabled() }.getOrDefault(false)

    /** False when it could not be saved (or turned on where the profile is unavailable). */
    fun setNativeVehicleProfile(enabled: Boolean): Boolean =
        (!enabled || isNativeVehicleProfileAvailable()) &&
            runCatching { UnifiedConfigManager.setNativeVehicleManualProfileEnabled(enabled) }.getOrDefault(false)

    /** The actions it offers, in display order (settings.native_vehicle_<id>). */
    fun nativeVehicleActions(): List<String> = NATIVE_ACTIONS.map { it.name.lowercase() }

    /** Sends one action; "completed", "accepted", "rejected" or "unknown" (settings.native_vehicle_result_…), or null when the profile is unavailable or the id unknown. */
    fun runNativeVehicleAction(id: String): String? {
        if (!isNativeVehicleProfileAvailable()) return null
        val action = NATIVE_ACTIONS.firstOrNull { it.name.lowercase() == id } ?: return null
        val result = VehicleCommandRouter.getInstance().executeManualNative(action)
        return when (result.outcome) {
            VehicleCommandRouter.Outcome.SUCCESS -> "completed"
            VehicleCommandRouter.Outcome.ACCEPTED_UNVERIFIED -> "accepted"
            VehicleCommandRouter.Outcome.REJECTED,
            VehicleCommandRouter.Outcome.BLOCKED_DRIVING -> "rejected"
            else -> "unknown"
        }
    }

    private val NATIVE_ACTIONS = listOf(
        NativeVehicleAction.TAILGATE_OPEN,
        NativeVehicleAction.TAILGATE_CLOSE,
        NativeVehicleAction.AC_ON,
        NativeVehicleAction.AC_OFF,
        NativeVehicleAction.SUNROOF_OPEN,
        NativeVehicleAction.SUNROOF_CLOSE,
        NativeVehicleAction.SUNROOF_TILT,
        NativeVehicleAction.SUNROOF_STOP,
        NativeVehicleAction.SUNROOF_UPDIP,
        NativeVehicleAction.SUNROOF_COMFORT,
        NativeVehicleAction.SUNSHADE_OPEN,
        NativeVehicleAction.SUNSHADE_CLOSE,
        NativeVehicleAction.HAZARDS_ON,
        NativeVehicleAction.HAZARDS_OFF,
    )
}
