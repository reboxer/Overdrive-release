package com.overdrive.app.rn.core

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.util.DaemonHttpClient

/** OverDriveSession: the session the app's own daemon requests carry (DaemonHttpClient), for app-rn's requests. */
internal class SessionModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveSession"

    /** The session token, or null while the daemon has not written its secret yet. [renew] drops a refused one. */
    @ReactMethod
    fun token(renew: Boolean, promise: Promise) {
        WORKER.execute {
            if (renew) DaemonHttpClient.invalidate()
            promise.resolve(runCatching { DaemonHttpClient.sessionCookie()?.substringAfter('=') }.getOrNull())
        }
    }

    private companion object {
        val WORKER = inOrder("OverDriveSession")
    }
}
