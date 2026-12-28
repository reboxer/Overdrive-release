// Loads the Android and Kotlin plugins once for every module. React Native's Gradle plugin (app-rn) needs them
// on the same classpath as its own, and its autolinked libraries (app-rn/node_modules) apply it by id.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.android) apply false
    id("com.facebook.react") apply false
}

// Where the libraries in app-rn/node_modules look for react-native (some read it here, some in :app).
extra["REACT_NATIVE_NODE_MODULES_DIR"] = file("app-rn/node_modules/react-native").absolutePath
// The same SDKs as :app for those libraries, which otherwise fall back to their own old defaults.
extra["compileSdkVersion"] = 36
extra["minSdkVersion"] = 28
extra["targetSdkVersion"] = 36
extra["kotlinVersion"] = libs.versions.kotlin.get()

// React Native's libraries (app-rn/node_modules) build for Java 17, as React Native would set it; OverDrive's own
// modules keep their Java target (react.internal.disableJavaVersionAlignment in gradle.properties).
subprojects {
    if (!projectDir.startsWith(rootDir.resolve("app-rn"))) return@subprojects
    pluginManager.withPlugin("com.android.library") {
        extensions.getByType(com.android.build.api.variant.LibraryAndroidComponentsExtension::class.java)
            .finalizeDsl {
                it.compileOptions.sourceCompatibility = JavaVersion.VERSION_17
                it.compileOptions.targetCompatibility = JavaVersion.VERSION_17
                // Reanimated moves and fades views directly: by default every frame rebuilds the whole view tree,
                // which holds up React's own updates. It reads this from a package.json that isn't in this repo.
                if (project.name == "react-native-reanimated") {
                    val cmake = it.defaultConfig.externalNativeBuild.cmake.arguments
                    val flags = cmake.map { flag ->
                        flag.replace(
                            "[ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS:false]",
                            "[ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS:true]",
                        )
                    }
                    check(flags != cmake) { "Reanimated's build flags have changed" }
                    cmake.clear()
                    cmake.addAll(flags)
                }
            }
    }
    pluginManager.withPlugin("org.jetbrains.kotlin.android") {
        extensions.getByType(org.jetbrains.kotlin.gradle.dsl.KotlinAndroidProjectExtension::class.java)
            .jvmToolchain(17)
    }
}
