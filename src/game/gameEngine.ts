import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGltfGameAssets, type LoadedAssetBundle, type ModelKey } from './assetPipeline';
import { AudioEngine } from './audioEngine';
import {
  CAR_CATALOG,
  MISSION_TEMPLATES,
  OUTFIT_CATALOG,
  PHONE_CONTACTS,
  WEAPON_CATALOG,
} from './catalog';
import { CHEAT_CODES } from './cheats';
import { buildDetailedWeaponMesh } from './gltfFactory';
import { createProceduralTextures, type ProceduralTextureSet } from './proceduralTextures';
import { writeSaveData } from './saveSystem';
import type {
  AABBCollider,
  ActiveCheatsState,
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
  VehicleVariant,
  WeaponId,
} from './types';
import { buildOpenWorldCity, type LootItem, type WorldBuildResult } from './worldBuilder';

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();

interface SmokePuff {
  mesh: THREE.Mesh;
  life: number;
  vy: number;
}

interface BlastSphere {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface DroppedPickup {
  id: string;
  weaponId?: WeaponId;
  kind: 'weapon' | 'supply';
  label: string;
  mesh: THREE.Group;
  x: number;
  z: number;
}

interface VehicleEntity {
  id: string;
  name: string;
  variant: VehicleVariant;
  isBike: boolean;
  isPersonalGarageCar: boolean;
  group: THREE.Group;
  chassis: THREE.Object3D | null;
  steerFL: THREE.Object3D | null;
  steerFR: THREE.Object3D | null;
  wheels: THREE.Object3D[];
  taillights: THREE.Mesh[];
  aiRider: THREE.Group | null;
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
  role: 'citizen' | 'shopkeeper' | 'medic';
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
  lineIndex: number;
  assignedCarId: string | null;
}

interface EnergyBolt {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ttl: number;
  damage: number;
  splashRadius: number;
  fromPlayer: boolean;
}

const NPC_NAMES = [
  'Aarav', 'Rohan', 'Priya', 'Kabir', 'Ananya', 'Vikram', 'Neha', 'Siddharth',
  'Maya', 'Dev', 'Kiran', 'Tara', 'Arjun', 'Isha', 'Rishi', 'Sana',
];

const NPC_LINES = [
  'Walk right up to any suburban house door to step inside and loot cash, ammo, or blue armor!',
  'Need a fast ride? Open your Smartphone to summon your car, call a bike, or dial cheat codes!',
  'Apex Motors east of Central Plaza carries Nimbus Superbikes and Twin-Turbine Hypercars.',
  'Armorer Rex west of the plaza stocks the AK-47, Shotgun, Sniper, and heavy RPG-7.',
  'Press Aim before shooting your Sniper or AK-47 for razor-sharp laser precision.',
  'Visit the Metro Job Hub north of Central Plaza for high-paying courier & stunt jobs.',
  'Your Safe House & Personal Garage are waiting in the Southwest residential district.',
  'Feeling tired? Sit on any plaza bench or rest inside your Safe House bedroom.',
];

const CAR_TINTS = [0x0f172a, 0xb91c1c, 0x047857, 0x1d4ed8, 0x6d28d9, 0x334155, 0xd97706];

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
  if (ax <= 22 && az <= 22) return 'Central Sunlight Plaza';
  if (x < -72 && z > 72) return 'Safe House & Suburbs';
  if (ax <= 68 && az <= 68) return 'Sunshine Downtown';
  if (z < -68) return 'Northgate Suburbs';
  if (z > 68) return 'Southside Heights';
  if (x < -68) return 'Westwood Avenue';
  return 'Eastwood Boulevard';
}

export interface MultiplayerEngineBridge {
  active: boolean;
  selfId: string;
  attachScene(scene: THREE.Scene, assets: unknown, textures: unknown): void;
  requestEnterVehicle(vehicleId: string): Promise<{ ok: boolean; error?: string }>;
  notifyExitVehicle(dropPos: { x: number; y: number; z: number }): void;
  leaveWorld(opts?: { skipApi?: boolean }): Promise<void>;
  getUiState(): { players: Array<{ id: string; x: number; z: number; connected?: boolean }> };
  vehicleSync: {
    isVehicleOccupiedByOther(vehicleId: string, selfId: string): boolean;
    getOccupiedLabel(vehicleId: string): string | null;
  };
  playerSync: {
    remotePlayers: Map<string, { x: number; z: number }>;
  };
  updateFrame(
    dt: number,
    state: {
      vehicles: unknown[];
      currentVehicle: unknown;
      playerPos: { x: number; y: number; z: number };
      playerYaw: number;
      activePlayerAnim: string;
      brakingNow: boolean;
    },
  ): void;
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
    crouch: false,
    prone: false,
    aimActive: false,
    flyUp: false,
    flyDown: false,
    jumpPressed: false,
    accelerate: false,
    brake: false,
    reverse: false,
    handbrake: false,
    nitro: false,
    hornPressed: false,
    interactPressed: false,
    actionPressed: false,
    meleePressed: false,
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
  private armor = 60;
  private maxArmor = 100;
  private stamina = 100;
  private isSitting = false;
  private isCrouching = false;
  private isProne = false;
  private isFlying = false;
  private emoteTimer = 0;
  private reloadUntil = 0;
  private actionCooldown = 0;
  private equippedWeaponMesh: THREE.Group | null = null;
  private currentVehicle: VehicleEntity | null = null;

  // Cheats state
  private activeCheats: ActiveCheatsState = {
    superJump: false,
    superSpeed: false,
    moonGravity: false,
    infiniteAmmo: false,
    infiniteNitro: false,
  };

  // Camera state
  private cameraMode: CameraViewMode = 'back';
  private cameraYaw = Math.PI;
  private cameraPitch = 0.34;
  private cameraDist = 6.2;
  private zoomLevel = 1.0;
  private currentCamLook = new THREE.Vector3(0, 1.4, 16);
  private titleOrbitAngle = 0.5;
  private camShake = 0;

  // Missions & GPS
  private activeMission: ActiveMissionState | null = null;
  private gpsTarget: { x: number; z: number; label: string } | null = null;
  private gpsBeaconMesh: THREE.Group | null = null;
  private missionBeaconMesh: THREE.Group | null = null;

  // Entities & Projectiles & Dynamic Objects
  private vehicles: VehicleEntity[] = [];
  private garageVehicle: VehicleEntity | null = null;
  private npcs: NpcEntity[] = [];
  private bolts: EnergyBolt[] = [];
  private smokePuffs: SmokePuff[] = [];
  private blastSpheres: BlastSphere[] = [];
  private droppedPickups: DroppedPickup[] = [];
  private builtBlocks: THREE.Mesh[] = [];
  private smokeSpawnTimer = 0;
  private dialogue: DialogueState | null = null;

  // Loop & Callbacks
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;
  private lastSaveTime = 0;
  private lastRenderTickMs = 0;
  private multiplayerMode = false;
  private mpController: MultiplayerEngineBridge | null = null;
  private mpEnteringVehicle = false;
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
      antialias: !this.isSoftwareGl && !this.settings.lowRamMode,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.applyRendererQuality();

    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x93c5fd);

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
      this.onLoadingProgress({ percent: 8, stage: 'Initializing 2GB-Friendly WebGL Textures...', ready: false });
      this.textures = createProceduralTextures(
        this.renderer.capabilities.getMaxAnisotropy(),
        this.settings.lowRamMode || this.settings.quality === 'low',
      );

      this.assets = await loadGltfGameAssets(this.renderer, (percent, stage) => {
        if (!this.disposed) this.onLoadingProgress({ percent, stage, ready: false });
      });
      if (this.disposed) return;

      this.world = buildOpenWorldCity(this.scene, this.textures, this.assets);
      this.applySettings(this.settings);

      this.onLoadingProgress({
        percent: 94,
        stage: 'Spawning Indian Hero, Motorbikes, Cars & Traffic AI...',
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
          opacity: 0.32,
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
    this.gpsBeaconMesh = makeBeacon(0x0284c7);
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
        opacity: 0.52,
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
    const weaponId = this.saveData.equippedItem || 'fist';
    const mesh = buildDetailedWeaponMesh(weaponId);
    if (mesh) {
      mesh.rotation.x = Math.PI / 2;
      mount.add(mesh);
      this.equippedWeaponMesh = mesh;
    }
  }

  private createAiRiderMesh(jacketHex: number): THREE.Group {
    const rider = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.7 });
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.22), jacketMat);
    torso.position.set(0, 1.15, -0.2);
    torso.rotation.x = 0.28;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), helmetMat);
    head.position.set(0, 1.48, -0.08);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.06), visorMat);
    visor.position.set(0, 1.48, 0.05);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), pantsMat);
    legL.position.set(-0.18, 0.68, -0.18);
    legL.rotation.x = -0.3;
    const legR = legL.clone();
    legR.position.x = 0.18;

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), jacketMat);
    armL.position.set(-0.24, 1.18, 0.04);
    armL.rotation.x = -1.0;
    const armR = armL.clone();
    armR.position.x = 0.24;

    rider.add(torso, head, visor, legL, legR, armL, armR);
    return rider;
  }

  private spawnVehicleEntity(opts: {
    id: string;
    name: string;
    variant: VehicleVariant;
    x: number;
    z: number;
    yaw: number;
    paintHex: number;
    accentHex: number;
    maxSpeed: number;
    accel: number;
    aiCruise: boolean;
    isPersonalGarageCar: boolean;
  }): VehicleEntity {
    const isBike =
      opts.variant === 'sport_bike' || opts.variant === 'super_bike' || opts.variant === 'dirt_bike';
    const gltf = this.assets!.gltfs[opts.variant];
    const carGroup = gltf.scene.clone(true);
    const y = groundHeightAt(opts.x, opts.z);
    carGroup.position.set(opts.x, y, opts.z);
    carGroup.rotation.y = opts.yaw;

    carGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.name === 'BodyHull' && mesh.material) {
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
      new THREE.PlaneGeometry(isBike ? 1.1 : 2.6, isBike ? 2.4 : 5.2),
      new THREE.MeshBasicMaterial({
        map: this.textures!.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    carGroup.add(shadowPlane);

    const wheels: THREE.Object3D[] = [];
    const taillights: THREE.Mesh[] = [];
    let chassis: THREE.Object3D | null = null;
    let steerFL: THREE.Object3D | null = null;
    let steerFR: THREE.Object3D | null = null;

    carGroup.traverse((obj) => {
      if (obj.name === 'Chassis') chassis = obj;
      if (obj.name === 'SteerFL') steerFL = obj;
      if (obj.name === 'SteerFR') steerFR = obj;
      if (obj.name.startsWith('Wheel')) wheels.push(obj);
      if ((obj as THREE.Mesh).isMesh && obj.name.startsWith('Taillight')) {
        const m = obj as THREE.Mesh;
        m.material = (m.material as THREE.Material).clone();
        taillights.push(m);
      }
    });

    let aiRider: THREE.Group | null = null;
    if (isBike && opts.aiCruise && chassis) {
      aiRider = this.createAiRiderMesh(opts.paintHex);
      (chassis as THREE.Object3D).add(aiRider);
    }

    this.scene.add(carGroup);

    const entity: VehicleEntity = {
      id: opts.id,
      name: opts.name,
      variant: opts.variant,
      isBike,
      isPersonalGarageCar: opts.isPersonalGarageCar,
      group: carGroup,
      chassis,
      steerFL,
      steerFR,
      wheels,
      taillights,
      aiRider,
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
    const spawns: Array<{
      x: number;
      z: number;
      yaw: number;
      variant: VehicleVariant;
      name: string;
      ai: boolean;
      paint?: number;
    }> = [
      { x: -18, z: 10, yaw: 0, variant: 'coupe', name: 'Spectre GT Coupe', ai: false },
      { x: 20, z: -12, yaw: Math.PI, variant: 'sedan', name: 'Obsidian Sedan', ai: false },
      { x: -6, z: -20, yaw: Math.PI / 2, variant: 'suv', name: 'Titan 4x4 SUV', ai: false },
      { x: 8, z: 19, yaw: -Math.PI / 2, variant: 'sport_bike', name: 'Street Sport R1', ai: false, paint: 0xdc2626 },
      { x: -16, z: -14, yaw: Math.PI / 4, variant: 'dirt_bike', name: 'Cross Dirt Bike', ai: false, paint: 0x16a34a },
      { x: 0, z: 75, yaw: Math.PI / 2, variant: 'hyper', name: 'Phantom V12 Hyper', ai: false },
      // AI Traffic Cars & Motorbikes driven by NPCs across city streets
      { x: -72, z: -18, yaw: 0, variant: 'sedan', name: 'City Taxi Sedan', ai: true, paint: 0xeab308 },
      { x: 72, z: 14, yaw: Math.PI, variant: 'coupe', name: 'Street Coupe', ai: true, paint: 0x1d4ed8 },
      { x: 24, z: -72, yaw: Math.PI / 2, variant: 'sport_bike', name: 'Rider Sport Bike', ai: true, paint: 0xef4444 },
      { x: -24, z: 72, yaw: -Math.PI / 2, variant: 'super_bike', name: 'Rider Superbike V4', ai: true, paint: 0x0284c7 },
      { x: 72, z: -72, yaw: 0, variant: 'suv', name: 'Metro Utility SUV', ai: true, paint: 0x065f46 },
    ];
    spawns.forEach((sp, i) => {
      const isBike =
        sp.variant === 'sport_bike' || sp.variant === 'super_bike' || sp.variant === 'dirt_bike';
      this.spawnVehicleEntity({
        id: `veh_${i}`,
        name: sp.name,
        variant: sp.variant,
        x: sp.x,
        z: sp.z,
        yaw: sp.yaw,
        paintHex: sp.paint ?? CAR_TINTS[i % CAR_TINTS.length],
        accentHex: 0x38bdf8,
        maxSpeed:
          sp.variant === 'super_bike'
            ? 46
            : sp.variant === 'hyper'
              ? 42
              : sp.variant === 'sport_bike'
                ? 38
                : sp.variant === 'coupe'
                  ? 34
                  : sp.variant === 'dirt_bike'
                    ? 33
                    : sp.variant === 'sedan'
                      ? 28
                      : 25,
        accel: isBike ? 25 : sp.variant === 'hyper' ? 22 : sp.variant === 'coupe' ? 17 : 14,
        aiCruise: sp.ai,
        isPersonalGarageCar: false,
      });
    });

    this.syncPersonalGarageVehicle();
  }

  public setMultiplayerMode(
    active: boolean,
    controller?: MultiplayerEngineBridge | null,
    snapshot?: {
      selfId?: string;
      players?: Array<{ id: string; x: number; y: number; z: number; yaw: number }>;
      vehicles?: Array<{
        id: string;
        name: string;
        variant: VehicleVariant;
        isBike: boolean;
        x: number;
        z: number;
        yaw: number;
        paintHex: number;
      }>;
    } | null,
  ): void {
    if (this.currentVehicle) {
      this.currentVehicle = null;
      this.audio.updateVehicleEngine(false, 0);
      this.playerGroup.visible = true;
    }
    this.isSitting = false;
    this.isFlying = false;
    this.mpEnteringVehicle = false;

    this.multiplayerMode = active;
    this.mpController = active ? controller || null : null;

    // Clear existing vehicles cleanly
    for (const v of this.vehicles) {
      this.scene.remove(v.group);
    }
    this.vehicles = [];
    this.garageVehicle = null;

    if (active) {
      if (this.mpController && this.assets && this.textures) {
        this.mpController.attachScene(this.scene, this.assets, this.textures);
      }
      this.spawnSharedMultiplayerVehicles(snapshot?.vehicles || []);
      const self = snapshot?.players?.find((p) => p.id === snapshot?.selfId);
      if (self) {
        this.playerPos.set(self.x, self.y, self.z);
        this.playerYaw = self.yaw;
      } else {
        this.playerPos.set(0, 0.11, 16);
        this.playerYaw = Math.PI;
      }
      this.playerVelY = 0;
      this.playerGroup.position.copy(this.playerPos);
      this.playerGroup.rotation.set(0, this.playerYaw, 0);
      this.playerGroup.visible = true;
      this.cameraYaw = this.playerYaw + Math.PI;
      this.cameraMode = 'back';
      this.cameraDist = 6.2 * this.zoomLevel;
    } else {
      this.spawnVehicles();
      this.playerPos.set(
        this.saveData.playerPos.x,
        this.saveData.playerPos.y,
        this.saveData.playerPos.z,
      );
      this.playerYaw = this.saveData.playerPos.yaw;
      this.playerVelY = 0;
      this.playerGroup.position.copy(this.playerPos);
      this.playerGroup.rotation.set(0, this.playerYaw, 0);
      this.playerGroup.visible = true;
    }
    this.emitHud();
  }

  public syncMultiplayerVehicles(
    vehicles: Array<{
      id: string;
      name: string;
      variant: VehicleVariant;
      isBike: boolean;
      x: number;
      z: number;
      yaw: number;
      paintHex: number;
    }>,
  ): void {
    if (!this.multiplayerMode) return;
    if (this.currentVehicle) {
      const stillExists = vehicles.some((v) => v.id === this.currentVehicle?.id);
      if (!stillExists) {
        this.currentVehicle = null;
        this.playerGroup.visible = true;
      }
    }
    const existingIds = new Set(this.vehicles.map((v) => v.id));
    if (existingIds.size === vehicles.length && vehicles.every((v) => existingIds.has(v.id))) {
      return;
    }
    for (const v of this.vehicles) {
      this.scene.remove(v.group);
    }
    this.vehicles = [];
    this.spawnSharedMultiplayerVehicles(vehicles);
  }

  private spawnSharedMultiplayerVehicles(
    serverVehicles: Array<{
      id: string;
      name: string;
      variant: VehicleVariant;
      isBike: boolean;
      x: number;
      z: number;
      yaw: number;
      paintHex: number;
    }>,
  ): void {
    if (!this.assets || !this.textures) return;
    for (const sp of serverVehicles) {
      const isBike =
        sp.variant === 'sport_bike' || sp.variant === 'super_bike' || sp.variant === 'dirt_bike';
      this.spawnVehicleEntity({
        id: sp.id,
        name: sp.name,
        variant: sp.variant,
        x: sp.x,
        z: sp.z,
        yaw: sp.yaw,
        paintHex: sp.paintHex ?? 0xb91c1c,
        accentHex: 0x38bdf8,
        maxSpeed:
          sp.variant === 'super_bike'
            ? 46
            : sp.variant === 'hyper'
              ? 42
              : sp.variant === 'sport_bike'
                ? 38
                : sp.variant === 'coupe'
                  ? 34
                  : sp.variant === 'dirt_bike'
                    ? 33
                    : sp.variant === 'sedan'
                      ? 28
                      : 25,
        accel: isBike ? 25 : sp.variant === 'hyper' ? 22 : sp.variant === 'coupe' ? 17 : 14,
        aiCruise: false,
        isPersonalGarageCar: false,
      });
    }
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
      isPersonalGarageCar: true,
    });
  }

  private spawnNpcs(): void {
    if (!this.assets || !this.textures) return;
    const citizenGltf = this.assets.gltfs.npc;
    const outfitColors = [0x334155, 0x4c1d95, 0x7c2d12, 0x065f46, 0x1e40af, 0x581c87, 0xb45309];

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
      const npcGroup = citizenGltf.scene.clone(true);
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
          opacity: 0.42,
        }),
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.02;
      npcGroup.add(shadowPlane);
      this.scene.add(npcGroup);

      const mixer = new THREE.AnimationMixer(npcGroup);
      const actions: Record<string, THREE.AnimationAction> = {};
      for (const clip of citizenGltf.animations) {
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
        speed: 1.9 + Math.random() * 0.55,
        hp: 80,
        maxHp: 80,
        respawnTimer: 0,
        pauseTimer: 0,
        waveTimer: 0,
        lineIndex: Math.floor(Math.random() * NPC_LINES.length),
        assignedCarId: null,
      });
    };

    const sidewalkEdges = [-108, -84, -60, -36, -12, 12, 36, 60, 84, 108];
    const npcCount = this.settings.lowRamMode ? 12 : 20;
    for (let i = 0; i < npcCount; i++) {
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

    // Shopkeepers, Medic & Metro Job Coordinator (Zero Police Officers!)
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
    addNpc({
      id: 'npc_job_coordinator',
      name: 'Dispatcher Vikram',
      role: 'shopkeeper',
      x: 0,
      z: -51.2,
      yaw: 0,
      fixed: true,
      jacketColor: 0x065f46,
      visorColor: 0x34d399,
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
    this.audio.updateWeatherRain(next.weather === 'rain', false);
    this.applyRendererQuality();
    if (this.world) {
      this.world.sunLight.castShadow =
        !this.isSoftwareGl && next.shadows && next.quality !== 'low' && !next.lowRamMode;
      this.world.sunLight.shadow.mapSize.setScalar(next.lowRamMode || next.quality === 'low' ? 1024 : 2048);
    }
  }

  private applyRendererQuality(): void {
    const baseDpr =
      this.isSoftwareGl || this.settings.lowRamMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const qualityMult =
      this.settings.lowRamMode || this.settings.quality === 'low'
        ? 0.72
        : this.settings.quality === 'medium'
          ? 0.88
          : 1.0;
    const pixelRatio = this.isSoftwareGl
      ? 1
      : Math.max(0.6, Math.min(this.settings.lowRamMode ? 1.0 : 2, baseDpr * qualityMult * this.settings.resolutionScale));
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.settings.shadows && this.settings.quality !== 'low' && !this.settings.lowRamMode;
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

  public setAiming(active: boolean): void {
    this.input.aimActive = active;
  }

  public setFlyVertical(up: boolean, down: boolean): void {
    this.input.flyUp = up;
    this.input.flyDown = down;
  }

  public toggleCrouch(): void {
    if (this.currentVehicle) return;
    this.isSitting = false;
    this.isProne = false;
    this.isCrouching = !this.isCrouching;
    this.onNotify(this.isCrouching ? 'Crouch Stance' : 'Standing Stance', 'info');
  }

  public toggleProne(): void {
    if (this.currentVehicle) return;
    this.isSitting = false;
    this.isCrouching = false;
    this.isProne = !this.isProne;
    this.onNotify(this.isProne ? 'Prone Stealth Stance' : 'Standing Stance', 'info');
  }

  public toggleFly(): void {
    if (this.currentVehicle) this.exitVehicle();
    this.isSitting = false;
    this.isCrouching = false;
    this.isProne = false;
    this.isFlying = !this.isFlying;
    if (this.isFlying) {
      this.playerPos.y = Math.max(this.playerPos.y + 1.8, 3.0);
      this.playerVelY = 0;
    }
    this.onNotify(this.isFlying ? 'Sky Flight Activated (Jump=Up, Crouch=Down)' : 'Landed to Foot Mode', 'info');
  }

  public triggerEmote(): void {
    if (this.currentVehicle) return;
    this.isSitting = false;
    this.emoteTimer = 1.15;
    this.switchPlayerAnim('Wave', 0.1);
    this.audio.playNpcGreet();
    this.onNotify('Hero Emote!', 'info');
  }

  public buildCrateBlock(): void {
    if (!this.world || this.currentVehicle) return;
    if (this.builtBlocks.length >= 16) {
      const oldest = this.builtBlocks.shift()!;
      this.scene.remove(oldest);
      oldest.geometry.dispose();
      (oldest.material as THREE.Material).dispose();
    }
    const bx = this.playerPos.x + Math.sin(this.playerYaw) * 2.1;
    const bz = this.playerPos.z + Math.cos(this.playerYaw) * 2.1;
    const by = groundHeightAt(bx, bz) + 0.65;

    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.3, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.45 }),
    );
    crate.position.set(bx, by, bz);
    crate.rotation.y = this.playerYaw;
    crate.castShadow = true;
    crate.receiveShadow = true;
    this.scene.add(crate);
    this.builtBlocks.push(crate);

    this.world.colliders.push({
      minX: bx - 0.7,
      maxX: bx + 0.7,
      minZ: bz - 0.7,
      maxZ: bz + 0.7,
      height: 1.35,
      kind: 'prop',
    });
    this.audio.playLand();
    this.onNotify('Built Tactical Barrier Crate!', 'info');
  }

  public dropEquippedWeapon(): void {
    const id = this.saveData.equippedItem;
    if (!id || id === 'fist') {
      this.onNotify('Cannot drop Combat Fist — switch to a firearm to drop!', 'warn');
      return;
    }
    const spec = WEAPON_CATALOG.find((w) => w.id === id);
    const dx = this.playerPos.x + Math.sin(this.playerYaw) * 1.4;
    const dz = this.playerPos.z + Math.cos(this.playerYaw) * 1.4;
    const dropGroup = new THREE.Group();
    const gunMesh = buildDetailedWeaponMesh(id);
    if (gunMesh) {
      gunMesh.scale.setScalar(1.35);
      dropGroup.add(gunMesh);
    }
    dropGroup.position.set(dx, groundHeightAt(dx, dz) + 0.45, dz);
    this.scene.add(dropGroup);

    this.droppedPickups.push({
      id: `drop_${Date.now()}`,
      weaponId: id,
      kind: 'weapon',
      label: `Pick Up ${spec?.name || id}`,
      mesh: dropGroup,
      x: dx,
      z: dz,
    });

    this.saveData.ownedItems = this.saveData.ownedItems.filter((item) => item !== id);
    this.saveData.equippedItem = 'fist';
    this.refreshEquippedWeaponMesh();
    this.audio.playPickup();
    this.onNotify(`Dropped ${spec?.name || id} on ground`, 'info');
    this.persistSave();
  }

  public triggerPickup(): void {
    // 1. Check nearby dropped pickups first
    for (let i = 0; i < this.droppedPickups.length; i++) {
      const dp = this.droppedPickups[i];
      if (Math.hypot(dp.x - this.playerPos.x, dp.z - this.playerPos.z) < 3.0) {
        this.collectDroppedPickup(i);
        return;
      }
    }
    // 2. Check nearby house loot crates
    if (this.world) {
      for (const loot of this.world.lootItems) {
        if (loot.cooldown <= 0 && Math.hypot(loot.x - this.playerPos.x, loot.z - this.playerPos.z) < 3.0) {
          this.collectLootCrate(loot);
          return;
        }
      }
    }
    this.onNotify('Walk closer to a Loot Crate or Dropped Item to pick up!', 'info');
  }

  public selectWeaponSlot(slotIdx: number): void {
    const spec = WEAPON_CATALOG[slotIdx];
    if (!spec) return;
    if (spec.id !== 'fist' && !this.saveData.ownedItems.includes(spec.id)) {
      this.onNotify(`${spec.name} locked! Buy at Armory or dial Cheat 3001.`, 'warn');
      return;
    }
    this.saveData.equippedItem = spec.id;
    this.reloadUntil = 0;
    this.refreshEquippedWeaponMesh();
    this.audio.playCarDoor();
    this.onNotify(`Equipped: ${spec.name}`, 'info');
    this.persistSave();
  }

  public reloadWeapon(): void {
    const id = this.saveData.equippedItem;
    const spec = WEAPON_CATALOG.find((w) => w.id === id);
    if (!spec || spec.clipSize <= 0) {
      this.onNotify('Melee weapon does not require reload.', 'info');
      return;
    }
    const ammo = this.saveData.weaponAmmo[id] || { inClip: 0, reserve: 0 };
    if (ammo.inClip >= spec.clipSize) {
      this.onNotify('Magazine already full!', 'info');
      return;
    }
    if (ammo.reserve <= 0 && !this.activeCheats.infiniteAmmo) {
      this.onNotify('No reserve ammo! Buy ammo or loot houses.', 'warn');
      return;
    }
    const now = performance.now();
    if (now < this.reloadUntil) return;
    this.reloadUntil = now + spec.reloadSec * 1000;
    this.switchPlayerAnim('Reload', 0.1);
    this.audio.playReload();

    window.setTimeout(() => {
      if (this.disposed) return;
      const cur = this.saveData.weaponAmmo[id] || { inClip: 0, reserve: 0 };
      const needed = spec.clipSize - cur.inClip;
      if (this.activeCheats.infiniteAmmo) {
        cur.inClip = spec.clipSize;
      } else {
        const take = Math.min(needed, cur.reserve);
        cur.inClip += take;
        cur.reserve -= take;
      }
      this.saveData.weaponAmmo[id] = cur;
      this.reloadUntil = 0;
      this.persistSave();
    }, spec.reloadSec * 900);
  }

  public triggerJump(): void {
    this.input.jumpPressed = true;
  }

  public triggerMeleeAttack(): void {
    this.input.meleePressed = true;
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

  public enterNearestVehicle(preferBike = false): void {
    if (this.currentVehicle) {
      this.exitVehicle();
      return;
    }
    let best: VehicleEntity | null = null;
    let bestDist = 7.5;
    for (const v of this.vehicles) {
      if (preferBike && !v.isBike) continue;
      const d = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (best) {
      this.enterVehicle(best);
    } else if (preferBike) {
      this.summonVehicleByType(true);
    } else {
      this.onNotify('Move closer to a Car or summon one from Phone!', 'info');
    }
  }

  public exitVehicleAction(): void {
    if (this.currentVehicle) this.exitVehicle();
  }

  public adjustCameraZoom(delta: number): void {
    this.zoomLevel = Math.max(0.6, Math.min(1.6, Number((this.zoomLevel + delta).toFixed(2))));
    this.cameraDist = (this.currentVehicle ? 7.6 : 6.2) * this.zoomLevel;
  }

  public sendQuickChat(message: string): void {
    this.dialogue = {
      speaker: 'You (Radio)',
      text: message,
      until: performance.now() + 3600,
    };
    this.audio.playNpcGreet();
  }

  public summonVehicleByType(preferBike: boolean): void {
    if (this.currentVehicle) this.exitVehicle();
    const spawnX = this.playerPos.x + Math.sin(this.playerYaw) * 3.8;
    const spawnZ = this.playerPos.z + Math.cos(this.playerYaw) * 3.8;
    const spec = preferBike
      ? CAR_CATALOG.find((c) => c.isBike && this.saveData.ownedCars.some((o) => o.modelId === c.id)) ||
        CAR_CATALOG.find((c) => c.id === 'sport_bike')!
      : CAR_CATALOG.find((c) => !c.isBike && c.id === this.saveData.activeGarageCarId) ||
        CAR_CATALOG.find((c) => !c.isBike)!;

    const veh = this.spawnVehicleEntity({
      id: `summon_${Date.now()}`,
      name: `${spec.name} (Delivered)`,
      variant: spec.variant,
      x: spawnX,
      z: spawnZ,
      yaw: this.playerYaw + Math.PI / 2,
      paintHex: spec.defaultPaint,
      accentHex: 0x38bdf8,
      maxSpeed: spec.maxSpeed,
      accel: spec.accel,
      aiCruise: false,
      isPersonalGarageCar: false,
    });
    this.audio.playCarDoor();
    this.onNotify(`${spec.name} delivered right beside you!`, 'info');
    if (preferBike) {
      this.enterVehicle(veh);
    }
  }

  public callPhoneContact(contactId: string): { line: string } {
    this.audio.playPhoneRing();
    const contact = PHONE_CONTACTS.find((c) => c.id === contactId);
    if (!contact) return { line: 'No signal.' };
    const line = contact.lines[Math.floor(Math.random() * contact.lines.length)];
    this.dialogue = { speaker: `Phone · ${contact.name}`, text: line, until: performance.now() + 5000 };

    if (contact.actionType === 'summon_car') {
      this.summonVehicleByType(false);
    } else if (contact.actionType === 'summon_bike') {
      this.summonVehicleByType(true);
    } else if (contact.actionType === 'heal_drop') {
      this.spawnSupplyDropAhead();
    }
    return { line };
  }

  public spawnSupplyDropAhead(): void {
    const dx = this.playerPos.x + Math.sin(this.playerYaw) * 2.5;
    const dz = this.playerPos.z + Math.cos(this.playerYaw) * 2.5;
    const g = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.65, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.9 }),
    );
    g.add(crate);
    g.position.set(dx, groundHeightAt(dx, dz) + 0.55, dz);
    this.scene.add(g);
    this.droppedPickups.push({
      id: `supply_${Date.now()}`,
      kind: 'supply',
      label: 'Supply Airdrop (+HP, +Armor, +Ammo)',
      mesh: g,
      x: dx,
      z: dz,
    });
    this.audio.playPickup();
    this.onNotify('Supply Crate dropped ahead! Walk up or press Pick Up.', 'info');
  }

  public executeCheatCode(rawCode: string): { ok: boolean; title: string } {
    const clean = rawCode.trim().toUpperCase();
    const cheat = CHEAT_CODES.find((c) => c.code === clean || c.alias === clean);
    if (!cheat) {
      this.onNotify(`Invalid Cheat Code: ${clean}`, 'warn');
      return { ok: false, title: 'Invalid Code' };
    }

    const spawnAhead = (variant: VehicleVariant, name: string, paintHex: number) => {
      const sx = this.playerPos.x + Math.sin(this.playerYaw) * 4.2;
      const sz = this.playerPos.z + Math.cos(this.playerYaw) * 4.2;
      const spec = CAR_CATALOG.find((c) => c.variant === variant);
      this.spawnVehicleEntity({
        id: `cheat_${variant}_${Date.now()}`,
        name: `${name} (Cheat)`,
        variant,
        x: sx,
        z: sz,
        yaw: this.playerYaw + Math.PI / 2,
        paintHex,
        accentHex: 0xf59e0b,
        maxSpeed: spec?.maxSpeed ?? 36,
        accel: spec?.accel ?? 22,
        aiCruise: false,
        isPersonalGarageCar: false,
      });
    };

    switch (cheat.id) {
      case 'spawn_sport_bike':
        spawnAhead('sport_bike', 'Street Sport R1', 0xdc2626);
        break;
      case 'spawn_super_bike':
        spawnAhead('super_bike', 'Ninja Superbike V4', 0x0284c7);
        break;
      case 'spawn_dirt_bike':
        spawnAhead('dirt_bike', 'Cross Dirt Bike', 0x16a34a);
        break;
      case 'spawn_hyper':
        spawnAhead('hyper', 'Phantom V12 Hyper', 0xb91c1c);
        break;
      case 'spawn_coupe':
        spawnAhead('coupe', 'Spectre GT Coupe', 0x1d4ed8);
        break;
      case 'spawn_suv':
        spawnAhead('suv', 'Titan 4x4 SUV', 0x065f46);
        break;
      case 'spawn_sedan':
        spawnAhead('sedan', 'Obsidian Sedan', 0x1e293b);
        break;
      case 'full_health':
        this.health = this.maxHealth;
        break;
      case 'full_armor':
        this.armor = this.maxArmor;
        break;
      case 'max_vitals':
        this.health = this.maxHealth;
        this.armor = this.maxArmor;
        this.stamina = 100;
        break;
      case 'add_cash':
        this.saveData.money += 25000;
        break;
      case 'infinite_nitro':
        this.activeCheats.infiniteNitro = !this.activeCheats.infiniteNitro;
        break;
      case 'unlock_all_weapons':
        for (const w of WEAPON_CATALOG) {
          if (!this.saveData.ownedItems.includes(w.id)) this.saveData.ownedItems.push(w.id);
          this.saveData.weaponAmmo[w.id] = { inClip: w.clipSize, reserve: w.maxReserve };
        }
        this.saveData.equippedItem = 'ak47';
        this.refreshEquippedWeaponMesh();
        break;
      case 'max_ammo':
        for (const w of WEAPON_CATALOG) {
          this.saveData.weaponAmmo[w.id] = { inClip: w.clipSize, reserve: w.maxReserve };
        }
        break;
      case 'infinite_ammo':
        this.activeCheats.infiniteAmmo = !this.activeCheats.infiniteAmmo;
        break;
      case 'equip_rpg':
        if (!this.saveData.ownedItems.includes('rpg')) this.saveData.ownedItems.push('rpg');
        this.saveData.weaponAmmo.rpg = { inClip: 1, reserve: 12 };
        this.saveData.equippedItem = 'rpg';
        this.refreshEquippedWeaponMesh();
        break;
      case 'equip_sniper':
        if (!this.saveData.ownedItems.includes('sniper')) this.saveData.ownedItems.push('sniper');
        this.saveData.weaponAmmo.sniper = { inClip: 5, reserve: 40 };
        this.saveData.equippedItem = 'sniper';
        this.refreshEquippedWeaponMesh();
        break;
      case 'super_jump':
        this.activeCheats.superJump = !this.activeCheats.superJump;
        break;
      case 'super_speed':
        this.activeCheats.superSpeed = !this.activeCheats.superSpeed;
        break;
      case 'fly_mode':
        this.toggleFly();
        break;
      case 'moon_gravity':
        this.activeCheats.moonGravity = !this.activeCheats.moonGravity;
        break;
      case 'repair_vehicle': {
        const target = this.currentVehicle || this.garageVehicle;
        if (target) {
          target.engineHealth = 100;
          target.fuel = 100;
          target.nitro = 100;
        }
        break;
      }
      case 'supply_drop':
        this.spawnSupplyDropAhead();
        break;
      case 'tp_downtown':
        this.teleportToLandmark(0, 0);
        break;
    }

    this.audio.playCheatSuccess();
    this.onNotify(`CHEAT ACTIVATED: ${cheat.title}`, 'mission');
    this.persistSave();
    return { ok: true, title: cheat.title };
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
    this.isFlying = false;
    this.isCrouching = false;
    this.isProne = false;
    this.playerPos.set(0, 0.11, 16);
    this.playerVelY = 0;
    this.health = 100;
    this.armor = 60;
    this.stamina = 100;
    this.emitHud();
  }

  public teleportToLandmark(x: number, z: number): void {
    if (this.currentVehicle) this.exitVehicle();
    this.isSitting = false;
    this.isFlying = false;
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

  public buyOrEquipWeapon(itemId: WeaponId): void {
    const spec = WEAPON_CATALOG.find((w) => w.id === itemId);
    if (!spec) return;
    if (this.saveData.ownedItems.includes(itemId)) {
      this.saveData.equippedItem = itemId;
      // Top up reserve ammo on visit if low
      const rec = this.saveData.weaponAmmo[itemId] || { inClip: spec.clipSize, reserve: spec.maxReserve };
      if (rec.reserve < spec.clipSize * 2) {
        rec.reserve = spec.maxReserve;
        this.saveData.weaponAmmo[itemId] = rec;
      }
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
    this.saveData.weaponAmmo[itemId] = { inClip: spec.clipSize, reserve: spec.maxReserve };
    this.saveData.equippedItem = itemId;
    this.refreshEquippedWeaponMesh();
    this.audio.playCash();
    this.onNotify(`Purchased & Equipped ${spec.name}!`, 'money');
    this.persistSave();
  }

  public sellWeapon(itemId: WeaponId): void {
    if (itemId === 'fist') {
      this.onNotify('Combat Fist is permanent!', 'warn');
      return;
    }
    const spec = WEAPON_CATALOG.find((w) => w.id === itemId);
    if (!spec || !this.saveData.ownedItems.includes(itemId)) return;
    const refund = Math.round(spec.price * 0.7);
    this.saveData.ownedItems = this.saveData.ownedItems.filter((id) => id !== itemId);
    if (this.saveData.equippedItem === itemId) {
      this.saveData.equippedItem = 'fist';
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
    if (itemId === 'fist') return;
    if (this.saveData.houseStorageItems.includes(itemId)) {
      this.saveData.houseStorageItems = this.saveData.houseStorageItems.filter((i) => i !== itemId);
      if (!this.saveData.ownedItems.includes(itemId)) this.saveData.ownedItems.push(itemId);
      this.onNotify('Retrieved item from Safe House storage', 'info');
    } else if (this.saveData.ownedItems.includes(itemId)) {
      this.saveData.houseStorageItems.push(itemId);
      if (this.saveData.equippedItem === itemId) {
        this.saveData.equippedItem = 'fist';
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

  private switchPlayerAnim(next: string, fade = 0.14): void {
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

  private findNearbyInteraction(): NearbyInteraction | null {
    if (this.currentVehicle) return null;

    for (const dp of this.droppedPickups) {
      if (Math.hypot(dp.x - this.playerPos.x, dp.z - this.playerPos.z) < 2.6) {
        return { type: 'dropped_item', id: dp.id, label: dp.label };
      }
    }

    if (this.world) {
      for (const loot of this.world.lootItems) {
        if (loot.cooldown <= 0 && Math.hypot(loot.x - this.playerPos.x, loot.z - this.playerPos.z) < 2.4) {
          return { type: 'loot_crate', id: loot.id, label: `Loot ${loot.label}` };
        }
      }
      for (const zone of this.world.interactiveZones) {
        if (Math.hypot(zone.x - this.playerPos.x, zone.z - this.playerPos.z) < zone.radius) {
          return { type: zone.kind, id: zone.id, label: zone.label };
        }
      }
    }

    let bestVeh: VehicleEntity | null = null;
    let bestDist = 3.9;
    for (const v of this.vehicles) {
      const dist = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (dist < bestDist) {
        bestDist = dist;
        bestVeh = v;
      }
    }
    if (bestVeh) {
      const driverName =
        this.multiplayerMode && this.mpController
          ? this.mpController.vehicleSync.isVehicleOccupiedByOther(bestVeh.id, this.mpController.selfId)
            ? this.mpController.vehicleSync.getOccupiedLabel(bestVeh.id)
            : null
          : null;
      return {
        type: bestVeh.isBike ? 'bike' : 'car',
        id: bestVeh.id,
        label: driverName
          ? `Driven by ${driverName}`
          : bestVeh.isBike
            ? `Ride ${bestVeh.name}`
            : `Enter ${bestVeh.name}`,
      };
    }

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
    if (this.multiplayerMode && this.mpController) {
      if (this.mpEnteringVehicle) return;
      this.mpEnteringVehicle = true;
      this.mpController
        .requestEnterVehicle(car.id)
        .then((res) => {
          this.mpEnteringVehicle = false;
          if (this.disposed || !this.multiplayerMode) return;
          if (!res.ok) {
            this.onNotify(res.error || 'Vehicle is occupied by another player!', 'warn');
            return;
          }
          this.completeEnterVehicle(car);
        })
        .catch(() => {
          this.mpEnteringVehicle = false;
        });
      return;
    }
    this.completeEnterVehicle(car);
  }

  private completeEnterVehicle(car: VehicleEntity): void {
    this.isSitting = false;
    this.isCrouching = false;
    this.isProne = false;
    this.isFlying = false;
    this.currentVehicle = car;
    car.aiCruise = false;
    if (car.aiRider) {
      car.aiRider.visible = false;
    }
    // Bikes keep player visible and seated!
    this.playerGroup.visible = car.isBike;
    this.audio.playCarDoor();
    this.cameraDist = (car.isBike ? 5.6 : 7.6) * this.zoomLevel;
  }

  private exitVehicle(): void {
    if (!this.currentVehicle || !this.world) return;
    const car = this.currentVehicle;
    this.currentVehicle = null;
    this.audio.updateVehicleEngine(false, 0);
    this.audio.playCarDoor();

    const sideX = car.x - Math.cos(car.yaw) * (car.isBike ? 1.4 : 2.1);
    const sideZ = car.z + Math.sin(car.yaw) * (car.isBike ? 1.4 : 2.1);
    const resolved = resolveCircleAABB(sideX, sideZ, 0.45, this.world.colliders, this.world.cityLimit);
    this.playerPos.set(resolved.x, groundHeightAt(resolved.x, resolved.z), resolved.z);
    this.playerVelY = 0;
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.rotation.set(0, this.playerYaw, 0);
    this.playerGroup.visible = true;
    this.cameraMode = 'back';
    this.cameraDist = 6.2 * this.zoomLevel;

    if (this.multiplayerMode && this.mpController) {
      this.mpController.notifyExitVehicle({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
      });
    }
  }

  private collectLootCrate(loot: LootItem): void {
    loot.cooldown = 45;
    loot.mesh.visible = false;
    this.audio.playPickup();

    if (loot.kind === 'cash') {
      this.addMoney(loot.amount, 'House Cash Stash');
    } else if (loot.kind === 'armor') {
      this.armor = Math.min(this.maxArmor, this.armor + loot.amount);
      this.onNotify(`+${loot.amount} Blue Armor Shield!`, 'info');
    } else if (loot.kind === 'medkit') {
      this.health = Math.min(this.maxHealth, this.health + loot.amount);
      this.onNotify(`+${loot.amount} Health Restored!`, 'info');
    } else if (loot.kind === 'ammo') {
      for (const w of WEAPON_CATALOG) {
        if (w.clipSize > 0 && this.saveData.ownedItems.includes(w.id)) {
          const rec = this.saveData.weaponAmmo[w.id] || { inClip: w.clipSize, reserve: 0 };
          rec.reserve = Math.min(w.maxReserve, rec.reserve + Math.max(4, Math.round(loot.amount * 0.6)));
          this.saveData.weaponAmmo[w.id] = rec;
        }
      }
      this.onNotify('Ammo Crates Collected!', 'info');
      this.persistSave();
    }
  }

  private collectDroppedPickup(index: number): void {
    const dp = this.droppedPickups[index];
    if (!dp) return;
    this.scene.remove(dp.mesh);
    this.droppedPickups.splice(index, 1);
    this.audio.playPickup();

    if (dp.kind === 'weapon' && dp.weaponId) {
      if (!this.saveData.ownedItems.includes(dp.weaponId)) {
        this.saveData.ownedItems.push(dp.weaponId);
      }
      this.saveData.equippedItem = dp.weaponId;
      this.refreshEquippedWeaponMesh();
      this.onNotify(`Picked up ${dp.label.replace('Pick Up ', '')}`, 'info');
      this.persistSave();
    } else {
      this.health = Math.min(this.maxHealth, this.health + 45);
      this.armor = Math.min(this.maxArmor, this.armor + 45);
      for (const w of WEAPON_CATALOG) {
        if (w.clipSize > 0 && this.saveData.ownedItems.includes(w.id)) {
          const rec = this.saveData.weaponAmmo[w.id] || { inClip: w.clipSize, reserve: 0 };
          rec.reserve = Math.min(w.maxReserve, rec.reserve + w.clipSize * 2);
          this.saveData.weaponAmmo[w.id] = rec;
        }
      }
      this.onNotify('Collected Supply Airdrop (+HP, +Armor, +Ammo)', 'money');
      this.persistSave();
    }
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
      case 'dropped_item': {
        const idx = this.droppedPickups.findIndex((d) => d.id === nearby.id);
        if (idx >= 0) this.collectDroppedPickup(idx);
        break;
      }
      case 'loot_crate': {
        const loot = this.world?.lootItems.find((l) => l.id === nearby.id);
        if (loot) this.collectLootCrate(loot);
        break;
      }
      case 'car':
      case 'bike': {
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
        this.armor = this.maxArmor;
        this.stamina = 100;
        this.audio.playPickup();
        this.onNotify('Rested in Safe House (+100 HP & Full Blue Armor)', 'info');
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
          this.onNotify('Enjoyed Street Meal (+45 HP & Full Stamina, -$25)', 'info');
          this.persistSave();
        } else {
          this.onNotify('Need $25 for Meal!', 'warn');
        }
        break;
      case 'job_hub':
        this.startMission('bike_stunt_run');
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
          if (npc.id === 'npc_job_coordinator') {
            this.startMission('courier_north');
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

  private performMeleeHit(): void {
    if (this.currentVehicle || this.actionCooldown > 0) return;
    this.isSitting = false;
    this.actionCooldown = 0.36;
    this.switchPlayerAnim('Action', 0.08);
    this.audio.playMelee();
    this.onHaptic?.('light');

    for (const npc of this.npcs) {
      if (npc.respawnTimer > 0 || npc.fixedPos) continue;
      if (Math.hypot(npc.x - this.playerPos.x, npc.z - this.playerPos.z) < 2.8) {
        this.damageNpc(npc, 28);
      }
    }
  }

  private firePlayerAction(): void {
    if (this.currentVehicle || this.actionCooldown > 0) return;
    if (performance.now() < this.reloadUntil) return;

    const wId = this.saveData.equippedItem || 'fist';
    const spec = WEAPON_CATALOG.find((w) => w.id === wId) || WEAPON_CATALOG[0];

    if (spec.id === 'fist' || spec.clipSize === 0) {
      this.performMeleeHit();
      return;
    }

    const ammoRec = this.saveData.weaponAmmo[spec.id] || { inClip: spec.clipSize, reserve: spec.maxReserve };
    if (!this.activeCheats.infiniteAmmo) {
      if (ammoRec.inClip <= 0) {
        if (ammoRec.reserve > 0) {
          this.reloadWeapon();
        } else {
          this.onNotify(`${spec.shortName} out of ammo!`, 'warn');
        }
        return;
      }
      ammoRec.inClip -= 1;
      this.saveData.weaponAmmo[spec.id] = ammoRec;
    }

    this.isSitting = false;
    this.actionCooldown = spec.cooldown;
    this.switchPlayerAnim('Action', 0.06);
    this.audio.playGunShot(spec.id);
    this.onHaptic?.(spec.id === 'rpg' || spec.id === 'shotgun' ? 'heavy' : 'light');
    this.camShake = Math.max(this.camShake, spec.id === 'rpg' ? 0.24 : spec.id === 'shotgun' ? 0.12 : 0.04);

    if (this.input.aimActive) {
      this.playerYaw = this.cameraYaw + Math.PI;
    }

    const aimYaw = this.playerYaw;
    const pellets = Math.max(1, spec.pellets);
    const speed = spec.boltSpeed || 44;

    for (let i = 0; i < pellets; i++) {
      const spreadOffset = (Math.random() - 0.5) * spec.spread;
      const yaw = aimYaw + spreadOffset;
      const vx = Math.sin(yaw) * speed;
      const vz = Math.cos(yaw) * speed;
      const bx = this.playerPos.x + Math.sin(yaw) * 0.95;
      const bz = this.playerPos.z + Math.cos(yaw) * 0.95;
      const by = this.playerPos.y + (this.isProne ? 0.35 : this.isCrouching ? 0.88 : 1.3);

      const boltMesh = new THREE.Mesh(
        new THREE.SphereGeometry(spec.id === 'rpg' ? 0.22 : 0.13, 8, 8),
        new THREE.MeshBasicMaterial({ color: spec.colorHex }),
      );
      boltMesh.position.set(bx, by, bz);
      this.scene.add(boltMesh);

      this.bolts.push({
        mesh: boltMesh,
        x: bx,
        y: by,
        z: bz,
        vx,
        vy: 0,
        vz,
        ttl: spec.range / speed,
        damage: spec.damage,
        splashRadius: spec.splashRadius,
        fromPlayer: true,
      });
    }
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, damage: number): void {
    this.audio.playExplosion();
    this.camShake = Math.max(this.camShake, 0.45);
    this.onHaptic?.('heavy');

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 }),
    );
    sphere.position.set(x, y, z);
    this.scene.add(sphere);
    this.blastSpheres.push({ mesh: sphere, life: 0.45, maxLife: 0.45, maxScale: radius });

    for (const npc of this.npcs) {
      if (npc.respawnTimer > 0 || npc.fixedPos) continue;
      if (Math.hypot(npc.x - x, npc.z - z) <= radius) {
        this.damageNpc(npc, damage);
      }
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    if (this.settings.fpsCap > 0) {
      const minFrameMs = 1000 / this.settings.fpsCap - 1.5;
      if (nowMs - this.lastRenderTickMs < minFrameMs) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderTickMs = nowMs;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.phase === 'playing') {
      this.updateSimulation(dt);
    } else if (this.phase === 'title' || this.phase === 'loading') {
      this.updateTitleShowcase(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (nowMs - this.lastHudEmit > 50) {
      this.lastHudEmit = nowMs;
      this.emitHud();
    }
    if (this.phase === 'playing' && nowMs - this.lastSaveTime > 4000) {
      this.lastSaveTime = nowMs;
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

    this.world?.updateEnvironment(this.settings.weather, 0, 0, dt);
    this.updateNpcs(dt, false);
    this.updateAiVehicles(dt);
    this.updatePickups(dt);
    this.playerMixer?.update(dt);
  }

  private updateSimulation(dt: number): void {
    if (!this.world) return;

    if (Math.abs(this.input.camStickX) > 0.05 || Math.abs(this.input.camStickY) > 0.05) {
      const stickSens = 2.4 * this.settings.cameraSensitivity;
      this.cameraYaw -= this.input.camStickX * stickSens * dt;
      this.cameraPitch = Math.max(0.08, Math.min(1.05, this.cameraPitch + this.input.camStickY * stickSens * dt));
    }

    if (this.input.interactPressed) {
      this.input.interactPressed = false;
      this.handleInteractAction();
    }
    if (this.input.meleePressed) {
      this.input.meleePressed = false;
      this.performMeleeHit();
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
    this.emoteTimer = Math.max(0, this.emoteTimer - dt);

    if (this.currentVehicle) {
      this.updateDrivenVehicle(this.currentVehicle, dt);
      this.input.jumpPressed = false;
    } else {
      this.updatePlayerOnFoot(dt);
    }

    this.updateDoors(dt);
    if (this.multiplayerMode && this.mpController) {
      this.mpController.updateFrame(dt, {
        vehicles: this.vehicles,
        currentVehicle: this.currentVehicle,
        playerPos: this.playerPos,
        playerYaw: this.playerYaw,
        activePlayerAnim: this.activePlayerAnim,
        brakingNow: Boolean(this.input.brake || this.input.reverse || this.input.handbrake),
      });
    } else {
      this.updateAiVehicles(dt);
    }
    this.updateNpcs(dt, true);
    this.updateBolts(dt);
    this.updateBlastSpheres(dt);
    this.updateSmokePuffs(dt);
    this.updatePickups(dt);
    this.updateActiveMission(dt);
    this.updateCamera(dt);

    const focus = this.currentVehicle ? this.currentVehicle.group.position : this.playerPos;
    this.world.updateEnvironment(this.settings.weather, focus.x, focus.z, dt);

    this.world.sunLight.position.set(focus.x + 85, 110, focus.z - 75);
    this.world.sunLight.target.position.set(focus.x, 0, focus.z);
    this.world.sunLight.target.updateMatrixWorld();

    if (this.dialogue && performance.now() > this.dialogue.until) {
      this.dialogue = null;
    }
    if (this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + dt * 0.45);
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

    const sensMoveX = Math.max(-1, Math.min(1, this.input.moveX * this.settings.joystickSensitivity));
    const sensMoveY = Math.max(-1, Math.min(1, this.input.moveY * this.settings.joystickSensitivity));
    const mag = Math.hypot(sensMoveX, sensMoveY);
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

    const wantsSprint =
      !this.isCrouching && !this.isProne && this.input.sprint && activeMove && this.stamina > 2;
    if (wantsSprint) this.stamina = Math.max(0, this.stamina - dt * 20);
    else this.stamina = Math.min(100, this.stamina + dt * 18);

    const speedCheat = this.activeCheats.superSpeed ? 1.85 : 1.0;
    const baseSpeed = this.isFlying
      ? 18
      : this.isProne
        ? 1.9
        : this.isCrouching
          ? 3.4
          : wantsSprint
            ? 11.4
            : 6.2;
    const moveSpeed = baseSpeed * speedCheat;

    const sinYaw = Math.sin(this.cameraYaw);
    const cosYaw = Math.cos(this.cameraYaw);
    const fwdX = -sinYaw;
    const fwdZ = -cosYaw;
    const rightX = cosYaw;
    const rightZ = -sinYaw;

    const dirX = fwdX * sensMoveY + rightX * sensMoveX;
    const dirZ = fwdZ * sensMoveY + rightZ * sensMoveX;
    const dirLen = Math.hypot(dirX, dirZ);

    let speedNorm = 0;
    if (activeMove && dirLen > 0.001) {
      const nx = dirX / dirLen;
      const nz = dirZ / dirLen;
      const effSpeed = moveSpeed * Math.min(1, mag);
      speedNorm = effSpeed;

      const nextX = this.playerPos.x + nx * effSpeed * dt;
      const nextZ = this.playerPos.z + nz * effSpeed * dt;
      if (this.isFlying && this.playerPos.y > 4) {
        this.playerPos.x = Math.max(-this.world.cityLimit, Math.min(this.world.cityLimit, nextX));
        this.playerPos.z = Math.max(-this.world.cityLimit, Math.min(this.world.cityLimit, nextZ));
      } else {
        const resolved = resolveCircleAABB(nextX, nextZ, 0.42, this.world.colliders, this.world.cityLimit);
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;
      }

      if (!this.input.aimActive) {
        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-14 * dt));
      }

      if (this.onGround && !this.isFlying) this.audio.playFootstep(wantsSprint);
    }

    if (this.input.aimActive) {
      const aimTargetYaw = this.cameraYaw + Math.PI;
      let diff = aimTargetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-16 * dt));
    }

    if (this.isFlying) {
      this.input.jumpPressed = false;
      const vertSpeed = (this.input.flyUp ? 11 : 0) - (this.input.flyDown ? 11 : 0);
      this.playerPos.y = Math.max(groundHeightAt(this.playerPos.x, this.playerPos.z) + 0.4, Math.min(72, this.playerPos.y + vertSpeed * dt));
      this.playerVelY = 0;
      this.onGround = false;
    } else {
      if (this.onGround) this.coyoteTimer = 0.12;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.input.jumpPressed) {
        this.input.jumpPressed = false;
        this.isCrouching = false;
        this.isProne = false;
        if (this.coyoteTimer > 0) {
          const jumpMult = this.activeCheats.superJump ? 1.85 : 1.0;
          this.playerVelY = 8.4 * jumpMult;
          this.onGround = false;
          this.coyoteTimer = 0;
          this.audio.playJump();
          this.onHaptic?.('light');
        }
      }

      const gravity = this.activeCheats.moonGravity ? 8.5 : 22.0;
      this.playerVelY -= gravity * dt;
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
    }

    this.landAnimTimer = Math.max(0, this.landAnimTimer - dt);
    this.playerGroup.position.copy(this.playerPos);
    this.playerGroup.rotation.set(0, this.playerYaw, 0);

    if (performance.now() < this.reloadUntil) {
      this.switchPlayerAnim('Reload', 0.08);
    } else if (this.emoteTimer > 0) {
      this.switchPlayerAnim('Wave', 0.1);
    } else if (this.actionCooldown > 0.1) {
      this.switchPlayerAnim('Action', 0.06);
    } else if (this.isFlying || !this.onGround) {
      this.switchPlayerAnim('Jump', 0.1);
    } else if (this.isProne) {
      this.switchPlayerAnim('Prone', 0.14);
    } else if (this.isCrouching) {
      this.switchPlayerAnim('Crouch', 0.14);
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

  private updateBlastSpheres(dt: number): void {
    for (let i = this.blastSpheres.length - 1; i >= 0; i--) {
      const b = this.blastSpheres[i];
      b.life -= dt;
      const t = 1 - Math.max(0, b.life / b.maxLife);
      b.mesh.scale.setScalar(0.6 + t * b.maxScale);
      const mat = b.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - t) * 0.85);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        mat.dispose();
        this.blastSpheres.splice(i, 1);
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

    const nitroActive =
      (this.input.nitro || this.activeCheats.infiniteNitro) &&
      (this.activeCheats.infiniteNitro || car.nitro > 4) &&
      (throttle > 0 || Math.abs(car.speed) > 2);
    if (nitroActive && !this.activeCheats.infiniteNitro) {
      car.nitro = Math.max(0, car.nitro - dt * 26);
    } else if (!nitroActive) {
      car.nitro = Math.min(100, car.nitro + dt * 6);
    }

    const distGarage = Math.hypot(car.x - -84, car.z - 96);
    if (distGarage < 6.5) {
      car.fuel = Math.min(100, car.fuel + dt * 25);
      car.engineHealth = Math.min(100, car.engineHealth + dt * 15);
    } else if (Math.abs(car.speed) > 1.0) {
      car.fuel = Math.max(0, car.fuel - dt * (0.24 + Math.abs(car.speed) * 0.014));
    }

    const damagePenalty = car.engineHealth < 30 ? 0.68 : car.engineHealth < 60 ? 0.88 : 1.0;
    const outOfFuelMult = car.fuel <= 0.5 ? 0.35 : 1.0;
    const effMaxSpeed = car.maxSpeed * damagePenalty * outOfFuelMult * (nitroActive ? 1.32 : 1.0);
    const effAccel = car.accel * damagePenalty * outOfFuelMult * (nitroActive ? 1.45 : 1.0);

    if (this.input.handbrake) {
      car.speed *= Math.exp(-6.2 * dt);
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

    const targetSteer = steerInput * (car.isBike ? 0.58 : this.input.handbrake ? 0.64 : 0.52);
    car.steerAngle = THREE.MathUtils.damp(car.steerAngle, targetSteer, car.isBike ? 13 : 10, dt);

    if (Math.abs(car.speed) > 0.25) {
      const turnMult = car.isBike ? 1.15 : this.input.handbrake ? 1.32 : 0.82;
      const turnRate = (car.speed / (car.isBike ? 2.8 : 3.4)) * Math.tan(car.steerAngle) * turnMult;
      car.yaw += turnRate * dt;
    }

    const fwdX = Math.sin(car.yaw);
    const fwdZ = Math.cos(car.yaw);
    const nextX = car.x + fwdX * car.speed * dt;
    const nextZ = car.z + fwdZ * car.speed * dt;

    const resolved = resolveCircleAABB(
      nextX,
      nextZ,
      car.isBike ? 0.85 : 1.55,
      this.world.colliders,
      this.world.cityLimit,
    );
    if (resolved.hit && Math.abs(car.speed) > 5.0) {
      const impactMag = Math.min(1, Math.abs(car.speed) / 22);
      this.audio.playImpact(impactMag);
      this.onHaptic?.('heavy');
      this.camShake = Math.max(this.camShake, 0.26 * impactMag);
      this.applyDamageToPlayer(impactMag * 10);
      car.engineHealth = Math.max(10, car.engineHealth - impactMag * 16);
      car.speed *= -0.25;
    } else if (resolved.hit) {
      car.speed *= 0.2;
    }

    car.x = resolved.x;
    car.z = resolved.z;
    car.y = groundHeightAt(car.x, car.z);
    car.group.position.set(car.x, car.y, car.z);
    car.group.rotation.y = car.yaw;

    // Position visible player seated on bike saddle!
    if (car.isBike) {
      this.playerGroup.visible = true;
      this.playerPos.set(car.x - fwdX * 0.2, car.y + 0.16, car.z - fwdZ * 0.2);
      this.playerYaw = car.yaw;
      this.playerGroup.position.copy(this.playerPos);
      this.playerGroup.rotation.set(0, car.yaw, -car.steerAngle * (car.speed / Math.max(1, car.maxSpeed)) * 0.45);
      this.switchPlayerAnim('Sit', 0.1);
      this.playerMixer?.update(dt);
    } else {
      this.playerPos.set(car.x, car.y + 0.5, car.z);
      this.playerYaw = car.yaw;
    }

    if (car.engineHealth < 65) {
      this.smokeSpawnTimer -= dt;
      if (this.smokeSpawnTimer <= 0 && this.smokePuffs.length < 20) {
        this.smokeSpawnTimer = car.engineHealth < 35 ? 0.08 : 0.18;
        const puffColor = car.engineHealth < 35 ? 0x1f2937 : 0x64748b;
        const puffMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 6, 6),
          new THREE.MeshBasicMaterial({ color: puffColor, transparent: true, opacity: 0.5 }),
        );
        puffMesh.position.set(car.x + fwdX * (car.isBike ? 0.6 : 1.45), car.y + 0.9, car.z + fwdZ * (car.isBike ? 0.6 : 1.45));
        this.scene.add(puffMesh);
        this.smokePuffs.push({ mesh: puffMesh, life: 0.9, vy: 1.8 });
      }
    }

    if (Math.abs(car.speed) > 8) {
      for (const npc of this.npcs) {
        if (npc.respawnTimer > 0 || npc.fixedPos) continue;
        if (Math.hypot(npc.x - car.x, npc.z - car.z) < 1.8) {
          this.damageNpc(npc, 45);
        }
      }
    }

    const wheelSpin = (car.speed * dt) / (car.isBike ? 0.34 : 0.38);
    for (const w of car.wheels) w.rotation.x += wheelSpin;
    if (car.steerFL) car.steerFL.rotation.y = car.steerAngle;
    if (car.steerFR) car.steerFR.rotation.y = car.steerAngle;
    if (car.chassis) {
      const drivePitch = Math.max(throttle, nitroActive ? 1 : 0) - Math.max(brakeInput, reverseInput);
      const targetPitch = drivePitch * (car.isBike ? -0.06 : -0.032);
      const leanMult = car.isBike ? -0.48 : 0.095;
      const targetRoll = car.steerAngle * (car.speed / Math.max(1, car.maxSpeed)) * leanMult;
      car.chassis.rotation.x = THREE.MathUtils.damp(car.chassis.rotation.x, targetPitch, 8, dt);
      car.chassis.rotation.z = THREE.MathUtils.damp(car.chassis.rotation.z, targetRoll, 9, dt);
    }

    const brakingNow = brakeInput > 0 || reverseInput > 0 || this.input.handbrake;
    for (const tl of car.taillights) {
      const m = tl.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = brakingNow ? 4.4 : 1.4;
    }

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
      this.cameraYaw += yawDiff * (1 - Math.exp(-2.4 * dt));
    }

    this.audio.updateVehicleEngine(true, speedRatio, car.isBike);
  }

  private applyDamageToPlayer(amount: number): void {
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount * 0.72);
      this.armor -= absorbed;
      amount -= absorbed;
    }
    this.health = Math.max(5, this.health - amount);
  }

  private updateAiVehicles(dt: number): void {
    if (!this.world) return;
    for (const car of this.vehicles) {
      if (car === this.currentVehicle || !car.aiCruise) continue;

      car.aiTurnCooldown = Math.max(0, car.aiTurnCooldown - dt);
      car.speed = car.isBike ? 11.2 : 8.8;

      const nx = car.x + Math.sin(car.yaw) * car.speed * dt;
      const nz = car.z + Math.cos(car.yaw) * car.speed * dt;
      const resolved = resolveCircleAABB(
        nx,
        nz,
        car.isBike ? 0.9 : 1.6,
        this.world.colliders,
        this.world.cityLimit - 6,
      );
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

    if (npc.hp <= 0) {
      npc.respawnTimer = 12;
      npc.group.visible = false;
      this.addMoney(75, 'Street Reward');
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
          if (Math.hypot(car.x - npc.x, car.z - npc.z) < 3.4 && Math.abs(car.speed) > 1.5) {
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
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let hit = b.ttl <= 0;
      if (!hit && b.fromPlayer) {
        for (const npc of this.npcs) {
          if (npc.respawnTimer > 0 || npc.fixedPos) continue;
          if (Math.hypot(npc.x - b.x, npc.z - b.z) < 0.85) {
            if (b.splashRadius > 0) {
              this.triggerExplosion(b.x, b.y, b.z, b.splashRadius, b.damage);
            } else {
              this.damageNpc(npc, b.damage);
            }
            hit = true;
            break;
          }
        }
      }

      if (hit && b.ttl <= 0 && b.splashRadius > 0) {
        this.triggerExplosion(b.x, Math.max(0.6, b.y), b.z, b.splashRadius, b.damage);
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

    // House & Park Loot Crates
    for (const loot of this.world.lootItems) {
      if (loot.cooldown > 0) {
        loot.cooldown -= dt;
        loot.mesh.visible = loot.cooldown <= 0;
        continue;
      }
      loot.mesh.rotation.y = t * 1.25;
      if (this.phase === 'playing') {
        if (Math.hypot(this.playerPos.x - loot.x, this.playerPos.z - loot.z) < 1.55) {
          this.collectLootCrate(loot);
        }
      }
    }

    // Dropped Items & Supply Airdrops
    for (let i = this.droppedPickups.length - 1; i >= 0; i--) {
      const dp = this.droppedPickups[i];
      dp.mesh.rotation.y = t * 1.4;
      if (this.phase === 'playing') {
        if (Math.hypot(this.playerPos.x - dp.x, this.playerPos.z - dp.z) < 1.45) {
          this.collectDroppedPickup(i);
        }
      }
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
      if (this.activeMission.id !== 'energy_harvest' && dist < 5.5) {
        this.completeActiveMission();
      }
    }
  }

  private updateCamera(dt: number): void {
    const smoothRate = 4 + this.settings.cameraSmoothness * 18;
    const targetFov =
      !this.currentVehicle && this.input.aimActive
        ? this.saveData.equippedItem === 'sniper'
          ? 28
          : 44
        : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
      this.camera.updateProjectionMatrix();
    }

    const target = this.currentVehicle ? this.currentVehicle.group.position : this.playerPos;
    const lookHeight = this.currentVehicle
      ? this.currentVehicle.isBike
        ? 1.25
        : 1.45
      : this.isProne
        ? 0.65
        : this.isCrouching
          ? 1.05
          : 1.42;
    _camTarget.set(target.x, target.y + lookHeight, target.z);

    this.currentCamLook.x = THREE.MathUtils.damp(this.currentCamLook.x, _camTarget.x, smoothRate, dt);
    this.currentCamLook.y = THREE.MathUtils.damp(this.currentCamLook.y, _camTarget.y, smoothRate, dt);
    this.currentCamLook.z = THREE.MathUtils.damp(this.currentCamLook.z, _camTarget.z, smoothRate, dt);

    if (this.currentVehicle && this.cameraMode === 'front') {
      const car = this.currentVehicle;
      _camDesired.set(
        car.x + Math.sin(car.yaw) * (car.isBike ? 0.8 : 1.35),
        car.y + 1.52,
        car.z + Math.cos(car.yaw) * (car.isBike ? 0.8 : 1.35),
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
        car.x + Math.cos(car.yaw) * 6.8 * this.zoomLevel,
        car.y + 2.1,
        car.z - Math.sin(car.yaw) * 6.8 * this.zoomLevel,
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, smoothRate, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, smoothRate, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, smoothRate, dt);
      this.camera.lookAt(this.currentCamLook);
      return;
    }

    const yawOffset = !this.currentVehicle && this.cameraMode === 'front' ? this.playerYaw : this.cameraYaw;
    const baseDist =
      !this.currentVehicle && this.input.aimActive
        ? 3.2
        : !this.currentVehicle && this.cameraMode === 'front'
          ? 3.8 * this.zoomLevel
          : this.cameraDist;
    const pitch = !this.currentVehicle && this.cameraMode === 'front' ? 0.16 : this.cameraPitch;

    const horizDist = Math.cos(pitch) * baseDist;
    const vertDist = Math.sin(pitch) * baseDist;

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

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, smoothRate + 2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, smoothRate + 2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, smoothRate + 2, dt);
    this.camera.lookAt(this.currentCamLook);
  }

  private emitHud(): void {
    const blips: MinimapBlip[] = [];
    for (const car of this.vehicles) {
      if (car !== this.currentVehicle) {
        blips.push({ x: car.x, z: car.z, kind: car.isBike ? 'bike' : 'car', yaw: car.yaw });
      }
    }
    for (const npc of this.npcs) {
      if (npc.respawnTimer <= 0) {
        blips.push({ x: npc.x, z: npc.z, kind: 'npc' });
      }
    }
    if (this.multiplayerMode && this.mpController) {
      for (const rp of this.mpController.playerSync.remotePlayers.values()) {
        blips.push({ x: rp.x, z: rp.z, kind: 'remote_player' });
      }
    }
    if (this.world) {
      for (const p of this.world.pickups) {
        if (p.cooldown <= 0) blips.push({ x: p.x, z: p.z, kind: 'pickup' });
      }
      for (const loot of this.world.lootItems) {
        if (loot.cooldown <= 0) blips.push({ x: loot.x, z: loot.z, kind: 'loot' });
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
        nitroActive: (this.input.nitro || this.activeCheats.infiniteNitro) && car.nitro > 4,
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

    const wId = this.saveData.equippedItem || 'fist';
    const equippedIdx = Math.max(0, WEAPON_CATALOG.findIndex((w) => w.id === wId));
    const equippedSpec = WEAPON_CATALOG[equippedIdx] || WEAPON_CATALOG[0];
    const ammoRec = this.saveData.weaponAmmo[wId] || {
      inClip: equippedSpec.clipSize,
      reserve: equippedSpec.maxReserve,
    };

    this.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      stamina: Math.round(this.stamina),
      money: this.saveData.money,
      inVehicle: Boolean(this.currentVehicle),
      inBike: Boolean(this.currentVehicle?.isBike),
      vehicleName: this.currentVehicle ? this.currentVehicle.name : '',
      speedKmh,
      telemetry: computeTelemetry(),
      district: getDistrictName(px, pz),
      insideBuilding,
      isSitting: this.isSitting,
      isCrouching: this.isCrouching,
      isProne: this.isProne,
      isFlying: this.isFlying,
      isAiming: this.input.aimActive,
      cameraMode: this.cameraMode,
      weather: this.settings.weather,
      equippedWeaponId: equippedSpec.id,
      equippedItemName: equippedSpec.name,
      weaponSlotIndex: equippedIdx,
      weaponAmmoInClip: ammoRec.inClip,
      weaponClipSize: equippedSpec.clipSize,
      weaponReserveAmmo: ammoRec.reserve,
      isReloading: performance.now() < this.reloadUntil,
      zoomLevel: this.zoomLevel,
      buildCount: this.builtBlocks.length,
      playerX: px,
      playerZ: pz,
      playerYaw: this.playerYaw,
      cameraYaw: this.cameraYaw,
      isSprinting: this.input.sprint,
      nearby: this.currentVehicle
        ? { type: this.currentVehicle.isBike ? 'bike' : 'car', id: this.currentVehicle.id, label: 'Exit Vehicle' }
        : this.findNearbyInteraction(),
      dialogue: this.dialogue,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      gpsTarget: this.gpsTarget,
      blips,
      buildings: this.world ? this.world.minimapBuildings : [],
      activeCheats: { ...this.activeCheats },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    if (this.multiplayerMode && this.mpController) {
      this.mpController.leaveWorld({ skipApi: true }).catch(() => {});
      this.mpController = null;
    }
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
