package com.overdrive.app.rn.core

import android.view.HapticFeedbackConstants
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.auth.PinManager
import com.overdrive.app.auth.PinSession
import com.overdrive.app.rn.ReactNativeActivity

/** OverDrivePinLock: whether the app is locked, and the check that unlocks it. ReactNativeActivity decides when. */
internal class PinLockModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val activity get() = context.currentActivity as? ReactNativeActivity

    override fun getName() = "OverDrivePinLock"

    override fun getConstants(): Map<String, Any> = mapOf(
        "minLength" to PinManager.MIN_PIN_LEN,
        "maxLength" to PinManager.MAX_PIN_LEN,
        "recoveryCommand" to PinManager.recoveryCommand(),
    )

    @ReactMethod
    fun state(promise: Promise) {
        // Without its activity nothing is on screen; the next one says again.
        UiThreadUtil.runOnUiThread { promise.resolve(PinLockModule.describe(activity?.pinGate?.locked ?: true)) }
    }

    /** The lock is on screen: the native cover over the page can go. */
    @ReactMethod
    fun shown() {
        UiThreadUtil.runOnUiThread { activity?.pinGate?.onShown() }
    }

    /** The short vibration of a keypad key, where the screen has one. */
    @ReactMethod
    fun keyPressed() {
        UiThreadUtil.runOnUiThread {
            activity?.window?.decorView?.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
        }
    }

    /** ok | wrong | locked. The hash is slow on purpose, and wrong tries are written to the config. */
    @ReactMethod
    fun verify(pin: String, promise: Promise) = CHECKER.execute {
        val result = when (runCatching { PinManager.verify(pin) }.getOrDefault(PinManager.VerifyResult.WRONG)) {
            // NOT_ENABLED: the PIN was removed meanwhile.
            PinManager.VerifyResult.OK, PinManager.VerifyResult.NOT_ENABLED -> "ok"
            PinManager.VerifyResult.LOCKED_OUT -> "locked"
            else -> "wrong"
        }
        val waitMs = if (result == "locked") PinManager.getLockoutInfo().remainingMs else 0L
        UiThreadUtil.runOnUiThread {
            if (result == "ok") {
                PinSession.markUnlocked()
                activity?.pinGate?.set(false)
            }
            promise.resolve(Arguments.createMap().apply {
                putString("result", result)
                putDouble("waitMs", waitMs.toDouble())
            })
        }
    }

    /** To the car's home screen; the app stays locked. */
    @ReactMethod
    fun leave() {
        UiThreadUtil.runOnUiThread { activity?.moveTaskToBack(true) }
    }

    companion object {
        /** Sent on every return to the app, with [describe]. */
        const val EVENT = "OverDrivePinLock"
        /** A digit or "back" from a keyboard or the steering wheel, while locked. */
        const val KEY_EVENT = "OverDrivePinKey"

        fun describe(locked: Boolean): WritableMap = Arguments.createMap().apply {
            putBoolean("locked", locked)
            putDouble("waitMs", if (locked) PinManager.getLockoutInfo().remainingMs.toDouble() else 0.0)
        }

        private val CHECKER = inOrder("RnPinCheck")
    }
}
