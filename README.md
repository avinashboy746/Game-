# DARK 3D — Ultimate Open World Mobile Game & APK Download Platform

**DARK 3D** combines two connected products in one repository:

1. **DARK 3D Open-World Game (`/`)** — Playable Three.js WebGL & Capacitor Android mobile game (`com.dark3d.openworld`) with a realistic Indian protagonist, multi-format 3D asset loader, racing tachometer telemetry, enterable city buildings, 5-star police pursuits, gun shop, dealership, personal safe house & garage, and customizable dual-stick touch HUD.
2. **DARK 3D Official Download Website (`/website/`)** — Standalone Vercel-ready Obsidian & Crimson launch portal featuring interactive Three.js 3D model inspection, system requirements, version history, support portal, and Android APK distribution (`/api/release`).

---

## 1. Running the Game Locally

```bash
npm install
npm run scan-assets
npm run dev
```

Open `http://localhost:3000` in your browser or click **Official Website** on the title screen to inspect the integrated portal.

---

## 2. Integrating Your Downloaded 3D Assets

Place your `.glb`, `.gltf`, `.fbx`, `.obj`, `.ktx2`, `.png`, or `.jpg` files into the corresponding folders:

- `/public/assets/models/characters/` (e.g., `player.glb` / `hero.fbx` for the protagonist)
- `/public/assets/models/cars/` (e.g., `sedan.glb`, `coupe.glb`, `suv.glb`, `hyper.glb`)
- `/public/assets/models/police/` (e.g., `police.glb` cruiser, `police_npc.glb` officer)
- `/public/assets/models/npcs/`
- `/public/assets/models/buildings/`
- `/public/assets/models/trees/`
- `/public/assets/models/weapons/`
- `/public/assets/models/environment/`
- `/public/assets/animations/`
- `/public/assets/textures/`

After adding models, regenerate `/public/assets/manifest.json`:

```bash
npm run scan-assets
```

Missing or incompatible assets are explicitly logged in **Pause → Settings → 3D Asset Manifest Status** and cleanly fall back to built-in articulated GLB models so gameplay never crashes.

---

## 3. Building the Android APK (`/android/`)

> **Note:** Compiling a signed Android `.apk` binary requires Java JDK 17+ and Android Studio / Android SDK installed on your build machine.

1. Build the latest web assets and sync into Capacitor:
   ```bash
   npm run build
   npx cap sync android
   ```
2. Open `/android` in Android Studio **or** build from CLI:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
3. See `/android/README_ANDROID_BUILD.md` for creating `android/keystore.properties` to sign production release APKs.

---

## 4. Deploying the Download Website to Vercel (`/website/`)

1. Import this repository in Vercel with **Root Directory** set to `website`.
2. Either set `DARK3D_APK_URL` in Vercel Environment Variables pointing to your hosted signed APK (GitHub Releases, Vercel Blob, S3), **or** copy your compiled APK to `website/public/releases/DARK-3D.apk`.
3. Update release version, size, and changelog anytime via Vercel env vars or the built-in **Admin Config** modal backed by `/api/release`.
