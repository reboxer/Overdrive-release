package com.overdrive.app.rn.settings

import android.os.Handler
import android.os.Looper
import androidx.appcompat.app.AppCompatDelegate
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.camera.DiLink100Platform
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.server.LocaleManager
import com.overdrive.app.ui.dialog.LanguagePickerDialog
import com.overdrive.app.ui.navigation.NavigationRailCatalog
import com.overdrive.app.ui.util.DriveModeWindowClient
import com.overdrive.app.ui.util.PreferencesManager
import java.util.Locale
import org.json.JSONObject

/** OverDriveAppearance: what Settings > Appearance reads and saves, the same calls as the classic pane. */
internal class AppearanceModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveAppearance"

    /** The activity carries the app's language; the application context can still be on the system one. */
    private val localized: android.content.Context
        get() = reactApplicationContext.currentActivity ?: reactApplicationContext

    /** Theme, language, interface flags and the rail pins; prefs and one cached config read. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun read(): WritableMap {
        val appearance = runCatching { UnifiedConfigManager.getAppearance() }.getOrNull()
        val visible = PreferencesManager.getVisibleNavigationKeys(NavigationRailCatalog.customizableKeys)
        val nav = Arguments.createArray()
        for (option in NavigationRailCatalog.customizableOptions) {
            nav.pushMap(Arguments.createMap().apply {
                putString("key", option.key)
                putString("label", localized.getString(option.labelRes))
                putBoolean("visible", option.key in visible)
                putBoolean("advanced", option.key in NavigationRailCatalog.advancedKeys)
            })
        }
        return Arguments.createMap().apply {
            putString("theme", when (PreferencesManager.getThemeMode()) {
                AppCompatDelegate.MODE_NIGHT_NO -> "light"
                AppCompatDelegate.MODE_NIGHT_YES -> "dark"
                else -> "auto"
            })
            putString("language", languageLabel())
            putInt("languageCount", LocaleManager.SUPPORTED.size)
            putBoolean("newInterface", appearance?.optBoolean("newInterface", false) ?: false)
            putBoolean("advanced", appearance?.optBoolean("advanced", false) ?: false)
            putBoolean("driveModeWindow", DiLink100Platform.isByd100f())
            putArray("nav", nav)
        }
    }

    /** Sets the night mode; AppCompat then recreates the activity with the new colours. */
    @ReactMethod
    fun setTheme(theme: String) {
        val mode = when (theme) {
            "light" -> AppCompatDelegate.MODE_NIGHT_NO
            "dark" -> AppCompatDelegate.MODE_NIGHT_YES
            else -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
        }
        reactApplicationContext.runOnUiQueueThread { PreferencesManager.setThemeMode(mode) }
    }

    /** One-key merge into the appearance section (newInterface or advanced); rejects when it isn't saved. */
    @ReactMethod
    fun setFlag(key: String, on: Boolean, promise: Promise) {
        WRITER.execute {
            val saved = runCatching {
                UnifiedConfigManager.setAppearance(JSONObject().put(key, on))
            }.getOrDefault(false)
            if (saved) promise.resolve(null) else promise.reject("save_failed", "Failed to save")
        }
    }

    @ReactMethod
    fun setNavVisible(key: String, visible: Boolean) {
        PreferencesManager.setNavigationItemVisible(key, visible, NavigationRailCatalog.customizableKeys)
    }

    @ReactMethod
    fun resetNav() {
        PreferencesManager.resetNavigationVisibility()
    }

    /** Every language in its own script, the chosen one (or "auto"), and the one in use. */
    @ReactMethod
    fun languages(promise: Promise) {
        promise.resolve(Arguments.createMap().apply {
            putArray("languages", Arguments.createArray().apply {
                for (tag in LocaleManager.SUPPORTED) pushMap(Arguments.createMap().apply {
                    putString("tag", tag)
                    putString("name", LANGUAGE_NAMES[tag] ?: tag)
                })
            })
            val chosen = LocaleManager.getRaw()
            putString("chosen", if (chosen == null || chosen == LocaleManager.AUTO_TAG) "auto" else LocaleManager.get())
            putString("inUse", LocaleManager.get())
        })
    }

    /**
     * Saves the language (or "auto"). The activity then gets it as a new configuration; where Android doesn't pass it
     * on, the activity is recreated in it.
     */
    @ReactMethod
    fun setLanguage(tag: String) {
        val activity = reactApplicationContext.currentActivity ?: return
        activity.runOnUiThread {
            LanguagePickerDialog.applySelection(activity, tag)
            Handler(Looper.getMainLooper()).postDelayed({
                val shown = activity.resources.configuration.locales[0]?.toLanguageTag()
                if (LocaleManager.resolveOrNull(shown) != LocaleManager.get() && !activity.isDestroyed && !activity.isFinishing) {
                    activity.recreate()
                }
            }, RECREATE_WAIT_MS)
        }
    }

    /** Drive mode window status (enable null) or switch it, then resolve {enabled, status}. */
    @ReactMethod
    fun driveModeWindow(enable: Boolean?, promise: Promise) {
        WRITER.execute {
            var result = if (enable == null) DriveModeWindowClient.status() else DriveModeWindowClient.setEnabled(enable)
            if (enable == true && result != null) {
                // The daemon floats this screen right after enabling; show the outcome.
                try { Thread.sleep(DRIVE_MODE_SETTLE_MS) } catch (_: InterruptedException) { }
                result = DriveModeWindowClient.status() ?: result
            }
            promise.resolve(Arguments.createMap().apply {
                if (result != null) putBoolean("enabled", result.optBoolean("enabled", false)) else putNull("enabled")
                putString("status", DriveModeWindowClient.statusOf(result).name)
            })
        }
    }

    /** The app's language, one of LocaleManager.SUPPORTED, like the classic pages read it. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun locale(): String = runCatching { LocaleManager.get() }.getOrDefault("en")

    /** Formatter.formatShortFileSize, as the classic Dashboard shows storage. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun fileSize(bytes: Double): String = android.text.format.Formatter.formatShortFileSize(localized, bytes.toLong())

    /** "2 hr. ago", as the classic Dashboard's activity rows and AI insight say it. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun relativeTime(timeMs: Double): String = android.text.format.DateUtils.getRelativeTimeSpanString(
        timeMs.toLong(),
        System.currentTimeMillis(),
        android.text.format.DateUtils.MINUTE_IN_MILLIS,
        android.text.format.DateUtils.FORMAT_ABBREV_RELATIVE,
    ).toString()

    /** SettingsLanguageLabel.currentLocaleDisplay; null while it follows the car. */
    private fun languageLabel(): String? {
        val tag = AppCompatDelegate.getApplicationLocales()[0]?.toLanguageTag()
        if (tag.isNullOrEmpty()) return null
        val display = localized.resources.configuration.locales[0]
        return Locale.forLanguageTag(tag).getDisplayName(display).replaceFirstChar { it.titlecase(display) }
    }

    companion object {
        /** Sent when Android changes the screen's configuration, such as its language. */
        const val CONFIG_EVENT = "OverDriveConfig"

        const val DRIVE_MODE_SETTLE_MS = 1_500L
        const val RECREATE_WAIT_MS = 800L
        // Config writes and daemon calls block; one thread keeps taps in order.
        private val WRITER = inOrder("RnAppearance")
    }
}

/** Each language's name in its own script (LanguagePickerDialog's); an unknown tag shows as itself. */
private val LANGUAGE_NAMES = mapOf(
    "en" to "English",
    "zh-CN" to "简体中文",
    "zh-TW" to "繁體中文",
    "pt-BR" to "Português (Brasil)",
    "es" to "Español",
    "de" to "Deutsch",
    "fr" to "Français",
    "it" to "Italiano",
    "nb" to "Norsk bokmål",
    "nl" to "Nederlands",
    "ja" to "日本語",
    "ko" to "한국어",
    "th" to "ไทย",
    "vi" to "Tiếng Việt",
    "hi" to "हिन्दी",
    "tr" to "Türkçe",
    "ru" to "Русский",
    "ar" to "العربية",
    "cs" to "Čeština",
    "he" to "עברית",
)
