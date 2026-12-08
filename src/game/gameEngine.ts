import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGltfGameAssets, type LoadedAssetBundle, type ModelKey } from './assetPipeline';
import { AudioEngine } from './audioEngine';
import {
  CAR_CATALOG,
  MISSION_TEMPLATES,
  OUTFIT_CATALOG,
  WEAPON_CATALOG,
} from './catalog';
import { buildWeaponPropMesh } from './gltfFactory';
import { createProceduralTextures, type ProceduralTextureSet } from './proceduralTextures';
import { writeSaveData } from './saveSystem';
import type {
  AABBCollider,
  ActiveMissionState,
  AssetDiagnosticItem,
  CameraViewMode,
  CharacterCustomization,
  DialogueState,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InputState,
  LoadingProgress,
  MinimapBlip,
  NearbyInteraction,
  NotificationItem,
  OwnedCarRecord,
  SaveData,
  VehicleTelemetry,
} from './types';
import { buildOpenWorldCity, type WorldBuildResult } from './worldBuilder';

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();

interface SmokePuff {
  mesh: THREE.Mesh;
  life: number;
  vy: number;
}

interface VehicleEntity {
  id: string;
  name: string;
  variant: 'sedan' | 'coupe' | 'suv' | 'hyper' | 'police';
  isPolice: boolean;
  isPersonalGarageCar: boolean;
  group: THREE.Group;
  chassis: THREE.Object3D | null;
  steerFL: THREE.Object3D | null;
  steerFR: THREE.Object3D | null;
  wheels: THREE.Object3D[];
  taillights: THREE.Mesh[];
  lightbarRed: THREE.Mesh | null;
  lightbarBlue: THREE.Mesh | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  maxSpeed: number;
  accel: number;
  fuel: number;
  nitro: number;
  engineHealth: number;
  rpm: number;
  aiCruise: boolean;
  aiTurnCooldown: number;
}

interface NpcEntity {
  id: string;
  name: string;
  role: 'citizen' | 'police' | 'shopkeeper' | 'medic';
  fixedPos: boolean;
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  activeAction: string;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  speed: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  pauseTimer: number;
  waveTimer: number;
  shootCooldown: number;
  lineIndex: number;
}

interface EnergyBolt {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  ttl: number;
  damage: number;
  fromPlayer: boolean;
}

const NPC_NAMES = [
  'Kael', 'Vesper', 'Nyx', 'Ronan', 'Sable', 'Zane', 'Mira', 'Orion',
  'Lyra', 'Dax', 'Nova', 'Cade', 'Elena', 'Jax', 'Aria', 'Toren',
];

const NPC_LINES = [
  'Obsidian City is huge — check the Tactical Armory west of Central Plaza.',
  'Apex Motors east of here sells custom hypercars and paint jobs.',
  'If your Wanted Level spikes, lay low out of police sight or visit Precinct 09.',
  'Your Personal Safe House and Garage are in the Southwest District!',
  'Grab a cyber-ramen at Neon Bites if your stamina or health drops.',
  'Use the Camera button to switch between Back, Front, and Side views.',
  'You can sit on park benches or relax on your sofa back at the Safe House.',
  'Need fast cash? Open Missions and run a Neon Courier delivery!',
];

const CAR_TINTS = [0x0f172a, 0x991b1b, 0x064e3b, 0x1e3a8a, 0x4c1d95, 0x374151];

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function groundHeightAt(x: number, z: number): number {
  const blockCenters = [-144, -96, -48, 0, 48, 96, 144];
  let inX = false;
  let inZ = false;
  for (let i = 0; i < blockCenters.length; i++) {
    if (Math.abs(x - blockCenters[i]) <= 18) inX = true;
    if (Math.abs(z - blockCenters[i]) <= 18) inZ = true;
  }
  return inX && inZ ? 0.11 : 0.02;
}

function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  colliders: AABBCollider[],
  cityLimit: number,
): { x: number; z: number; hit: boolean } {
  let nx = Math.max(-cityLimit, Math.min(cityLimit, x));
  let nz = Math.max(-cityLimit, Math.min(cityLimit, z));
  let hit = nx !== x || nz !== z;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        const leftPen = Math.abs(nx - c.minX);
        const rightPen = Math.abs(c.maxX - nx);
        const topPen = Math.abs(nz - c.minZ);
        const botPen = Math.abs(c.maxZ - nz);
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) nx = c.minX - radius;
        else if (minPen === rightPen) nx = c.maxX + radius;
        else if (minPen === topPen) nz = c.minZ - radius;
        else nz = c.maxZ + radius;
      }
    }
  }
  return { x: nx, z: nz, hit };
}

function getDistrictName(x: number, z: number): string {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (ax <= 22 && az <= 22) return 'Central Neon Plaza';
  if (x < -72 && z > 72) return 'Safe House & Suburbs';
  if (ax <= 68 && az <= 68) return 'Obsidian Downtown';
  if (z < -68) return 'Northgate District';
  if (z > 68) return 'Southside Heights';
  if (x < -68) return 'Westwood Avenue';
  return 'Eastwood Boulevard';
}

export class Dark3DGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private audio = new AudioEngine();
  private textures: ProceduralTextureSet | null = null;
  private assets: LoadedAssetBundle | null = null;
  private world: WorldBuildResult | null = null;

  private phase: GamePhase = 'loading';
  private saveData: SaveData;
  private settings: GameSettings;
  private input: InputState = {
    moveX: 0,
    moveY: 0,
    camStickX: 0,
    camStickY: 0,
    steerButton: 0,
    sprint: false,
    jumpPressed: false,
    accelerate: false,
    brake: false,
    reverse: false,
    handbrake: false,
    nitro: false,
    hornPressed: false,
    interactPressed: false,
    actionPressed: false,
  };

  // Player state
  private playerGroup = new THREE.Group();
  private playerMixer: THREE.AnimationMixer | null = null;
  private playerActions: Record<string, THREE.AnimationAction> = {};
  private activePlayerAnim = 'Idle';
  private playerPos = new THREE.Vector3(0, 0.11, 16);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private onGround = true;
  private coyoteTimer = 0;
  private landAnimTimer = 0;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private isSitting = false;
  private actionCooldown = 0;
  private equippedWeaponMesh: THREE.Group | null = null;
  private currentVehicle: VehicleEntity | null = null;

  // Camera state
  private cameraMode: CameraViewMode = 'back';
  private cameraYaw = Math.PI;
  private cameraPitch = 0.34;
  private cameraDist = 6.2;
  private currentCamLook = new THREE.Vector3(0, 1.4, 16);
  private titleOrbitAngle = 0.5;
  private camShake = 0;

  // Police & Wanted
  private wantedLevel = 0;
  private wantedCooldownTimer = 0;

  // Missions & GPS
  private activeMission: ActiveMissionState | null = null;
  private gpsTarget: { x: number; z: number; label: string } | null = null;
  private gpsBeaconMesh: THREE.Group | null = null;
  private missionBeaconMesh: THREE.Group | null = null;

  // Entities & Projectiles
  private vehicles: VehicleEntity[] = [];
  private garageVehicle: VehicleEntity | null = null;
  private npcs: NpcEntity[] = [];
  private bolts: EnergyBolt[] = [];
  private smokePuffs: SmokePuff[] = [];
  private smokeSpawnTimer = 0;
  private dialogue: DialogueState | null = null;

  // Loop & Callbacks
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;
  private lastSaveTime = 0;
  private onLoadingProgress: (p: LoadingProgress) => void;
  private onHudUpdate: (h: HudSnapshot) => void;
  private onSaveUpdate: (s: SaveData) => void;
  private onNotify: (msg: string, tone: NotificationItem['tone']) => void;
  private onOpenModal: (modal: 'gun_shop' | 'dealership' | 'house_storage') => void;
  private onHaptic?: (style: 'light' | 'medium' | 'heavy') => void;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    callbacks: {
      onLoadingProgress: (p: LoadingProgress) => void;
      onHudUpdate: (h: HudSnapshot) => void;
      onSaveUpdate: (s: SaveData) => void;
      onNotify: (msg: string, tone: NotificationItem['tone']) => void;
      onOpenModal: (modal: 'gun_shop' | 'dealership' | 'house_storage') => void;
      onHaptic?: (style: 'light' | 'medium' | 'heavy') => void;
    },
  ) {
    this.container = container;
    this.saveData = JSON.parse(JSON.stringify(initialSave)) as SaveData;
    this.settings = { ...this.saveData.settings };
    this.playerPos.set(
      this.saveData.playerPos.x,
      this.saveData.playerPos.y,
      this.saveData.playerPos.z,
    );
    this.playerYaw = this.saveData.playerPos.yaw;

    this.onLoadingProgress = callbacks.onLoadingProgress;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onSaveUpdate = callbacks.onSaveUpdate;
    this.onNotify = callbacks.onNotify;
    this.onOpenModal = callbacks.onOpenModal;
    this.onHaptic = callbacks.onHaptic;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.applyRendererQuality();

    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1120);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.15, 650);
    this.camera.position.set(0, 18, 36);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    window.addEventListener('resize', this.handleResize);
    this.initAsync();
  }

  private async initAsync(): Promise<void> {
    try {
      this.onLoadingProgress({ percent: 8, stage: 'Initializing WebGL & Textures...', ready: false });
      this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

      this.assets = await loadGltfGameAssets(this.renderer, (percent, stage) => {
        if (!this.disposed) this.onLoadingProgress({ percent, stage, ready: false });
      });
      if (this.disposed) return;

      this.world = buildOpenWorldCity(this.scene, this.textures, this.assets);
      this.applySettings(this.settings);

      this.onLoadingProgress({
        percent: 94,
        stage: 'Spawning Player, Dealership, Police & Citizens...',
        ready: false,
      });
      this.spawnPlayer();
      this.spawnVehicles();
      this.spawnNpcs();
      this.createBeacons();

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      if (this.disposed) return;
      this.phase = 'title';
      this.onLoadingProgress({ percent: 100, stage: 'Ready to Enter DARK 3D', ready: true });
      this.clock.start();
      this.emitHud();
      this.tick();
    } catch (err) {
      console.error('DARK 3D init error:', err);
    }
  }

  private createBeacons(): void {
    const makeBeacon = (color: number) => {
      const g = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 36, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.y = 18;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.4, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      g.add(beam, ring);
      g.visible = false;
      this.scene.add(g);
      return g;
    };
    this.gpsBeaconMesh = makeBeacon(0x38bdf8);
    this.missionBeaconMesh = makeBeacon(0xf59e0b);
  }

  private spawnPlayer(): void {
    if (!this.assets || !this.textures) return;
    const gltf = this.assets.gltfs.player;
    this.playerGroup = gltf.scene.clone(true);
    this.playerGroup.position.copy(this.playerPos);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.02;
    this.playerGroup.add(shadowPlane);
    this.scene.add(this.playerGroup);

    this.playerMixer = new THREE.AnimationMixer(this.playerGroup);
    for (const clip of gltf.animations) {
      this.playerActions[clip.name] = this.playerMixer.clipAction(clip);
    }
    this.playerActions['Idle']?.play();
    this.activePlayerAnim = 'Idle';

    this.applyPlayerCustomization(this.saveData.customization);
    this.refreshEquippedWeaponMesh();
  }

  public applyPlayerCustomization(cust: CharacterCustomization): void {
    this.saveData.customization = { ...cust };
    this.playerGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mesh.name === 'JacketMesh' || mesh.name.endsWith('Sleeve')) {
        const c = mat.clone();
        c.color.setHex(cust.jacketHex);
        mesh.material = c;
      } else if (mesh.name === 'PelvisMesh' || mesh.name.endsWith('Thigh') || mesh.name.endsWith('Shin')) {
        const c = mat.clone();
        c.color.setHex(cust.pantsHex);
        mesh.material = c;
      } else if (mesh.name === 'VisorMesh') {
        const c = mat.clone();
        c.color.setHex(cust.visorHex);
        c.emissive.setHex(cust.visorHex);
        mesh.material = c;
      }
    });
    this.persistSave();
  }

  public refreshEquippedWeaponMesh(): void {
    const mount = this.playerGroup.getObjectByName('HandMountR');
    if (!mount) return;
    if (this.equippedWeaponMesh) {
      mount.remove(this.equippedWeaponMesh);
      this.equippedWeaponMesh = null;
    }
    const spec = WEAPON_CATALOG.find((w) => w.id === this.saveData.equippedItem);
    if (spec) {
      const mesh = buildWeaponPropMesh(spec.colorHex, spec.category === 'rifle' || spec.category === 'heavy');
      mesh.rotation.x = Math.PI / 2;
      mount.add(mesh);
      this.equippedWeaponMesh = mesh;
    }
  }

  private spawnVehicleEntity(opts: {
    id: string;
    name: string;
    variant: 'sedan' | 'coupe' | 'suv' | 'hyper' | 'police';
    x: number;
    z: number;
    yaw: number;
    paintHex: number;
    accentHex: number;
    maxSpeed: number;
    accel: number;
    aiCruise: boolean;
    isPolice: boolean;
    isPersonalGarageCar: boolean;
  }): VehicleEntity {
    const gltf = this.assets!.gltfs[opts.variant];
    const carGroup = gltf.scene.clone(true);
    const y = groundHeightAt(opts.x, opts.z);
    carGroup.position.set(opts.x, y, opts.z);
    carGroup.rotation.y = opts.yaw;

    carGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.name === 'BodyHull' && mesh.material && !opts.isPolice) {
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.color.setHex(opts.paintHex);
        mesh.material = mat;
      }
      if (mesh.isMesh && mesh.name === 'Underglow' && mesh.material) {
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.color.setHex(opts.accentHex);
        mat.emissive.setHex(opts.accentHex);
        mesh.material = mat;
      }
    });

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.2),
      new THREE.MeshBasicMaterial({
        map: this.textures!.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    carGroup.add(shadowPlane);
    this.scene.add(carGroup);

    const wheels: THREE.Object3D[] = [];
    const taillights: THREE.Mesh[] = [];
    let chassis: THREE.Object3D | null = null;
    let steerFL: THREE.Object3D | null = null;
    let steerFR: THREE.Object3D | null = null;
    let lightbarRed: THREE.Mesh | null = null;
    let lightbarBlue: THREE.Mesh | null = null;

    carGroup.traverse((obj) => {
      if (obj.name === 'Chassis') chassis = obj;
      if (obj.name === 'SteerFL') steerFL = obj;
      if (obj.name === 'SteerFR') steerFR = obj;
      if (obj.name.startsWith('Wheel')) wheels.push(obj);
      if (obj.name === 'LightbarRed') lightbarRed = obj as THREE.Mesh;
      if (obj.name === 'LightbarBlue') lightbarBlue = obj as THREE.Mesh;
      if ((obj as THREE.Mesh).isMesh && obj.name.startsWith('Taillight')) {
        const m = obj as THREE.Mesh;
        m.material = (m.material as THREE.Material).clone();
        taillights.push(m);
      }
    });

    const entity: VehicleEntity = {
      id: opts.id,
      name: opts.name,
      variant: opts.variant,
      isPolice: opts.isPolice,
      isPersonalGarageCar: opts.isPersonalGarageCar,
      group: carGroup,
      chassis,
      steerFL,
      steerFR,
      wheels,
      taillights,
      lightbarRed,
      lightbarBlue,
      x: opts.x,
      y,
      z: opts.z,
      yaw: opts.yaw,
      speed: 0,
      steerAngle: 0,
      maxSpeed: opts.maxSpeed,
      accel: opts.accel,
      fuel: 100,
      nitro: 100,
      engineHealth: 100,
      rpm: 900,
      aiCruise: opts.aiCruise,
      aiTurnCooldown: 0,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnVehicles(): void {
    if (!this.assets || !this.textures) return;
    // Ambient & Parked City Cars
    const spawns: Array<{ x: number; z: number; yaw: number; variant: 'sedan' | 'coupe' | 'suv' | 'hyper'; name: string; ai: boolean }> = [
      { x: -19, z: 10, yaw: 0, variant: 'coupe', name: 'Spectre GT', ai: false },
      { x: 20, z: -12, yaw: Math.PI, variant: 'sedan', name: 'Obsidian Sedan', ai: false },
      { x: -6, z: -20, yaw: Math.PI / 2, variant: 'suv', name: 'Titan 4x4', ai: false },
      { x: -75, z: 0, yaw: 0, variant: 'sedan', name: 'Metro Cruiser', ai: true },
      { x: 75, z: 0, yaw: Math.PI, variant: 'coupe', name: 'Viper V8', ai: true },
      { x: 0, z: 75, yaw: Math.PI / 2, variant: 'hyper', name: 'Phantom Hyper', ai: false },
    ];
    spawns.forEach((sp, i) => {
      this.spawnVehicleEntity({
        id: `car_${i}`,
        name: sp.name,
        variant: sp.variant,
        x: sp.x,
        z: sp.z,
        yaw: sp.yaw,
        paintHex: CAR_TINTS[i % CAR_TINTS.length],
        accentHex: 0x38bdf8,
        maxSpeed: sp.variant === 'hyper' ? 38 : sp.variant === 'coupe' ? 31 : sp.variant === 'sedan' ? 25 : 22,
        accel: sp.variant === 'hyper' ? 21 : sp.variant === 'coupe' ? 16 : 13,
        aiCruise: sp.ai,
        isPolice: false,
        isPersonalGarageCar: false,
      });
    });

    // 3 Police Patrol Cruisers (2 parked at Precinct 09 + 1 cruising)
    [
      { x: -12, z: -38, yaw: Math.PI / 2, ai: false },
      { x: 12, z: -38, yaw: -Math.PI / 2, ai: true },
      { x: -24, z: 72, yaw: 0, ai: true },
    ].forEach((p, idx) => {
      this.spawnVehicleEntity({
        id: `police_${idx}`,
        name: 'Police Interceptor',
        variant: 'police',
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        paintHex: 0x0f172a,
        accentHex: 0x3b82f6,
        maxSpeed: 32,
        accel: 18,
        aiCruise: p.ai,
        isPolice: true,
        isPersonalGarageCar: false,
      });
    });

    // Personal Garage Vehicle
    this.syncPersonalGarageVehicle();
  }

  public syncPersonalGarageVehicle(): void {
    if (!this.assets || !this.textures) return;
    const activeRecord =
      this.saveData.ownedCars.find((c) => c.modelId === this.saveData.activeGarageCarId) ||
      this.saveData.ownedCars[0];
    if (!activeRecord) return;
    const spec = CAR_CATALOG.find((c) => c.id === activeRecord.modelId) || CAR_CATALOG[0];

    if (this.garageVehicle) {
      if (this.currentVehicle === this.garageVehicle) {
        this.exitVehicle();
      }
      this.scene.remove(this.garageVehicle.group);
      this.vehicles = this.vehicles.filter((v) => v !== this.garageVehicle);
      this.garageVehicle = null;
    }

    const boost = 1 + (activeRecord.speedLevel - 1) * 0.14;
    this.garageVehicle = this.spawnVehicleEntity({
      id: 'personal_garage_car',
      name: `${spec.name} (Personal)`,
      variant: spec.variant,
      x: -84,
      z: 96,
      yaw: 0,
      paintHex: activeRecord.paintHex,
      accentHex: activeRecord.accentHex,
      maxSpeed: spec.maxSpeed * boost,
      accel: spec.accel * boost,
      aiCruise: false,
      isPolice: false,
      isPersonalGarageCar: true,
    });
  }

  private spawnNpcs(): void {
    if (!this.assets || !this.textures) return;
    const citizenGltf = this.assets.gltfs.npc;
    const policeGltf = this.assets.gltfs.police_npc;
    const outfitColors = [0x334155, 0x4c1d95, 0x7c2d12, 0x065f46, 0x1e40af, 0x581c87];

    const addNpc = (opts: {
      id: string;
      name: string;
      role: NpcEntity['role'];
      x: number;
      z: number;
      yaw: number;
      fixed: boolean;
      jacketColor: number;
      visorColor: number;
    }) => {
      const gltf = opts.role === 'police' ? policeGltf : citizenGltf;
      const npcGroup = gltf.scene.clone(true);
      npcGroup.position.set(opts.x, groundHeightAt(opts.x, opts.z), opts.z);
      npcGroup.rotation.y = opts.yaw;

      npcGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (mesh.name === 'JacketMesh' || mesh.name.endsWith('Sleeve')) {
          const c = m.clone();
          c.color.setHex(opts.jacketColor);
          mesh.material = c;
        } else if (mesh.name === 'VisorMesh') {
          const c = m.clone();
          c.color.setHex(opts.visorColor);
          c.emissive.setHex(opts.visorColor);
          mesh.material = c;
        }
      });

      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.0, 1.0),
        new THREE.MeshBasicMaterial({
          map: this.textures!.contactShadow,
          transparent: true,
          depthWrite: false,
          opacity: 0.45,
        }),
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.02;
      npcGroup.add(shadowPlane);
      this.scene.add(npcGroup);

      const mixer = new THREE.AnimationMixer(npcGroup);
      const actions: Record<string, THREE.AnimationAction> = {};
      const activeGltf = opts.role === 'police' ? policeGltf : citizenGltf;
      for (const clip of activeGltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
      }
      actions[opts.fixed ? 'Idle' : 'Walk']?.play();

      const target = this.pickNextNpcWaypoint(opts.x, opts.z);
      this.npcs.push({
        id: opts.id,
        name: opts.name,
        role: opts.role,
        fixedPos: opts.fixed,
        group: npcGroup,
        mixer,
        actions,
        activeAction: opts.fixed ? 'Idle' : 'Walk',
        x: opts.x,
        z: opts.z,
        spawnX: opts.x,
        spawnZ: opts.z,
        yaw: opts.yaw,
        targetX: target.x,
        targetZ: target.z,
        speed: opts.role === 'police' ? 3.2 : 1.9 + Math.random() * 0.5,
        hp: opts.role === 'police' ? 120 : 80,
        maxHp: opts.role === 'police' ? 120 : 80,
        respawnTimer: 0,
        pauseTimer: 0,
        waveTimer: 0,
        shootCooldown: 0,
        lineIndex: Math.floor(Math.random() * NPC_LINES.length),
      });
    };

    // 18 Roaming Citizens
    const sidewalkEdges = [-108, -84, -60, -36, -12, 12, 36, 60, 84, 108];
    for (let i = 0; i < 18; i++) {
      const sx = sidewalkEdges[i % sidewalkEdges.length] + (i % 2 === 0 ? 1.5 : -1.5);
      const sz = sidewalkEdges[(i * 3 + 2) % sidewalkEdges.length];
      addNpc({
        id: `npc_${i}`,
        name: NPC_NAMES[i % NPC_NAMES.length],
        role: 'citizen',
        x: sx,
        z: sz,
        yaw: 0,
        fixed: false,
        jacketColor: outfitColors[i % outfitColors.length],
        visorColor: 0xf59e0b,
      });
    }

    // 4 Police Officers
    [
      { x: -8, z: -36 },
      { x: 8, z: -36 },
      { x: -36, z: 36 },
      { x: 36, z: -36 },
    ].forEach((p, idx) => {
      addNpc({
        id: `officer_${idx}`,
        name: `Officer ${idx + 1}`,
        role: 'police',
        x: p.x,
        z: p.z,
        yaw: 0,
        fixed: false,
        jacketColor: 0x1e3a8a,
        visorColor: 0x38bdf8,
      });
    });

    // Fixed Shopkeeper & Medic & Dealership Manager NPCs inside buildings
    addNpc({
      id: 'npc_armory',
      name: 'Armorer Rex',
      role: 'shopkeeper',
      x: -48,
      z: -3.8,
      yaw: 0,
      fixed: true,
      jacketColor: 0x92400e,
      visorColor: 0xfbbf24,
    });
    addNpc({
      id: 'npc_dealer',
      name: 'Apex Manager',
      role: 'shopkeeper',
      x: 53.2,
      z: -3.8,
      yaw: 0,
      fixed: true,
      jacketColor: 0x0f172a,
      visorColor: 0x38bdf8,
    });
    addNpc({
      id: 'npc_medic',
      name: 'Dr. Sera',
      role: 'medic',
      x: -48,
      z: -51.5,
      yaw: 0,
      fixed: true,
      jacketColor: 0xe2e8f0,
      visorColor: 0xf43f5e,
    });
  }

  private pickNextNpcWaypoint(curX: number, curZ: number): { x: number; z: number } {
    const lanes = [-108, -84, -60, -36, -12, 12, 36, 60, 84, 108];
    if (Math.random() > 0.5) {
      return { x: lanes[Math.floor(Math.random() * lanes.length)], z: curZ };
    }
    return { x: curX, z: lanes[Math.floor(Math.random() * lanes.length)] };
  }

  // === PUBLIC API ===
  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (next === 'playing') {
      this.audio.unlock();
      this.clock.getDelta();
    } else if (next === 'paused') {
      this.audio.updateVehicleEngine(false, 0);
      this.audio.updatePoliceSiren(false, 0);
      this.persistSave();
    }
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.saveData.settings = { ...next };
    this.audio.setMuted(next.muted);
    this.audio.setVolumes(next.musicVolume, next.sfxVolume);
    this.audio.updateWeatherRain(
      next.weather === 'rain' || next.weather === 'storm',
      next.weather === 'storm',
    );
    this.applyRendererQuality();
    if (this.world) {
      this.world.sunLight.castShadow = !this.isSoftwareGl && next.shadows && next.quality !== 'low';
    }
  }

  private applyRendererQuality(): void {
    const baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const qualityMult =
      this.settings.quality === 'high' ? 1.0 : this.settings.quality === 'medium' ? 0.85 : 0.7;
    const pixelRatio = this.isSoftwareGl
      ? 1
      : Math.max(0.6, Math.min(2, baseDpr * qualityMult * this.settings.resolutionScale));
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows && this.settings.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      Math.max(1, this.container.clientWidth),
      Math.max(1, this.container.clientHeight),
      false,
    );
  }

  public setMoveInput(mx: number, my: number): void {
    this.input.moveX = Math.max(-1, Math.min(1, mx));
    this.input.moveY = Math.max(-1, Math.min(1, my));
  }

  public setCamStickInput(cx: number, cy: number): void {
    this.input.camStickX = Math.max(-1, Math.min(1, cx));
    this.input.camStickY = Math.max(-1, Math.min(1, cy));
  }

  public setSteerButton(dir: number): void {
    this.input.steerButton = Math.max(-1, Math.min(1, dir));
  }

  public setSprint(active: boolean): void {
    this.input.sprint = active;
  }

  public triggerJump(): void {
    this.input.jumpPressed = true;
  }

  public setDrivePedals(accelerate: boolean, brake: boolean): void {
    this.input.accelerate = accelerate;
    this.input.brake = brake;
  }

  public setDrivingControls(patch: {
    accelerate?: boolean;
    brake?: boolean;
    reverse?: boolean;
    handbrake?: boolean;
    nitro?: boolean;
  }): void {
    if (patch.accelerate !== undefined) this.input.accelerate = patch.accelerate;
    if (patch.brake !== undefined) this.input.brake = patch.brake;
    if (patch.reverse !== undefined) this.input.reverse = patch.reverse;
    if (patch.handbrake !== undefined) this.input.handbrake = patch.handbrake;
    if (patch.nitro !== undefined) this.input.nitro = patch.nitro;
  }

  public triggerHorn(): void {
    this.input.hornPressed = true;
  }

  public triggerInteract(): void {
    this.input.interactPressed = true;
  }

  public triggerAction(): void {
    this.input.actionPressed = true;
  }

  public repairAndRefuelGarageVehicle(): void {
    const target = this.currentVehicle || this.garageVehicle;
    if (!target) return;
    if (target.engineHealth >= 99 && target.fuel >= 99) {
      this.onNotify('Vehicle engine & fuel are already at 100%!', 'info');
      return;
    }
    const cost = 60;
    if (this.saveData.money < cost) {
      this.onNotify('Need $60 for Repair & Full Tank!', 'warn');
      return;
    }
    this.saveData.money -= cost;
    target.engineHealth = 100;
    target.fuel = 100;
    target.nitro = 100;
    this.audio.playPickup();
    this.onNotify(`${target.name} Repaired & Refueled (-$${cost})`, 'info');
    this.persistSave();
  }

  public getAssetDiagnostics(): AssetDiagnosticItem[] {
    return this.assets ? this.assets.diagnostics : [];
  }

  public cycleCameraMode(): void {
    if (this.currentVehicle) {
      this.cameraMode =
        this.cameraMode === 'back' ? 'front' : this.cameraMode === 'front' ? 'side' : 'back';
    } else {
      this.cameraMode = this.cameraMode === 'back' ? 'front' : 'back';
    }
    this.onNotify(`Camera: ${this.cameraMode.toUpperCase()} VIEW`, 'info');
  }

  public rotateCamera(dx: number, dy: number): void {
    const sens = 0.0046 * this.settings.cameraSensitivity;
    this.cameraYaw -= dx * sens;
    this.cameraPitch = Math.max(0.08, Math.min(1.05, this.cameraPitch + dy * sens));
  }

  public respawnPlayer(): void {
    if (this.currentVehicle) this.exitVehicle();
    this.isSitting = false;
    this.playerPos.set(0, 0.11, 16);
    this.playerVelY = 0;
    this.health = 100;
    this.stamina = 100;
    this.wantedLevel = 0;
    this.wantedCooldownTimer = 0;
    this.emitHud();
  }

  public teleportToLandmark(x: number, z: number): void {
    if (this.currentVehicle) this.exitVehicle();
    this.isSitting = false;
    this.playerPos.set(x, groundHeightAt(x, z), z + 10);
    this.playerVelY = 0;
    this.emitHud();
  }

  public setGpsTarget(target: { x: number; z: number; label: string } | null): void {
    this.gpsTarget = target;
    if (this.gpsBeaconMesh) {
      if (target) {
        this.gpsBeaconMesh.position.set(target.x, 0.1, target.z);
        this.gpsBeaconMesh.visible = true;
      } else {
        this.gpsBeaconMesh.visible = false;
      }
    }
  }

  public startMission(missionId: string): void {
    const tpl = MISSION_TEMPLATES.find((m) => m.id === missionId);
    if (!tpl) return;
    this.activeMission = {
      id: tpl.id,
      title: tpl.title,
      description: tpl.description,
      reward: tpl.reward,
      progress: 0,
      goal: tpl.goal,
      targetX: tpl.targetX,
      targetZ: tpl.targetZ,
      timeLeft: tpl.timeLimit,
    };
    if (tpl.kind === 'chase') {
      this.increaseWanted(2);
    }
    if (this.missionBeaconMesh) {
      this.missionBeaconMesh.position.set(tpl.targetX, 0.1, tpl.targetZ);
      this.missionBeaconMesh.visible = true;
    }
    this.setGpsTarget({ x: tpl.targetX, z: tpl.targetZ, label: tpl.title });
    this.onNotify(`Mission Started: ${tpl.title}`, 'mission');
  }

  public claimDailyBonus(): boolean {
    const today = new Date().toISOString().slice(0, 10);
    if (this.saveData.lastDailyClaimDate === today) {
      this.onNotify('Daily bonus already claimed today!', 'warn');
      return false;
    }
    this.saveData.lastDailyClaimDate = today;
    this.addMoney(1500, 'Daily Login Bonus');
    return true;
  }

  public addMoney(amount: number, reason: string): void {
    this.saveData.money += amount;
    this.audio.playCash();
    this.onNotify(`+$${amount.toLocaleString()} · ${reason}`, 'money');
    this.persistSave();
  }

  public buyOrEquipWeapon(itemId: string): void {
    const spec = WEAPON_CATALOG.find((w) => w.id === itemId);
    if (!spec) return;
    if (this.saveData.ownedItems.includes(itemId)) {
      this.saveData.equippedItem = itemId;
      this.refreshEquippedWeaponMesh();
      this.onNotify(`Equipped ${spec.name}`, 'info');
      this.persistSave();
      return;
    }
    if (this.saveData.money < spec.price) {
      this.onNotify('Not enough funds!', 'warn');
      return;
    }
    this.saveData.money -= spec.price;
    this.saveData.ownedItems.push(itemId);
    this.saveData.equippedItem = itemId;
    this.refreshEquippedWeaponMesh();
    this.audio.playCash();
    this.onNotify(`Purchased & Equipped ${spec.name}!`, 'money');
    this.persistSave();
  }

  public sellWeapon(itemId: string): void {
    const spec = WEAPON_CATALOG.find((w) => w.id === itemId);
    if (!spec || !this.saveData.ownedItems.includes(itemId)) return;
    const refund = Math.round(spec.price * 0.7);
    this.saveData.ownedItems = this.saveData.ownedItems.filter((id) => id !== itemId);
    if (this.saveData.equippedItem === itemId) {
      this.saveData.equippedItem = this.saveData.ownedItems[0] || null;
      this.refreshEquippedWeaponMesh();
    }
    this.addMoney(refund, `Sold ${spec.name}`);
  }

  public buyCar(modelId: string): void {
    const spec = CAR_CATALOG.find((c) => c.id === modelId);
    if (!spec) return;
    if (this.saveData.ownedCars.some((c) => c.modelId === modelId)) {
      this.saveData.activeGarageCarId = modelId;
      this.syncPersonalGarageVehicle();
      this.onNotify(`Selected ${spec.name} in Garage`, 'info');
      this.persistSave();
      return;
    }
    if (this.saveData.money < spec.price) {
      this.onNotify('Not enough cash for this vehicle!', 'warn');
      return;
    }
    this.saveData.money -= spec.price;
    this.saveData.ownedCars.push({
      modelId,
      paintHex: spec.defaultPaint,
      accentHex: 0x38bdf8,
      speedLevel: 1,
    });
    this.saveData.activeGarageCarId = modelId;
    this.syncPersonalGarageVehicle();
    this.audio.playCash();
    this.onNotify(`Purchased ${spec.name}! Parked in Garage.`, 'money');
    this.persistSave();
  }

  public sellCar(modelId: string): void {
    if (this.saveData.ownedCars.length <= 1) {
      this.onNotify('Cannot sell your last personal vehicle!', 'warn');
      return;
    }
    const spec = CAR_CATALOG.find((c) => c.id === modelId);
    if (!spec) return;
    this.saveData.ownedCars = this.saveData.ownedCars.filter((c) => c.modelId !== modelId);
    if (this.saveData.activeGarageCarId === modelId) {
      this.saveData.activeGarageCarId = this.saveData.ownedCars[0].modelId;
    }
    this.syncPersonalGarageVehicle();
    this.addMoney(Math.round(spec.price * 0.75), `Sold ${spec.name}`);
  }

  public customizeActiveCar(patch: Partial<OwnedCarRecord>): void {
    const idx = this.saveData.ownedCars.findIndex((c) => c.modelId === this.saveData.activeGarageCarId);
    if (idx === -1) return;
    if (patch.speedLevel && patch.speedLevel > this.saveData.ownedCars[idx].speedLevel) {
      const upgradeCost = 600;
      if (this.saveData.money < upgradeCost) {
        this.onNotify('Need $600 for Engine Tune!', 'warn');
        return;
      }
      this.saveData.money -= upgradeCost;
      this.audio.playCash();
      this.onNotify('Engine Upgraded!', 'money');
    }
    this.saveData.ownedCars[idx] = { ...this.saveData.ownedCars[idx], ...patch };
    this.syncPersonalGarageVehicle();
    this.persistSave();
  }

  public buyOrEquipOutfit(outfitId: string): void {
    const spec = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!spec) return;
    if (spec.price > 0 && !this.saveData.houseStorageItems.includes(`outfit_${outfitId}`)) {
      if (this.saveData.money < spec.price) {
        this.onNotify('Not enough cash for this outfit!', 'warn');
        return;
      }
      this.saveData.money -= spec.price;
      this.saveData.houseStorageItems.push(`outfit_${outfitId}`);
      this.audio.playCash();
    }
    this.applyPlayerCustomization({
      outfitId: spec.id,
      jacketHex: spec.jacketHex,
      pantsHex: spec.pantsHex,
      visorHex: spec.visorHex,
    });
    this.onNotify(`Equipped Outfit: ${spec.name}`, 'info');
  }

  public toggleHouseStorageItem(itemId: string): void {
    if (this.saveData.houseStorageItems.includes(itemId)) {
      this.saveData.houseStorageItems = this.saveData.houseStorageItems.filter((i) => i !== itemId);
      if (!this.saveData.ownedItems.includes(itemId)) this.saveData.ownedItems.push(itemId);
      this.onNotify('Retrieved item from Safe House storage', 'info');
    } else if (this.saveData.ownedItems.includes(itemId)) {
      this.saveData.houseStorageItems.push(itemId);
      if (this.saveData.equippedItem === itemId) {
        this.saveData.equippedItem = null;
        this.refreshEquippedWeaponMesh();
      }
      this.onNotify('Stored item safely in House locker', 'info');
    }
    this.persistSave();
  }

  public applyLoadedSaveData(fresh: SaveData): void {
    this.saveData = JSON.parse(JSON.stringify(fresh)) as SaveData;
    this.applySettings(this.saveData.settings);
    this.applyPlayerCustomization(this.saveData.customization);
    this.refreshEquippedWeaponMesh();
    this.syncPersonalGarageVehicle();
    this.respawnPlayer();
    this.persistSave();
  }

  public setTimeOfDay(hour: number): void {
    this.saveData.timeOfDay = ((hour % 24) + 24) % 24;
    this.persistSave();
  }

  public getSaveSnapshot(): SaveData {
    return this.saveData;
  }

  public getGlbBuffers(): Record<ModelKey, ArrayBuffer> | null {
    return this.assets ? this.assets.glbBuffers : null;
  }

  private persistSave(): void {
    this.saveData.playerPos = {
      x: Number(this.playerPos.x.toFixed(2)),
      y: Number(this.playerPos.y.toFixed(2)),
      z: Number(this.playerPos.z.toFixed(2)),
      yaw: Number(this.playerYaw.toFixed(3)),
    };
    writeSaveData(this.saveData);
    this.onSaveUpdate({ ...this.saveData });
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private switchPlayerAnim(next: string, fade = 0.16): void {
    if (this.activePlayerAnim === next) return;
    const prevAction = this.playerActions[this.activePlayerAnim];
    const nextAction = this.playerActions[next];
    if (!nextAction) return;
    nextAction.reset().fadeIn(fade).play();
    prevAction?.fadeOut(fade);
    this.activePlayerAnim = next;
  }

  private switchNpcAnim(npc: NpcEntity, next: string, fade = 0.2): void {
    if (npc.activeAction === next) return;
    const prev = npc.actions[npc.activeAction];
    const act = npc.actions[next];
    if (!act) return;
    act.reset().fadeIn(fade).play();
    prev?.fadeOut(fade);
    npc.activeAction = next;
  }

  private increaseWanted(amount: number): void {
    const prev = this.wantedLevel;
    this.wantedLevel = Math.min(5, this.wantedLevel + amount);
    this.wantedCooldownTimer = 18;
    if (this.wantedLevel > prev) {
      this.onNotify(`WANTED LEVEL ★ ${this.wantedLevel}`, 'warn');
    }
  }

  private findNearbyInteraction(): NearbyInteraction | null {
    if (this.currentVehicle) return null;

    // 1. Check building / furniture interactive zones
    if (this.world) {
      for (const zone of this.world.interactiveZones) {
        if (Math.hypot(zone.x - this.playerPos.x, zone.z - this.playerPos.z) < zone.radius) {
          return { type: zone.kind, id: zone.id, label: zone.label };
        }
      }
    }

    // 2. Check closest vehicle
    let bestCar: VehicleEntity | null = null;
    let bestCarDist = 3.9;
    for (const car of this.vehicles) {
      const dist = Math.hypot(car.x - this.playerPos.x, car.z - this.playerPos.z);
      if (dist < bestCarDist) {
        bestCarDist = dist;
        bestCar = car;
      }
    }
    if (bestCar) {
      return { type: 'car', id: bestCar.id, label: `Enter ${bestCar.name}` };
    }

    // 3. Check closest NPC
    let bestNpc: NpcEntity | null = null;
    let bestNpcDist = 3.2;
    for (const npc of this.npcs) {
      if (npc.respawnTimer > 0) continue;
      const dist = Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z);
      if (dist < bestNpcDist) {
        bestNpcDist = dist;
        bestNpc = npc;
      }
    }
    if (bestNpc) {
      return { type: 'npc', id: bestNpc.id, label: `Talk to ${bestNpc.name}` };
    }

    return null;
  }

  private enterVehicle(car: VehicleEntity): void {
    this.isSitting = false;
    this.currentVehicle = car;
    car.aiCruise = false;
    this.playerGroup.visible = false;
    this.audio.playCarDoor();
    this.cameraDist = 7.6;
    if (car.isPolice) {
      this.increaseWanted(1);
    }
  }

  private exitVehicle(): void {
    if (!this.currentVehicle || !this.world) return;
    const car = this.currentVehicle;
    this.currentVehicle = null;
    this.audio.updateVehicleEngine(false, 0);
    this.audio.playCarDoor();

    const sideX = car.x - Math.cos(car.yaw) * 2.1;
    const sideZ = car.z + Math.sin(car.yaw) * 2.1;
    const resolved = resolveCircleAABB(sideX, sideZ, 0.45, this.world.colliders, this.world.cityLimit);
    this.playerPos.set(resolved.x, groundHeightAt(resolved.x, resolved.z), resolved.z);
    this.playerVelY = 0;
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.visible = true;
    this.cameraMode = 'back';
    this.cameraDist = 6.2;
  }

  private handleInteractAction(): void {
    if (this.currentVehicle) {
      this.exitVehicle();
      return;
    }
    if (this.isSitting) {
      this.isSitting = false;
      this.onNotify('Stood up', 'info');
      return;
    }

    const nearby = this.findNearbyInteraction();
    if (!nearby) return;

    switch (nearby.type) {
      case 'car': {
        const car = this.vehicles.find((v) => v.id === nearby.id);
        if (car) this.enterVehicle(car);
        break;
      }
      case 'gun_shop':
        this.onOpenModal('gun_shop');
        break;
      case 'dealership':
      case 'garage':
        this.onOpenModal('dealership');
        break;
      case 'house_storage':
        this.onOpenModal('house_storage');
        break;
      case 'house_bed':
        this.health = this.maxHealth;
        this.stamina = 100;
        this.wantedLevel = 0;
        this.setTimeOfDay(this.saveData.timeOfDay + 8);
        this.audio.playPickup();
        this.onNotify('Rested in Safe House (+100 HP · Time Advanced)', 'info');
        break;
      case 'house_sofa':
      case 'bench': {
        const zone = this.world?.interactiveZones.find((z) => z.id === nearby.id);
        if (zone) {
          this.playerPos.set(zone.x, zone.sitY ?? 0.11, zone.z);
          this.playerYaw = zone.sitYaw ?? this.playerYaw;
          this.isSitting = true;
          this.switchPlayerAnim('Sit', 0.15);
        }
        break;
      }
      case 'hospital':
        if (this.health >= this.maxHealth) {
          this.onNotify('Health is already full!', 'info');
        } else if (this.saveData.money >= 50) {
          this.saveData.money -= 50;
          this.health = this.maxHealth;
          this.audio.playPickup();
          this.onNotify('Med Bay Treatment Complete (+100 HP, -$50)', 'info');
          this.persistSave();
        } else {
          this.onNotify('Need $50 for Med Bay care!', 'warn');
        }
        break;
      case 'diner':
        if (this.saveData.money >= 25) {
          this.saveData.money -= 25;
          this.health = Math.min(this.maxHealth, this.health + 45);
          this.stamina = 100;
          this.audio.playPickup();
          this.onNotify('Enjoyed Cyber Ramen (+45 HP & Full Stamina, -$25)', 'info');
          this.persistSave();
        } else {
          this.onNotify('Need $25 for Cyber Ramen!', 'warn');
        }
        break;
      case 'police_desk':
        if (this.wantedLevel > 0) {
          const fine = this.wantedLevel * 150;
          if (this.saveData.money >= fine) {
            this.saveData.money -= fine;
            this.wantedLevel = 0;
            this.wantedCooldownTimer = 0;
            this.audio.playCash();
            this.onNotify(`Paid $${fine} Precinct Fine · Wanted Level Cleared!`, 'info');
            this.persistSave();
          } else {
            this.onNotify(`Need $${fine} to clear Wanted Level!`, 'warn');
          }
        } else {
          this.startMission('police_evade');
        }
        break;
      case 'npc': {
        const npc = this.npcs.find((n) => n.id === nearby.id);
        if (npc) {
          if (npc.id === 'npc_armory') {
            this.onOpenModal('gun_shop');
            return;
          }
          if (npc.id === 'npc_dealer') {
            this.onOpenModal('dealership');
            return;
          }
          npc.waveTimer = 1.6;
          npc.pauseTimer = 3.0;
          npc.yaw = Math.atan2(this.playerPos.x - npc.x, this.playerPos.z - npc.z);
          this.switchNpcAnim(npc, 'Wave', 0.15);
          this.audio.playNpcGreet();
          this.dialogue = {
            speaker: npc.name,
            text: NPC_LINES[npc.lineIndex % NPC_LINES.length],
            until: performance.now() + 4500,
          };
          npc.lineIndex++;
        }
        break;
      }
    }
  }

  private firePlayerAction(): void {
    if (this.currentVehicle || this.actionCooldown > 0) return;
    this.isSitting = false;
    const spec = WEAPON_CATALOG.find((w) => w.id === this.saveData.equippedItem);
    this.actionCooldown = spec ? spec.cooldown : 0.45;
    this.switchPlayerAnim('Action', 0.08);
    this.onHaptic?.('light');

    const color = spec ? spec.colorHex : 0x38bdf8;
    const dmg = spec ? spec.damage : 22;
    this.audio.playPulseShot(Boolean(spec && spec.damage > 50));

    // Aim along player facing (or camera yaw forward)
    const aimYaw = this.playerYaw;
    const vx = Math.sin(aimYaw) * 34;
    const vz = Math.cos(aimYaw) * 34;
    const bx = this.playerPos.x + Math.sin(aimYaw) * 0.8;
    const bz = this.playerPos.z + Math.cos(aimYaw) * 0.8;

    const boltMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color }),
    );
    boltMesh.position.set(bx, this.playerPos.y + 1.25, bz);
    this.scene.add(boltMesh);

    this.bolts.push({
      mesh: boltMesh,
      x: bx,
      y: this.playerPos.y + 1.25,
      z: bz,
      vx,
      vz,
      ttl: spec ? spec.range / 34 : 0.35,
      damage: dmg,
      fromPlayer: true,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.phase === 'playing') {
      this.updateSimulation(dt);
    } else if (this.phase === 'title' || this.phase === 'loading') {
      this.updateTitleShowcase(dt);
    }

    this.renderer.render(this.scene, this.camera);

    const now = performance.now();
    if (now - this.lastHudEmit > 50) {
      this.lastHudEmit = now;
      this.emitHud();
    }
    if (this.phase === 'playing' && now - this.lastSaveTime > 4000) {
      this.lastSaveTime = now;
      this.persistSave();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateTitleShowcase(dt: number): void {
    this.titleOrbitAngle += dt * 0.14;
    const radius = 36;
    this.camera.position.set(
      Math.cos(this.titleOrbitAngle) * radius,
      14.5 + Math.sin(this.titleOrbitAngle * 0.7) * 2.5,
      Math.sin(this.titleOrbitAngle) * radius,
    );
    this.camera.lookAt(0, 4.5, 0);

    this.world?.updateEnvironment(this.saveData.timeOfDay, this.settings.weather, 0, 0, dt);
    this.updateNpcs(dt, false);
    this.updateAiVehicles(dt);
    this.updatePickups(dt);
    this.playerMixer?.update(dt);
  }

  private updateSimulation(dt: number): void {
    if (!this.world) return;

    // Day/Night cycle progression (1 game hour per ~24 real seconds at 1x)
    if (this.settings.dayCycleSpeed > 0) {
      this.saveData.timeOfDay = (this.saveData.timeOfDay + dt * 0.042 * this.settings.dayCycleSpeed) % 24;
    }

    // Right-side Camera Joystick continuous look
    if (Math.abs(this.input.camStickX) > 0.05 || Math.abs(this.input.camStickY) > 0.05) {
      const stickSens = 2.4 * this.settings.cameraSensitivity;
      this.cameraYaw -= this.input.camStickX * stickSens * dt;
      this.cameraPitch = Math.max(0.08, Math.min(1.05, this.cameraPitch + this.input.camStickY * stickSens * dt));
    }

    // Edge actions
    if (this.input.interactPressed) {
      this.input.interactPressed = false;
      this.handleInteractAction();
    }
    if (this.input.actionPressed) {
      this.input.actionPressed = false;
      this.firePlayerAction();
    }
    if (this.input.hornPressed) {
      this.input.hornPressed = false;
      if (this.currentVehicle) this.audio.playHorn();
    }

    this.actionCooldown = Math.max(0, this.actionCooldown - dt);

    if (this.currentVehicle) {
      this.updateDrivenVehicle(this.currentVehicle, dt);
      this.input.jumpPressed = false;
    } else {
      this.updatePlayerOnFoot(dt);
    }

    this.updateDoors(dt);
    this.updateAiVehicles(dt);
    this.updateNpcs(dt, true);
    this.updateBolts(dt);
    this.updateSmokePuffs(dt);
    this.updatePickups(dt);
    this.updateWantedAndSiren(dt);
    this.updateActiveMission(dt);
    this.updateCamera(dt);

    const focus = this.currentVehicle ? this.currentVehicle.group.position : this.playerPos;
    this.world.updateEnvironment(this.saveData.timeOfDay, this.settings.weather, focus.x, focus.z, dt);

    this.world.sunLight.position.set(focus.x + 95, 55, focus.z - 105);
    this.world.sunLight.target.position.set(focus.x, 0, focus.z);
    this.world.sunLight.target.updateMatrixWorld();

    if (this.dialogue && performance.now() > this.dialogue.until) {
      this.dialogue = null;
    }
    if (this.health < this.maxHealth && this.wantedLevel === 0) {
      this.health = Math.min(this.maxHealth, this.health + dt * 0.6);
    }
  }

  private updateDoors(dt: number): void {
    if (!this.world) return;
    for (const door of this.world.doors) {
      const dist = Math.hypot(door.x - this.playerPos.x, door.z - this.playerPos.z);
      const target = dist < 4.5 ? door.openAngle : 0;
      door.currentAngle = THREE.MathUtils.damp(door.currentAngle, target, 8, dt);
      door.pivot.rotation.y = door.currentAngle;
    }
  }

  private updatePlayerOnFoot(dt: number): void {
    if (!this.world) return;

    const mag = Math.hypot(this.input.moveX, this.input.moveY);
    const activeMove = mag > 0.08;

    if (this.isSitting) {
      if (activeMove || this.input.jumpPressed) {
        this.isSitting = false;
        this.input.jumpPressed = false;
      } else {
        this.playerGroup.position.copy(this.playerPos);
        this.playerGroup.rotation.y = this.playerYaw;
        this.switchPlayerAnim('Sit', 0.15);
        this.playerMixer?.update(dt);
        return;
      }
    }

    const wantsSprint = this.input.sprint && activeMove && this.stamina > 2;
    if (wantsSprint) this.stamina = Math.max(0, this.stamina - dt * 22);
    else this.stamina = Math.min(100, this.stamina + dt * 16);

    const moveSpeed = wantsSprint ? 11.4 : 6.2;

    const sinYaw = Math.sin(this.cameraYaw);
    const cosYaw = Math.cos(this.cameraYaw);
    const fwdX = -sinYaw;
    const fwdZ = -cosYaw;
    const rightX = cosYaw;
    const rightZ = -sinYaw;

    const dirX = fwdX * this.input.moveY + rightX * this.input.moveX;
    const dirZ = fwdZ * this.input.moveY + rightZ * this.input.moveX;
    const dirLen = Math.hypot(dirX, dirZ);

    let speedNorm = 0;
    if (activeMove && dirLen > 0.001) {
      const nx = dirX / dirLen;
      const nz = dirZ / dirLen;
      const effSpeed = moveSpeed * Math.min(1, mag);
      speedNorm = effSpeed;

      const nextX = this.playerPos.x + nx * effSpeed * dt;
      const nextZ = this.playerPos.z + nz * effSpeed * dt;
      const resolved = resolveCircleAABB(nextX, nextZ, 0.42, this.world.colliders, this.world.cityLimit);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));

      if (this.onGround) this.audio.playFootstep(wantsSprint);
    }

    if (this.onGround) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.input.jumpPressed) {
      this.input.jumpPressed = false;
      if (this.coyoteTimer > 0) {
        this.playerVelY = 8.4;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.audio.playJump();
        this.onHaptic?.('light');
      }
    }

    this.playerVelY -= 22.0 * dt;
    this.playerPos.y += this.playerVelY * dt;

    const floorY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= floorY) {
      if (!this.onGround && this.playerVelY < -6) {
        this.audio.playLand();
        this.landAnimTimer = 0.24;
        this.onHaptic?.('medium');
      }
      this.playerPos.y = floorY;
      this.playerVelY = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    this.landAnimTimer = Math.max(0, this.landAnimTimer - dt);
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.rotation.y = this.playerYaw;

    if (this.actionCooldown > 0.12) {
      this.switchPlayerAnim('Action', 0.06);
    } else if (!this.onGround) {
      this.switchPlayerAnim('Jump', 0.1);
    } else if (this.landAnimTimer > 0 && speedNorm < 1.2) {
      this.switchPlayerAnim('Land', 0.08);
    } else if (speedNorm > 7.5) {
      this.switchPlayerAnim('Run', 0.14);
    } else if (speedNorm > 0.6) {
      this.switchPlayerAnim('Walk', 0.14);
    } else {
      this.switchPlayerAnim('Idle', 0.18);
    }

    this.playerMixer?.update(dt);
  }

  private updateSmokePuffs(dt: number): void {
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.life -= dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.scale.addScalar(dt * 1.4);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, p.life * 0.48);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        mat.dispose();
        this.smokePuffs.splice(i, 1);
      }
    }
  }

  private updateDrivenVehicle(car: VehicleEntity, dt: number): void {
    if (!this.world) return;

    const throttle = this.input.accelerate ? 1 : this.input.moveY > 0.15 ? this.input.moveY : 0;
    const brakeInput = this.input.brake ? 1 : 0;
    const reverseInput = this.input.reverse ? 1 : this.input.moveY < -0.15 ? -this.input.moveY : 0;
    const rawSteer = this.input.steerButton !== 0 ? this.input.steerButton : this.input.moveX;
    const steerInput = -Math.max(-1, Math.min(1, rawSteer));

    // Nitro boost
    const nitroActive = this.input.nitro && car.nitro > 4 && (throttle > 0 || Math.abs(car.speed) > 2);
    if (nitroActive) {
      car.nitro = Math.max(0, car.nitro - dt * 28);
    } else {
      car.nitro = Math.min(100, car.nitro + dt * 5.5);
    }

    // Fuel consumption & Safe House auto-refuel
    const distGarage = Math.hypot(car.x - -84, car.z - 96);
    if (distGarage < 6.5) {
      car.fuel = Math.min(100, car.fuel + dt * 25);
      car.engineHealth = Math.min(100, car.engineHealth + dt * 15);
    } else if (Math.abs(car.speed) > 1.0) {
      car.fuel = Math.max(0, car.fuel - dt * (0.28 + Math.abs(car.speed) * 0.015));
    }

    const damagePenalty = car.engineHealth < 30 ? 0.68 : car.engineHealth < 60 ? 0.88 : 1.0;
    const outOfFuelMult = car.fuel <= 0.5 ? 0.32 : 1.0;
    const effMaxSpeed = car.maxSpeed * damagePenalty * outOfFuelMult * (nitroActive ? 1.32 : 1.0);
    const effAccel = car.accel * damagePenalty * outOfFuelMult * (nitroActive ? 1.45 : 1.0);

    if (this.input.handbrake) {
      car.speed *= Math.exp(-5.8 * dt);
      if (Math.abs(car.speed) < 0.15) car.speed = 0;
    } else if (brakeInput > 0) {
      car.speed = Math.max(0, car.speed - 34 * brakeInput * dt);
    } else if (reverseInput > 0) {
      if (car.speed > 0.6) car.speed = Math.max(0, car.speed - 32 * reverseInput * dt);
      else car.speed = Math.max(-12, car.speed - effAccel * 0.78 * reverseInput * dt);
    } else if (throttle > 0 || nitroActive) {
      const driveAmt = Math.max(throttle, nitroActive ? 0.9 : 0);
      car.speed = Math.min(effMaxSpeed, car.speed + effAccel * driveAmt * dt);
    } else {
      car.speed *= Math.exp(-1.35 * dt);
      if (Math.abs(car.speed) < 0.05) car.speed = 0;
    }

    const targetSteer = steerInput * (this.input.handbrake ? 0.64 : 0.52);
    car.steerAngle = THREE.MathUtils.damp(car.steerAngle, targetSteer, 10, dt);

    if (Math.abs(car.speed) > 0.25) {
      const driftMult = this.input.handbrake ? 1.32 : 0.82;
      const turnRate = (car.speed / 3.4) * Math.tan(car.steerAngle) * driftMult;
      car.yaw += turnRate * dt;
    }

    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const nextX = car.x + fwdX * car.speed * dt;
    const nextZ = car.z + fwdZ * car.speed * dt;

    const resolved = resolveCircleAABB(nextX, nextZ, 1.55, this.world.colliders, this.world.cityLimit);
    if (resolved.hit && Math.abs(car.speed) > 4.5) {
      const impactMag = Math.min(1, Math.abs(car.speed) / 22);
      this.audio.playImpact(impactMag);
      this.onHaptic?.('heavy');
      this.camShake = Math.max(this.camShake, 0.28 * impactMag);
      this.health = Math.max(5, this.health - impactMag * 8);
      car.engineHealth = Math.max(10, car.engineHealth - impactMag * 18);
      car.speed *= -0.25;
    } else if (resolved.hit) {
      car.speed *= 0.2;
    }

    car.x = resolved.x;
    car.z = resolved.z;
    car.y = groundHeightAt(car.x, car.z);
    car.group.position.set(car.x, car.y, car.z);
    car.group.rotation.y = car.yaw;

    this.playerPos.set(car.x, car.y + 0.5, car.z);
    this.playerYaw = car.yaw;

    // Visual Engine Smoke when damaged
    if (car.engineHealth < 65) {
      this.smokeSpawnTimer -= dt;
      if (this.smokeSpawnTimer <= 0 && this.smokePuffs.length < 24) {
        this.smokeSpawnTimer = car.engineHealth < 35 ? 0.08 : 0.18;
        const puffColor = car.engineHealth < 35 ? 0x1f2937 : 0x64748b;
        const puffMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 6, 6),
          new THREE.MeshBasicMaterial({ color: puffColor, transparent: true, opacity: 0.5 }),
        );
        puffMesh.position.set(car.x + fwdX * 1.45, car.y + 1.0, car.z + fwdZ * 1.45);
        this.scene.add(puffMesh);
        this.smokePuffs.push({ mesh: puffMesh, life: 0.9, vy: 1.8 });
      }
    }

    // Check hitting NPCs while speeding
    if (Math.abs(car.speed) > 7) {
      for (const npc of this.npcs) {
        if (npc.respawnTimer > 0 || npc.fixedPos) continue;
        if (Math.hypot(npc.x - car.x, npc.z - car.z) < 1.9) {
          this.damageNpc(npc, 45);
        }
      }
    }

    const wheelSpin = (car.speed * dt) / 0.38;
    for (const w of car.wheels) w.rotation.x += wheelSpin;
    if (car.steerFL) car.steerFL.rotation.y = car.steerAngle;
    if (car.steerFR) car.steerFR.rotation.y = car.steerAngle;
    if (car.chassis) {
      const drivePitch = Math.max(throttle, nitroActive ? 1 : 0) - Math.max(brakeInput, reverseInput);
      const targetPitch = drivePitch * -0.032;
      const targetRoll = car.steerAngle * (car.speed / Math.max(1, car.maxSpeed)) * 0.095;
      car.chassis.rotation.x = THREE.MathUtils.damp(car.chassis.rotation.x, targetPitch, 8, dt);
      car.chassis.rotation.z = THREE.MathUtils.damp(car.chassis.rotation.z, targetRoll, 8, dt);
    }

    const brakingNow = brakeInput > 0 || reverseInput > 0 || this.input.handbrake;
    for (const tl of car.taillights) {
      const m = tl.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = brakingNow ? 4.4 : 1.4;
    }

    // Live RPM curve calculation
    const speedRatio = Math.min(1.25, Math.abs(car.speed) / Math.max(1, car.maxSpeed));
    const targetRpm =
      Math.abs(car.speed) < 0.25 && throttle <= 0 && reverseInput <= 0
        ? 920
        : 1200 + ((speedRatio * 6) % 1) * 4800 + speedRatio * 2300 + (nitroActive ? 900 : 0);
    car.rpm = THREE.MathUtils.damp(car.rpm, Math.min(8450, targetRpm), 10, dt);

    const desiredCamYaw = car.yaw + Math.PI;
    let yawDiff = desiredCamYaw - this.cameraYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    if (Math.abs(car.speed) > 2.5 && this.cameraMode === 'back') {
      this.cameraYaw += yawDiff * (1 - Math.exp(-2.2 * dt));
    }

    this.audio.updateVehicleEngine(true, speedRatio);
  }

  private updateAiVehicles(dt: number): void {
    if (!this.world) return;
    const nowSec = performance.now() * 0.001;

    for (const car of this.vehicles) {
      // Police Lightbar Flash
      if (car.isPolice && car.lightbarRed && car.lightbarBlue) {
        const activeFlash = this.wantedLevel > 0 || car.aiCruise;
        const flash = Math.sin(nowSec * 12) > 0;
        (car.lightbarRed.material as THREE.MeshStandardMaterial).emissiveIntensity =
          activeFlash && flash ? 4.5 : 0.4;
        (car.lightbarBlue.material as THREE.MeshStandardMaterial).emissiveIntensity =
          activeFlash && !flash ? 4.5 : 0.4;
      }

      if (car === this.currentVehicle) continue;

      // Police Cruiser Pursuit AI when Wanted > 0!
      if (car.isPolice && this.wantedLevel > 0 && this.phase === 'playing') {
        const dx = this.playerPos.x - car.x;
        const dz = this.playerPos.z - car.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 6.5) {
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - car.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          car.yaw += Math.max(-1.8 * dt, Math.min(1.8 * dt, diff));
          car.speed = Math.min(18 + this.wantedLevel * 2, car.speed + 12 * dt);

          const res = resolveCircleAABB(
            car.x + Math.sin(car.yaw) * car.speed * dt,
            car.z + Math.cos(car.yaw) * car.speed * dt,
            1.6,
            this.world.colliders,
            this.world.cityLimit - 4,
          );
          if (res.hit) {
            car.yaw += Math.PI * 0.4;
            car.speed *= 0.4;
          } else {
            car.x = res.x;
            car.z = res.z;
          }
          car.y = groundHeightAt(car.x, car.z);
          car.group.position.set(car.x, car.y, car.z);
          car.group.rotation.y = car.yaw;
          for (const w of car.wheels) w.rotation.x += (car.speed * dt) / 0.38;
        }
        continue;
      }

      if (!car.aiCruise) continue;
      car.aiTurnCooldown = Math.max(0, car.aiTurnCooldown - dt);
      car.speed = 8.5;

      const nx = car.x + Math.sin(car.yaw) * car.speed * dt;
      const nz = car.z + Math.cos(car.yaw) * car.speed * dt;
      const resolved = resolveCircleAABB(nx, nz, 1.6, this.world.colliders, this.world.cityLimit - 6);
      if (resolved.hit && car.aiTurnCooldown <= 0) {
        car.yaw += Math.PI / 2;
        car.aiTurnCooldown = 1.2;
      } else {
        car.x = resolved.x;
        car.z = resolved.z;
      }

      if (car.aiTurnCooldown <= 0) {
        for (const r of this.world.roadCoords) {
          if (Math.abs(car.x - r) < 0.8 && Math.abs(car.z - r) < 0.8 && Math.random() < 0.04) {
            car.yaw += Math.random() > 0.5 ? Math.PI / 2 : -Math.PI / 2;
            car.aiTurnCooldown = 3.0;
            break;
          }
        }
      }

      car.y = groundHeightAt(car.x, car.z);
      car.group.position.set(car.x, car.y, car.z);
      car.group.rotation.y = car.yaw;
      for (const w of car.wheels) w.rotation.x += (car.speed * dt) / 0.38;
    }
  }

  private damageNpc(npc: NpcEntity, dmg: number): void {
    if (npc.respawnTimer > 0 || npc.fixedPos) return;
    npc.hp -= dmg;
    this.audio.playImpact(0.7);
    this.increaseWanted(npc.role === 'police' ? 2 : 1);

    if (npc.hp <= 0) {
      npc.respawnTimer = 12;
      npc.group.visible = false;
      this.addMoney(npc.role === 'police' ? 120 : 60, 'Tactical Neutralization');
    }
  }

  private updateNpcs(dt: number, avoidPlayerAndCars: boolean): void {
    if (!this.world) return;
    for (const npc of this.npcs) {
      if (npc.respawnTimer > 0) {
        npc.respawnTimer -= dt;
        if (npc.respawnTimer <= 0) {
          npc.hp = npc.maxHp;
          npc.x = npc.spawnX;
          npc.z = npc.spawnZ;
          npc.group.position.set(npc.x, groundHeightAt(npc.x, npc.z), npc.z);
          npc.group.visible = true;
        }
        continue;
      }

      npc.mixer.update(dt);

      if (npc.fixedPos) {
        this.switchNpcAnim(npc, 'Idle', 0.2);
        continue;
      }

      // Police Officer pursuit & stun bolt
      if (npc.role === 'police' && this.wantedLevel > 0 && this.phase === 'playing') {
        const dx = this.playerPos.x - npc.x;
        const dz = this.playerPos.z - npc.z;
        const dist = Math.hypot(dx, dz);
        npc.yaw = Math.atan2(dx, dz);
        npc.group.rotation.y = npc.yaw;
        npc.shootCooldown = Math.max(0, npc.shootCooldown - dt);

        if (dist < 22 && dist > 6) {
          this.switchNpcAnim(npc, 'Run', 0.15);
          const nx = dx / dist;
          const nz = dz / dist;
          const res = resolveCircleAABB(
            npc.x + nx * 4.4 * dt,
            npc.z + nz * 4.4 * dt,
            0.4,
            this.world.colliders,
            this.world.cityLimit - 4,
          );
          npc.x = res.x;
          npc.z = res.z;
          npc.group.position.set(npc.x, groundHeightAt(npc.x, npc.z), npc.z);
        } else {
          this.switchNpcAnim(npc, 'Action', 0.15);
        }

        if (dist < 20 && npc.shootCooldown <= 0) {
          npc.shootCooldown = 1.6;
          const bolt = new THREE.Mesh(
            new THREE.SphereGeometry(0.15, 6, 6),
            new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
          );
          bolt.position.set(npc.x, 1.3, npc.z);
          this.scene.add(bolt);
          this.bolts.push({
            mesh: bolt,
            x: npc.x,
            y: 1.3,
            z: npc.z,
            vx: (dx / Math.max(1, dist)) * 22,
            vz: (dz / Math.max(1, dist)) * 22,
            ttl: 1.1,
            damage: 6,
            fromPlayer: false,
          });
        }
        continue;
      }

      if (npc.waveTimer > 0) {
        npc.waveTimer -= dt;
        npc.group.rotation.y = npc.yaw;
        if (npc.waveTimer <= 0 && npc.pauseTimer > 0) this.switchNpcAnim(npc, 'Idle', 0.2);
        continue;
      }
      if (npc.pauseTimer > 0) {
        npc.pauseTimer -= dt;
        this.switchNpcAnim(npc, 'Idle', 0.2);
        continue;
      }

      const dx = npc.targetX - npc.x;
      const dz = npc.targetZ - npc.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.0) {
        const next = this.pickNextNpcWaypoint(npc.x, npc.z);
        npc.targetX = next.x;
        npc.targetZ = next.z;
        npc.pauseTimer = 0.6 + Math.random() * 1.4;
        continue;
      }

      const nx = dx / dist;
      const nz = dz / dist;

      let blocked = false;
      if (avoidPlayerAndCars) {
        for (const car of this.vehicles) {
          if (Math.hypot(car.x - npc.x, car.z - npc.z) < 3.6 && Math.abs(car.speed) > 1.5) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) {
        this.switchNpcAnim(npc, 'Idle', 0.15);
        continue;
      }

      this.switchNpcAnim(npc, 'Walk', 0.2);
      const res = resolveCircleAABB(
        npc.x + nx * npc.speed * dt,
        npc.z + nz * npc.speed * dt,
        0.4,
        this.world.colliders,
        this.world.cityLimit - 4,
      );
      if (res.hit) {
        const next = this.pickNextNpcWaypoint(npc.x, npc.z);
        npc.targetX = next.x;
        npc.targetZ = next.z;
      } else {
        npc.x = res.x;
        npc.z = res.z;
      }

      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - npc.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npc.yaw += diff * (1 - Math.exp(-8 * dt));

      npc.group.position.set(npc.x, groundHeightAt(npc.x, npc.z), npc.z);
      npc.group.rotation.y = npc.yaw;
    }
  }

  private updateBolts(dt: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.ttl -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let hit = b.ttl <= 0;
      if (!hit && b.fromPlayer) {
        for (const npc of this.npcs) {
          if (npc.respawnTimer > 0 || npc.fixedPos) continue;
          if (Math.hypot(npc.x - b.x, npc.z - b.z) < 0.85) {
            this.damageNpc(npc, b.damage);
            hit = true;
            break;
          }
        }
      } else if (!hit && !b.fromPlayer) {
        if (Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 0.9) {
          this.health = Math.max(0, this.health - b.damage);
          this.camShake = 0.16;
          this.audio.playImpact(0.6);
          if (this.health <= 0) {
            this.onNotify('Stunned! Respawning at Med Center (-$100)', 'warn');
            this.saveData.money = Math.max(0, this.saveData.money - 100);
            this.wantedLevel = 0;
            this.health = 100;
            this.playerPos.set(-48, 0.11, -38);
            if (this.currentVehicle) this.exitVehicle();
          }
          hit = true;
        }
      }

      if (hit) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    if (!this.world) return;
    const t = performance.now() * 0.002;
    for (const p of this.world.pickups) {
      if (p.cooldown > 0) {
        p.cooldown -= dt;
        p.mesh.visible = p.cooldown <= 0;
        continue;
      }
      p.mesh.rotation.y = t;
      p.mesh.position.y = 1.1 + Math.sin(t * 1.8) * 0.18;

      if (this.phase === 'playing') {
        const dist = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
        if (dist < 1.9) {
          if (this.health < this.maxHealth || this.activeMission?.id === 'energy_harvest') {
            this.health = Math.min(this.maxHealth, this.health + 35);
            p.cooldown = 14;
            p.mesh.visible = false;
            this.audio.playPickup();
            if (this.activeMission?.id === 'energy_harvest') {
              this.activeMission.progress += 1;
              if (this.activeMission.progress >= this.activeMission.goal) {
                this.completeActiveMission();
              } else {
                this.onNotify(
                  `Energy Core ${this.activeMission.progress}/${this.activeMission.goal}`,
                  'mission',
                );
              }
            }
          }
        }
      }
    }
  }

  private updateWantedAndSiren(dt: number): void {
    if (this.wantedLevel <= 0) {
      this.audio.updatePoliceSiren(false, 0);
      return;
    }

    // Check if any police officer or cruiser is within 46m
    let policeNear = false;
    for (const car of this.vehicles) {
      if (car.isPolice && Math.hypot(car.x - this.playerPos.x, car.z - this.playerPos.z) < 46) {
        policeNear = true;
        break;
      }
    }
    if (!policeNear) {
      for (const npc of this.npcs) {
        if (npc.role === 'police' && npc.respawnTimer <= 0 && Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z) < 35) {
          policeNear = true;
          break;
        }
      }
    }

    this.audio.updatePoliceSiren(policeNear, performance.now() * 0.001);

    if (!policeNear) {
      this.wantedCooldownTimer -= dt;
      if (this.wantedCooldownTimer <= 0) {
        this.wantedLevel = 0;
        this.onNotify('Wanted Level Cleared! Evaded Police.', 'info');
      }
    } else {
      this.wantedCooldownTimer = Math.min(18, this.wantedCooldownTimer + dt * 0.5);
    }
  }

  private completeActiveMission(): void {
    if (!this.activeMission) return;
    const reward = this.activeMission.reward;
    const title = this.activeMission.title;
    this.activeMission = null;
    this.saveData.completedMissions += 1;
    if (this.missionBeaconMesh) this.missionBeaconMesh.visible = false;
    this.setGpsTarget(null);
    this.addMoney(reward, `${title} Complete!`);
  }

  private updateActiveMission(dt: number): void {
    if (!this.activeMission) return;
    if (this.activeMission.timeLeft !== null) {
      this.activeMission.timeLeft -= dt;
      if (this.activeMission.timeLeft <= 0) {
        this.onNotify(`Mission Failed: ${this.activeMission.title}`, 'warn');
        this.activeMission = null;
        if (this.missionBeaconMesh) this.missionBeaconMesh.visible = false;
        this.setGpsTarget(null);
        return;
      }
    }

    if (this.activeMission.targetX !== null && this.activeMission.targetZ !== null) {
      const dist = Math.hypot(this.playerPos.x - this.activeMission.targetX, this.playerPos.z - this.activeMission.targetZ);
      if (this.activeMission.id === 'police_evade') {
        if (dist < 10 && this.wantedLevel === 0) {
          this.completeActiveMission();
        }
      } else if (this.activeMission.id !== 'energy_harvest' && dist < 5.5) {
        this.completeActiveMission();
      }
    }
  }

  private updateCamera(dt: number): void {
    const target = this.currentVehicle ? this.currentVehicle.group.position : this.playerPos;
    const lookHeight = this.currentVehicle ? 1.45 : 1.42;
    _camTarget.set(target.x, target.y + lookHeight, target.z);

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, _camTarget.x, 12, dt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, _camTarget.y, 12, dt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, _camTarget.z, 12, dt);

    if (this.currentVehicle && this.cameraMode === 'front') {
      // Hood / Front Bumper view looking forward
      const car = this.currentVehicle;
      _camDesired.set(
        car.x + Math.sin(car.yaw) * 1.35,
        car.y + 1.52,
        car.z + Math.cos(car.yaw) * 1.35,
      );
      this.camera.position.copy(_camDesired);
      this.camera.lookAt(
        car.x + Math.sin(car.yaw) * 24,
        car.y + 1.25,
        car.z + Math.cos(car.yaw) * 24,
      );
      return;
    }

    if (this.currentVehicle && this.cameraMode === 'side') {
      const car = this.currentVehicle;
      _camDesired.set(
        car.x + Math.cos(car.yaw) * 7.2,
        car.y + 2.1,
        car.z - Math.sin(car.yaw) * 7.2,
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 10, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 10, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 10, dt);
      this.camera.lookAt(this.currentCamLook);
      return;
    }

    // Back OR Front Character view
    const yawOffset = !this.currentVehicle && this.cameraMode === 'front' ? this.playerYaw : this.cameraYaw;
    const dist = !this.currentVehicle && this.cameraMode === 'front' ? 3.8 : this.cameraDist;
    const pitch = !this.currentVehicle && this.cameraMode === 'front' ? 0.16 : this.cameraPitch;

    const horizDist = Math.cos(pitch) * dist;
    const vertDist = Math.sin(pitch) * dist;

    _camDesired.set(
      this.currentCamLook.x + Math.sin(yawOffset) * horizDist,
      Math.max(0.8, this.currentCamLook.y + vertDist),
      this.currentCamLook.z + Math.cos(yawOffset) * horizDist,
    );

    if (this.camShake > 0.001) {
      _camDesired.x += (Math.random() - 0.5) * this.camShake;
      _camDesired.y += (Math.random() - 0.5) * this.camShake;
      this.camShake *= Math.exp(-10 * dt);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 14, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 14, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 14, dt);
    this.camera.lookAt(this.currentCamLook);
  }

  private emitHud(): void {
    const blips: MinimapBlip[] = [];
    for (const car of this.vehicles) {
      if (car !== this.currentVehicle) {
        blips.push({ x: car.x, z: car.z, kind: car.isPolice ? 'police_car' : 'car', yaw: car.yaw });
      }
    }
    for (const npc of this.npcs) {
      if (npc.respawnTimer <= 0) {
        blips.push({ x: npc.x, z: npc.z, kind: npc.role === 'police' ? 'police_npc' : 'npc' });
      }
    }
    if (this.world) {
      for (const p of this.world.pickups) {
        if (p.cooldown <= 0) blips.push({ x: p.x, z: p.z, kind: 'pickup' });
      }
    }
    if (this.gpsTarget) {
      blips.push({ x: this.gpsTarget.x, z: this.gpsTarget.z, kind: 'gps' });
    }

    const px = this.currentVehicle ? this.currentVehicle.x : this.playerPos.x;
    const pz = this.currentVehicle ? this.currentVehicle.z : this.playerPos.z;
    const speedKmh = this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 3.6) : 0;

    const computeTelemetry = (): VehicleTelemetry => {
      const car = this.currentVehicle;
      if (!car) {
        return {
          speedKmh: 0,
          maxSpeedKmh: 120,
          rpm: 900,
          gear: 'N',
          fuel: 100,
          nitro: 100,
          nitroActive: false,
          handbrakeActive: false,
          reverseActive: false,
          engineHealth: 100,
          engineStatus: 'OK',
          speedWarning: false,
        };
      }
      const maxSpeedKmh = Math.round(car.maxSpeed * 3.6);
      let gear: VehicleTelemetry['gear'] = 'N';
      if (car.speed < -0.3) gear = 'R';
      else if (speedKmh > 125) gear = '6';
      else if (speedKmh > 96) gear = '5';
      else if (speedKmh > 68) gear = '4';
      else if (speedKmh > 42) gear = '3';
      else if (speedKmh > 18) gear = '2';
      else if (speedKmh > 1) gear = '1';

      const engineStatus: VehicleTelemetry['engineStatus'] =
        car.engineHealth < 35 ? 'CRIT' : car.engineHealth < 70 ? 'WARN' : 'OK';

      return {
        speedKmh,
        maxSpeedKmh,
        rpm: Math.round(car.rpm),
        gear,
        fuel: Math.round(car.fuel),
        nitro: Math.round(car.nitro),
        nitroActive: this.input.nitro && car.nitro > 4,
        handbrakeActive: this.input.handbrake,
        reverseActive: this.input.reverse || car.speed < -0.3,
        engineHealth: Math.round(car.engineHealth),
        engineStatus,
        speedWarning: speedKmh > 105,
      };
    };

    let insideBuilding: string | null = null;
    if (this.world) {
      for (const bz of this.world.buildingZones) {
        if (px >= bz.minX && px <= bz.maxX && pz >= bz.minZ && pz <= bz.maxZ) {
          insideBuilding = bz.name;
          break;
        }
      }
    }

    const equippedSpec = WEAPON_CATALOG.find((w) => w.id === this.saveData.equippedItem);

    this.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      money: this.saveData.money,
      wantedLevel: this.wantedLevel,
      wantedCooldown: this.wantedLevel > 0 ? Math.max(0, Math.min(1, this.wantedCooldownTimer / 18)) : 0,
      inVehicle: Boolean(this.currentVehicle),
      vehicleName: this.currentVehicle ? this.currentVehicle.name : '',
      speedKmh,
      telemetry: computeTelemetry(),
      district: getDistrictName(px, pz),
      insideBuilding,
      isSitting: this.isSitting,
      cameraMode: this.cameraMode,
      timeOfDay: this.saveData.timeOfDay,
      weather: this.settings.weather,
      equippedItemName: equippedSpec ? equippedSpec.name : null,
      playerX: px,
      playerZ: pz,
      playerYaw: this.playerYaw,
      cameraYaw: this.cameraYaw,
      isSprinting: this.input.sprint,
      nearby: this.currentVehicle
        ? { type: 'car', id: this.currentVehicle.id, label: 'Exit Vehicle' }
        : this.findNearbyInteraction(),
      dialogue: this.dialogue,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      gpsTarget: this.gpsTarget,
      blips,
      buildings: this.world ? this.world.minimapBuildings : [],
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.persistSave();
    this.audio.dispose();
    this.world?.dispose();
    this.textures?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
