package com.overdrive.app.rn.daemons

import android.os.Handler
import android.os.Looper
import androidx.lifecycle.LiveData
import androidx.lifecycle.Observer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.R
import com.overdrive.app.mqtt.ProxyHelper
import com.overdrive.app.rn.ReactNativeActivity
import com.overdrive.app.rn.core.onMain
import com.overdrive.app.ui.daemon.DaemonCallback
import com.overdrive.app.ui.model.DaemonStatus
import com.overdrive.app.ui.model.DaemonType
import com.overdrive.app.ui.viewmodel.DaemonsViewModel
import com.overdrive.app.util.AppLocaleContext

/** OverDriveTunnels: the work of DaemonsFragment's Zrok and Tailscale dialogs, on the app's own controllers. */
internal class TunnelAccountsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveTunnels"

    private fun withViewModel(promise: Promise, block: (DaemonsViewModel) -> Unit) = onMain {
        val activity = (reactApplicationContext.currentActivity as? ReactNativeActivity)
            ?.takeUnless { it.isFinishing || it.isDestroyed }
        if (activity == null) promise.reject("tunnels", "The app is not open") else block(activity.daemonsViewModel)
    }

    // ---- Zrok ----

    /** The saved enable token, or "". */
    @ReactMethod
    fun zrokToken(promise: Promise) = withViewModel(promise) { vm ->
        vm.zrokController.getEnableToken { promise.resolve(it.orEmpty()) }
    }

    @ReactMethod
    fun saveZrokToken(token: String, promise: Promise) = withViewModel(promise) { vm ->
        vm.zrokController.saveEnableToken(token) { saved ->
            if (saved) main { vm.refreshDaemonStatus(DaemonType.ZROK_TUNNEL) }
            promise.resolve(saved)
        }
    }

    @ReactMethod
    fun deleteZrokToken(promise: Promise) = withViewModel(promise) { vm -> deleteToken(vm) { promise.resolve(it) } }

    /** Stops the tunnel, then removes its environment and token. {tokenDeleted, error}: error when the first part failed. */
    @ReactMethod
    fun resetZrok(promise: Promise) = withViewModel(promise) { vm ->
        vm.stopDaemon(DaemonType.ZROK_TUNNEL)
        vm.zrokController.disableEnvironment(whenDone { error ->
            deleteToken(vm, always = true) { deleted ->
                promise.resolve(Arguments.createMap().apply {
                    putBoolean("tokenDeleted", deleted)
                    putString("error", error)
                })
            }
        })
    }

    private fun deleteToken(vm: DaemonsViewModel, always: Boolean = false, done: (Boolean) -> Unit) {
        vm.zrokController.deleteEnableToken { deleted ->
            if (deleted || always) main {
                vm.updateZrokNeedsConfig(
                    AppLocaleContext.of(reactApplicationContext).getString(R.string.zrok_no_token_configured),
                )
            }
            done(deleted)
        }
    }

    // ---- Tailscale ----

    /** {proxy, https, adb} as saved. */
    @ReactMethod
    fun tailscale(promise: Promise) = withViewModel(promise) { vm ->
        val c = vm.tailscaleController
        c.isProxyEnabled { proxy ->
            c.isHttpsEnabled { https ->
                c.isAdbEnabled { adb ->
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("proxy", proxy)
                        putBoolean("https", https)
                        putBoolean("adb", adb)
                    })
                }
            }
        }
    }

    /** "100.x.y.z:5555", or null unless remote ADB is on, running and signed in. */
    @ReactMethod
    fun tailscaleAdbEndpoint(promise: Promise) = withViewModel(promise) { vm ->
        vm.tailscaleController.getAdbEndpoint { promise.resolve(it) }
    }

    /** The address to sign in at, or null. */
    @ReactMethod
    fun tailscaleLogin(promise: Promise) = withViewModel(promise) { vm ->
        vm.tailscaleController.generateLoginUrl { promise.resolve(it) }
    }

    /** Resolves true once the tunnel next reports its address (signed in), false when [stopWaiting] ends the wait. */
    @ReactMethod
    fun tailscaleSignedIn(promise: Promise) = withViewModel(promise) { vm ->
        endWait()
        val url = vm.tailscaleController.tunnelUrl
        var registering = true
        val observer = object : Observer<String?> {
            override fun onChanged(value: String?) {
                // observeForever hands over the current address first.
                if (registering || value.isNullOrEmpty()) return
                url.removeObserver(this)
                waiting = null
                promise.resolve(true)
            }
        }
        url.observeForever(observer)
        registering = false
        waiting = Wait(url, observer, promise)
    }

    @ReactMethod
    fun stopWaiting() = onMain { endWait() }

    @ReactMethod
    fun saveTailscaleHttps(enabled: Boolean, promise: Promise) = withViewModel(promise) { vm ->
        vm.tailscaleController.saveHttpsSettings(enabled) { saved ->
            if (saved) vm.tailscaleController.refreshTunnelUrl()
            promise.resolve(saved)
        }
    }

    @ReactMethod
    fun saveTailscaleAdb(enabled: Boolean, promise: Promise) = withViewModel(promise) { vm ->
        vm.tailscaleController.saveAdbSettings(enabled) { promise.resolve(it) }
    }

    /** A tunnel that is not stopped restarts with the change. Resolves null when nothing had to change. */
    @ReactMethod
    fun saveTailscaleProxy(enabled: Boolean, promise: Promise) = withViewModel(promise) { vm ->
        vm.tailscaleController.saveProxySettings(enabled) { saved ->
            if (saved == true) main {
                ProxyHelper.invalidateCache()
                if (vm.getState(DaemonType.TAILSCALE_TUNNEL)?.status != DaemonStatus.STOPPED) {
                    vm.stopDaemon(DaemonType.TAILSCALE_TUNNEL)
                    MAIN.postDelayed({ vm.startDaemon(DaemonType.TAILSCALE_TUNNEL) }, 2000)
                }
            }
            promise.resolve(saved)
        }
    }

    /** Stops the tunnel and removes its environment. Resolves what went wrong, or null. */
    @ReactMethod
    fun resetTailscale(promise: Promise) = withViewModel(promise) { vm ->
        vm.stopDaemon(DaemonType.TAILSCALE_TUNNEL)
        vm.tailscaleController.disableEnvironment(whenDone { promise.resolve(it) })
    }

    /** Runs [done] once: when the environment is gone (null), or with the error. */
    private fun whenDone(done: (String?) -> Unit) = object : DaemonCallback {
        private var over = false

        override fun onStatusChanged(status: DaemonStatus, message: String) {
            if (status == DaemonStatus.STOPPED) finish(null)
        }

        override fun onError(error: String) = finish(error)

        @Synchronized
        private fun finish(error: String?) {
            if (over) return
            over = true
            done(error)
        }
    }

    private class Wait(val url: LiveData<String?>, val observer: Observer<String?>, val promise: Promise)

    companion object {
        private val MAIN = Handler(Looper.getMainLooper())

        /** The one sign-in being waited for (main thread only). */
        private var waiting: Wait? = null

        private fun main(block: () -> Unit) {
            MAIN.post(block)
        }

        private fun endWait() {
            waiting?.let {
                it.url.removeObserver(it.observer)
                it.promise.resolve(false)
            }
            waiting = null
        }
    }
}
