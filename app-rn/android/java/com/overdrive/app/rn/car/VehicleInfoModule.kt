package com.overdrive.app.rn.car

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.BuildConfig
import com.overdrive.app.rn.core.background
import com.overdrive.app.server.DaemonIpcClient
import com.overdrive.app.ui.about.VehicleVersionInfoProvider
import com.overdrive.app.updater.AppUpdater
import org.json.JSONObject

/** OverDriveVehicleInfo: the About page's version details, read in the app as the classic About page does. */
internal class VehicleInfoModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveVehicleInfo"

    /** The same fields as /api/about/vehicle-info. Only system properties, so it answers synchronously. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun read(): WritableMap {
        val map = Arguments.createMap().apply { putBoolean("success", true) }
        for ((key, value) in VehicleVersionInfoProvider.webValues(VehicleVersionInfoProvider.read(vin = null))) {
            if (value == null) map.putNull(key) else map.putString(key, value)
        }
        return map
    }

    override fun getConstants() = mapOf("version" to AppUpdater.getInstalledVersion(), "build" to BuildConfig.APPLICATION_ID)

    /** The installed release's name, which an update from the browser or Telegram can change while the app is open. */
    @ReactMethod
    fun version(promise: Promise) = background.execute {
        promise.resolve(runCatching { AppUpdater.getDisplayVersion(reactApplicationContext) }.getOrNull())
    }

    /** { vin, masked }, or null. Asked over the local socket: the VIN never goes over HTTP. */
    @ReactMethod
    fun vin(promise: Promise) = background.execute {
        val vin = runCatching {
            DaemonIpcClient.send(JSONObject().put("command", "GET_VEHICLE_IDENTITY"), 2_500)
                ?.takeIf { it.optBoolean("success") }
                ?.let { VehicleVersionInfoProvider.read(it.optString("vin")).vin }
        }.getOrNull()
        promise.resolve(vin?.let {
            Arguments.createMap().apply {
                putString("vin", it)
                putString("masked", VehicleVersionInfoProvider.maskVin(it))
            }
        })
    }
}
