package com.overdrive.app.rn.core

import android.app.Activity
import android.os.Build
import android.util.Log
import android.widget.Toast
import com.overdrive.app.R
import com.overdrive.app.launcher.AdbShellExecutor
import com.overdrive.app.storage.StorageSetup

/** The app's shared-storage folders, and the permission they need. */
internal class StorageAccess(private val activity: Activity) {
    /** As MainActivity.setupStorageDirectories: the folders, and the permission when it is missing. */
    fun setUp() {
        if (StorageSetup.checkStoragePermission(activity)) {
            StorageSetup.setupDirectories()
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            askForStorage()
            return
        }
        // The legacy storage mode is enough for our own folders until all-files access is there.
        StorageSetup.setupDirectories()
        // Quietly over ADB first: some cars have no settings page for it.
        try {
            StorageSetup.tryGrantViaAppOps(activity, AdbShellExecutor(activity)) { granted ->
                if (granted) StorageSetup.setupDirectories() else askForStorage()
            }
        } catch (e: Exception) {
            Log.w(TAG, "all-files access over ADB failed: ${e.message}")
            askForStorage()
        }
    }

    private fun askForStorage() = activity.runOnUiThread {
        if (!activity.isFinishing && !activity.isDestroyed) StorageSetup.requestStoragePermission(activity)
    }

    fun onAnswer(granted: Boolean) {
        if (granted) {
            background.execute { StorageSetup.setupDirectories() }
        } else {
            Toast.makeText(activity, R.string.toast_storage_permission_required, Toast.LENGTH_LONG).show()
        }
    }

    private companion object {
        const val TAG = "StorageAccess"
    }
}
