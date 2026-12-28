package com.overdrive.app.rn.settings

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.provider.Settings
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.core.graphics.drawable.toBitmap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.auth.PinSession
import com.overdrive.app.rails.bundle.BundleClient
import com.overdrive.app.rails.bundle.HomeRecoveryActivity
import com.overdrive.app.rails.bundle.HomeRoleRequest
import com.overdrive.app.rails.bundle.LauncherSettingsCard
import com.overdrive.app.rn.core.background
import com.overdrive.app.rn.core.onMain
import com.overdrive.rails.bundle.BundleContract
import java.io.ByteArrayOutputStream
import java.io.File

/** OverDriveLauncher: what core reports about the launcher the app carries, and the requests to it. */
internal class LauncherModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val activity get() = context.currentActivity as? ComponentActivity
    private val prefs get() = context.getSharedPreferences("launcher_optin", Context.MODE_PRIVATE)

    // Main thread.
    private var client: BundleClient? = null
    private var watchers = 0
    private var role: HomeRoleRequest? = null

    override fun getName() = "OverDriveLauncher"

    /** False in builds without the launcher. */
    @ReactMethod(isBlockingSynchronousMethod = true)
    fun carried(): Boolean = LauncherSettingsCard.carriesLauncher(context)

    /** While on, every report is sent as an event, the first one at once. */
    @ReactMethod
    fun watch(on: Boolean) = onMain {
        watchers = maxOf(0, watchers + if (on) 1 else -1)
        when {
            !on -> if (watchers == 0) client?.stop()
            watchers == 1 -> client().start { context.emitDeviceEvent(EVENT, describe(it)) }
            else -> client?.refresh()
        }
    }

    @ReactMethod
    fun refresh() = onMain { client?.refresh() }

    /** {ok, failure: why not, report}. */
    @ReactMethod
    fun request(name: String, promise: Promise) = onMain {
        val action = ACTIONS.getValue(name)
        client().request(action) { code, _, view ->
            promise.resolve(Arguments.createMap().apply {
                val ok = code == BundleContract.RESULT_OK
                putBoolean("ok", ok)
                putBoolean("reached", code != BundleContract.RESULT_UNAVAILABLE)
                putString("failure", if (ok) null else FAILURES[code] ?: "failed")
                putMap("report", view?.let(::describe))
            })
        }
    }

    /** Android's own dialog, asked by the launcher. Whether it is the home now; false too when it can't ask. */
    @ReactMethod
    fun askHomeRole(promise: Promise) = onMain {
        val a = activity ?: return@onMain promise.resolve(false)
        role?.release()
        PinSession.expectReturn(RETURN_GRACE_MS)
        val r = HomeRoleRequest(a, "rn-home-role").also { role = it }
        if (!r.launch { held -> promise.resolve(held) }) promise.resolve(false)
    }

    @ReactMethod
    fun openRecovery() = onMain {
        val a = activity ?: return@onMain
        PinSession.expectReturn(RETURN_GRACE_MS)
        a.startActivity(Intent(a, HomeRecoveryActivity::class.java))
    }

    /** Android's own home picker, when the head unit has one; else the HOME chooser. */
    @ReactMethod
    fun openHomeSettings() {
        PinSession.expectReturn(RETURN_GRACE_MS)
        for (intent in listOf(Intent(Settings.ACTION_HOME_SETTINGS), Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME))) {
            try {
                return context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: ActivityNotFoundException) {
                // The next one.
            } catch (_: SecurityException) {
                // The next one.
            }
        }
    }

    /** OverDrive Launcher in front, as a Home press would show it now. */
    @ReactMethod
    fun openHome() {
        runCatching {
            context.startActivity(
                Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                    .setComponent(ComponentName(BundleContract.LAUNCHER_PACKAGE, BundleContract.LAUNCHER_HOME_ALIAS))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED),
            )
        }
    }

    // The one-time invitation. Its answer is shared with the classic interface.

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun invitePending(): Boolean = carried() && !prefs.getBoolean("answered", false)

    @ReactMethod
    fun answerInvite(answer: String) = prefs.edit().putBoolean("answered", true).putString("answer", answer)
        .putLong("answered_at", System.currentTimeMillis()).apply()

    /** {icon, preview: {uri, width, height}} from the launcher's package; null where it has none. */
    @ReactMethod
    fun pictures(promise: Promise) {
        background.execute {
            promise.resolve(Arguments.createMap().apply {
                putString("icon", runCatching { icon() }.getOrNull())
                putMap("preview", runCatching { preview() }.getOrNull())
            })
        }
    }

    private fun icon(): String {
        val png = ByteArrayOutputStream()
        context.packageManager.getApplicationIcon(BundleContract.LAUNCHER_PACKAGE).toBitmap(ICON_PX, ICON_PX)
            .compress(Bitmap.CompressFormat.PNG, 100, png)
        return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP)
    }

    private fun preview(): WritableMap {
        val assets = context.createPackageContext(BundleContract.LAUNCHER_PACKAGE, 0).assets
        val copy = File(context.cacheDir, "launcher_preview.webp")
        assets.open("optin/preview.webp").use { from -> copy.outputStream().use { from.copyTo(it) } }
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(copy.path, size)
        return Arguments.createMap().apply {
            putString("uri", "file://${copy.path}")
            putInt("width", size.outWidth)
            putInt("height", size.outHeight)
        }
    }

    private fun client() = client ?: BundleClient(context).also { client = it }

    private fun describe(v: BundleClient.Report): WritableMap = Arguments.createMap().apply {
        val s = v.status
        putBoolean("live", v.live)
        putString("phase", PHASES[s.phase] ?: "idle")
        putBoolean("bundled", s.bundled)
        putInt("bundledCode", s.bundledVersionCode)
        putString("bundledName", s.bundledVersionName)
        putBoolean("installed", s.installed)
        putDouble("installedCode", s.installedVersionCode.toDouble())
        putString("installedName", s.installedVersionName)
        putBoolean("updateDue", s.updateDue())
        putBoolean("foreign", s.installed && s.installedSigner == BundleContract.SIGNER_FOREIGN)
        putBoolean("ours", s.installed && s.installedSigner == BundleContract.SIGNER_MATCH)
        putBoolean("enabled", s.installed && s.enabled)
        putBoolean("homeEligible", s.homeEligible)
        putBoolean("defaultHome", s.defaultHome)
        putBoolean("homeSet", s.homePackage != null)
        putString("homeLabel", v.homeLabel)
        putString("stockLabel", v.stockLabel)
        putBoolean("homeTaken", s.homeTaken)
        putBoolean("homeFailing", s.homeFailing)
        putBoolean("checkRefused", s.lastAction == BundleContract.ACTION_CHECK && s.lastResult != BundleContract.RESULT_OK)
        putDouble("lastAt", s.lastAtMs.toDouble())
        putDouble("nextRetryAt", s.nextRetryAtMs.toDouble())
        putBoolean("everOn", s.everOn)
        putBoolean("driving", s.driving)
        putBoolean("canAskRole", HomeRoleRequest.applies(s, activity))
    }

    override fun invalidate() {
        super.invalidate()
        onMain {
            role?.release()
            client?.close()
            client = null
            watchers = 0
        }
    }

    private companion object {
        const val EVENT = "OverDriveLauncher"
        const val ICON_PX = 144
        const val RETURN_GRACE_MS = 3 * 60_000L
        val ACTIONS = mapOf(
            "check" to BundleContract.ACTION_CHECK,
            "enable" to BundleContract.ACTION_ENABLE,
            "disable" to BundleContract.ACTION_DISABLE,
            "prepareDefault" to BundleContract.ACTION_PREPARE_DEFAULT,
            "makeDefault" to BundleContract.ACTION_MAKE_DEFAULT,
            "restore" to BundleContract.ACTION_RESTORE_HOME,
        )
        val FAILURES = mapOf(
            BundleContract.RESULT_INVALID to "invalid",
            BundleContract.RESULT_NO_STOCK_HOME to "noOtherHome",
            BundleContract.RESULT_FOREIGN to "foreign",
            BundleContract.RESULT_NEWER_INSTALLED to "newer",
            BundleContract.RESULT_UNAVAILABLE to "unavailable",
            BundleContract.RESULT_NOT_INSTALLED to "notInstalled",
            BundleContract.RESULT_NO_BUNDLE to "notInstalled",
        )
        val PHASES = mapOf(
            BundleContract.PHASE_CHECKING to "checking",
            BundleContract.PHASE_INSTALLING to "installing",
            BundleContract.PHASE_RETRY_WAIT to "retryWait",
            BundleContract.PHASE_WORKING to "working",
        )
    }
}
