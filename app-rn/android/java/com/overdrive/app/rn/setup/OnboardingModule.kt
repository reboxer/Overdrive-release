package com.overdrive.app.rn.setup

import android.graphics.Rect
import android.view.View
import android.widget.ScrollView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.UIManagerHelper
import com.overdrive.app.camera.CameraConfigResolver
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.onboarding.OnboardingConfigPolicy
import com.overdrive.app.onboarding.OnboardingState
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.answer
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.setup.VehicleSetupJournal

/** OverDriveOnboarding: what the guide remembers (the classic guide's own flags) and where a control is on screen. */
internal class OnboardingModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val state = OnboardingState.get(context)

    override fun getName() = "OverDriveOnboarding"

    /** The flags, once a running camera service and a restored configuration have been counted as done. */
    @ReactMethod
    fun status(promise: Promise) = WORKER.answer(promise, "status") {
        val vehicle = UnifiedConfigManager.getVehicle()
        // A half-applied vehicle setup already wrote the model; its step stays open.
        if (OnboardingConfigPolicy.hasConfiguredVehicle(vehicle.optString("modelId", ""), vehicle.optString("modelSource", "")) &&
            !VehicleSetupJournal.isPending(reactApplicationContext)
        ) state.vehicleStepDone = true
        val camera = CameraConfigResolver.getCameraSection()
        if (OnboardingConfigPolicy.hasConfiguredCamera(
                camera.optInt("probedCameraId", -1),
                camera.optBoolean("manualOverride", false),
                camera.optBoolean("probedAndValidated", false),
            )
        ) state.cameraStep = OnboardingState.CameraStep.SAVED_OK
        Arguments.createMap().apply {
            putBoolean("complete", state.onboardingComplete)
            putBoolean("authorized", state.daemonAuthorized)
            putBoolean("modeChosen", state.modeChosen)
            putBoolean("vehicleDone", state.vehicleStepDone)
            putBoolean("cameraDone", state.cameraStep == OnboardingState.CameraStep.SAVED_OK)
            putBoolean("windshieldDone", state.windshieldStepDone)
            putBoolean("dashboardDone", state.dashboardTourDone)
        }
    }

    /** Whether the camera service runs; that also means Android's debugging popup was accepted. */
    @ReactMethod
    fun serviceRunning(promise: Promise) {
        val manager = (reactApplicationContext.currentActivity as? ReactNativeActivity)?.daemonsViewModel?.daemonStartupManager
            ?: return promise.resolve(false)
        manager.adbLauncher.isDaemonRunning { running ->
            if (running) state.daemonAuthorized = true
            promise.resolve(running)
        }
    }

    /** Whether that popup has been accepted; ReactNativeActivity notes it. */
    @ReactMethod
    fun authorized(promise: Promise) = promise.resolve(state.daemonAuthorized)

    /** pendingMode: a choice the car hasn't stored yet, sent again on later starts; null once it has. */
    @ReactMethod
    fun save(flags: ReadableMap) {
        if (flags.hasKey("complete")) state.onboardingComplete = flags.getBoolean("complete")
        if (flags.hasKey("modeChosen")) state.modeChosen = flags.getBoolean("modeChosen")
        // IN_PROGRESS, SAVED_OK or DEFERRED (asked again as long as the guide isn't complete).
        if (flags.hasKey("cameraStep")) state.cameraStep = OnboardingState.CameraStep.fromName(flags.getString("cameraStep"))
        if (flags.hasKey("windshieldDone")) state.windshieldStepDone = flags.getBoolean("windshieldDone")
        if (flags.hasKey("dashboardDone")) state.dashboardTourDone = flags.getBoolean("dashboardDone")
        if (flags.hasKey("pendingMode")) state.pendingOperatingMode = flags.getString("pendingMode")
    }

    @ReactMethod
    fun reset() = state.reset()

    /** Scrolls the view on screen, then resolves its place in the app's area in dp; null while it isn't shown. */
    @ReactMethod
    fun locate(tag: Int, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val view = runCatching {
                UIManagerHelper.getUIManagerForReactTag(reactApplicationContext, tag)?.resolveView(tag)
            }.getOrNull()
            if (view == null || !view.isShown || view.width == 0) return@runOnUiThread promise.resolve(null)
            view.requestRectangleOnScreen(Rect(0, 0, view.width, view.height), true)
            view.post { promise.resolve(placeOf(view)) }
        }
    }

    private fun placeOf(view: View) = Arguments.createMap().apply {
        // The system bars are not part of what React Native draws in.
        val area = IntArray(2)
        view.rootView.findViewById<View>(android.R.id.content)?.getLocationInWindow(area)
        fun put(key: String, px: Int) = putDouble(key, PixelUtil.toDIPFromPixel(px.toFloat()).toDouble())
        val seen = shownPart(view)
        put("x", seen.left - area[0])
        put("y", seen.top - area[1])
        put("width", seen.width())
        put("height", seen.height())
    }

    /** In the window: only what the scrolling page or dialog around it shows (React Native's views don't clip). */
    private fun shownPart(view: View): Rect {
        fun bounds(v: View) = IntArray(2).also(v::getLocationInWindow).let { Rect(it[0], it[1], it[0] + v.width, it[1] + v.height) }
        val seen = bounds(view)
        generateSequence(view.parent) { it.parent }.filterIsInstance<ScrollView>().forEach { seen.intersect(bounds(it)) }
        return seen
    }

    private companion object {
        val WORKER = inOrder("RnOnboarding")
    }
}
