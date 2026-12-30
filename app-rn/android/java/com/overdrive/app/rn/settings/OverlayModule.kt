package com.overdrive.app.rn.settings

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.overdrive.app.R
import com.overdrive.app.communication.RemoteCommunicationSettings
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.overlay.MessageOverlayService
import com.overdrive.app.overlay.OverlayPermissionChecker
import com.overdrive.app.overlay.StatusOverlayIconAppearance
import com.overdrive.app.overlay.StatusOverlayService
import com.overdrive.app.overlay.StatusOverlayUiWriter
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.core.showAppToast
import com.overdrive.app.roadsense.config.RoadSenseConfig
import com.overdrive.app.roadsense.overlay.RoadSenseOverlayService
import com.overdrive.app.services.CabinAudioCaptureService
import com.overdrive.app.services.RemoteVoiceService
import com.overdrive.app.util.AppLocaleContext

/**
 * OverDriveOverlay: Settings → Status overlay (SettingsOverlayFragment) and its Remote communication card
 * (RemoteCommunicationSettingsBinder). Writes keep the classic paths: StatusOverlayUiWriter for the overlay,
 * RemoteCommunicationSettings on a worker for the card.
 */
internal class OverlayModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveOverlay"

    private val app: Context get() = reactApplicationContext.applicationContext

    private fun text(): Context = AppLocaleContext.of(reactApplicationContext)

    private fun toast(key: String, kind: String) = reactApplicationContext.showAppToast(AppText(key), kind)

    /** The pane's values; roadSenseKnown false when the RoadSense config could not be read (row dimmed). */
    @ReactMethod
    fun state(promise: Promise) {
        IO.execute {
            val cfg = runCatching { UnifiedConfigManager.getStatusOverlay() }.getOrNull()
            val road = runCatching { RoadSenseConfig.snapshot(true) }.getOrNull()
            promise.resolve(Arguments.createMap().apply {
                putBoolean("camera", cfg?.optBoolean("cameraVisible", true) ?: true)
                putBoolean("replay", cfg?.optBoolean("replayVisible", true) ?: true)
                putBoolean("trip", cfg?.optBoolean("tripVisible", true) ?: true)
                putBoolean("wireless", cfg?.optBoolean("wirelessVisible", false) ?: false)
                putBoolean("roadSense", road?.overlayVisible ?: false)
                putBoolean("roadSenseMaster", road?.enabled ?: false)
                putInt("chipOpacity", (cfg?.optInt("chipOpacity", 100) ?: 100).coerceIn(20, 100))
                putInt(
                    "iconOpacity",
                    StatusOverlayIconAppearance.clampStoredOpacity(cfg?.optInt("iconOpacity", 100) ?: 100),
                )
                putInt(
                    "iconSizeDp",
                    StatusOverlayIconAppearance.clampStoredSizeDp(cfg?.optInt("iconSizeDp", 18) ?: 18),
                )
            })
        }
    }

    /** cameraVisible, replayVisible, tripVisible or wirelessVisible; resolves whether it was saved (the switch reverts if not). */
    @ReactMethod
    fun setFlag(key: String, value: Boolean, promise: Promise) {
        if (key !in FLAGS) return promise.resolve(false)
        StatusOverlayUiWriter.write(key, value) { ok ->
            if (ok) StatusOverlayService.startIfPermitted(app)
            promise.resolve(ok)
        }
    }

    /** SettingsOverlayFragment.persistRoadSense: only while RoadSense itself is on. */
    @ReactMethod
    fun setRoadSense(visible: Boolean, promise: Promise) {
        IO.execute {
            val master = runCatching { RoadSenseConfig.snapshot(false).enabled }.getOrDefault(false)
            if (!master) return@execute promise.resolve(false)
            StatusOverlayUiWriter.writeWith(
                "roadSense.overlayVisible",
                { ok ->
                    if (ok) RoadSenseOverlayService.syncWithConfig(app)
                    promise.resolve(ok)
                },
            ) { RoadSenseConfig.setOverlayVisible(visible) }
        }
    }

    /** chipOpacity, iconOpacity or iconSizeDp, clamped as the sliders do. */
    @ReactMethod
    fun setInt(key: String, value: Int, promise: Promise) {
        val v = when (key) {
            "chipOpacity" -> value.coerceIn(20, 100)
            "iconOpacity" -> StatusOverlayIconAppearance.clampStoredOpacity(value)
            "iconSizeDp" -> StatusOverlayIconAppearance.clampStoredSizeDp(value)
            else -> return promise.resolve(false)
        }
        StatusOverlayUiWriter.writeInt(key, v) { ok ->
            if (ok) StatusOverlayService.startIfPermitted(app)
            promise.resolve(ok)
        }
    }

    /** Shows a slider's value on the indicator while dragging; it is saved on release. */
    @ReactMethod
    fun preview(key: String, value: Int) {
        when (key) {
            "chipOpacity" -> StatusOverlayService.previewChipOpacity(value.coerceIn(20, 100))
            "iconOpacity" -> StatusOverlayService.previewIconOpacity(
                StatusOverlayIconAppearance.clampStoredOpacity(value),
            )
            "iconSizeDp" -> StatusOverlayService.previewIconSizeDp(
                StatusOverlayIconAppearance.clampStoredSizeDp(value),
            )
        }
    }

    /** One slider's preview, or every one for "all" (the fragment's onPause / onDestroyView). */
    @ReactMethod
    fun clearPreview(key: String) {
        when (key) {
            "chipOpacity" -> StatusOverlayService.clearChipOpacityPreview()
            "iconOpacity" -> StatusOverlayService.clearIconOpacityPreview()
            "iconSizeDp" -> StatusOverlayService.clearIconSizeDpPreview()
            "all" -> {
                StatusOverlayService.clearChipOpacityPreview()
                StatusOverlayService.clearIconAppearancePreview()
            }
        }
    }

    // ---- Remote communication (RemoteCommunicationSettingsBinder) ----

    @ReactMethod
    fun remote(promise: Promise) {
        IO.execute {
            val allowed = OverlayPermissionChecker.isGranted(app)
            val s = runCatching { RemoteCommunicationSettings.load() }.getOrNull()
            promise.resolve(Arguments.createMap().apply {
                putBoolean("overlayAllowed", allowed)
                if (s != null) {
                    putBoolean("voice", s.voiceEnabled)
                    putBoolean("listener", s.listenerEnabled)
                    putBoolean("messages", s.messagesEnabled)
                    putBoolean("emergency", s.emergencyDisabled)
                    putBoolean("outputOverride", s.outputLevelOverrideEnabled)
                    putInt("outputLevel", s.outputLevel)
                    putString("channel", s.audioChannel)
                }
            })
        }
    }

    /**
     * One of the card's controls: voice, listener, messages, emergency, outputOverride (bool), outputLevel
     * (number) or channel ("media" / "navigation"). Resolves whether it was saved; a failure shows the classic
     * toast and the pane re-reads.
     */
    @ReactMethod
    fun setRemote(field: String, value: com.facebook.react.bridge.Dynamic, promise: Promise) {
        val write: () -> Boolean
        var after: () -> Unit = {}
        when (field) {
            "voice" -> {
                val on = value.asBoolean()
                write = { RemoteCommunicationSettings.update(on, null, null, null) }
                if (!on) after = { RemoteVoiceService.stopNow(app) }
            }
            "listener" -> {
                val on = value.asBoolean()
                write = { RemoteCommunicationSettings.updateListenerEnabled(on) }
                if (!on) after = { CabinAudioCaptureService.stopNow(app) }
            }
            "messages" -> {
                val on = value.asBoolean()
                write = { RemoteCommunicationSettings.update(null, null, on, null) }
                if (!on) after = ::dismissMessagesNow
            }
            "emergency" -> {
                val on = value.asBoolean()
                write = { RemoteCommunicationSettings.update(null, null, null, on) }
                if (on) after = {
                    RemoteVoiceService.stopNow(app)
                    CabinAudioCaptureService.stopNow(app)
                    dismissMessagesNow()
                }
            }
            "outputOverride" -> {
                val on = value.asBoolean()
                write = { RemoteCommunicationSettings.update(null, null, on, null, null) }
            }
            "outputLevel" -> {
                val level = value.asInt()
                write = { RemoteCommunicationSettings.update(null, level, null, null) }
            }
            "channel" -> {
                val channel =
                    if (value.asString() == RemoteCommunicationSettings.AUDIO_CHANNEL_NAVIGATION) {
                        RemoteCommunicationSettings.AUDIO_CHANNEL_NAVIGATION
                    } else {
                        RemoteCommunicationSettings.AUDIO_CHANNEL_MEDIA
                    }
                write = { RemoteCommunicationSettings.updateAudioChannel(channel) }
            }
            else -> return promise.resolve(false)
        }
        IO.execute {
            val saved = runCatching(write).getOrDefault(false)
            UiThreadUtil.runOnUiThread {
                if (saved) after() else toast("settings.remote_save_failed", "error")
                promise.resolve(saved)
            }
        }
    }

    @ReactMethod
    fun testSpeaker() {
        UiThreadUtil.runOnUiThread {
            RemoteVoiceService.startSpeakerTest(app)
            toast("settings.remote_speaker_started", "success")
        }
    }

    @ReactMethod
    fun testMessage() {
        UiThreadUtil.runOnUiThread {
            if (!OverlayPermissionChecker.isGranted(app)) {
                // Android's, as its settings open over the app.
                Toast.makeText(app, text().getString(R.string.settings_remote_overlay_required), Toast.LENGTH_SHORT)
                    .show()
                openOverlayPermission()
                return@runOnUiThread
            }
            val intent = Intent(app, MessageOverlayService::class.java)
                .putExtra("kind", "toast")
                .putExtra("message", text().getString(R.string.settings_remote_test_message_body))
                .putExtra("severity", "info")
                .putExtra("position", "top")
                .putExtra("duration", "short")
            ContextCompat.startForegroundService(app, intent)
        }
    }

    @ReactMethod
    fun openOverlayPermission() {
        if (OverlayPermissionChecker.isGranted(app)) return
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${app.packageName}"),
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { app.startActivity(intent) }
    }

    private fun dismissMessagesNow() {
        app.sendBroadcast(Intent(MessageOverlayService.ACTION_DISMISS))
        app.stopService(Intent(app, MessageOverlayService::class.java))
    }

    companion object {
        private val FLAGS = setOf("cameraVisible", "replayVisible", "tripVisible", "wirelessVisible")

        // Config reads and the card's writes: UnifiedConfigManager may block on a daemon round trip.
        private val IO = inOrder("OverlaySettings")
    }
}
