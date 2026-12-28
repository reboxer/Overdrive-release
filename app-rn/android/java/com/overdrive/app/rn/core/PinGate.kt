package com.overdrive.app.rn.core

import android.graphics.Color
import android.util.Log
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.overdrive.app.auth.PinManager
import com.overdrive.app.auth.PinSession
import com.overdrive.app.rn.ReactNativeActivity

/**
 * PIN lock: this decides and covers the window, the app draws the lock itself (app-rn app/car/pinLock).
 * [minimized]: this start was the car's, not the user's.
 */
internal class PinGate(private val activity: ReactNativeActivity, private val minimized: () -> Boolean) {
    private val window: Window get() = activity.window

    /** Until the first check says otherwise, the app counts as locked. */
    var locked = true
        private set
    var resumed = false
    private var cover: View? = null

    fun check() {
        try {
            // Remote Dev View has its own gate (RemoteDevViewController.isAccessAllowed).
            val due = !activity.remote && PinManager.isEnabled() && (
                // shouldGate re-locks a timed-out session; a minimized boot launch isn't the user coming back.
                !minimized() && PinSession.shouldGate(PinManager.getAutoLockMs()) ||
                    !PinSession.isUnlocked())
            set(due)
            activity.tellApp(PinLockModule.EVENT, PinLockModule.describe(due))
        } catch (t: Throwable) {
            Log.w(TAG, "PIN gate check failed: ${t.message}")
        }
    }

    fun set(locked: Boolean) {
        this.locked = locked
        coverWindow(locked)
        if (!locked) {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            return
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        // Nothing is typed into the page behind the lock.
        activity.currentFocus?.clearFocus()
        WindowCompat.getInsetsController(window, window.decorView).hide(WindowInsetsCompat.Type.ime())
    }

    /** The app has drawn its lock over everything, so the cover can go. Not while away: the page may show first. */
    fun onShown() {
        if (resumed && locked) coverWindow(false)
    }

    fun coverIfNeeded() {
        try {
            if (PinManager.isEnabled()) coverWindow(true)
        } catch (t: Throwable) {
            Log.w(TAG, "PIN cover failed: ${t.message}")
        }
    }

    /** Hides the page, also from the recent apps' picture. */
    private fun coverWindow(cover: Boolean) {
        if (cover) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        showCover(cover)
    }

    /** Opaque, touch-swallowing view over the whole window while the PIN lock is due. */
    private fun showCover(show: Boolean) {
        val root = window.decorView as? ViewGroup ?: return
        val existing = this.cover
        if (!show) {
            if (existing != null) root.removeView(existing)
            this.cover = null
            return
        }
        if (existing != null) {
            existing.bringToFront()
            return
        }
        val value = TypedValue()
        val color = if (activity.theme.resolveAttribute(android.R.attr.colorBackground, value, true) &&
            value.type >= TypedValue.TYPE_FIRST_COLOR_INT &&
            value.type <= TypedValue.TYPE_LAST_COLOR_INT) value.data
        else Color.BLACK
        val cover = View(activity).apply {
            setBackgroundColor(color)
            isClickable = true
            isFocusable = true
        }
        root.addView(cover, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        this.cover = cover
    }

    private companion object {
        const val TAG = "PinGate"
    }
}
