package com.overdrive.app.rn.core

import android.content.Context
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/** OverDriveStorage: small choices kept across restarts, as localStorage keeps them for the classic web pages. */
internal class StorageModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val prefs = context.getSharedPreferences("react_native_choices", Context.MODE_PRIVATE)

    override fun getName() = "OverDriveStorage"

    /** Read once, at start; app-rn keeps its own copy. */
    override fun getConstants(): Map<String, Any> = mapOf("values" to prefs.all.filterValues { it is String })

    @ReactMethod
    fun set(key: String, value: String) = prefs.edit().putString(key, value).apply()
}
