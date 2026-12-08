import * as THREE from 'three';
import type { LoadedAssetBundle } from './assetPipeline';
import { buildWeaponPropMesh } from './gltfFactory';
import type { ProceduralTextureSet } from './proceduralTextures';
import type { AABBCollider, InteractionKind, WeatherMode } from './types';

export interface PickupItem {
  id: string;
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
  interactiveZones: InteractiveZone[];
  buildingZones: BuildingZone[];
  doors: SwingingDoor[];
  roadCoords: number[];
  blockCenters: number[];
  cityLimit: number;
  sunLight: THREE.DirectionalLight;
  updateEnvironment: (timeOfDay: number, weather: WeatherMode, focusX: number, focusZ: number, dt: number) => void;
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
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = accentHex;
  ctx.font = '900 44px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 62);
  ctx.fillStyle = '#cbd5e1';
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

  // 1. Dynamic Day/Night Sky Dome + Sun
  const skyGeo = trackGeo(new THREE.SphereGeometry(560, 32, 20));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x060914) },
        midColor: { value: new THREE.Color(0x131d36) },
        horizonColor: { value: new THREE.Color(0x2a223d) },
        sunColor: { value: new THREE.Color(0xf59e0b) },
        sunDir: { value: new THREE.Vector3(0.65, 0.24, -0.72).normalize() },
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
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          float sunDot = max(dot(normalize(vWorldDir), sunDir), 0.0);
          col += sunColor * pow(sunDot, 22.0) * 0.55;
          col += vec3(1.0, 0.92, 0.78) * smoothstep(0.9985, 0.9996, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  worldGroup.add(new THREE.Mesh(skyGeo, skyMat));

  const fog = new THREE.FogExp2(0x171b2e, 0.0038);
  scene.fog = fog;

  // 2. Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x6488cc, 0x1e1b24, 0.9);
  hemiLight.position.set(0, 90, 0);
  worldGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffcf99, 2.1);
  sunLight.position.set(95, 55, -105);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 230;
  const d = 58;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  worldGroup.add(sunLight);
  worldGroup.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
  rimLight.position.set(-70, 35, 80);
  worldGroup.add(rimLight);

  // 3. Extended Outer Ground + Mountain Horizon Ring
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(1050, 1050));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.95, metalness: 0.05 }),
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  worldGroup.add(outerGround);

  const ridgeGeo = trackGeo(new THREE.ConeGeometry(34, 46, 6));
  const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x131928, roughness: 0.92, metalness: 0.05 }));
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
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const intMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.intersectionRoad,
      roughness: 0.8,
      metalness: 0.1,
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

  // Shared Materials
  const skyscraperMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.skyscraperFacade,
      emissive: 0x0b1729,
      emissiveMap: textures.skyscraperFacade,
      emissiveIntensity: 0.55,
      roughness: 0.34,
      metalness: 0.65,
    }),
  );
  const darkConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.82, metalness: 0.12 }),
  );
  const interiorFloorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262f40, roughness: 0.65, metalness: 0.1 }),
  );
  const interiorWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.08 }),
  );
  const glassDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.8,
    }),
  );
  const neonTrimCyan = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.8, roughness: 0.2 }),
  );
  const neonTrimAmber = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.6, roughness: 0.2 }),
  );
  const neonTrimRose = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.6, roughness: 0.2 }),
  );
  const houseWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.houseFacade,
      emissive: 0x1c1409,
      emissiveMap: textures.houseFacade,
      emissiveIntensity: 0.35,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.72, metalness: 0.15 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92, metalness: 0.02 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78, metalness: 0.05 }));

  const colliders: AABBCollider[] = [];
  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; kind: 'building' | 'house' | 'special'; label?: string }> = [];
  const interactiveZones: InteractiveZone[] = [];
  const buildingZones: BuildingZone[] = [];
  const doors: SwingingDoor[] = [];
  const treePositions: Array<{ x: number; z: number; scale: number }> = [];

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

  // Helper: Enterable 3D Building with openable front door, hollow interior & wall colliders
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

    // Interior Floor & Roof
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

    // Back Wall
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, wallT)), interiorWallMat);
    backWall.position.set(0, h / 2, -depth / 2 + wallT / 2);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    // Left & Right Side Walls
    const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT, h, depth)), interiorWallMat);
    leftWall.position.set(-w / 2 + wallT / 2, h / 2, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    const rightWall = leftWall.clone();
    rightWall.position.x = w / 2 - wallT / 2;
    group.add(leftWall, rightWall);

    // Front Wall split around doorway (+Z face)
    const sideFrontW = (w - doorW) / 2;
    const fLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sideFrontW, h, wallT)), interiorWallMat);
    fLeft.position.set(-w / 2 + sideFrontW / 2, h / 2, depth / 2 - wallT / 2);
    fLeft.castShadow = true;
    const fRight = fLeft.clone();
    fRight.position.x = w / 2 - sideFrontW / 2;
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, h - doorH, wallT)), interiorWallMat);
    lintel.position.set(0, doorH + (h - doorH) / 2, depth / 2 - wallT / 2);
    group.add(fLeft, fRight, lintel);

    // Swinging Glass Door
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

    // Neon Signboard above front entrance
    const signTex = makeSignTexture(signTitle, signSubtitle, accentColor);
    disposableTexs.push(signTex);
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
    );
    const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(Math.min(w * 0.78, 8), 1.6, 0.25)), signMat);
    sign.position.set(0, doorH + 1.1, depth / 2 + 0.15);
    group.add(sign);

    // Interior warm ceiling light
    const lightFixture = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.8)), accentMat);
    lightFixture.position.set(0, h - 0.1, 0);
    group.add(lightFixture);

    // Wall colliders (leaving front doorway open!)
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
      signSubtitle: 'ENERGY GEAR & UPGRADES',
      accentColor: '#f59e0b',
      accentMat: neonTrimAmber,
      mapLabel: 'GUN',
    });
    // 3D Counter & Weapon Display Racks
    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 1.05, 1.2)), darkConcreteMat);
    counter.position.set(0, 0.56, -2.5);
    g.add(counter);
    [0x38bdf8, 0x22d3ee, 0xf59e0b, 0xa855f7].forEach((col, i) => {
      const wMesh = buildWeaponPropMesh(col, i >= 2);
      wMesh.scale.setScalar(1.6);
      wMesh.position.set(-3 + i * 2, 1.8, -6.2);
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

  // === 2. CAR DEALERSHIP (48, 0) ===
  {
    const g = addEnterableBuilding({
      name: 'Apex Motors Dealership',
      cx: 48,
      cz: 0,
      w: 20,
      d: 16,
      h: 5.8,
      signTitle: 'APEX MOTORS',
      signSubtitle: 'BUY · SELL · CUSTOMIZE',
      accentColor: '#38bdf8',
      accentMat: neonTrimCyan,
      mapLabel: 'CAR',
    });
    // Turntable & Showcase 3D Car inside Dealership
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 0.16, 24)), darkConcreteMat);
    pad.position.set(-2.5, 0.12, -1);
    g.add(pad);
    const displayCar = assets.gltfs.hyper.scene.clone(true);
    displayCar.position.set(-2.5, 0.2, -1);
    displayCar.rotation.y = Math.PI / 5;
    g.add(displayCar);
    const desk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.05, 1.2)), darkConcreteMat);
    desk.position.set(5.2, 0.56, -2.5);
    g.add(desk);
    interactiveZones.push({
      id: 'dealership_desk',
      kind: 'dealership',
      label: 'Open Car Dealership',
      x: 52,
      z: -0.5,
      radius: 4.5,
    });
  }

  // === 3. POLICE STATION (0, -48) ===
  {
    const g = addEnterableBuilding({
      name: 'Precinct 09 Police Station',
      cx: 0,
      cz: -48,
      w: 18,
      d: 15,
      h: 5.8,
      signTitle: 'PRECINCT 09',
      signSubtitle: 'OBSIDIAN CITY POLICE',
      accentColor: '#60a5fa',
      accentMat: neonTrimCyan,
      mapLabel: 'PD',
    });
    const desk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 1.1, 1.2)), darkConcreteMat);
    desk.position.set(0, 0.58, -1.8);
    g.add(desk);
    // Holding cell bars in back
    for (let b = -4; b <= 4; b += 1.0) {
      const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8)), darkConcreteMat);
      bar.position.set(b, 1.85, -4.8);
      g.add(bar);
    }
    interactiveZones.push({
      id: 'police_front_desk',
      kind: 'police_desk',
      label: 'Police Desk (Clear Wanted / Patrol Job)',
      x: 0,
      z: -48.5,
      radius: 3.8,
    });
  }

  // === 4. HOSPITAL (-48, -48) ===
  {
    const g = addEnterableBuilding({
      name: 'Obsidian Med Center',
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
      name: 'Neon Bites Diner',
      cx: 48,
      cz: 48,
      w: 16,
      d: 14,
      h: 4.8,
      signTitle: 'NEON BITES',
      signSubtitle: 'CYBER RAMEN & COFFEE',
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
      label: 'Order Cyber Ramen (+45 HP & Stamina — $25)',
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
    // Bedroom Bed
    const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.5, 2.8)), woodMat);
    bedFrame.position.set(-4.8, 0.3, -4.2);
    const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.3, 2.5)), neonTrimCyan);
    mattress.position.set(-4.8, 0.65, -4.2);
    g.add(bedFrame, mattress);
    interactiveZones.push({
      id: 'house_bed',
      kind: 'house_bed',
      label: 'Sleep in Bed (Heal & Advance Time)',
      x: -103.8,
      z: 92.5,
      radius: 2.8,
    });

    // Living Room Sofa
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

    // Storage Locker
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

    // Attached Personal Garage Bay (-84, 96)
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
      label: 'Personal Garage (Spawn / Customize Car)',
      x: -84,
      z: 98,
      radius: 4.5,
    });
  }

  // Standard Skyscraper & House builders for remaining blocks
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

    const roofH = 2.4;
    const roofGeo = trackGeo(new THREE.ConeGeometry(Math.max(w, dSize) * 0.78, roofH, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.4 + h + roofH / 2;
    roof.castShadow = true;
    group.add(roof);

    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 2.1, 0.18)), darkConcreteMat);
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

  // Populate remaining blocks across the 7x7 city
  for (const bx of BLOCK_CENTERS) {
    for (const bz of BLOCK_CENTERS) {
      // Skip blocks occupied by enterable landmarks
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

      // Central Neon Plaza & Park (0, 0)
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
        // Outer apartments & residential houses
        if (rng() < 0.35) {
          addSkyscraper(bx, bz, 20, 18, 13 + rng() * 9, rng() > 0.5);
        } else {
          const lawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.06, 28)), grassMat);
          lawn.position.set(bx, 0.14, bz);
          lawn.receiveShadow = true;
          worldGroup.add(lawn);

          addHouse(bx - 7.5, bz - 7.5, 9, 8, 4.2 + rng() * 1.4, 0);
          addHouse(bx + 7.5, bz - 7.5, 8.5, 8, 4.0 + rng() * 1.4, 0);
          addHouse(bx - 7.5, bz + 7.5, 9, 8, 4.4 + rng() * 1.4, Math.PI);
          addHouse(bx + 7.5, bz + 7.5, 8.5, 8, 4.2 + rng() * 1.2, Math.PI);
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

  // 7b. Extra Uploaded Buildings & Environment Props from manifest.json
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
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 }));
  const armGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.1, 0.1));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.28));
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.5,
      roughness: 0.1,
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

  // 9. Energy / Health Pickups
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
      emissiveIntensity: 1.8,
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

  // 10. Pooled 3D Weather Rain Particles
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 65;
    rainPos[i * 3 + 1] = Math.random() * 26;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 65;
  }
  const rainGeo = trackGeo(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = trackMat(
    new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.22,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  worldGroup.add(rainPoints);

  const cTop = new THREE.Color();
  const cMid = new THREE.Color();
  const cHor = new THREE.Color();
  const cSun = new THREE.Color();

  const updateEnvironment = (
    timeOfDay: number,
    weather: WeatherMode,
    focusX: number,
    focusZ: number,
    dt: number,
  ) => {
    // Sun elevation based on 24h clock (noon = 12, midnight = 0/24)
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    skyMat.uniforms.sunDir.value.set(sunX * 0.75, Math.max(-0.2, sunY), -0.65).normalize();

    const daylight = THREE.MathUtils.clamp((sunY + 0.15) / 0.75, 0, 1);
    const dusk = THREE.MathUtils.clamp(1 - Math.abs(sunY) * 3.5, 0, 1);

    // Sky colors blend smoothly Night -> Dusk -> Day
    cTop.setHex(0x060914).lerp(new THREE.Color(0x1d4ed8), daylight * 0.75);
    cMid.setHex(0x11182c).lerp(new THREE.Color(0x60a5fa), daylight * 0.8);
    cHor.setHex(0x171b2e).lerp(new THREE.Color(0xf59e0b), dusk * 0.65).lerp(new THREE.Color(0xbae6fd), daylight * 0.65);
    cSun.setHex(0xf59e0b).lerp(new THREE.Color(0xfffbeb), daylight);

    if (weather !== 'clear') {
      const stormDark = weather === 'storm' ? 0.55 : 0.3;
      cTop.lerp(new THREE.Color(0x1e293b), stormDark);
      cMid.lerp(new THREE.Color(0x334155), stormDark);
      cHor.lerp(new THREE.Color(0x334155), stormDark);
    }

    skyMat.uniforms.topColor.value.copy(cTop);
    skyMat.uniforms.midColor.value.copy(cMid);
    skyMat.uniforms.horizonColor.value.copy(cHor);
    skyMat.uniforms.sunColor.value.copy(cSun);

    fog.color.copy(cHor);
    fog.density = weather === 'storm' ? 0.0088 : weather === 'rain' ? 0.0056 : 0.0036;

    sunLight.color.copy(cSun);
    sunLight.intensity = (0.55 + daylight * 1.9) * (weather === 'storm' ? 0.6 : 1);
    hemiLight.intensity = 0.55 + daylight * 0.55;

    // Streetlights & building window emissive glow stronger at night
    const nightGlow = 1 - daylight * 0.72;
    bulbMat.emissiveIntensity = 0.5 + nightGlow * 2.5;
    skyscraperMat.emissiveIntensity = 0.15 + nightGlow * 0.55;

    // Rain particle update
    if (weather === 'rain' || weather === 'storm') {
      rainPoints.visible = true;
      rainPoints.position.set(focusX, 0, focusZ);
      const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fallSpeed = weather === 'storm' ? 28 : 20;
      for (let i = 0; i < rainCount; i++) {
        arr[i * 3 + 1] -= fallSpeed * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 24 + Math.random() * 4;
        }
      }
      attr.needsUpdate = true;
    } else {
      rainPoints.visible = false;
    }
  };

  return {
    colliders,
    minimapBuildings,
    pickups,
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
