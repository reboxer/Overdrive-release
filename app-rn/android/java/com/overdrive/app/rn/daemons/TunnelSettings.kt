package com.overdrive.app.rn.daemons

import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import com.overdrive.app.config.CloudflaredPaidConfig
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.daemon.CameraDaemon
import com.overdrive.app.launcher.TunnelLauncher
import com.overdrive.app.ui.daemon.WireGuardImport
import com.overdrive.app.ui.model.DaemonStatus
import com.overdrive.app.ui.model.DaemonType
import com.overdrive.app.ui.model.TunnelDisplayPolicy
import com.overdrive.app.ui.viewmodel.DaemonsViewModel
import java.net.Inet4Address
import java.net.NetworkInterface

/**
 * The app-side work of the tunnel setup dialogs (CloudflaredPaidConfig.showSettingsDialog and
 * WireGuardSettingsDialog), without their interface. The WireGuard config itself goes to the daemon over HTTP.
 */
internal object TunnelSettings {

    /** Applies saved Cloudflared settings: a running tunnel restarts, so it gets a new URL. Blocking. */
    fun applyCloudflared(vm: DaemonsViewModel) {
        Thread.sleep(200)
        // New settings deserve a prompt retry, not the failure backoff.
        TunnelLauncher.resetAutoStartBackoff()
        val status = vm.getState(DaemonType.CLOUDFLARED_TUNNEL)?.status
        if (status == DaemonStatus.RUNNING || status == DaemonStatus.STARTING) {
            vm.stopDaemon(DaemonType.CLOUDFLARED_TUNNEL)
            Thread.sleep(500)
            vm.startDaemon(DaemonType.CLOUDFLARED_TUNNEL)
        } else {
            vm.refreshDaemonStatus(DaemonType.CLOUDFLARED_TUNNEL)
        }
    }

    /** The stored settings, read fresh. Blocking. */
    fun cloudflared(): Pair<Boolean, String> {
        UnifiedConfigManager.forceReload()
        return CloudflaredPaidConfig.isPaidVersion() to CloudflaredPaidConfig.getToken()
    }

    /** After a config was saved: start the tunnel, unless it runs and reloads the config itself. Main thread. */
    fun wireGuardSaved(vm: DaemonsViewModel, running: Boolean) {
        if (!running) {
            vm.daemonStartupManager?.onDaemonToggled(DaemonType.WIREGUARD_TUNNEL, true)
            vm.startDaemon(DaemonType.WIREGUARD_TUNNEL)
        }
        vm.refreshDaemonStatus(DaemonType.WIREGUARD_TUNNEL)
    }

    /** After the config was deleted. Main thread. */
    fun wireGuardDeleted(vm: DaemonsViewModel) {
        vm.stopDaemon(DaemonType.WIREGUARD_TUNNEL)
        vm.daemonStartupManager?.onDaemonToggled(DaemonType.WIREGUARD_TUNNEL, false)
        vm.refreshDaemonStatus(DaemonType.WIREGUARD_TUNNEL)
    }

    /** The clipboard's text, or null. A private key does not stay on the clipboard. Main thread. */
    fun takeConfigFromClipboard(context: Context): String? {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return null
        val clip = clipboard.primaryClip?.takeIf { it.itemCount > 0 } ?: return null
        val text = clip.getItemAt(0).coerceToText(context)?.toString()
        if (text.isNullOrBlank()) return null
        if (text.contains("PrivateKey", ignoreCase = true)) clipboard.clearPrimaryClip()
        return text
    }

    /** A picked file as (outcome, config text): "text", "too_large", "no_qr" or "unreadable". Blocking. */
    fun readConfig(context: Context, uri: Uri): Pair<String, String?> =
        when (val result = WireGuardImport.read(context, uri)) {
            is WireGuardImport.Result.Text -> "text" to result.text
            WireGuardImport.Result.TooLarge -> "too_large" to null
            WireGuardImport.Result.NoQr -> "no_qr" to null
            WireGuardImport.Result.Unreadable -> "unreadable" to null
        }

    /** Where a phone reaches the car's dashboard: an active tunnel (https first), else the LAN or hotspot address. */
    fun dashboardUrl(vm: DaemonsViewModel): String? {
        val states = vm.daemonStates.value
        val active = listOf(
            vm.cloudflaredController.tunnelUrl.value to DaemonType.CLOUDFLARED_TUNNEL,
            vm.zrokController.tunnelUrl.value to DaemonType.ZROK_TUNNEL,
            vm.tailscaleController.tunnelUrl.value to DaemonType.TAILSCALE_TUNNEL,
        ).filter { (url, type) -> TunnelDisplayPolicy.isActiveUrl(url, states?.get(type)?.status) }
            .map { it.first!!.trim().trimEnd('/') }
        // https first: the config crosses this link.
        return active.firstOrNull { it.startsWith("https://") }
            ?: active.firstOrNull()
            ?: lanAddress()?.let { "http://$it:${CameraDaemon.HTTP_PORT}" }
    }

    /** Private IPv4 of the Wi-Fi / hotspot interface; mobile-data interfaces are skipped. */
    private fun lanAddress(): String? {
        val candidates = mutableListOf<Pair<String, String>>()
        try {
            for (iface in NetworkInterface.getNetworkInterfaces()) {
                if (!iface.isUp || iface.isLoopback) continue
                val name = iface.name.lowercase()
                if (SKIPPED_INTERFACES.any { name.startsWith(it) }) continue
                for (addr in iface.inetAddresses) {
                    if (addr is Inet4Address && addr.isSiteLocalAddress) {
                        candidates.add(name to addr.hostAddress.orEmpty())
                    }
                }
            }
        } catch (_: Exception) {
            return null
        }
        val preferred = candidates.firstOrNull { (name, _) ->
            name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")
        }
        return (preferred ?: candidates.firstOrNull())?.second?.takeIf { it.isNotEmpty() }
    }

    private val SKIPPED_INTERFACES = listOf("rmnet", "ccmni", "ppp", "tun", "tailscale")
}
