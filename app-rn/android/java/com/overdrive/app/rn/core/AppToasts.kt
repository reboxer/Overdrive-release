package com.overdrive.app.rn.core

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext

/**
 * A message in the app's own style (app-rn components/toast). kind: success | error | warn | info.
 * One shown while another app opens stays an Android toast: nobody would see it here.
 */
internal fun ReactContext.showAppToast(text: AppText, kind: String) =
    emitDeviceEvent("OverDriveToast", Arguments.createMap().apply {
        putText("text", text)
        putString("kind", kind)
    })
