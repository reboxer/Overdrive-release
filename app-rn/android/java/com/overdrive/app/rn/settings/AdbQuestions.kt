package com.overdrive.app.rn.settings

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.overdrive.app.rn.core.AppText
import com.overdrive.app.rn.core.putText

/**
 * The pane asks the confirmations itself (components/dialog); the work waits here until it answers. Main thread only.
 */
internal class AdbQuestions {
    private var request: Promise? = null

    /** Runs [block] and resolves [promise] with the question it asked, or null. */
    fun during(promise: Promise, block: () -> Unit) {
        request = promise
        try {
            block()
        } finally {
            request?.resolve(null)
            request = null
        }
    }

    fun ask(title: String, body: String, positive: String, onConfirm: () -> Unit) {
        val promise = request ?: return
        request = null
        val token = next++
        WAITING[token] = onConfirm
        promise.resolve(Arguments.createMap().apply {
            putInt("token", token)
            putText("title", AppText(title))
            putText("message", AppText(body))
            putText("confirmLabel", AppText(positive))
        })
    }

    /** The confirmed work runs, a refusal drops it. */
    fun answer(token: Int, confirmed: Boolean) {
        val work = WAITING.remove(token) ?: return
        if (confirmed) work()
    }

    private companion object {
        val WAITING = HashMap<Int, () -> Unit>()
        var next = 1
    }
}
