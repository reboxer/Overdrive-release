package com.overdrive.app.rn

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.overdrive.app.rn.car.CarSceneManager
import com.overdrive.app.rn.car.DashboardModule
import com.overdrive.app.rn.car.HardwareKeysModule
import com.overdrive.app.rn.car.RoadSenseModule
import com.overdrive.app.rn.car.VehicleInfoModule
import com.overdrive.app.rn.car.VoiceAudioModule
import com.overdrive.app.rn.core.DownloadsModule
import com.overdrive.app.rn.core.InterfaceModeModule
import com.overdrive.app.rn.core.LinksModule
import com.overdrive.app.rn.core.PinLockModule
import com.overdrive.app.rn.core.SessionModule
import com.overdrive.app.rn.core.StorageModule
import com.overdrive.app.rn.daemons.DaemonLogsModule
import com.overdrive.app.rn.daemons.DaemonsModule
import com.overdrive.app.rn.daemons.TunnelAccountsModule
import com.overdrive.app.rn.diagnostics.CameraMappingModule
import com.overdrive.app.rn.diagnostics.DiagnosticsModule
import com.overdrive.app.rn.projection.ClusterMirrorManager
import com.overdrive.app.rn.projection.ProjectionModule
import com.overdrive.app.rn.settings.AdbSettingsModule
import com.overdrive.app.rn.settings.AppearanceModule
import com.overdrive.app.rn.settings.BackupModule
import com.overdrive.app.rn.settings.BydBarModule
import com.overdrive.app.rn.settings.LauncherModule
import com.overdrive.app.rn.settings.NetworkModule
import com.overdrive.app.rn.settings.OverlayModule
import com.overdrive.app.rn.settings.SettingsModule
import com.overdrive.app.rn.setup.OnboardingModule
import com.overdrive.app.rn.setup.SetupGuideModule
import com.overdrive.app.rn.setup.VehicleSetupModule
import com.overdrive.app.rn.video.FactoryDvrModule
import com.overdrive.app.rn.video.LiveVideoManager
import com.overdrive.app.rn.video.RecordingVideoManager
import com.overdrive.app.rn.video.RecordingsModule
import com.overdrive.app.rn.video.TimelineModule
import com.overdrive.app.rn.video.TimelineSlotManager
import com.overdrive.app.rn.video.TimelineStage

/** Everything app-rn gets from the app: its native modules and views. [remote]: the copy Remote Dev View shows. */
internal class OverDrivePackage(private val remote: Boolean) : ReactPackage {
    private val timeline = TimelineStage()

    // React Native's legacy-module interop still loads modules this way under the new architecture.
    @Suppress("OVERRIDE_DEPRECATION")
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(
            InterfaceModeModule(context, remote),
            SessionModule(context),
            DownloadsModule(context),
            PinLockModule(context),
            LinksModule(context),
            StorageModule(context),
            BackupModule(context),
            AppearanceModule(context),
            SettingsModule(context),
            OverlayModule(context),
            AdbSettingsModule(context),
            NetworkModule(context),
            LauncherModule(context),
            BydBarModule(context),
            DaemonsModule(context),
            TunnelAccountsModule(context),
            DaemonLogsModule(context),
            DiagnosticsModule(context),
            CameraMappingModule(context),
            RecordingsModule(context),
            FactoryDvrModule(context),
            TimelineModule(context, timeline),
            ProjectionModule(context),
            VehicleInfoModule(context),
            DashboardModule(context),
            HardwareKeysModule(context),
            RoadSenseModule(context),
            VoiceAudioModule(context),
            OnboardingModule(context),
            VehicleSetupModule(context),
            SetupGuideModule(context),
        )

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        listOf(
            LiveVideoManager(),
            RecordingVideoManager(),
            TimelineSlotManager("OverDriveTimelineVideo", timeline, TimelineStage.VIDEO),
            TimelineSlotManager("OverDriveTimelineStrip", timeline, TimelineStage.STRIP),
            ClusterMirrorManager(),
            CarSceneManager(),
        )
}
