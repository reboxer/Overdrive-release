package com.overdrive.app.rn.core

import com.facebook.react.bridge.UiThreadUtil

/** On the main thread. Returns nothing: React Native refuses a module with a @ReactMethod that returns a value. */
internal fun onMain(work: () -> Unit) {
    UiThreadUtil.runOnUiThread(work)
}
