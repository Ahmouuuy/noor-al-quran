# Notices

The app code (the Java wrapper, the web app in `app/src/main/assets/assets/app.js`
and `index.html`, build files, metadata) is Copyright (C) 2026 Ahmed Hassan
(احمد حسن) and licensed under the GNU GPL v3 or later (see `LICENSE`).

Bundled third-party material, kept under its own terms:

- `adhan.umd.js`: adhan-js (prayer time calculation), MIT License.
- `fonts/` and `fonts.css`: Google Fonts web fonts (Arabic families), SIL Open Font License 1.1.
- `mushaf.js`: Quran text (Uthmani, Hafs) fetched from api.alquran.cloud, which serves the Tanzil project text. Tanzil terms: https://tanzil.net/docs/Tanzil_Terms (Creative Commons Attribution; the text must be kept unmodified).
- `tafsir.js`: Tafsir al-Muyassar (King Fahd Glorious Quran Printing Complex) via api.alquran.cloud.
- `content.default.js`: classical Arabic texts (Hisn al-Muslim, Sahih al-Bukhari and Muslim, al-Tahawiyyah, Lum'at al-I'tiqad, al-Umm, Sirat Ibn Hisham, al-Bidaya wa-n-Nihaya). The texts are centuries old; the digital editions come from Arabic Wikisource (https://ar.wikisource.org, CC BY-SA 4.0) and OpenITI (https://github.com/OpenITI). Each item in the app names its book and edition.
- App icon: artwork supplied by the author.

The app fetches optional content updates and recitation audio from the network when the
user is online (islamic.network, mp3quran.net, and the author's content config).
