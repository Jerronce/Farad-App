// This is the root build.gradle.kts file for the Android part of your Flutter project.

plugins {
    // No plugins are needed here in the root build file for a standard Flutter project.
    // They are defined in the settings.gradle.kts file instead.
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

// Keep the existing Android project, but publish outputs where Flutter looks
// for APK/AAB files. The old root used Android's default nested build folder.
val sharedBuildDirectory = rootProject.layout.projectDirectory.dir("../build")
rootProject.layout.buildDirectory.set(sharedBuildDirectory)
subprojects {
    layout.buildDirectory.set(sharedBuildDirectory.dir(name))
    evaluationDependsOn(":app")
}

tasks.register("clean", Delete::class) {
    delete(rootProject.layout.buildDirectory)
}
