# WOWKAT Android Demo

Android source project must be placed at:

`android-demo/wowkat-android/`

The APK workflow is already configured at `.github/workflows/build-wowkat-demo-apk.yml`.

## Upload from Android
1. Extract `WOWKAT-Android-Project.zip` on your phone.
2. Open this repository on GitHub and choose Add file → Upload files.
3. Upload the contents of the extracted `wowkat-android` folder into `android-demo/wowkat-android/` (keep the folder structure).
4. Commit to `main`.
5. Open Actions → Build WOWKAT Demo APK → Run workflow.
6. Download `WOWKAT-demo-debug-apk` from the completed run's Artifacts.

This is a demo/debug APK, not a Play Store release.