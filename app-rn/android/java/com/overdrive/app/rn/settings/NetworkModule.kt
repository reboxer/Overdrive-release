package com.overdrive.app.rn.settings

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.overdrive.app.network.CellularRelay
import com.overdrive.app.network.HotspotManager
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.ui.fragment.parseHotspotDataLimit
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONObject

/**
 * OverDriveNetwork: the React Native copy of the Network & Hotspot pane (NetworkFragment). Like the classic
 * pane it only reads [HotspotManager]'s snapshot and forwards intent; the texts are built the same way.
 */
internal class NetworkModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveNetwork"

    private fun app(): Context = reactApplicationContext.applicationContext

    /** NetworkFragment.bindSnapshot: the values the page words. */
    @ReactMethod
    fun snapshot(promise: Promise) {
        IO.execute {
            val snap = try {
                HotspotManager.init(app())
                HotspotManager.snapshot()
            } catch (t: Throwable) {
                null
            }
            if (snap == null) return@execute promise.resolve(null)
            promise.resolve(toMap(snap))
        }
    }

    private fun toMap(snap: JSONObject) = Arguments.createMap().apply {
        putBoolean("enabled", snap.optBoolean("enabled", false))
        putBoolean("transitioning", snap.optBoolean("transitioning", false))
        putBoolean("warnAck", snap.optBoolean("warnAck", false))
        putString("error", snap.optString("lastError", ""))
        putString("ssid", snap.optString("activeSsid", "").ifEmpty { snap.optString("ssid", "") })
        putString("password", snap.optString("activePassword", ""))
        putDouble("dataCapMb", snap.optLong("dataCapMb", 0L).toDouble())
        putBoolean("keepAlive", snap.optBoolean("keepAlive", false))
        putBoolean("autoStartBoot", snap.optBoolean("autoStartBoot", false))
        putBoolean("proxySystemWide", snap.optBoolean("proxySystemWide", false))
        putBoolean("proxyForClients", snap.optBoolean("proxyForClients", false))
        putBoolean("clientTunnel", snap.optBoolean("clientTunnel", false))
        putInt(
            "clientTunnelPort",
            snap.optInt("clientTunnelPort", com.overdrive.app.daemon.proxy.ProxyConfiguration.CLIENT_TUNNEL_PORT),
        )
        // Where devices connect: the cellular-bound relay, not the outbound tunnel proxy. Only it gives them internet.
        putInt("relayPort", snap.optInt("relayPort", CellularRelay.PORT))
        putString("gateway", snap.optString("gateway", HotspotManager.AP_GATEWAY))
        val rx = snap.optLong("rxBytes", 0L)
        val tx = snap.optLong("txBytes", 0L)
        putDouble("rxBytes", rx.toDouble())
        putDouble("txBytes", tx.toDouble())
        putDouble("uptimeSeconds", snap.optLong("uptimeSeconds", 0L).toDouble())
        // The limit is measured against cumulative usage, not just this session.
        putDouble("usedBytes", (snap.optLong("dataUsedBytes", 0L) + rx + tx).toDouble())
        putArray(
            "clients",
            Arguments.createArray().apply {
                val arr = snap.optJSONArray("clients")
                if (arr != null) for (i in 0 until arr.length()) {
                    val c = arr.optJSONObject(i) ?: continue
                    pushMap(Arguments.createMap().apply {
                        putString("name", c.optString("name", ""))
                        putString("ip", c.optString("ip", ""))
                        putString("mac", c.optString("mac", ""))
                    })
                }
            },
        )
    }

    /** Resolves {ok, message}; a failure's message is the manager's own. */
    @ReactMethod
    fun setHotspot(on: Boolean, promise: Promise) {
        IO.execute {
            val settled = AtomicBoolean(false)
            val cb: (Boolean, String) -> Unit = { ok, msg ->
                if (settled.compareAndSet(false, true)) {
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("ok", ok)
                        putString("message", msg)
                    })
                }
            }
            if (on) HotspotManager.enable(cb) else HotspotManager.disable(cb)
        }
    }

    /** Each switch writes only its own key, as the classic bindSwitch does; warnAck records the warning was accepted. */
    @ReactMethod
    fun setSwitch(key: String, value: Boolean) {
        if (key !in SWITCH_KEYS) return
        IO.execute { HotspotManager.applySettings(mapOf(key to value), null) }
    }

    /** Resolves false when the text is not a whole number of megabytes (blank removes the limit). */
    @ReactMethod
    fun saveLimit(raw: String, promise: Promise) {
        val mb = parseHotspotDataLimit(raw.trim()) ?: return promise.resolve(false)
        IO.execute { HotspotManager.applySettings(mapOf("dataCapMb" to mb), null) }
        promise.resolve(true)
    }

    @ReactMethod
    fun resetUsage() {
        IO.execute { HotspotManager.resetUsage(null) }
    }

    /** Puts [value] on the clipboard, named [label]. */
    @ReactMethod
    fun copy(value: String, label: String, promise: Promise) {
        if (value.isEmpty()) return promise.resolve(false)
        UiThreadUtil.runOnUiThread {
            val clip = app().getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            if (clip == null) {
                promise.resolve(false)
                return@runOnUiThread
            }
            clip.setPrimaryClip(ClipData.newPlainText(label, value))
            promise.resolve(true)
        }
    }

    companion object {
        private val SWITCH_KEYS =
            setOf("keepAlive", "autoStartBoot", "proxySystemWide", "proxyForClients", "clientTunnel", "warnAck")
        private val IO = inOrder("RnNetwork")
    }
}
