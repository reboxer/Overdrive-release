pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
    // React Native interface (app-rn): its Gradle plugin ships with its npm packages.
    includeBuild("app-rn/node_modules/@react-native/gradle-plugin")
}
plugins { id("com.facebook.react.settings") }
extensions.configure<com.facebook.react.ReactSettingsExtension> {
    autolinkLibrariesFromCommand(
        workingDirectory = file("app-rn"),
        lockFiles = files("app-rn/package-lock.json", "app-rn/package.json"),
    )
}
dependencyResolutionManagement {
    // React Native's plugin adds repositories to every project; these settings repositories still win.
    repositoriesMode.set(RepositoriesMode.PREFER_SETTINGS)
    repositories {
        google()
        mavenCentral()
        maven { url = uri("https://jitpack.io") }
        // sing-box library repository
        maven { url = uri("https://maven.pkg.github.com/SagerNet/sing-box") }
    }
}

rootProject.name = "Overdrive"
// Libraries in app-rn/node_modules that load the plugin themselves find it here (React Native's template has both).
includeBuild("app-rn/node_modules/@react-native/gradle-plugin")
include(":app")
// The glass widget engine, shared by the widgets overlay and the home launcher.
include(":glasskit")
// Launcher rails contract (AIDL, parcelables, client and server bases), used by :app and the launcher.
include(":launcher-contracts")
// Official builds: the companion launcher lives in the private overlay.
if (file("private/launcher/build.gradle.kts").isFile) {
    include(":launcher")
    project(":launcher").projectDir = file("private/launcher")
}
// Official builds: the car sprite baker lives in the private overlay too. Custom Layouts, compiled into :app from
// the overlay, bakes through it.
if (file("private/carbaker/build.gradle.kts").isFile) {
    include(":carbaker")
    project(":carbaker").projectDir = file("private/carbaker")
}
include(":dilink-probe")
 