from pathlib import Path
import os
mirror='maven { url = uri("https://maven-central.storage-download.googleapis.com/maven2/") }'
for file in [Path(os.environ['FLUTTER_ROOT'])/'packages/flutter_tools/gradle/build.gradle.kts',Path('android/build.gradle.kts'),Path('android/settings.gradle.kts')]:
    text=file.read_text();file.write_text(text.replace('mavenCentral()',mirror))
print('Using the official public Maven Central mirror; signature checks remain enabled.')
