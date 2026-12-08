# DARK 3D — Official Download Website & APK Release Dashboard

Standalone Vercel-ready landing page, live Three.js 3D model showcase, and Android APK distribution dashboard for **DARK 3D**.

## Features

- **All 9 Sections**: Hero, About Game, Features, In-Engine Screenshots (with Lightbox), Live WebGL 3D Model Viewer (`OrbitControls` + Wireframe toggle), System Requirements, APK Download Dashboard, Version History, and Player Support Form.
- **Serverless Release API (`/api/release`)**: Serves release metadata from Vercel Environment Variables (`DARK3D_APK_URL`, `DARK3D_VERSION`, `DARK3D_APK_SIZE`, `DARK3D_RELEASE_DATE`, `DARK3D_MIN_ANDROID`, `DARK3D_CHANGELOG`) or automatically detects `website/public/releases/DARK-3D.apk`.
- **Admin Config Panel**: Update APK download link, version tag, size, and release notes on the fly.

## Hosting Your Android APK

Option A (Recommended for large APKs):
1. Build your signed release APK in the root `/android` project (`./gradlew assembleRelease`).
2. Upload `DARK-3D-v2.4.0.apk` to GitHub Releases, Vercel Blob, or Cloudflare R2.
3. Set `DARK3D_APK_URL` in your Vercel project Environment Variables (or save it inside **Admin Config**).

Option B (Static hosting inside Vercel):
1. Copy your compiled APK to `website/public/releases/DARK-3D.apk`.
2. Deploy `/website` to Vercel — `/api/release` automatically serves `/releases/DARK-3D.apk` with `application/vnd.android.package-archive` headers configured in `vercel.json`.

## Local Development & Vercel Deploy

```bash
cd website
npm install
npm run dev
# Production check:
npm run build
```

When deploying on Vercel, set the **Root Directory** to `website`.
