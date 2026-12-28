package com.overdrive.app.rn

import android.app.Application
import android.text.TextUtils
import android.view.View
import com.facebook.react.PackageList
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.JSBundleLoader
import com.facebook.react.common.annotations.UnstableReactNativeAPI
import com.facebook.react.defaults.DefaultComponentsRegistry
import com.facebook.react.defaults.DefaultReactHost
import com.facebook.react.defaults.DefaultReactHostDelegate
import com.facebook.react.defaults.DefaultTurboModuleManagerDelegate
import com.facebook.react.fabric.ComponentFactory
import com.facebook.react.modules.i18nmanager.I18nUtil
import com.facebook.react.runtime.ReactHostImpl
import com.overdrive.app.BuildConfig
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.rn.core.MapTileProxy
import com.overdrive.app.server.LocaleManager
import java.util.Locale

/** The experimental React Native interface (app-rn). Nothing loads until it is first shown, so the classic
 * interface starts exactly as before; only the main app process ever shows it. */
object ReactNativeUi {
    /** The component app-rn registers in index.js (app.json "name"). */
    const val APP_KEY = "OverDrive"

    @Volatile private var host: ReactHost? = null
    private var loaded = false

    fun host(app: Application): ReactHost = host ?: synchronized(this) {
        host ?: run {
            load(app)
            DefaultReactHost.getDefaultReactHost(
                app.applicationContext,
                packages(app, remote = false),
                // Metro only in the development build (-PreactNativeDev=true); otherwise the bundled code.
                useDevSupport = BuildConfig.REACT_NATIVE_DEV,
            )
        }.also { host = it }
    }

    /**
     * Another copy of the app, for Remote Dev View: one instance can't be on two screens. Whoever asks must
     * invalidate() it. Built as DefaultReactHost does, which only ever gives out the one above.
     */
    @OptIn(UnstableReactNativeAPI::class)
    fun remoteHost(app: Application): ReactHost {
        load(app)
        val context = app.applicationContext
        return ReactHostImpl(
            context,
            DefaultReactHostDelegate(
                jsMainModulePath = "index",
                jsBundleLoader = JSBundleLoader.createAssetLoader(context, "assets://index.android.bundle", true),
                reactPackages = packages(app, remote = true),
                turboModuleManagerDelegateBuilder = DefaultTurboModuleManagerDelegate.Builder(),
            ),
            ComponentFactory().also { DefaultComponentsRegistry.register(it) },
            allowPackagerServerAccess = true,
            useDevSupport = BuildConfig.REACT_NATIVE_DEV,
        )
    }

    /** React Native's own libraries; it refuses to be loaded twice. */
    @Synchronized
    private fun load(app: Application) {
        if (loaded) return
        ReactNativeApplicationEntryPoint.loadReactNative(app)
        followReadingDirection(app)
        MapTileProxy.install(app)
        loaded = true
    }

    /**
     * Mirrors the interface when the app's language reads from right to left; React Native never looks at that
     * language. True when it changed: what is already running must then reload.
     */
    fun followReadingDirection(app: Application): Boolean {
        val language = Locale.forLanguageTag(runCatching { LocaleManager.get() }.getOrDefault("en"))
        val rtl = TextUtils.getLayoutDirectionFromLocale(language) == View.LAYOUT_DIRECTION_RTL
        val changed = I18nUtil.instance.isRTL(app) != rtl
        I18nUtil.instance.allowRTL(app, false)
        I18nUtil.instance.forceRTL(app, rtl)
        return changed
    }

    private fun packages(app: Application, remote: Boolean): List<ReactPackage> =
        PackageList(app).packages + OverDrivePackage(remote)

    /** Loads React Native, which its screen needs before it starts. On failure turns the switch off. */
    fun loadOrDisable(app: Application): Boolean = orDisable { host(app) }

    /** The same for Remote Dev View, whose screen makes its own instance; any thread. */
    fun loadForRemoteOrDisable(app: Application): Boolean = orDisable { load(app) }

    private inline fun orDisable(load: () -> Unit): Boolean = try {
        load()
        true
    } catch (t: Throwable) {
        android.util.Log.e("ReactNativeUi", "React Native failed to load; back to the classic interface", t)
        runCatching { UnifiedConfigManager.setAppearance(org.json.JSONObject().put("reactNative", false)) }
        false
    }

    /** appearance.reactNative in the car's config; off (classic) when missing or unreadable. */
    fun isEnabled(): Boolean =
        runCatching { UnifiedConfigManager.getAppearance().optBoolean("reactNative", false) }
            .getOrDefault(false)
}
