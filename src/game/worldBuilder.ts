import * as THREE from 'three';
import type { LoadedAssetBundle } from './assetPipeline';
import { buildDetailedWeaponMesh } from './gltfFactory';
import type { ProceduralTextureSet } from './proceduralTextures';
import type { AABBCollider, InteractionKind, WeatherMode } from './types';

export interface PickupItem {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  cooldown: number;
}

export interface LootItem {
  id: string;
  kind: 'cash' | 'armor' | 'medkit' | 'ammo';
  label: string;
  amount: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  cooldown: number;
}

export interface InteractiveZone {
  id: string;
  kind: InteractionKind;
  label: string;
  x: number;
  z: number;
  radius: number;
  sitYaw?: number;
  sitY?: number;
}

export interface BuildingZone {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SwingingDoor {
  pivot: THREE.Group;
  x: number;
  z: number;
  openAngle: number;
  currentAngle: number;
}

export interface WorldBuildResult {
  colliders: AABBCollider[];
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number; kind: 'building' | 'house' | 'special'; label?: string }>;
  pickups: PickupItem[];
  lootItems: LootItem[];
  interactiveZones: InteractiveZone[];
  buildingZones: BuildingZone[];
  doors: SwingingDoor[];
  roadCoords: number[];
  blockCenters: number[];
  cityLimit: number;
  sunLight: THREE.DirectionalLight;
  updateEnvironment: (weather: WeatherMode, focusX: number, focusZ: number, dt: number) => void;
  dispose: () => void;
}

const BLOCK_CENTERS = [-144, -96, -48, 0, 48, 96, 144];
const ROAD_COORDS = [-168, -120, -72, -24, 24, 72, 120, 168];
const ROAD_WIDTH = 12;
const BLOCK_SIZE = 36;
const CITY_LIMIT = 174;

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeSignTexture(title: string, subtitle: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = accentHex;
  ctx.font = '900 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 60);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildOpenWorldCity(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  assets: LoadedAssetBundle,
): WorldBuildResult {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'CityWorld';
  scene.add(worldGroup);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // 1. Permanent Bright Daytime Sky Dome + Sun
  const skyGeo = trackGeo(new THREE.SphereGeometry(560, 28, 18));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1d6fe8) },
        midColor: { value: new THREE.Color(0x60a5fa) },
        horizonColor: { value: new THREE.Color(0xdbeafe) },
        sunColor: { value: new THREE.Color(0xfffbeb) },
        sunDir: { value: new THREE.Vector3(0.58, 0.72, -0.45).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.3, h));
          col = mix(col, topColor, smoothstep(0.25, 0.85, h));
          float sunDot = max(dot(normalize(vWorldDir), sunDir), 0.0);
          col += sunColor * pow(sunDot, 26.0) * 0.45;
          col += vec3(1.0, 0.98, 0.92) * smoothstep(0.9985, 0.9996, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  worldGroup.add(new THREE.Mesh(skyGeo, skyMat));

  const fog = new THREE.FogExp2(0xdbeafe, 0.0024);
  scene.fog = fog;

  // 2. Permanent Bright Sunlight Rig
  const hemiLight = new THREE.HemisphereLight(0xbbe1ff, 0x3b4252, 1.05);
  hemiLight.position.set(0, 90, 0);
  worldGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffcf5, 2.45);
  sunLight.position.set(85, 110, -75);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 240;
  const d = 58;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  worldGroup.add(sunLight);
  worldGroup.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
  rimLight.position.set(-70, 40, 80);
  worldGroup.add(rimLight);

  // 3. Extended Sunlit Terrain + Mountain Horizon Ring
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(1050, 1050));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x385239, roughness: 0.95, metalness: 0.02 }),
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  worldGroup.add(outerGround);

  const ridgeGeo = trackGeo(new THREE.ConeGeometry(34, 46, 6));
  const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x52657a, roughness: 0.9, metalness: 0.05 }));
  const ridgeCount = 44;
  const ridgeInst = new THREE.InstancedMesh(ridgeGeo, ridgeMat, ridgeCount);
  const dummy = new THREE.Object3D();
  const rng = seededRandom(42069);
  for (let i = 0; i < ridgeCount; i++) {
    const angle = (i / ridgeCount) * Math.PI * 2;
    const dist = 310 + rng() * 65;
    dummy.position.set(Math.cos(angle) * dist, 18, Math.sin(angle) * dist);
    dummy.rotation.y = rng() * Math.PI;
    dummy.scale.set(1.3 + rng() * 1.4, 0.8 + rng() * 1.6, 1.3 + rng() * 1.4);
    dummy.updateMatrix();
    ridgeInst.setMatrixAt(i, dummy.matrix);
  }
  ridgeInst.computeBoundingSphere();
  worldGroup.add(ridgeInst);

  // 4. Asphalt Roads & Crosswalks
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltRoad,
      roughness: 0.82,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const intMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.intersectionRoad,
      roughness: 0.8,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  const segGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, BLOCK_SIZE));
  segGeo.rotateX(-Math.PI / 2);

  const segCount = ROAD_COORDS.length * BLOCK_CENTERS.length;
  const nsRoads = new THREE.InstancedMesh(segGeo, roadMat, segCount);
  nsRoads.receiveShadow = true;
  let idx = 0;
  for (const rx of ROAD_COORDS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(rx, 0.01, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      nsRoads.setMatrixAt(idx++, dummy.matrix);
    }
  }
  nsRoads.computeBoundingSphere();
  worldGroup.add(nsRoads);

  const ewRoads = new THREE.InstancedMesh(segGeo, roadMat, segCount);
  ewRoads.receiveShadow = true;
  idx = 0;
  for (const rz of ROAD_COORDS) {
    for (const bx of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.012, rz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ewRoads.setMatrixAt(idx++, dummy.matrix);
    }
  }
  ewRoads.computeBoundingSphere();
  worldGroup.add(ewRoads);

  const intGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH));
  intGeo.rotateX(-Math.PI / 2);
  const intMesh = new THREE.InstancedMesh(intGeo, intMat, ROAD_COORDS.length * ROAD_COORDS.length);
  intMesh.receiveShadow = true;
  idx = 0;
  for (const rx of ROAD_COORDS) {
    for (const rz of ROAD_COORDS) {
      dummy.position.set(rx, 0.02, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      intMesh.setMatrixAt(idx++, dummy.matrix);
    }
  }
  intMesh.computeBoundingSphere();
  worldGroup.add(intMesh);

  // 5. Sidewalk Blocks
  const sidewalkTex = textures.sidewalk.clone();
  sidewalkTex.repeat.set(6, 6);
  sidewalkTex.needsUpdate = true;
  disposableTexs.push(sidewalkTex);
  const sidewalkGeo = trackGeo(new THREE.BoxGeometry(BLOCK_SIZE, 0.14, BLOCK_SIZE));
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.88, metalness: 0.05 }),
  );
  const sidewalkInst = new THREE.InstancedMesh(
    sidewalkGeo,
    sidewalkMat,
    BLOCK_CENTERS.length * BLOCK_CENTERS.length,
  );
  sidewalkInst.receiveShadow = true;
  idx = 0;
  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      dummy.position.set(bx, 0.04, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sidewalkInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  sidewalkInst.computeBoundingSphere();
  worldGroup.add(sidewalkInst);

  // Shared Materials (bright daytime balance)
  const skyscraperMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.skyscraperFacade,
      emissive: 0x0f172a,
      emissiveMap: textures.skyscraperFacade,
      emissiveIntensity: 0.14,
      roughness: 0.36,
      metalness: 0.55,
    }),
  );
  const darkConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.12 }),
  );
  const interiorFloorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.08 }),
  );
  const interiorWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75, metalness: 0.05 }),
  );
  const glassDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.75,
    }),
  );
  const neonTrimCyan = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 1.1, roughness: 0.25 }),
  );
  const neonTrimAmber = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.1, roughness: 0.25 }),
  );
  const neonTrimRose = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.1, roughness: 0.25 }),
  );
  const neonTrimEmerald = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.1, roughness: 0.25 }),
  );
  const houseWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.houseFacade,
      roughness: 0.76,
      metalness: 0.04,
    }),
  );
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72, metalness: 0.1 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.9, metalness: 0.02 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.76, metalness: 0.05 }));

  const colliders: AABBCollider[] = [];
  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; kind: 'building' | 'house' | 'special'; label?: string }> = [];
  const interactiveZones: InteractiveZone[] = [];
  const buildingZones: BuildingZone[] = [];
  const doors: SwingingDoor[] = [];
  const lootItems: LootItem[] = [];
  const treePositions: Array<{ x: number; z: number; scale: number }> = [];

  // Shared Loot Crate builder
  const lootCrateGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.55, 0.7));
  const lootRingGeo = trackGeo(new THREE.TorusGeometry(0.55, 0.045, 8, 20));
  const lootMaterials: Record<LootItem['kind'], THREE.Material> = {
    cash: trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.25 })),
    armor: trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.25 })),
    medkit: trackMat(new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 1.1, metalness: 0.4, roughness: 0.3 })),
    ammo: trackMat(new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.25 })),
  };

  const spawnLootCrate = (id: string, kind: LootItem['kind'], x: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.52, z);
    const box = new THREE.Mesh(lootCrateGeo, lootMaterials[kind]);
    box.castShadow = true;
    const ring = new THREE.Mesh(lootRingGeo, lootMaterials[kind]);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.25;
    g.add(box, ring);
    worldGroup.add(g);

    const cfg: Record<LootItem['kind'], { label: string; amount: number }> = {
      cash: { label: 'Cash Stash (+$450)', amount: 450 },
      armor: { label: 'Body Armor (+50 Shield)', amount: 50 },
      medkit: { label: 'First Aid Kit (+45 HP)', amount: 45 },
      ammo: { label: 'Ammo Supply (+30 Rounds)', amount: 30 },
    };

    lootItems.push({
      id,
      kind,
      label: cfg[kind].label,
      amount: cfg[kind].amount,
      mesh: g,
      x,
      z,
      cooldown: 0,
    });
  };

  const addBench = (bx: number, bz: number, yaw: number, id: string) => {
    const g = new THREE.Group();
    g.position.set(bx, 0.11, bz);
    g.rotation.y = yaw;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.12, 0.65)), woodMat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.55, 0.1)), woodMat);
    back.position.set(0, 0.75, -0.27);
    const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.45, 0.58)), darkConcreteMat);
    legL.position.set(-0.85, 0.225, 0);
    const legR = legL.clone();
    legR.position.x = 0.85;
    g.add(seat, back, legL, legR);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    worldGroup.add(g);
    interactiveZones.push({
      id,
      kind: 'bench',
      label: 'Sit on Bench',
      x: bx,
      z: bz,
      radius: 2.1,
      sitYaw: yaw,
      sitY: 0.11,
    });
  };

  const addEnterableBuilding = (opts: {
    name: string;
    cx: number;
    cz: number;
    w: number;
    d: number;
    h: number;
    signTitle: string;
    signSubtitle: string;
    accentColor: string;
    accentMat: THREE.Material;
    mapLabel: string;
  }) => {
    const { name, cx, cz, w, d: depth, h, signTitle, signSubtitle, accentColor, accentMat, mapLabel } = opts;
    const wallT = 0.45;
    const doorW = 3.8;
    const doorH = 3.2;

    const group = new THREE.Group();
    group.position.set(cx, 0.11, cz);
    worldGroup.add(group);

    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, depth)), interiorFloorMat);
    floor.position.y = 0.04;
    floor.receiveShadow = true;
    group.add(floor);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.4, 0.4, depth + 0.4)), darkConcreteMat);
    roof.position.y = h + 0.2;
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, 0.24, depth + 0.5)), accentMat);
    trim.position.y = h + 0.44;
    group.add(trim);

    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, wallT)), interiorWallMat);
    backWall.position.set(0, h / 2, -depth / 2 + wallT / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT, h, depth)), interiorWallMat);
    leftWall.position.set(-w / 2 + wallT / 2, h / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = leftWall.clone();
    rightWall.position.x = w / 2 - wallT / 2;
    group.add(leftWall, rightWall);

    const sideFrontW = (w - doorW) / 2;
    const fLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sideFrontW, h, wallT)), interiorWallMat);
    fLeft.position.set(-w / 2 + sideFrontW / 2, h / 2, depth / 2 - wallT / 2);
    fLeft.castShadow = true;
    const fRight = fLeft.clone();
    fRight.position.x = w / 2 - sideFrontW / 2;
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, h - doorH, wallT)), interiorWallMat);
    lintel.position.set(0, doorH + (h - doorH) / 2, depth / 2 - wallT / 2);
    group.add(fLeft, fRight, lintel);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorW / 2, 0.08, depth / 2 - wallT / 2);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW * 0.92, doorH - 0.1, 0.12)), glassDoorMat);
    doorLeaf.position.set(doorW * 0.46, (doorH - 0.1) / 2, 0);
    doorPivot.add(doorLeaf);
    group.add(doorPivot);
    doors.push({
      pivot: doorPivot,
      x: cx,
      z: cz + depth / 2,
      openAngle: -Math.PI * 0.48,
      currentAngle: 0,
    });

    const signTex = makeSignTexture(signTitle, signSubtitle, accentColor);
    disposableTexs.push(signTex);
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    );
    const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(Math.min(w * 0.78, 8), 1.6, 0.25)), signMat);
    sign.position.set(0, doorH + 1.1, depth / 2 + 0.15);
    group.add(sign);

    const lightFixture = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.8)), accentMat);
    lightFixture.position.set(0, h - 0.1, 0);
    group.add(lightFixture);

    colliders.push(
      { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - depth / 2, maxZ: cz - depth / 2 + wallT, height: h, kind: 'wall' },
      { minX: cx - w / 2, maxX: cx - w / 2 + wallT, minZ: cz - depth / 2, maxZ: cz + depth / 2, height: h, kind: 'wall' },
      { minX: cx + w / 2 - wallT, maxX: cx + w / 2, minZ: cz - depth / 2, maxZ: cz + depth / 2, height: h, kind: 'wall' },
      { minX: cx - w / 2, maxX: cx - doorW / 2, minZ: cz + depth / 2 - wallT, maxZ: cz + depth / 2, height: h, kind: 'wall' },
      { minX: cx + doorW / 2, maxX: cx + w / 2, minZ: cz + depth / 2 - wallT, maxZ: cz + depth / 2, height: h, kind: 'wall' },
    );

    buildingZones.push({
      name,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - depth / 2,
      maxZ: cz + depth / 2,
    });
    minimapBuildings.push({ x: cx, z: cz, w, d: depth, kind: 'special', label: mapLabel });
    return group;
  };

  // === 1. GUN SHOP (-48, 0) ===
  {
    const g = addEnterableBuilding({
      name: 'Tactical Armory (Gun Shop)',
      cx: -48,
      cz: 0,
      w: 16,
      d: 14,
      h: 5.2,
      signTitle: 'TACTICAL ARMORY',
      signSubtitle: 'WEAPONS · AMMO · ARMOR',
      accentColor: '#f59e0b',
      accentMat: neonTrimAmber,
      mapLabel: 'GUN',
    });
    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 1.05, 1.2)), darkConcreteMat);
    counter.position.set(0, 0.56, -2.5);
    g.add(counter);
    (['pistol', 'shotgun', 'ak47', 'sniper', 'rpg'] as const).forEach((wId, i) => {
      const wMesh = buildDetailedWeaponMesh(wId);
      if (!wMesh) return;
      wMesh.scale.setScalar(1.65);
      wMesh.position.set(-3.6 + i * 1.8, 1.9, -6.2);
      wMesh.rotation.y = Math.PI / 2;
      g.add(wMesh);
    });
    interactiveZones.push({
      id: 'gun_shop_counter',
      kind: 'gun_shop',
      label: 'Browse Tactical Armory',
      x: -48,
      z: -1,
      radius: 3.6,
    });
  }

  // === 2. CAR & BIKE DEALERSHIP (48, 0) ===
  {
    const g = addEnterableBuilding({
      name: 'Apex Motors Dealership',
      cx: 48,
      cz: 0,
      w: 20,
      d: 16,
      h: 5.8,
      signTitle: 'APEX MOTORS',
      signSubtitle: 'CARS · BIKES · CUSTOMIZE',
      accentColor: '#38bdf8',
      accentMat: neonTrimCyan,
      mapLabel: 'CAR',
    });
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 0.16, 24)), darkConcreteMat);
    pad.position.set(-2.8, 0.12, -1);
    g.add(pad);
    const displayCar = assets.gltfs.hyper.scene.clone(true);
    displayCar.position.set(-2.8, 0.2, -1);
    displayCar.rotation.y = Math.PI / 5;
    g.add(displayCar);
    const displayBike = assets.gltfs.super_bike.scene.clone(true);
    displayBike.position.set(2.8, 0.12, -1.2);
    displayBike.rotation.y = -Math.PI / 4;
    g.add(displayBike);
    const desk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.05, 1.2)), darkConcreteMat);
    desk.position.set(5.4, 0.56, -2.5);
    g.add(desk);
    interactiveZones.push({
      id: 'dealership_desk',
      kind: 'dealership',
      label: 'Open Vehicle Dealership',
      x: 52,
      z: -0.5,
      radius: 4.5,
    });
  }

  // === 3. METRO JOB & COURIER HUB (0, -48) [Replaces Police Station] ===
  {
    const g = addEnterableBuilding({
      name: 'Metro Transport & Job Hub',
      cx: 0,
      cz: -48,
      w: 18,
      d: 15,
      h: 5.8,
      signTitle: 'METRO JOB HUB',
      signSubtitle: 'COURIER · STUNT · CASH JOBS',
      accentColor: '#10b981',
      accentMat: neonTrimEmerald,
      mapLabel: 'JOB',
    });
    const desk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 1.1, 1.2)), darkConcreteMat);
    desk.position.set(0, 0.58, -1.8);
    g.add(desk);
    const kiosk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 2.1, 0.9)), neonTrimEmerald);
    kiosk.position.set(-5.2, 1.1, -3.5);
    g.add(kiosk);
    interactiveZones.push({
      id: 'job_hub_desk',
      kind: 'job_hub',
      label: 'Metro Job Desk (Courier Mission / Quick Pay)',
      x: 0,
      z: -48.5,
      radius: 3.8,
    });
  }

  // === 4. HOSPITAL (-48, -48) ===
  {
    const g = addEnterableBuilding({
      name: 'Sunrise Med Center',
      cx: -48,
      cz: -48,
      w: 16,
      d: 14,
      h: 5.6,
      signTitle: 'MED CENTER',
      signSubtitle: '24/7 EMERGENCY CARE',
      accentColor: '#f43f5e',
      accentMat: neonTrimRose,
      mapLabel: 'MED',
    });
    for (const bx of [-4, 4]) {
      const bed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.65, 2.6)), interiorWallMat);
      bed.position.set(bx, 0.4, -3.5);
      g.add(bed);
    }
    interactiveZones.push({
      id: 'hospital_heal',
      kind: 'hospital',
      label: 'Med Bay (Heal to 100 HP — $50)',
      x: -48,
      z: -48.5,
      radius: 4.0,
    });
  }

  // === 5. RESTAURANT / DINER (48, 48) ===
  {
    const g = addEnterableBuilding({
      name: 'Skyline Bites Diner',
      cx: 48,
      cz: 48,
      w: 16,
      d: 14,
      h: 4.8,
      signTitle: 'SKYLINE BITES',
      signSubtitle: 'MASALA CHAI & GRILL',
      accentColor: '#fb923c',
      accentMat: neonTrimAmber,
      mapLabel: 'EAT',
    });
    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7, 1.05, 1.1)), woodMat);
    counter.position.set(0, 0.56, -3.5);
    g.add(counter);
    const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.78, 1.3)), woodMat);
    table.position.set(-4.2, 0.44, 1.2);
    g.add(table);
    interactiveZones.push({
      id: 'diner_counter',
      kind: 'diner',
      label: 'Order Street Meal (+45 HP & Stamina — $25)',
      x: 48,
      z: 46,
      radius: 3.6,
    });
    interactiveZones.push({
      id: 'diner_seat',
      kind: 'bench',
      label: 'Sit at Booth',
      x: 43.8,
      z: 50.2,
      radius: 2.0,
      sitYaw: Math.PI,
      sitY: 0.15,
    });
  }

  // === 6. PERSONAL HOUSE & GARAGE (-96, 96) ===
  {
    const g = addEnterableBuilding({
      name: 'Personal House',
      cx: -99,
      cz: 96,
      w: 16,
      d: 15,
      h: 4.6,
      signTitle: 'SAFE HOUSE',
      signSubtitle: 'BEDROOM · STORAGE · GARAGE',
      accentColor: '#a78bfa',
      accentMat: neonTrimCyan,
      mapLabel: 'HOME',
    });
    const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.5, 2.8)), woodMat);
    bedFrame.position.set(-4.8, 0.3, -4.2);
    const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.3, 2.5)), neonTrimCyan);
    mattress.position.set(-4.8, 0.65, -4.2);
    g.add(bedFrame, mattress);
    interactiveZones.push({
      id: 'house_bed',
      kind: 'house_bed',
      label: 'Rest on Bed (Heal HP & Shield)',
      x: -103.8,
      z: 92.5,
      radius: 2.8,
    });

    const sofa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.65, 1.1)), darkConcreteMat);
    sofa.position.set(4.0, 0.38, -2.5);
    g.add(sofa);
    interactiveZones.push({
      id: 'house_sofa',
      kind: 'house_sofa',
      label: 'Sit on Sofa',
      x: -95,
      z: 93.8,
      radius: 2.4,
      sitYaw: 0,
      sitY: 0.18,
    });

    const locker = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 2.1, 0.9)), darkConcreteMat);
    locker.position.set(0, 1.1, -6.2);
    g.add(locker);
    interactiveZones.push({
      id: 'house_storage',
      kind: 'house_storage',
      label: 'Open House Storage & Wardrobe',
      x: -99,
      z: 90.5,
      radius: 2.8,
    });

    const garageGroup = new THREE.Group();
    garageGroup.position.set(-84, 0.11, 96);
    const gPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9, 0.12, 11)), darkConcreteMat);
    gPad.position.y = 0.06;
    const gRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.4, 0.35, 11.4)), roofMat);
    gRoof.position.y = 3.8;
    const gBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9, 3.8, 0.4)), interiorWallMat);
    gBack.position.set(0, 1.9, -5.3);
    const gSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 3.8, 11)), interiorWallMat);
    gSide.position.set(4.3, 1.9, 0);
    garageGroup.add(gPad, gRoof, gBack, gSide);
    worldGroup.add(garageGroup);
    interactiveZones.push({
      id: 'personal_garage',
      kind: 'garage',
      label: 'Personal Garage (Spawn / Customize Car & Bike)',
      x: -84,
      z: 98,
      radius: 4.5,
    });
  }

  // Standard Skyscraper & House builders
  const addSkyscraper = (cx: number, cz: number, w: number, dSize: number, h: number, accentAmber: boolean) => {
    const group = new THREE.Group();
    group.position.set(cx, 0.11, cz);

    const baseH = Math.min(4.5, h * 0.22);
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, baseH, dSize)), darkConcreteMat);
    base.position.y = baseH / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const mainH = h - baseH;
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.88, mainH, dSize * 0.88)), skyscraperMat);
    tower.position.y = baseH + mainH / 2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const crownH = 2.2;
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.65, crownH, dSize * 0.65)), darkConcreteMat);
    crown.position.y = h + crownH / 2;
    crown.castShadow = true;
    group.add(crown);

    const trim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w * 0.9, 0.32, dSize * 0.9)),
      accentAmber ? neonTrimAmber : neonTrimCyan,
    );
    trim.position.y = h - 0.16;
    group.add(trim);

    if (h > 22) {
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.18, 5.5, 6)), darkConcreteMat);
      spire.position.y = h + crownH + 2.75;
      group.add(spire);
    }

    worldGroup.add(group);
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - dSize / 2,
      maxZ: cz + dSize / 2,
      height: h,
      kind: 'building',
    });
    minimapBuildings.push({ x: cx, z: cz, w, d: dSize, kind: 'building' });
  };

  // Enterable Residential House with Interior Bed, Table, Swinging Door & Loot Crate
  let enterableHouseCount = 0;
  const addEnterableHouse = (
    cx: number,
    cz: number,
    w: number,
    dSize: number,
    h: number,
    facingNorth: boolean,
    lootKind: LootItem['kind'],
  ) => {
    enterableHouseCount += 1;
    const wallT = 0.36;
    const doorW = 2.4;
    const doorH = 2.55;
    const yaw = facingNorth ? Math.PI : 0;

    const group = new THREE.Group();
    group.position.set(cx, 0.11, cz);
    worldGroup.add(group);

    // Interior Floor
    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.12, dSize)), interiorFloorMat);
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    group.add(floor);

    // Pitched Roof
    const roofH = 2.1;
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.max(w, dSize) * 0.78, roofH, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = h + roofH / 2;
    roof.castShadow = true;
    group.add(roof);

    // Side Walls (-X and +X)
    const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT, h, dSize)), houseWallMat);
    leftWall.position.set(-w / 2 + wallT / 2, h / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = leftWall.clone();
    rightWall.position.x = w / 2 - wallT / 2;
    group.add(leftWall, rightWall);

    // Solid Back Wall vs Split Door Front Wall
    const solidZ = facingNorth ? dSize / 2 - wallT / 2 : -dSize / 2 + wallT / 2;
    const doorZ = facingNorth ? -dSize / 2 + wallT / 2 : dSize / 2 - wallT / 2;

    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, wallT)), houseWallMat);
    backWall.position.set(0, h / 2, solidZ);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    const sideFrontW = (w - doorW) / 2;
    const fLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sideFrontW, h, wallT)), houseWallMat);
    fLeft.position.set(-w / 2 + sideFrontW / 2, h / 2, doorZ);
    fLeft.castShadow = true;
    const fRight = fLeft.clone();
    fRight.position.x = w / 2 - sideFrontW / 2;
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, h - doorH, wallT)), houseWallMat);
    lintel.position.set(0, doorH + (h - doorH) / 2, doorZ);
    group.add(fLeft, fRight, lintel);

    // Swinging Door Leaf
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorW / 2, 0.12, doorZ);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW * 0.9, doorH - 0.1, 0.1)), woodMat);
    doorLeaf.position.set(doorW * 0.45, (doorH - 0.1) / 2, 0);
    doorPivot.add(doorLeaf);
    group.add(doorPivot);
    doors.push({
      pivot: doorPivot,
      x: cx,
      z: cz + doorZ,
      openAngle: facingNorth ? Math.PI * 0.48 : -Math.PI * 0.48,
      currentAngle: 0,
    });

    // Interior Props (Bed + Table)
    const bed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.48, 2.2)), woodMat);
    bed.position.set(-w / 2 + 1.5, 0.34, facingNorth ? 1.8 : -1.8);
    const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.72, 1.1)), woodMat);
    table.position.set(w / 2 - 1.5, 0.46, facingNorth ? 1.8 : -1.8);
    group.add(bed, table);

    // Colliders (open doorway gap)
    colliders.push(
      { minX: cx - w / 2, maxX: cx - w / 2 + wallT, minZ: cz - dSize / 2, maxZ: cz + dSize / 2, height: h, kind: 'wall' },
      { minX: cx + w / 2 - wallT, maxX: cx + w / 2, minZ: cz - dSize / 2, maxZ: cz + dSize / 2, height: h, kind: 'wall' },
      { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz + solidZ - wallT / 2, maxZ: cz + solidZ + wallT / 2, height: h, kind: 'wall' },
      { minX: cx - w / 2, maxX: cx - doorW / 2, minZ: cz + doorZ - wallT / 2, maxZ: cz + doorZ + wallT / 2, height: h, kind: 'wall' },
      { minX: cx + doorW / 2, maxX: cx + w / 2, minZ: cz + doorZ - wallT / 2, maxZ: cz + doorZ + wallT / 2, height: h, kind: 'wall' },
    );

    buildingZones.push({
      name: `Villa #${enterableHouseCount} (Loot Inside)`,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - dSize / 2,
      maxZ: cz + dSize / 2,
    });
    minimapBuildings.push({ x: cx, z: cz, w, d: dSize, kind: 'house', label: 'H' });

    // Glowing Loot Crate centered inside the house
    spawnLootCrate(`house_loot_${enterableHouseCount}`, lootKind, cx + (yaw === 0 ? 0.2 : -0.2), cz);
  };

  const addHouse = (cx: number, cz: number, w: number, dSize: number, h: number, yaw: number) => {
    const group = new THREE.Group();
    group.position.set(cx, 0.11, cz);
    group.rotation.y = yaw;

    const foundation = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.4, 0.4, dSize + 0.4)), darkConcreteMat);
    foundation.position.y = 0.2;
    foundation.receiveShadow = true;
    group.add(foundation);

    const walls = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, dSize)), houseWallMat);
    walls.position.y = 0.4 + h / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    group.add(walls);

    const roofH = 2.2;
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.max(w, dSize) * 0.78, roofH, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.4 + h + roofH / 2;
    roof.castShadow = true;
    group.add(roof);

    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 2.1, 0.18)), woodMat);
    door.position.set(0, 1.45, dSize / 2 + 0.05);
    group.add(door);

    worldGroup.add(group);
    const rotSwap = Math.abs(Math.sin(yaw)) > 0.7;
    const cw = rotSwap ? dSize : w;
    const cd = rotSwap ? w : dSize;
    colliders.push({
      minX: cx - cw / 2,
      maxX: cx + cw / 2,
      minZ: cz - cd / 2,
      maxZ: cz + cd / 2,
      height: h + roofH,
      kind: 'house',
    });
    minimapBuildings.push({ x: cx, z: cz, w: cw, d: cd, kind: 'house' });
  };

  const lootCycle: LootItem['kind'][] = ['cash', 'armor', 'ammo', 'medkit'];
  let lootIdx = 0;

  // Populate remaining blocks across the 7x7 city
  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      const isSpecial =
        (bx === -48 && bz === 0) ||
        (bx === 48 && bz === 0) ||
        (bx === 0 && bz === -48) ||
        (bx === -48 && bz === -48) ||
        (bx === 48 && bz === 48) ||
        (bx === -96 && bz === 96);
      if (isSpecial) {
        treePositions.push({ x: bx - 15.5, z: bz - 15.5, scale: 0.95 });
        treePositions.push({ x: bx + 15.5, z: bz + 15.5, scale: 0.95 });
        continue;
      }

      if (bx === 0 && bz === 0) {
        const lawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 0.08, 26)), grassMat);
        lawn.position.set(0, 0.15, 0);
        lawn.receiveShadow = true;
        worldGroup.add(lawn);

        const pathA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.1, 4.5)), sidewalkMat);
        pathA.position.set(0, 0.155, 0);
        const pathB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 0.1, 28)), sidewalkMat);
        pathB.position.set(0, 0.155, 0);
        worldGroup.add(pathA, pathB);

        const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 2.8, 0.9, 12)), darkConcreteMat);
        pedestal.position.set(0, 0.6, 0);
        pedestal.castShadow = true;
        const obelisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 0.95, 5.2, 6)), skyscraperMat);
        obelisk.position.set(0, 3.6, 0);
        obelisk.castShadow = true;
        const beacon = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.75, 0)), neonTrimCyan);
        beacon.position.set(0, 6.9, 0);
        worldGroup.add(pedestal, obelisk, beacon);

        colliders.push({ minX: -2.6, maxX: 2.6, minZ: -2.6, maxZ: 2.6, height: 6, kind: 'prop' });
        addBench(-6, 5.2, 0, 'plaza_bench_1');
        addBench(6, -5.2, Math.PI, 'plaza_bench_2');

        for (const [tx, tz] of [
          [-10, -10],
          [10, -10],
          [-10, 10],
          [10, 10],
        ]) {
          treePositions.push({ x: tx, z: tz, scale: 1.05 });
        }
        continue;
      }

      const isDowntown = Math.abs(bx) <= 48 && Math.abs(bz) <= 48;
      const isParkBlock = (Math.abs(bx) === 96 && bz === 0) || (bx === 0 && Math.abs(bz) === 96);

      if (isParkBlock) {
        const lawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.08, 28)), grassMat);
        lawn.position.set(bx, 0.15, bz);
        lawn.receiveShadow = true;
        worldGroup.add(lawn);
        addBench(bx, bz + 4, 0, `park_bench_${bx}_${bz}`);
        spawnLootCrate(`park_loot_${bx}_${bz}`, lootCycle[lootIdx++ % lootCycle.length], bx, bz - 4);
        for (let t = 0; t < 6; t++) {
          treePositions.push({
            x: bx + (rng() - 0.5) * 22,
            z: bz + (rng() - 0.5) * 22,
            scale: 0.88 + rng() * 0.3,
          });
        }
      } else if (isDowntown) {
        if (rng() < 0.5) {
          addSkyscraper(bx - 7.5, bz - 7.5, 13, 13, 18 + rng() * 20, rng() > 0.5);
          addSkyscraper(bx + 7.5, bz - 6.5, 12, 14, 14 + rng() * 16, rng() > 0.5);
          addSkyscraper(bx, bz + 8, 22, 11, 16 + rng() * 18, rng() > 0.5);
        } else {
          addSkyscraper(bx - 7.5, bz, 13, 24, 22 + rng() * 20, rng() > 0.5);
          addSkyscraper(bx + 8, bz - 7.5, 12, 12, 15 + rng() * 14, rng() > 0.5);
          addSkyscraper(bx + 8, bz + 7.5, 12, 12, 12 + rng() * 12, rng() > 0.5);
        }
        treePositions.push({ x: bx - 15.5, z: bz - 15.5, scale: 0.9 + rng() * 0.25 });
        treePositions.push({ x: bx + 15.5, z: bz + 15.5, scale: 0.9 + rng() * 0.25 });
      } else {
        if (rng() < 0.28) {
          addSkyscraper(bx, bz, 20, 18, 13 + rng() * 9, rng() > 0.5);
        } else {
          const lawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.06, 28)), grassMat);
          lawn.position.set(bx, 0.14, bz);
          lawn.receiveShadow = true;
          worldGroup.add(lawn);

          // 2 enterable loot houses + 2 standard residential houses per block
          addEnterableHouse(bx - 7.5, bz - 7.5, 9.2, 8.2, 4.1, false, lootCycle[lootIdx++ % lootCycle.length]);
          addHouse(bx + 7.5, bz - 7.5, 8.5, 8, 4.0 + rng() * 1.4, 0);
          addHouse(bx - 7.5, bz + 7.5, 9, 8, 4.4 + rng() * 1.4, Math.PI);
          addEnterableHouse(bx + 7.5, bz + 7.5, 9.2, 8.2, 4.1, true, lootCycle[lootIdx++ % lootCycle.length]);
        }
        treePositions.push({ x: bx - 15.5, z: bz, scale: 0.85 + rng() * 0.2 });
      }
    }
  }

  // 7. Trees
  const treeTemplate = assets.gltfs.tree.scene;
  for (const tp of treePositions) {
    const tClone = treeTemplate.clone(true);
    tClone.position.set(tp.x, 0.11, tp.z);
    tClone.scale.setScalar(tp.scale);
    tClone.rotation.y = rng() * Math.PI * 2;
    worldGroup.add(tClone);
    colliders.push({
      minX: tp.x - 0.55,
      maxX: tp.x + 0.55,
      minZ: tp.z - 0.55,
      maxZ: tp.z + 0.55,
      height: 4.5,
      kind: 'prop',
    });
  }

  // Extra Uploaded Buildings & Props
  for (const eb of assets.extraBuildings) {
    const clone = eb.scene.clone(true);
    clone.position.set(eb.x, 0.11, eb.z);
    clone.rotation.y = eb.yaw ?? 0;
    worldGroup.add(clone);
    const box = new THREE.Box3().setFromObject(clone);
    colliders.push({
      minX: box.min.x,
      maxX: box.max.x,
      minZ: box.min.z,
      maxZ: box.max.z,
      height: Math.max(4, box.max.y),
      kind: 'building',
    });
    minimapBuildings.push({
      x: (box.min.x + box.max.x) / 2,
      z: (box.min.z + box.max.z) / 2,
      w: Math.max(2, box.max.x - box.min.x),
      d: Math.max(2, box.max.z - box.min.z),
      kind: 'building',
    });
  }
  for (const env of assets.extraEnvironment) {
    const clone = env.scene.clone(true);
    clone.position.set(env.x, 0.11, env.z);
    clone.rotation.y = env.yaw ?? 0;
    worldGroup.add(clone);
  }

  // 8. Instanced Streetlights
  const poleCoords: Array<{ x: number; z: number; rotY: number }> = [];
  for (const r of [-120, -72, -24, 24, 72, 120]) {
    for (const c of [-96, -48, 0, 48, 96]) {
      poleCoords.push({ x: r - 7, z: c - 12, rotY: Math.PI / 2 });
      poleCoords.push({ x: r + 7, z: c + 12, rotY: -Math.PI / 2 });
    }
  }
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 5.2, 8));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 }));
  const armGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.1, 0.1));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.28));
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );

  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCoords.length);
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, poleCoords.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, poleCoords.length);
  poleCoords.forEach((p, i) => {
    dummy.position.set(p.x, 2.71, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + Math.cos(-p.rotY) * 0.65, 5.25, p.z + Math.sin(-p.rotY) * 0.65);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + Math.cos(-p.rotY) * 1.25, 5.15, p.z + Math.sin(-p.rotY) * 1.25);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  worldGroup.add(poleInst, armInst, bulbInst);

  // 9. Energy / Cash Pickups
  const pickups: PickupItem[] = [];
  const pickupCoords = [
    [0, -14],
    [-48, -19],
    [48, 19],
    [-96, 0],
    [96, 0],
    [0, 96],
    [96, -96],
  ];
  const pickupCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));
  const pickupRingGeo = trackGeo(new THREE.TorusGeometry(0.65, 0.05, 8, 24));
  const pickupMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.7,
    }),
  );
  pickupCoords.forEach(([px, pz], i) => {
    const g = new THREE.Group();
    g.position.set(px, 1.15, pz);
    const core = new THREE.Mesh(pickupCoreGeo, pickupMat);
    const ring = new THREE.Mesh(pickupRingGeo, neonTrimCyan);
    ring.rotation.x = Math.PI / 2;
    g.add(core, ring);
    worldGroup.add(g);
    pickups.push({ id: `pickup_${i}`, mesh: g, x: px, z: pz, cooldown: 0 });
  });

  // 10. Pooled 3D Weather Rain Particles (light daytime rain option)
  const rainCount = 650;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 60;
    rainPos[i * 3 + 1] = Math.random() * 24;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  const rainGeo = trackGeo(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.2,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  worldGroup.add(rainPoints);

  const updateEnvironment = (weather: WeatherMode, focusX: number, focusZ: number, dt: number) => {
    // Permanent bright sunny daytime lighting
    if (weather === 'rain') {
      skyMat.uniforms.topColor.value.setHex(0x475569);
      skyMat.uniforms.midColor.value.setHex(0x64748b);
      skyMat.uniforms.horizonColor.value.setHex(0xcbd5e1);
      fog.color.setHex(0xcbd5e1);
      fog.density = 0.0042;
      sunLight.intensity = 1.65;
      hemiLight.intensity = 0.92;

      rainPoints.visible = true;
      rainPoints.position.set(focusX, 0, focusZ);
      const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        arr[i * 3 + 1] -= 21 * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 22 + Math.random() * 4;
        }
      }
      attr.needsUpdate = true;
    } else {
      skyMat.uniforms.topColor.value.setHex(0x1d6fe8);
      skyMat.uniforms.midColor.value.setHex(0x60a5fa);
      skyMat.uniforms.horizonColor.value.setHex(0xdbeafe);
      fog.color.setHex(0xdbeafe);
      fog.density = 0.0024;
      sunLight.intensity = 2.45;
      hemiLight.intensity = 1.05;
      rainPoints.visible = false;
    }
  };

  return {
    colliders,
    minimapBuildings,
    pickups,
    lootItems,
    interactiveZones,
    buildingZones,
    doors,
    roadCoords: ROAD_COORDS,
    blockCenters: BLOCK_CENTERS,
    cityLimit: CITY_LIMIT,
    sunLight,
    updateEnvironment,
    dispose: () => {
      scene.remove(worldGroup);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
