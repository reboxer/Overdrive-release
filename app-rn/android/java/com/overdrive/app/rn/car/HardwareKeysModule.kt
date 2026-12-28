package com.overdrive.app.rn.car

import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.ui.fragment.WebViewFragment

/** OverDriveHardwareKeys: hands Key Mapping the next hardware key while it captures one. */
internal class HardwareKeysModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context), LifecycleEventListener {
    private val listener: (Int) -> Unit = { reactApplicationContext.emitDeviceEvent("OverDriveHardwareKey", it) }

    init {
        context.addLifecycleEventListener(this)
    }

    override fun getName() = "OverDriveHardwareKeys"

    /** While on, the accessibility service takes every hardware key and sends it here only. */
    @ReactMethod
    fun setCapture(on: Boolean) {
        if (on) {
            WebViewFragment.capturedKeyListener = listener
            WebViewFragment.setCaptureArmed(true)
        } else {
            stop()
        }
    }

    /** Leaves a capture of the classic page alone. */
    private fun stop() {
        if (WebViewFragment.capturedKeyListener !== listener) return
        WebViewFragment.setCaptureArmed(false)
        WebViewFragment.capturedKeyListener = null
    }

    override fun onHostResume() = Unit

    // A key must not stay captured behind another app.
    override fun onHostPause() = stop()

    override fun onHostDestroy() = stop()

    override fun invalidate() {
        stop()
        reactApplicationContext.removeLifecycleEventListener(this)
        super.invalidate()
    }
}
