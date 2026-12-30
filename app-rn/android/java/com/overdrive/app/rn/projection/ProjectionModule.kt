package com.overdrive.app.rn.projection

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.Canvas
import android.provider.Settings
import android.util.Base64
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.overdrive.app.navmap.cluster.MapNotificationAccess
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.ui.ClusterTextInputActivity
import java.io.ByteArrayOutputStream

/** The Projection page: OverDriveClusterMirror (the live cluster) and OverDriveProjection (what the app itself keeps). */
internal class ProjectionModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context), LifecycleEventListener {
    private val area = MapAreaCheck(context)

    init {
        context.addLifecycleEventListener(this)
    }

    override fun getName() = "OverDriveProjection"

    override fun onHostResume() = Unit

    /** The outline on the cluster never outlives the screen that asked for it. */
    override fun onHostPause() = area.cancel()

    override fun onHostDestroy() = area.cancel()

    override fun invalidate() {
        reactApplicationContext.removeLifecycleEventListener(this)
        UiThreadUtil.runOnUiThread(area::close)
        super.invalidate()
    }

    /** The classic page's own preferences, so either interface finds what the other saved. */
    private fun prefs(): SharedPreferences =
        reactApplicationContext.getSharedPreferences("projection_prefs", Context.MODE_PRIVATE)

    @ReactMethod
    fun saved(promise: Promise) {
        IO.execute {
            runCatching {
                val p = prefs()
                Arguments.createMap().apply {
                    putInt("scaleMode", p.getInt("scale_mode", 0))
                    putBoolean("aspectLock", p.getBoolean("aspect_lock", false))
                    putString("picked", p.getString("picked_pkg", null).orEmpty())
                    putArray("favorites", Arguments.fromList(
                        p.getString("favorite_pkgs", null).orEmpty().split('\n').filter { it.isNotBlank() }))
                    putMap("windows", Arguments.createMap().apply {
                        for (key in p.all.keys) {
                            if (!key.startsWith("win_") || !key.endsWith("_r")) continue
                            val pkg = key.removePrefix("win_").removeSuffix("_r")
                            putMap(pkg, Arguments.createMap().apply {
                                for ((edge, whole) in EDGES) {
                                    putDouble(edge, p.getFloat("win_${pkg}_$edge", whole).toDouble())
                                }
                            })
                        }
                    })
                }
            }.onSuccess(promise::resolve).onFailure { promise.reject("saved", it) }
        }
    }

    @ReactMethod
    fun saveScale(mode: Int) = prefs().edit().putInt("scale_mode", mode).apply()

    @ReactMethod
    fun saveAspectLock(on: Boolean) = prefs().edit().putBoolean("aspect_lock", on).apply()

    @ReactMethod
    fun savePicked(pkg: String) = prefs().edit().putString("picked_pkg", pkg).apply()

    @ReactMethod
    fun saveFavorites(packages: ReadableArray) = prefs().edit()
        .putString("favorite_pkgs", packages.toArrayList().joinToString("\n")).apply()

    /** An app's window, as parts of the cluster's width and height. */
    @ReactMethod
    fun saveWindow(pkg: String, window: ReadableMap) = prefs().edit().apply {
        for ((edge, _) in EDGES) putFloat("win_${pkg}_$edge", window.getDouble(edge).toFloat())
    }.apply()

    /** package -> its launcher icon as a data URI, Android's own for an app that isn't there. */
    @ReactMethod
    fun appIcons(packages: ReadableArray, promise: Promise) {
        IO.execute {
            val size = (48 * reactApplicationContext.resources.displayMetrics.density).toInt().coerceAtLeast(1)
            val out = Arguments.createMap()
            for (pkg in packages.toArrayList().filterIsInstance<String>()) {
                runCatching {
                    val apps = reactApplicationContext.packageManager
                    val icon = runCatching { apps.getApplicationIcon(pkg) }.getOrElse { apps.defaultActivityIcon }
                    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
                    icon.setBounds(0, 0, size, size)
                    icon.draw(Canvas(bitmap))
                    val png = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
                    bitmap.recycle()
                    out.putString(pkg, "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP))
                }
            }
            promise.resolve(out)
        }
    }

    /** The keyboard for a text field on the cluster is its own native screen. */
    @ReactMethod
    fun openKeyboard() {
        UiThreadUtil.runOnUiThread {
            ClusterTextInputActivity.open(reactApplicationContext.currentActivity ?: reactApplicationContext)
        }
    }

    /** Resolves false when the car has no Android screen for it. */
    @ReactMethod
    fun openNotificationAccess(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            promise.resolve(runCatching {
                reactApplicationContext.startActivity(
                    Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }.isSuccess)
        }
    }

    @ReactMethod
    fun hasNotificationAccess(promise: Promise) =
        IO.execute { promise.resolve(MapNotificationAccess.isAllowed(reactApplicationContext)) }

    // ---- The fixed map area (MapAreaCheck) ----

    /** {available, permission, selected, full, small}: the area in use and the layouts it was confirmed in. */
    @ReactMethod
    fun mapArea(promise: Promise) {
        UiThreadUtil.runOnUiThread { promise.resolve(area.snapshot()) }
    }

    @ReactMethod
    fun selectMapArea(id: String) {
        UiThreadUtil.runOnUiThread { area.select(id) }
    }

    /**
     * Outlines the area on the cluster for five seconds while the car stays in Park. Resolves shown, askOwner
     * (no gear signal: ask, then call again with confirmed), park, map, unavailable or cancelled.
     */
    @ReactMethod
    fun checkMapArea(layout: String, confirmed: Boolean, promise: Promise) {
        UiThreadUtil.runOnUiThread { area.check(layout, confirmed, promise::resolve) }
    }

    /** Only straight after a check of the same layout that was shown. */
    @ReactMethod
    fun confirmMapArea(layout: String, promise: Promise) {
        UiThreadUtil.runOnUiThread { promise.resolve(area.confirm(layout)) }
    }

    @ReactMethod
    fun cancelMapArea() {
        UiThreadUtil.runOnUiThread(area::cancel)
    }

    private companion object {
        val EDGES = listOf("l" to 0f, "t" to 0f, "r" to 1f, "b" to 1f)
        val IO = inOrder("RnProjection")
    }
}
