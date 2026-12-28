package com.overdrive.app.rn.settings

import android.content.Intent
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.rails.bar.BarAppRepair
import com.overdrive.app.rails.bar.BarMargins
import com.overdrive.app.rn.core.background
import com.overdrive.rails.bar.BarContract

/** OverDriveBydBar: BYD's bar and the space apps leave above ours, on Android 10 head units (BarRepairCard, BarMarginsCard). */
internal class BydBarModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveBydBar"

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun available(): Boolean = Build.VERSION.SDK_INT < 30

    /** nothing | fixed | failed */
    @ReactMethod
    fun repair(promise: Promise) {
        background.execute {
            promise.resolve(when (runCatching { BarAppRepair.repair(context.applicationContext).status }.getOrNull()) {
                BarContract.REPAIR_NOTHING -> "nothing"
                BarContract.REPAIR_FIXED -> "fixed"
                else -> "failed"
            })
        }
    }

    /** {all, apps: [{key, label, offset}]}, in px from the bar's height. */
    @ReactMethod
    fun margins(promise: Promise) {
        val margins = read()
        promise.resolve(Arguments.createMap().apply {
            putInt("all", margins.defaultOffset())
            putArray("apps", Arguments.createArray().apply {
                for ((pkg, offset) in margins.overrides()) pushMap(app(pkg).apply { putInt("offset", offset) })
            })
        })
    }

    /** One app's margin, or every app's with "*"; null removes it. Resolves whether it was saved. */
    @ReactMethod
    fun setMargin(key: String, offset: Double?, promise: Promise) {
        val margins = read()
        if (offset == null) margins.remove(key) else margins.put(key, offset.toInt())
        promise.resolve(runCatching {
            Settings.Global.putString(context.contentResolver, BarMargins.SETTING, margins.format())
        }.getOrDefault(false))
    }

    /** The apps a driver opens, less ours: [{key, label}]. */
    @ReactMethod
    fun apps(promise: Promise) {
        val found = runCatching {
            context.packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
        }.getOrDefault(emptyList())
        promise.resolve(Arguments.createArray().apply {
            found.mapNotNull { it.activityInfo?.packageName }.distinct()
                .filter { it != BarContract.LAUNCHER_PACKAGE }
                .forEach { pushMap(app(it)) }
        })
    }

    private fun read() = BarMargins().apply {
        set(runCatching { Settings.Global.getString(context.contentResolver, BarMargins.SETTING) }.getOrNull())
    }

    private fun app(pkg: String): WritableMap = Arguments.createMap().apply {
        putString("key", pkg)
        putString("label", runCatching {
            val pm = context.packageManager
            pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
        }.getOrDefault(pkg))
    }
}
