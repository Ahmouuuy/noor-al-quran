# المكتبة الإسلامية نور القرآن (Noor Al-Quran)

Arabic Islamic library for Android: Quran with tafsir, recitation, prayer times,
azkar, hadith, creed, seerah, Hajj rites and fiqh. Works mostly offline.
No ads, no tracking, no accounts.

- Package: `com.ahmed.quranapp`
- Author: Ahmed Hassan (احمد حسن)
- License: GPL-3.0-or-later, see `LICENSE` and `NOTICE.md` for bundled content

The app is a small Android shell (`MainActivity`) around a bundled web app
(`app/src/main/assets/`). Prayer times are computed on the device.

## Build

    ./gradlew assembleRelease

Needs JDK 17 and the Android SDK (platform 34). There are no third-party Android
libraries and no Google Play Services.

## Release

Each release is tagged `v<versionName>` and matches `versionName`/`versionCode`
in `app/build.gradle`.
