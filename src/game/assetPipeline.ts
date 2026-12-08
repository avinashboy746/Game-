import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import {
  buildNpcModel,
  buildPlayerModel,
  buildPoliceNpcModel,
  buildTreeModel,
  buildVehicleModel,
  type BuiltModelAsset,
} from './gltfFactory';
import type { AssetDiagnosticItem } from './types';

export type ModelKey = 'player' | 'npc' | 'police_npc' | 'sedan' | 'coupe' | 'suv' | 'hyper' | 'police' | 'tree';

export interface ManifestModelEntry {
  path: string;
  format?: string;
  scale?: number;
  required?: boolean;
  description?: string;
}

export interface ExtraAssetPlacement {
  path: string;
  x: number;
  z: number;
  yaw?: number;
  scale?: number;
  scene: THREE.Object3D;
}

export interface LoadedAssetBundle {
  gltfs: Record<ModelKey, GLTF>;
  glbBuffers: Record<ModelKey, ArrayBuffer>;
  diagnostics: AssetDiagnosticItem[];
  extraBuildings: ExtraAssetPlacement[];
  extraEnvironment: ExtraAssetPlacement[];
}

function exportToGlb(asset: BuiltModelAsset): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      asset.scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          const json = JSON.stringify(result);
          resolve(new TextEncoder().encode(json).buffer);
        }
      },
      (err) => reject(err),
      { binary: true, animations: asset.animations },
    );
  });
}

function parseGlb(loader: GLTFLoader, buffer: ArrayBuffer): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    loader.parse(buffer, '', resolve, reject);
  });
}

function countMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      count += 1;
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return count;
}

function normalizeModelGround(root: THREE.Object3D, scale = 1.0): void {
  root.scale.multiplyScalar(scale);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty() && isFinite(box.min.y)) {
    root.position.y -= box.min.y;
  }
}

async function tryLoadExternalModel(
  url: string,
  formatHint: string,
  scale: number,
  loaders: {
    gltfLoader: GLTFLoader;
    fbxLoader: FBXLoader;
    objLoader: OBJLoader;
  },
): Promise<{ gltf: GLTF; meshes: number; format: string }> {
  const ext = (url.split('.').pop() || formatHint || 'glb').toLowerCase();

  // Check if file exists and is not an HTML fallback (Vite SPA fallback guard!)
  const headRes = await fetch(url, { method: 'HEAD' });
  if (!headRes.ok) {
    throw new Error(`HTTP ${headRes.status} (${url} not uploaded yet)`);
  }
  const cType = headRes.headers.get('content-type') || '';
  if (cType.includes('text/html')) {
    throw new Error(`Received HTML fallback instead of ${ext.toUpperCase()} model`);
  }

  let sceneGroup: THREE.Group;
  let animations: THREE.AnimationClip[] = [];

  if (ext === 'glb' || ext === 'gltf') {
    const loaded = await loaders.gltfLoader.loadAsync(url);
    sceneGroup = loaded.scene;
    animations = loaded.animations || [];
  } else if (ext === 'fbx') {
    const fbx = await loaders.fbxLoader.loadAsync(url);
    sceneGroup = fbx;
    animations = (fbx as unknown as { animations?: THREE.AnimationClip[] }).animations || [];
  } else if (ext === 'obj') {
    sceneGroup = await loaders.objLoader.loadAsync(url);
  } else {
    throw new Error(`Unsupported 3D model format ".${ext}"`);
  }

  const meshes = countMeshes(sceneGroup);
  if (meshes === 0) {
    throw new Error(`Loaded ${ext.toUpperCase()} contains 0 meshes`);
  }

  normalizeModelGround(sceneGroup, scale);

  const syntheticGltf = {
    scene: sceneGroup,
    scenes: [sceneGroup],
    animations,
    cameras: [],
    asset: { version: '2.0', generator: 'DARK3D-AssetPipeline' },
    parser: null,
    userData: {},
  } as unknown as GLTF;

  return { gltf: syntheticGltf, meshes, format: ext };
}

export async function loadGltfGameAssets(
  renderer: THREE.WebGLRenderer,
  onProgress: (percent: number, stage: string) => void,
): Promise<LoadedAssetBundle> {
  const gltfLoader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  gltfLoader.setDRACOLoader(dracoLoader);

  const ktx2Loader = new KTX2Loader();
  ktx2Loader.setTranscoderPath('https://www.gstatic.com/basis/versioned/1.16.4/');
  ktx2Loader.detectSupport(renderer);
  gltfLoader.setKTX2Loader(ktx2Loader);

  const fbxLoader = new FBXLoader();
  const objLoader = new OBJLoader();
  const loaders = { gltfLoader, fbxLoader, objLoader };

  // Fetch /assets/manifest.json
  let manifestModels: Record<string, ManifestModelEntry> = {};
  let manifestExtrasBuildings: Array<{ path: string; x?: number; z?: number; yaw?: number; scale?: number }> = [];
  let manifestExtrasEnv: Array<{ path: string; x?: number; z?: number; yaw?: number; scale?: number }> = [];

  try {
    const res = await fetch('/assets/manifest.json', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      manifestModels = json.models || {};
      manifestExtrasBuildings = Array.isArray(json.extraBuildings) ? json.extraBuildings : [];
      manifestExtrasEnv = Array.isArray(json.extraEnvironment) ? json.extraEnvironment : [];
    }
  } catch (err) {
    console.warn('[DARK 3D AssetPipeline] Could not load /assets/manifest.json:', err);
  }

  const specs: Array<{
    key: ModelKey;
    manifestKey: string;
    defaultPath: string;
    label: string;
    builder: () => BuiltModelAsset;
  }> = [
    {
      key: 'player',
      manifestKey: 'player',
      defaultPath: '/assets/models/characters/player.glb',
      label: 'Loading Indian Protagonist 3D Rig...',
      builder: buildPlayerModel,
    },
    {
      key: 'sedan',
      manifestKey: 'sedan',
      defaultPath: '/assets/models/cars/sedan.glb',
      label: 'Loading vehicles/sedan.glb...',
      builder: () => buildVehicleModel('sedan'),
    },
    {
      key: 'coupe',
      manifestKey: 'coupe',
      defaultPath: '/assets/models/cars/coupe.glb',
      label: 'Loading vehicles/coupe.glb...',
      builder: () => buildVehicleModel('coupe'),
    },
    {
      key: 'suv',
      manifestKey: 'suv',
      defaultPath: '/assets/models/cars/suv.glb',
      label: 'Loading vehicles/suv.glb...',
      builder: () => buildVehicleModel('suv'),
    },
    {
      key: 'hyper',
      manifestKey: 'hyper',
      defaultPath: '/assets/models/cars/hyper.glb',
      label: 'Loading vehicles/hyper.glb...',
      builder: () => buildVehicleModel('hyper'),
    },
    {
      key: 'police',
      manifestKey: 'police_car',
      defaultPath: '/assets/models/police/cruiser.glb',
      label: 'Loading police/cruiser.glb...',
      builder: () => buildVehicleModel('police'),
    },
    {
      key: 'npc',
      manifestKey: 'npc',
      defaultPath: '/assets/models/npcs/citizen.glb',
      label: 'Loading npcs/citizen.glb...',
      builder: buildNpcModel,
    },
    {
      key: 'police_npc',
      manifestKey: 'police_npc',
      defaultPath: '/assets/models/police/officer.glb',
      label: 'Loading police/officer.glb...',
      builder: buildPoliceNpcModel,
    },
    {
      key: 'tree',
      manifestKey: 'tree',
      defaultPath: '/assets/models/trees/city_tree.glb',
      label: 'Loading trees/city_tree.glb...',
      builder: buildTreeModel,
    },
  ];

  const gltfs = {} as Record<ModelKey, GLTF>;
  const glbBuffers = {} as Record<ModelKey, ArrayBuffer>;
  const diagnostics: AssetDiagnosticItem[] = [];

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const basePct = 14 + Math.round((i / specs.length) * 68);
    onProgress(basePct, spec.label);

    const entry = manifestModels[spec.manifestKey];
    const targetPath = entry?.path || spec.defaultPath;
    const formatHint = entry?.format || 'glb';
    const scale = typeof entry?.scale === 'number' ? entry.scale : 1.0;

    let loadedExternal: { gltf: GLTF; meshes: number; format: string } | null = null;
    let loadErrMsg = '';

    try {
      loadedExternal = await tryLoadExternalModel(targetPath, formatHint, scale, loaders);
    } catch (err) {
      loadErrMsg = err instanceof Error ? err.message : String(err);
      if (entry?.required) {
        console.error(`[DARK 3D AssetPipeline] Required external model failed (${targetPath}):`, loadErrMsg);
      } else {
        console.info(`[DARK 3D AssetPipeline] Using built-in rigged GLB for "${spec.manifestKey}" (${loadErrMsg})`);
      }
    }

    const built = spec.builder();
    const buffer = await exportToGlb(built);
    glbBuffers[spec.key] = buffer;

    if (loadedExternal) {
      // Ensure animations exist if external mesh had none (especially for player/npc fallback retarget safety)
      if (loadedExternal.gltf.animations.length === 0 && built.animations.length > 0) {
        loadedExternal.gltf.animations = built.animations;
      }
      gltfs[spec.key] = loadedExternal.gltf;
      diagnostics.push({
        key: spec.manifestKey,
        path: targetPath,
        format: loadedExternal.format.toUpperCase(),
        status: 'external',
        message: `Loaded uploaded ${loadedExternal.format.toUpperCase()} (${loadedExternal.meshes} meshes)`,
        meshes: loadedExternal.meshes,
      });
    } else {
      const parsed = await parseGlb(gltfLoader, buffer);
      const meshes = countMeshes(parsed.scene);
      gltfs[spec.key] = parsed;
      diagnostics.push({
        key: spec.manifestKey,
        path: targetPath,
        format: formatHint.toUpperCase(),
        status: entry?.required ? 'error' : 'fallback',
        message: entry?.required
          ? `Required asset failed: ${loadErrMsg}`
          : `Built-in GLB active (upload ${targetPath} to override)`,
        meshes,
      });
    }

    await new Promise((r) => setTimeout(r, 20));
  }

  // Load any extra uploaded buildings or environment props declared in manifest.json
  const extraBuildings: ExtraAssetPlacement[] = [];
  const extraEnvironment: ExtraAssetPlacement[] = [];

  for (const item of manifestExtrasBuildings) {
    if (!item?.path) continue;
    try {
      const res = await tryLoadExternalModel(item.path, 'glb', item.scale ?? 1, loaders);
      extraBuildings.push({
        path: item.path,
        x: item.x ?? 96,
        z: item.z ?? 96,
        yaw: item.yaw ?? 0,
        scale: item.scale ?? 1,
        scene: res.gltf.scene,
      });
      diagnostics.push({
        key: `extraBuilding:${item.path}`,
        path: item.path,
        format: res.format.toUpperCase(),
        status: 'external',
        message: `Placed extra 3D building (${res.meshes} meshes)`,
        meshes: res.meshes,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[DARK 3D AssetPipeline] Extra building failed (${item.path}):`, msg);
      diagnostics.push({
        key: `extraBuilding:${item.path}`,
        path: item.path,
        format: 'MODEL',
        status: 'error',
        message: msg,
        meshes: 0,
      });
    }
  }

  for (const item of manifestExtrasEnv) {
    if (!item?.path) continue;
    try {
      const res = await tryLoadExternalModel(item.path, 'glb', item.scale ?? 1, loaders);
      extraEnvironment.push({
        path: item.path,
        x: item.x ?? 18,
        z: item.z ?? -18,
        yaw: item.yaw ?? 0,
        scale: item.scale ?? 1,
        scene: res.gltf.scene,
      });
      diagnostics.push({
        key: `extraEnv:${item.path}`,
        path: item.path,
        format: res.format.toUpperCase(),
        status: 'external',
        message: `Placed extra environment prop (${res.meshes} meshes)`,
        meshes: res.meshes,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[DARK 3D AssetPipeline] Extra prop failed (${item.path}):`, msg);
      diagnostics.push({
        key: `extraEnv:${item.path}`,
        path: item.path,
        format: 'MODEL',
        status: 'error',
        message: msg,
        meshes: 0,
      });
    }
  }

  onProgress(88, 'Constructing Expanded City, Interiors & Weather...');
  return { gltfs, glbBuffers, diagnostics, extraBuildings, extraEnvironment };
}
