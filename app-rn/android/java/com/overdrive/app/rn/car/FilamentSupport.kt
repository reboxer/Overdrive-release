package com.overdrive.app.rn.car

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import com.google.android.filament.Engine
import com.overdrive.app.BuildConfig

/**
 * What Filament draws with: Vulkan where the car has it, else OpenGL. A Vulkan version says nothing about how good its
 * driver is, and a bad one ends the app: when that happened, the next start takes the next one.
 */
internal object FilamentSupport {
    private const val VULKAN_1_1 = 0x401000
    private const val TRYING = "trying"
    private var proven = false

    private fun notes(context: Context) = context.getSharedPreferences("car_filament", Context.MODE_PRIVATE)

    /** How many of [backends] ended the app; another firmware or app version starts anew. */
    private val failed = "${Build.FINGERPRINT}|${BuildConfig.VERSION_CODE}"

    private fun backends(context: Context) = listOfNotNull(
        Engine.Backend.VULKAN.takeIf {
            context.packageManager.hasSystemFeature(PackageManager.FEATURE_VULKAN_HARDWARE_VERSION, VULKAN_1_1)
        },
        Engine.Backend.OPENGL,
    )

    /** What [make] returns, or null when this car cannot draw it at all. */
    fun <T> start(context: Context, make: (Engine.Backend) -> T): T? {
        val notes = notes(context)
        var skip = notes.getInt(failed, 0)
        if (!proven) {
            if (notes.getBoolean(TRYING, false) && crashed(context)) skip++
            // At once: the app may end right after.
            notes.edit().clear().putInt(failed, skip).putBoolean(TRYING, true).commit()
        }
        backends(context).drop(skip).forEach { backend ->
            runCatching { return make(backend) }.onFailure { Log.w("FilamentSupport", "$backend does not start", it) }
        }
        rest(context)
        return null
    }

    /** Not merely closed or switched off with the car. Older Androids do not tell. */
    private fun crashed(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return true
        return context.getSystemService(ActivityManager::class.java)
            .getHistoricalProcessExitReasons(null, 0, 0)
            .firstOrNull { it.processName == context.packageName }
            ?.reason == ApplicationExitInfo.REASON_CRASH_NATIVE
    }

    /** The car has been drawn for a while. */
    fun works(context: Context) {
        proven = true
        rest(context)
    }

    /** Nothing is drawn any more, so a later crash is not Filament's. */
    fun rest(context: Context) = notes(context).edit().remove(TRYING).apply()
}
