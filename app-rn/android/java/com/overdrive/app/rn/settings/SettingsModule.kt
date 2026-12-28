package com.overdrive.app.rn.settings

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.overdrive.app.auth.PinManager
import com.overdrive.app.byd.dilink5.NativeVehicleWriteClient
import com.overdrive.app.config.ConfigManager
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.logging.LogLevel
import com.overdrive.app.logging.LogManager
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.core.showAppToast
import com.overdrive.app.ui.util.RecordingScanner
import com.overdrive.app.ui.util.RecordingsApiClient

/** OverDriveSettings: what the classic Settings panes do in the app itself (Security, Privacy & data). */
internal class SettingsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveSettings"

    private fun host(): ReactNativeActivity? =
        (reactApplicationContext.currentActivity as? ReactNativeActivity)?.takeUnless { it.isFinishing || it.isDestroyed }

    /**
     * SettingsPrivacyFragment.populateStorage: clip count and total size, worded; null while the recordings
     * index is down, so "0 clips" is never shown for clips that are on disk.
     */
    @ReactMethod
    fun privacyStorage(promise: Promise) {
        SCAN.execute {
            val result = runCatching {
                if (RecordingsApiClient.fetchStats()?.indexUnavailable == true) null
                else RecordingScanner.scanRecordings(reactApplicationContext).let { all ->
                    all.size to all.sumOf { it.sizeBytes }
                }
            }.getOrNull()
            if (result == null) return@execute promise.resolve(null)
            val (count, bytes) = result
            promise.resolve(Arguments.createMap().apply {
                putInt("clips", count)
                putDouble("bytes", bytes.toDouble())
            })
        }
    }

    /** The log level picker's value: DEBUG, INFO, WARN or ERROR. */
    @ReactMethod
    fun logLevel(promise: Promise) {
        promise.resolve(ConfigManager.getInstance(reactApplicationContext).getLoggingConfig().minLevel.name)
    }

    /** SettingsPrivacyFragment.setupLogLevel's listener: the app's level now, the daemons' through the config. */
    @ReactMethod
    fun setLogLevel(name: String) {
        val chosen = runCatching { LogLevel.valueOf(name) }.getOrNull() ?: return
        val cfg = ConfigManager.getInstance(reactApplicationContext)
        val existing = cfg.getLoggingConfig()
        if (existing.minLevel == chosen) return
        // Logged before the write, at WARN, so the old gate records the change.
        LogManager.getInstance().warn(TAG, "Log level changed: ${existing.minLevel} → $chosen")
        cfg.updateLoggingConfig(existing.copy(minLevel = chosen))
        LOG_LEVEL_WRITER.execute { UnifiedConfigManager.setLogLevel(chosen.name) }
    }

    @ReactMethod
    fun screenshotPrivacy(promise: Promise) {
        promise.resolve(runCatching { UnifiedConfigManager.isScreenshotPrivacyModeEnabled() }.getOrDefault(false))
    }

    /**
     * SettingsPrivacyFragment.setupScreenshotPrivacyMode: resolves the state the switch should show. The write
     * goes to the daemon over its local socket, so it runs off the UI thread (there it never reaches the daemon).
     */
    @ReactMethod
    fun setScreenshotPrivacy(enabled: Boolean, promise: Promise) {
        LOG_LEVEL_WRITER.execute {
            val saved = runCatching { UnifiedConfigManager.setScreenshotPrivacyModeEnabled(enabled) }.getOrDefault(false)
            UiThreadUtil.runOnUiThread {
                if (saved) {
                    host()?.screenshotPrivacyController?.setEnabled(enabled)
                    LogManager.getInstance().info(TAG, "Screenshot privacy mode ${if (enabled) "enabled" else "disabled"}")
                    promise.resolve(enabled)
                } else {
                    reactApplicationContext.showAppToast(AppText("settings.screenshot_privacy_save_failed"), "error")
                    promise.resolve(!enabled)
                }
            }
        }
    }

    /** SettingsSecurityFragment.renderState + renderNativeVehicleProfile, read off the looper. */
    @ReactMethod
    fun security(promise: Promise) {
        SecurityActions.executor.execute {
            val enabled = runCatching { PinManager.isEnabled() }.getOrDefault(false)
            val native = SecurityActions.isNativeVehicleProfileAvailable()
            val nativeOn = native && SecurityActions.nativeVehicleProfileEnabled()
            // The fragment's onStart: bind early so a later action has the service ready.
            if (native) NativeVehicleWriteClient.requestBinder(host() ?: reactApplicationContext)
            promise.resolve(Arguments.createMap().apply {
                putBoolean("pinEnabled", enabled)
                putDouble("autoLockMs", SecurityActions.autoLockMs().toDouble())
                putBoolean("nativeAvailable", native)
                putBoolean("nativeEnabled", nativeOn)
                putString("recoveryCommand", PinManager.recoveryCommand())
                putInt("pinMin", SecurityActions.MIN_PIN)
                putInt("pinMax", SecurityActions.MAX_PIN)
            })
        }
    }

    // The Security pane's dialogs are its own (components/dialog); these do their work, one at a time on
    // SecurityActions.executor, and resolve what the dialog shows next.

    /** Whether the lock is on now: the toggle row picks its dialog from this fresh read. */
    @ReactMethod
    fun pinEnabled(promise: Promise) = io(promise) { runCatching { PinManager.isEnabled() }.getOrDefault(false) }

    /** "ok" or "persist". */
    @ReactMethod
    fun setPin(pin: String, promise: Promise) = io(promise) { SecurityActions.setPin(pin) }

    /** "ok", "wrong", "locked" or "not_enabled". */
    @ReactMethod
    fun verifyPin(pin: String, promise: Promise) = io(promise) { SecurityActions.verifyPin(pin) }

    /** As verifyPin, or "persist" when turning the lock off failed. */
    @ReactMethod
    fun disablePin(pin: String, promise: Promise) = io(promise) { SecurityActions.disablePin(pin) }

    @ReactMethod
    fun setAutoLock(ms: Double, promise: Promise) = io(promise) {
        SecurityActions.setAutoLock(ms.toLong())
        null
    }

    /** False when the head unit has no country code tool. */
    @ReactMethod
    fun openCountryCodeTool(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            promise.resolve(SecurityActions.openCountryCodeTool(host() ?: reactApplicationContext))
        }
    }

    /** {available, enabled}, read fresh when the row is tapped. */
    @ReactMethod
    fun nativeProfile(promise: Promise) = io(promise) {
        val available = SecurityActions.isNativeVehicleProfileAvailable()
        Arguments.createMap().apply {
            putBoolean("available", available)
            putBoolean("enabled", available && SecurityActions.nativeVehicleProfileEnabled())
        }
    }

    /** False when it could not be saved. */
    @ReactMethod
    fun setNativeProfile(enabled: Boolean, promise: Promise) =
        io(promise) { SecurityActions.setNativeVehicleProfile(enabled) }

    /** Their ids, or null when the profile is unavailable. */
    @ReactMethod
    fun nativeActions(promise: Promise) = io(promise) {
        if (!SecurityActions.isNativeVehicleProfileAvailable()) return@io null
        Arguments.fromList(SecurityActions.nativeVehicleActions())
    }

    /** Sends one action; resolves how it went, or null when it was not sent. */
    @ReactMethod
    fun runNativeAction(id: String, promise: Promise) =
        io(promise) { SecurityActions.runNativeVehicleAction(id) }

    private fun io(promise: Promise, work: () -> Any?) {
        SecurityActions.executor.execute {
            promise.resolve(runCatching(work).getOrNull())
        }
    }

    companion object {
        private const val TAG = "SettingsPrivacy"
        private val SCAN = inOrder("PrivacyStorageScan", Thread.MIN_PRIORITY)
        // Config writes (log level, screenshot privacy), in order.
        private val LOG_LEVEL_WRITER = inOrder("PrivacyConfigWrite")
    }
}
