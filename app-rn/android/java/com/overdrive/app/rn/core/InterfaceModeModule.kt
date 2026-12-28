package com.overdrive.app.rn.core

import android.app.Application
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.ReactNativeUi
import org.json.JSONObject

/** OverDriveInterface: where this copy of the app is shown, and the way back to the classic interface. */
internal class InterfaceModeModule(context: ReactApplicationContext, private val remote: Boolean) :
    ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveInterface"

    /** remote: this copy of the app is on Remote Dev View's display. */
    override fun getConstants(): Map<String, Any> = mapOf("remote" to remote)

    /**
     * Starts app-rn again when the app's language now reads the other way. It asks once it is on the screen: a reload
     * while a screen is still starting (the one recreated in the new language) aborts the app.
     */
    @ReactMethod
    fun followReadingDirection() {
        val app = reactApplicationContext.applicationContext as? Application ?: return
        if (remote || !ReactNativeUi.followReadingDirection(app)) return
        LinksModule.pending.compareAndSet(null, LinksModule.LAST_PAGE)
        ReactNativeUi.host(app).reload("reading direction")
    }

    /** Turns appearance.reactNative off and reopens the classic interface; rejects when the save fails. */
    @ReactMethod
    fun useClassic(promise: Promise) {
        background.execute {
            val saved = runCatching {
                UnifiedConfigManager.setAppearance(JSONObject().put("reactNative", false))
            }.getOrDefault(false)
            if (!saved) {
                promise.reject("save_failed", "Could not save the interface setting")
                return@execute
            }
            promise.resolve(null)
            val activity = reactApplicationContext.currentActivity as? ReactNativeActivity ?: return@execute
            activity.runOnUiThread { activity.openClassic() }
        }
    }
}
