package com.overdrive.app.rn.video

import android.content.ActivityNotFoundException
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.overdrive.app.auth.PinSession
import com.overdrive.app.rn.RemoteReactNativeActivity
import com.overdrive.app.rn.core.background
import com.overdrive.app.rn.core.inOrder
import com.overdrive.app.storage.ExternalStorageCleaner
import java.io.File
import java.io.IOException
import java.nio.file.Files
import java.nio.file.LinkOption
import java.nio.file.attribute.BasicFileAttributes

/** OverDriveFactoryDvr: the clips BYD's own dashcam keeps on the microSD card. Lists and copies, never modifies. */
internal class FactoryDvrModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OverDriveFactoryDvr"

    @ReactMethod
    fun scan(promise: Promise) {
        background.execute {
            try {
                promise.resolve(describe(ExternalStorageCleaner.scanFactoryVideosReadOnly()))
            } catch (t: Throwable) {
                promise.reject("scan", t.message ?: "", t)
            }
        }
    }

    private fun describe(found: ExternalStorageCleaner.FactoryVideoSnapshot): WritableMap = Arguments.createMap().apply {
        putString("status", found.status.name)
        putString("folder", found.directory)
        putInt("total", found.totalFound)
        putBoolean("partial", found.partial)
        putArray("clips", Arguments.createArray().apply {
            found.videos.forEach { v ->
                pushMap(Arguments.createMap().apply {
                    putString("path", v.file.absolutePath)
                    putString("name", v.file.name)
                    putString("relativePath", v.relativePath)
                    putDouble("size", v.sizeBytes.toDouble())
                    putDouble("modified", v.modifiedMs.toDouble())
                })
            }
        })
    }

    /** Asks where a copy goes: the new document, or null when nothing was picked. Rejects without a file picker. */
    @ReactMethod
    fun pickDestination(name: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val activity = context.currentActivity as? ComponentActivity
                ?: return@runOnUiThread promise.reject("no_picker", "")
            var launcher: ActivityResultLauncher<String>? = null
            launcher = activity.activityResultRegistry.register(
                "factoryDvrCopy", ActivityResultContracts.CreateDocument("video/*")
            ) { uri ->
                launcher?.unregister()
                promise.resolve(uri?.toString())
            }
            try {
                launcher.launch(name)
                // The picker is OverDrive's own detour, not the user leaving: keep the PIN session.
                if (activity !is RemoteReactNativeActivity) PinSession.expectReturn(SAVE_RETURN_GRACE_MS)
            } catch (e: ActivityNotFoundException) {
                launcher.unregister()
                promise.reject("no_picker", "")
            }
        }
    }

    /** True once the copy is written; a failed one is removed. */
    @ReactMethod
    fun copy(path: String, destination: String, promise: Promise) {
        COPY.execute {
            val target = Uri.parse(destination)
            val done = runCatching { copyOriginal(File(path), target) }.isSuccess
            // Only the document the picker just created is removed; the source is never touched.
            if (!done) runCatching { DocumentsContract.deleteDocument(context.contentResolver, target) }
            promise.resolve(done)
        }
    }

    private fun copyOriginal(source: File, destination: Uri) {
        val attrs = Files.readAttributes(source.toPath(), BasicFileAttributes::class.java, LinkOption.NOFOLLOW_LINKS)
        if (!attrs.isRegularFile) throw IOException("Not a regular file")
        source.inputStream().use { input ->
            val target = context.contentResolver.openFileDescriptor(destination, "w")
                ?: throw IOException("Cannot open the destination")
            ParcelFileDescriptor.AutoCloseOutputStream(target).use { output ->
                input.copyTo(output, COPY_BUFFER_BYTES)
                output.flush()
                // A USB stick may be pulled right after "Saved"; pipes from cloud providers can't sync.
                runCatching { output.fd.sync() }
            }
        }
    }

    private companion object {
        const val SAVE_RETURN_GRACE_MS = 5 * 60_000L
        const val COPY_BUFFER_BYTES = 256 * 1024
        val COPY = inOrder("FactoryDvrCopy")
    }
}
