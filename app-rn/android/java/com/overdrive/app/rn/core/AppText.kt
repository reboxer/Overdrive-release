package com.overdrive.app.rn.core

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

/** A text of app-rn's own, by its name in i18n/locales; the page puts it in its language (i18n/appText.ts). */
internal class AppText private constructor(private val fill: WritableMap.() -> Unit) {
    /** [values]: what its {name}s stand for; one can be such a text itself. */
    constructor(key: String, vararg values: Pair<String, Any>) : this({
        putString("key", key)
        putMap("values", Arguments.createMap().apply {
            for ((name, value) in values) {
                if (value is AppText) putMap(name, value.toMap()) else putString(name, value.toString())
            }
        })
    })

    fun toMap(): WritableMap = Arguments.createMap().apply(fill)

    companion object {
        /** Words from elsewhere (a service, a file), shown as they are. */
        fun plain(text: String) = AppText { putString("text", text) }

        /** Several, one after another. */
        fun of(parts: List<AppText>, between: String = "\n") = AppText {
            putArray("parts", Arguments.createArray().apply { parts.forEach { pushMap(it.toMap()) } })
            putString("between", between)
        }
    }
}

internal fun WritableMap.putText(name: String, text: AppText?) = putMap(name, text?.toMap())
