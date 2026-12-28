package com.overdrive.app.rn.car

import android.content.Intent
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.overdrive.app.navmap.RoadSenseMapActivity
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.roadsense.config.RoadSenseConfig
import com.overdrive.app.roadsense.overlay.BlindSpotControl
import com.overdrive.app.roadsense.overlay.RoadSenseOverlayService

/** OverDriveRoadSense: what the RoadSense page needs from the app itself; its settings go to the daemon. */
internal class RoadSenseModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveRoadSense"

    /** Shows or hides the floating overlay to match the settings just saved. */
    @ReactMethod
    fun syncOverlay() {
        val app = reactApplicationContext.applicationContext
        IO.execute {
            runCatching {
                val show = RoadSenseConfig.snapshot(forceReload = true).overlayShouldShow()
                UiThreadUtil.runOnUiThread { runCatching { RoadSenseOverlayService.syncWithConfig(app, show) } }
            }
        }
    }

    /** Arms or disarms the blind-spot view to match the settings just saved. */
    @ReactMethod
    fun syncBlindSpot() {
        runCatching { BlindSpotControl.sync(reactApplicationContext.applicationContext) }
    }

    /** The full-screen map is its own native screen. */
    @ReactMethod
    fun openMap() {
        UiThreadUtil.runOnUiThread {
            val activity = reactApplicationContext.currentActivity ?: return@runOnUiThread
            runCatching { activity.startActivity(Intent(activity, RoadSenseMapActivity::class.java)) }
        }
    }

    companion object {
        private val IO = inOrder("RoadSenseSettings")
    }
}
