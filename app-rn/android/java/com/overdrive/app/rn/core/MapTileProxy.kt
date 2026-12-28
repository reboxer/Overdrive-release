package com.overdrive.app.rn.core

import android.content.Context
import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider
import com.overdrive.app.mqtt.ProxyHelper
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Proxy
import java.net.ProxySelector
import java.net.SocketAddress
import java.net.URI
import okhttp3.OkHttpClient

/** Map tiles take the classic WebView's route: the app's local proxy while it runs, then a direct connection.
 * Every other request keeps the system's own proxy choice. */
internal object MapTileProxy {
    private const val TILE_HOST = "tile.openstreetmap.de"
    private const val PROXY_PORT = 8119
    // The one the classic interface sends for tiles.
    private const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android 7.1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0 Safari/537.36"

    fun install(context: Context) = OkHttpClientProvider.setOkHttpClientFactory(object : OkHttpClientFactory {
        override fun createNewNetworkModuleClient(): OkHttpClient =
            OkHttpClientProvider.createClientBuilder(context)
                .proxySelector(Selector)
                .addInterceptor { chain ->
                    val request = chain.request()
                    chain.proceed(
                        if (request.url.host == TILE_HOST) request.newBuilder().header("User-Agent", USER_AGENT).build()
                        else request,
                    )
                }
                .build()
    })

    private object Selector : ProxySelector() {
        override fun select(uri: URI): List<Proxy> {
            if (uri.host != TILE_HOST) return getDefault()?.select(uri) ?: listOf(Proxy.NO_PROXY)
            if (!ProxyHelper.isEgressProxyAvailable()) return listOf(Proxy.NO_PROXY)
            val address = InetSocketAddress("127.0.0.1", PROXY_PORT)
            return listOf(Proxy(Proxy.Type.HTTP, address), Proxy(Proxy.Type.SOCKS, address), Proxy.NO_PROXY)
        }

        override fun connectFailed(uri: URI, address: SocketAddress, error: IOException) {
            if (uri.host != TILE_HOST) getDefault()?.connectFailed(uri, address, error)
        }
    }
}
