package com.overdrive.app.rn

import android.app.Activity
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Display
import android.view.KeyEvent
import android.widget.Toast
import androidx.activity.viewModels
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.overdrive.app.R
import com.overdrive.app.diagnostics.bindDebugIndicator
import com.overdrive.app.rn.core.DaemonStartup
import com.overdrive.app.rn.core.LinksModule
import com.overdrive.app.rn.core.PinGate
import com.overdrive.app.rn.core.PinLockModule
import com.overdrive.app.rn.core.StorageAccess
import com.overdrive.app.rn.core.background
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.rn.settings.AppearanceModule
import com.overdrive.app.storage.StorageSetup
import com.overdrive.app.ui.MainActivity
import com.overdrive.app.ui.viewmodel.DaemonsViewModel
import com.overdrive.app.util.BydDataCacheWhitelist
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

/**
 * The experimental React Native interface, in place of MainActivity while appearance.reactNative is on.
 * MainActivity stays the launcher entry and hands every launch here. The app-wide startup below is copied from
 * MainActivity, without anything that draws the classic interface; when this replaces MainActivity it moves back.
 */
open class ReactNativeActivity : ReactActivity() {

    /** On Remote Dev View's display: nothing here may touch what the app does on the car's own screen. */
    internal open val remote get() = false

    /** Shared with OverDriveDaemons (the Background services screen), as DaemonsFragment shares MainActivity's. */
    internal val daemonsViewModel: DaemonsViewModel by viewModels()

    /** As in MainActivity: covers the window in screenshots while Settings → Privacy & data asks for it. */
    internal var screenshotPrivacyController: com.overdrive.app.ui.privacy.ScreenshotPrivacyController? = null

    // WireGuard setup's file picker (.conf or a QR picture); registered before the activity is STARTED.
    internal var onWireGuardFilePicked: ((android.net.Uri?) -> Unit)? = null
    internal val wireGuardImportLauncher = registerForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.OpenDocument()
    ) { uri ->
        val picked = onWireGuardFilePicked
        onWireGuardFilePicked = null
        picked?.invoke(uri)
    }

    private var daemons: DaemonStartup? = null
    private val storage = StorageAccess(this)
    private var headlessBootSilenceGate = false
    internal val pinGate = PinGate(this) { headlessBootSilenceGate }
    private var counted = false

    override fun getMainComponentName(): String = ReactNativeUi.APP_KEY

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

    /** Sends app-rn an event, if it is running. */
    internal fun tellApp(event: String, data: Any? = null) {
        reactHost?.currentReactContext?.emitDeviceEvent(event, data)
    }

    /** Hands the page a launch asks for to app-rn. Stripped once read, as in MainActivity, so it never replays. */
    private fun takeLink(from: Intent?) {
        val raw = from?.getStringExtra(MainActivity.EXTRA_NAVIGATE_TO) ?: return
        from.removeExtra(MainActivity.EXTRA_NAVIGATE_TO)
        LinksModule.pending.set(com.overdrive.app.ui.NavigateTarget.parse(raw) ?: return)
        tellApp(LinksModule.EVENT)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // ReactActivity reads React Native's flags in onCreate, so it must be loaded first. MainActivity already did
        // this; Android can also restore this activity on its own.
        if (!remote) ReactNativeUi.host(application)
        // A recreate (language or theme change) must not restore react-native-screens fragments; this drops them.
        supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
        super.onCreate(savedInstanceState)
        if (!remote) {
            open++
            counted = true
        }

        if (leftWrongDisplay()) return

        screenshotPrivacyController =
            com.overdrive.app.ui.privacy.ScreenshotPrivacyController(this).also { it.start() }
        bindDebugIndicator(com.overdrive.app.diagnostics.DebugSessions)

        if (remote) {
            daemons = DaemonStartup(this)
            pinGate.check()
        } else {
            startApp(savedInstanceState)
        }
    }

    /** What the app starts with its own screen. */
    private fun startApp(savedInstanceState: Bundle?) {
        // A restore replays the launch intent; it goes to the page that was open instead.
        if (savedInstanceState == null) takeLink(intent) else LinksModule.pending.compareAndSet(null, LinksModule.LAST_PAGE)
        headlessBootSilenceGate = consumeHeadlessLaunchIntent(intent)
        if (headlessBootSilenceGate) {
            Log.i(TAG, "Cold system launch — minimizing to background")
            moveTaskToBack(true)
        }

        // Off the main thread: shared storage can be slow at boot.
        window.decorView.post {
            background.execute {
                try {
                    storage.setUp()
                } catch (e: Exception) {
                    Log.e(TAG, "Deferred storage setup failed: ${e.message}", e)
                }
            }
        }

        val adbExecutor = com.overdrive.app.launcher.AdbShellExecutor(this)
        com.overdrive.app.util.DeviceIdGenerator.init(adbExecutor)
        // Before any daemon starts: the daemons read the device ID from the file this writes.
        com.overdrive.app.util.DeviceIdGenerator.generateDeviceId(this)
        background.execute {
            try {
                if (!BydDataCacheWhitelist.applyAll(this)) {
                    Log.e(TAG, "Background access was not applied: " +
                        (BydDataCacheWhitelist.getLastApplyFailure() ?: "unknown failure"))
                }
            } catch (e: Exception) {
                Log.e(TAG, "BYD whitelist error: ${e.message}")
            }
        }

        com.overdrive.app.auth.PinSession.ensureScreenOffReceiverRegistered(applicationContext)
        pinGate.check()

        val daemons = DaemonStartup(this).also { daemons = it }
        com.overdrive.app.server.ServiceModeAppRecovery.tryRestore(applicationContext)
        daemons.listenForAuthorization()
        try {
            com.overdrive.app.receiver.ProcessRevivalReceiver.schedule(applicationContext)
        } catch (e: Exception) {
            Log.w(TAG, "ProcessRevivalReceiver.schedule failed: ${e.message}")
        }
        daemonsViewModel.startLocationSidecarService(DaemonStartup.SILENT)
        daemons.run(intent, fromOnCreate = true)

        Handler(Looper.getMainLooper()).postDelayed({
            daemons.manager.adbLauncher.executeShellCommand("rm -f /data/local/tmp/overdrive_update.apk", DaemonStartup.SILENT)
            // On a post-update launch the hard reset shows these instead.
            if (!com.overdrive.app.updater.UpdateLifecycle.isPostUpdateLaunch(this, intent)) daemons.showUpdateToasts()
        }, 10000)

        if (com.overdrive.app.overlay.StatusOverlayService.hasOverlayPermission(this)) {
            com.overdrive.app.overlay.StatusOverlayService.startIfPermitted(this)
        }
        syncRoadSenseOverlay()
        com.overdrive.app.roadsense.overlay.BlindSpotControl.sync(this)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == StorageSetup.REQUEST_CODE_STORAGE_PERMISSION) {
            storage.onAnswer(StorageSetup.checkStoragePermission(this))
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == StorageSetup.REQUEST_CODE_RUNTIME_PERMISSION) {
            storage.onAnswer(grantResults.firstOrNull() == android.content.pm.PackageManager.PERMISSION_GRANTED)
        }
    }

    /** Same as MainActivity: never on the driver cluster. MainActivity relaunches on display 0 and hands back. */
    protected open fun leftWrongDisplay(): Boolean {
        try {
            val did = display?.displayId ?: Display.DEFAULT_DISPLAY
            if (did == Display.DEFAULT_DISPLAY || isFinishing) return false
            Log.w(TAG, "on display $did — relaunching headlessly on display 0")
            val opts = android.app.ActivityOptions.makeBasic().apply {
                launchDisplayId = Display.DEFAULT_DISPLAY
            }
            startActivity(
                Intent(this, MainActivity::class.java).apply {
                    action = intent.action
                    putExtras(intent)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
                    putExtra(EXTRA_MINIMIZE_ON_START, true)
                },
                opts.toBundle(),
            )
            // It is on its way out: the one that follows gets a task of its own again (start).
            stopCounting()
            finish()
            return true
        } catch (_: Throwable) {
            // Best effort, as in MainActivity.
            return false
        }
    }

    private fun stopCounting() {
        if (counted) open--
        counted = false
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (remote) return
        val headlessLaunch = consumeHeadlessLaunchIntent(intent)
        headlessBootSilenceGate = headlessLaunch
        if (!headlessLaunch) pinGate.check()
        takeLink(intent)
        // The install script's post-update launch can arrive here; the hard reset must still run.
        daemons?.run(intent, fromOnCreate = false)
        if (headlessLaunch) {
            Log.i(TAG, "Warm system launch — minimizing to background")
            moveTaskToBack(true)
        }
    }

    // Neither day/night nor a new language restarts this activity: app-rn redraws itself (App.tsx).
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        tellApp(AppearanceModule.CONFIG_EVENT)
        // Moved to another display while open, which MainActivity sees as a new start.
        if (leftWrongDisplay()) return
        @Suppress("DEPRECATION")
        window.navigationBarColor = getColor(R.color.md_sys_color_surface_container)
    }

    override fun onResume() {
        super.onResume()
        screenshotPrivacyController?.refresh()
        pinGate.resumed = true
        // Switched off from the web settings while away: go back to the classic interface.
        if (!ReactNativeUi.isEnabled()) {
            openClassic()
            return
        }
        pinGate.check()
        if (remote) return
        if (!headlessBootSilenceGate && com.overdrive.app.services.AutoStartReapply.takeDoneNotice(this)) {
            Toast.makeText(this, R.string.setup_autostart_reapplied_notice, Toast.LENGTH_LONG).show()
        }
        if (com.overdrive.app.camera.DiLink100Platform.isByd100f()) {
            background.execute { com.overdrive.app.ui.util.DriveModeWindowClient.notifyResumed() }
        }
        com.overdrive.app.overlay.StatusOverlayService.startIfPermitted(this)
        syncRoadSenseOverlay()
        com.overdrive.app.onboarding.OnboardingHost.flushPendingOperatingMode(applicationContext)
    }

    /** The switch went off: the classic interface takes this one's place. */
    internal open fun openClassic() {
        startActivity(Intent(this, MainActivity::class.java))
        finish()
    }

    override fun onPause() {
        super.onPause()
        pinGate.resumed = false
        if (remote) return
        // The minimized boot launch's own first resume has passed; the next one is the user's.
        headlessBootSilenceGate = false
        com.overdrive.app.auth.PinSession.notePaused()
        if (!isChangingConfigurations) pinGate.coverIfNeeded()
    }

    override fun onDestroy() {
        stopCounting()
        screenshotPrivacyController?.stop()
        screenshotPrivacyController = null
        if (!remote) com.overdrive.app.launcher.AdbShellExecutor.setAuthCallback(null)
        daemons?.stop()
        super.onDestroy()
    }

    private fun consumeHeadlessLaunchIntent(newIntent: Intent?): Boolean {
        val headless = newIntent?.getBooleanExtra(EXTRA_MINIMIZE_ON_START, false) == true
        if (headless) newIntent?.removeExtra(EXTRA_MINIMIZE_ON_START)
        if (newIntent != null) setIntent(newIntent)
        return headless
    }

    private fun syncRoadSenseOverlay() {
        val app = applicationContext
        // The config can be locked for seconds. Unreadable stops the overlay.
        ROADSENSE_SYNC.execute {
            val show = runCatching {
                com.overdrive.app.roadsense.config.RoadSenseConfig.snapshot(forceReload = true).overlayShouldShow()
            }.getOrDefault(false)
            runOnUiThread {
                try {
                    com.overdrive.app.roadsense.overlay.RoadSenseOverlayService.syncWithConfig(app, show)
                } catch (t: Throwable) {
                    Log.w(TAG, "syncRoadSenseOverlay failed: ${t.message}")
                }
            }
        }
    }

    // Locked: back leaves the app, and the page behind the lock gets no keys. Digits go to the lock.
    @Suppress("OVERRIDE_DEPRECATION")
    override fun onBackPressed() {
        if (pinGate.locked) moveTaskToBack(true) else super.onBackPressed()
    }

    /** Back with nothing left to go back to: the app stays as it is, as Android 12 does it for the classic one. */
    override fun invokeDefaultOnBackPressed() {
        moveTaskToBack(true)
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (!pinGate.locked || event.keyCode == KeyEvent.KEYCODE_BACK || event.isSystem) return super.dispatchKeyEvent(event)
        val key = when (event.keyCode) {
            in KeyEvent.KEYCODE_0..KeyEvent.KEYCODE_9 -> "${event.keyCode - KeyEvent.KEYCODE_0}"
            in KeyEvent.KEYCODE_NUMPAD_0..KeyEvent.KEYCODE_NUMPAD_9 -> "${event.keyCode - KeyEvent.KEYCODE_NUMPAD_0}"
            KeyEvent.KEYCODE_DEL -> "back"
            else -> null
        }
        if (key != null && event.action == KeyEvent.ACTION_DOWN) {
            tellApp(PinLockModule.KEY_EVENT, key)
        }
        return true
    }

    companion object {
        private const val TAG = "ReactNativeActivity"
        private val ROADSENSE_SYNC = inOrder("OverDriveRoadSenseSync")
        // MainActivity's marker for the minimized boot and update launches.
        private const val EXTRA_MINIMIZE_ON_START = "minimize_on_start"

        /** How many exist (main thread only): a recreated one can overlap the old. */
        private var open = 0

        /**
         * MainActivity hands its launch over, extras included. The first one gets a task of its own: Android drops a
         * launch that looks like the one that made the task, and its navigate_to with it, and none looks like this.
         */
        fun start(from: Activity, launch: Intent?) {
            val first = open == 0 && from.isTaskRoot && !from.isFinishing
            // Such as a notification: whatever is in front of this, like the map, stays there.
            if (open > 0 && !from.isTaskRoot && launch?.extras?.isEmpty != false) return
            from.startActivity(Intent(from, ReactNativeActivity::class.java).apply {
                launch?.action?.let { action = it }
                launch?.data?.let { data = it }
                launch?.extras?.let { putExtras(it) }
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(
                    if (first) Intent.FLAG_ACTIVITY_MULTIPLE_TASK
                    else Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                )
            })
            if (first) from.finishAndRemoveTask()
        }
    }
}
