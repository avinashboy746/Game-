# DARK 3D Asset Directory

Drop your downloaded 3D models (`.glb`, `.gltf`, `.fbx`, `.obj`) and textures (`.png`, `.jpg`, `.ktx2`) into the matching folders:

- `models/characters/` -> `player.glb` (or `.fbx` / `.gltf` / `.obj`)
- `models/cars/` -> `sedan.glb`, `coupe.glb`, `suv.glb`, `hyper.glb`
- `models/police/` -> `cruiser.glb`, `officer.glb`
- `models/npcs/` -> `citizen.glb`
- `models/buildings/` -> custom building props
- `models/trees/` -> `city_tree.glb`
- `models/weapons/` -> `sidearm.glb`, `rifle.glb`
- `models/environment/` -> city props, barriers, streetlights
- `animations/` -> external animation clips (`.glb`, `.fbx`)
- `textures/` -> `.png`, `.jpg`, `.ktx2` textures

After uploading files, run:
```bash
npm run scan-assets
```
This automatically inspects every uploaded file and updates `public/assets/manifest.json`.
Missing or incompatible assets are reported in the in-game **Settings -> Asset Inspector** panel and seamlessly fall back to built-in articulated GLB models so the game always remains playable.
