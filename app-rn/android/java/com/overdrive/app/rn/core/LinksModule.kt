package com.overdrive.app.rn.core

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.overdrive.app.ui.NavigateTarget
import java.util.concurrent.atomic.AtomicReference

/** OverDriveLinks: the page a launch asks for (MainActivity's navigate_to). app-rn takes it once its pages are up. */
internal class LinksModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveLinks"

    /** { page, clipId? }, or null. Each link is given out once. */
    @ReactMethod
    fun take(promise: Promise) = promise.resolve(
        LinksModule.pending.getAndSet(null)?.let {
            Arguments.createMap().apply {
                putString("page", it.page)
                it.clipId?.let { id -> putString("clipId", id) }
            }
        }
    )

    companion object {
        /** Sent when a link arrives while the app is running. */
        const val EVENT = "OverDriveLink"

        /** Waits while the app is still loading or locked; a newer link replaces it. */
        val pending = AtomicReference<NavigateTarget?>()

        /** The page the app was left on, for when Android restores it. */
        val LAST_PAGE = NavigateTarget("last_page")
    }
}
