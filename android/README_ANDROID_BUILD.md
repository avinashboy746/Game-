# DARK 3D — Android APK & Release Build Guide

This directory contains the native **Capacitor Android Studio** project for **DARK 3D** (`com.dark3d.openworld`, version `2.4.0`).

> **Note:** Compiling `.apk` or `.aab` binaries requires **JDK 17+** and the **Android SDK** (via Android Studio or Android Command-Line Tools).

## 1. Sync Web Game & 3D Assets into Android
From the root repository:
```bash
npm run scan-assets
npm run cap:sync
```
This copies the production WebGL build and all `/public/assets/` 3D models into `android/app/src/main/assets/public` for **100% offline mobile gameplay**.

## 2. Create a Release Signing Keystore
From the `android/` directory:
```bash
keytool -genkey -v -keystore dark3d-release.keystore \
  -alias dark3d -keyalg RSA -keysize 2048 -validity 10000
```
Create `android/keystore.properties` (never commit this file to Git):
```properties
storeFile=dark3d-release.keystore
storePassword=YOUR_KEYSTORE_PASSWORD
keyAlias=dark3d
keyPassword=YOUR_KEY_PASSWORD
```

## 3. Build the Signed Android APK
```bash
cd android
./gradlew assembleRelease
```
Your signed APK will be output to:
`android/app/build/outputs/apk/release/app-release.apk`

For a quick debug APK during testing:
```bash
cd android
./gradlew assembleDebug
```
Output: `android/app/build/outputs/apk/debug/app-debug.apk`
