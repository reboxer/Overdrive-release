package com.overdrive.app.rn

import android.app.Application
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Display
import androidx.activity.viewModels
import androidx.lifecycle.AndroidViewModel
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.ReactHost
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.overdrive.app.remote.RemoteDevVirtualDisplay

/**
 * The React Native interface on Remote Dev View's private display, as RemoteMainActivity is for the classic one:
 * a copy of the app with its own state, so the car's own screen stays where it is.
 */
class RemoteReactNativeActivity : ReactNativeActivity() {
    private val instance: Instance by viewModels()

    override val remote get() = true

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        RemoteDelegate(this, mainComponentName, fabricEnabled) { instance.host }

    // Android can keep this paused for as long as the car's own screen is in use, and a paused React Native draws
    // nothing: it runs while it is visible.
    override fun onStart() {
        super.onStart()
        if (!isFinishing) (reactActivityDelegate as RemoteDelegate).run()
    }

    override fun onStop() {
        (reactActivityDelegate as RemoteDelegate).rest()
        super.onStop()
    }

    /** Only ever on the private display, not on the car's own screen. */
    override fun leftWrongDisplay(): Boolean {
        val did = runCatching { display?.displayId }.getOrNull()
        if (did != null && did != Display.DEFAULT_DISPLAY) return false
        Log.w("RemoteReactNative", "refusing display $did")
        finish()
        return true
    }

    override fun openClassic() {
        RemoteDevVirtualDisplay.reopen()
        finish()
    }

    /** Nothing is behind the app on its display. */
    override fun invokeDefaultOnBackPressed() = Unit

    private class RemoteDelegate(
        activity: ReactActivity, component: String, fabric: Boolean, private val instance: () -> ReactHost,
    ) : DefaultReactActivityDelegate(activity, component, fabric) {
        private var running = false

        override fun getReactHost(): ReactHost = instance()
        override fun onResume() = Unit
        override fun onPause() = Unit

        fun run() {
            running = true
            super.onResume()
        }

        fun rest() {
            if (running) super.onPause()
            running = false
        }
    }

    /** Lives through a recreate (a new language), and ends with the session. */
    class Instance(app: Application) : AndroidViewModel(app) {
        val host = ReactNativeUi.remoteHost(app)

        // This comes before the activity's own onDestroy, which still uses it.
        override fun onCleared() {
            Handler(Looper.getMainLooper()).post { host.invalidate() }
        }
    }
}
