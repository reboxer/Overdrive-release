package com.overdrive.app.rn.settings

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import androidx.lifecycle.Observer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.diagnostics.DebugControls.State
import com.overdrive.app.diagnostics.DebugSessions
import com.overdrive.app.rn.core.onMain
import java.io.File

/** OverDriveDebug: Settings → Privacy & data's Debug mode, which DebugSessions records (as DebugPanel). */
internal class DebugModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private var watching = false
    private var export: Pair<File, Boolean>? = null
    private val changed = Observer<Any?> { if (context.hasActiveReactInstance()) context.emitDeviceEvent(EVENT, snapshot()) }

    init {
        context.addActivityEventListener(object : BaseActivityEventListener() {
            override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
                if (requestCode != REQUEST) return
                val (session, full) = export ?: return
                export = null
                val to = data?.data?.takeIf { resultCode == Activity.RESULT_OK } ?: return
                DebugSessions.export(context, session, to, full)
            }
        })
    }

    override fun getName() = "OverDriveDebug"

    @ReactMethod
    fun state(promise: Promise) = onMain {
        if (!watching) {
            watching = true
            DebugSessions.state.observeForever(changed)
            DebugSessions.history.observeForever(changed)
        }
        DebugSessions.refresh(context)
        promise.resolve(snapshot())
    }

    @ReactMethod
    fun setOption(name: String, index: Int) {
        if (name == "detail" || name == "limit") prefs().edit().putInt(name, index).apply()
    }

    @ReactMethod
    fun setOn(on: Boolean) = onMain {
        if (on) DebugSessions.start(context, prefs().getInt("detail", 0), DebugSessions.limits[limit()])
        else DebugSessions.stop()
    }

    /** Resolves false when the head unit has no screen to choose where to save. */
    @ReactMethod
    fun export(session: String, full: Boolean, promise: Promise) = onMain {
        val file = DebugSessions.history.value.orEmpty().firstOrNull { it.name == session }
        val activity = context.currentActivity
        if (file == null || activity == null) return@onMain promise.resolve(true)
        export = file to full
        try {
            activity.startActivityForResult(
                Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/zip")
                    .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                    .putExtra(Intent.EXTRA_TITLE, if (full) "OverDrive-$session.zip" else "OverDrive-metrics.zip"),
                REQUEST,
            )
            promise.resolve(true)
        } catch (_: ActivityNotFoundException) {
            export = null
            promise.resolve(false)
        }
    }

    override fun invalidate() {
        onMain {
            DebugSessions.state.removeObserver(changed)
            DebugSessions.history.removeObserver(changed)
        }
        super.invalidate()
    }

    /** DebugPanel's own, so either interface finds what the other chose. */
    private fun prefs(): SharedPreferences = context.getSharedPreferences("debugOptions", Context.MODE_PRIVATE)

    private fun limit() = prefs().getInt("limit", 1).coerceIn(DebugSessions.limits.indices)

    private fun snapshot(): WritableMap = Arguments.createMap().apply {
        putString("state", (DebugSessions.state.value ?: State.OFF).name)
        putArray("sessions", Arguments.fromList(DebugSessions.history.value.orEmpty().map { it.name }))
        putArray("limits", Arguments.fromList(DebugSessions.limits))
        putInt("detail", prefs().getInt("detail", 0).coerceIn(0..2))
        putInt("limit", limit())
    }

    private companion object {
        const val EVENT = "OverDriveDebugState"
        const val REQUEST = 4802
    }
}
