export type GamePhase = 'loading' | 'title' | 'playing' | 'paused';

export type GraphicsQuality = 'high' | 'medium' | 'low';

export type WeatherMode = 'clear' | 'rain';

export type CameraViewMode = 'back' | 'front' | 'side';

export type HudLayoutPreset = 'default' | 'compact' | 'wide';

export type EngineStatus = 'OK' | 'WARN' | 'CRIT';

export type WeaponId = 'fist' | 'pistol' | 'shotgun' | 'ak47' | 'sniper' | 'rpg';

export type VehicleVariant =
  | 'sedan'
  | 'coupe'
  | 'suv'
  | 'hyper'
  | 'sport_bike'
  | 'super_bike'
  | 'dirt_bike';

export interface HudButtonOffsets {
  leftPadX: number;
  leftPadY: number;
  rightPadX: number;
  rightPadY: number;
  camStickX: number;
  camStickY: number;
  hotbarX: number;
  hotbarY: number;
  topToolsX: number;
  topToolsY: number;
}

export interface GameSettings {
  muted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  quality: GraphicsQuality;
  shadows: boolean;
  resolutionScale: number; // 0.6..1.5
  cameraSensitivity: number; // 0.4..2.2
  joystickSensitivity: number; // 0.5..2.0
  cameraSmoothness: number; // 0.1..1.0
  fpsCap: 30 | 45 | 60 | 0; // 0 = unlimited
  lowRamMode: boolean; // 2GB RAM optimization mode
  buttonScale: number; // 0.75..1.4
  hudOpacity: number; // 0.5..1.0
  hapticsEnabled: boolean;
  showDirectionPad: boolean;
  hudLayout: HudLayoutPreset;
  buttonOffsets: HudButtonOffsets;
  weather: WeatherMode;
}

export interface LoadingProgress {
  percent: number;
  stage: string;
  ready: boolean;
}

export interface AssetDiagnosticItem {
  key: string;
  path: string;
  format: string;
  status: 'external' | 'fallback' | 'error';
  message: string;
  meshes: number;
}

export interface VehicleTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  rpm: number; // 800..8500
  gear: 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6';
  fuel: number; // 0..100
  nitro: number; // 0..100
  nitroActive: boolean;
  handbrakeActive: boolean;
  reverseActive: boolean;
  engineHealth: number; // 0..100
  engineStatus: EngineStatus;
  speedWarning: boolean;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'house' | 'prop' | 'wall';
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'car' | 'bike' | 'npc' | 'pickup' | 'loot' | 'gps' | 'remote_player';
  yaw?: number;
}

export type InteractionKind =
  | 'car'
  | 'bike'
  | 'npc'
  | 'gun_shop'
  | 'dealership'
  | 'house_bed'
  | 'house_sofa'
  | 'house_storage'
  | 'garage'
  | 'hospital'
  | 'diner'
  | 'job_hub'
  | 'bench'
  | 'loot_crate'
  | 'dropped_item'
  | 'door';

export interface NearbyInteraction {
  type: InteractionKind;
  id: string;
  label: string;
}

export interface DialogueState {
  speaker: string;
  text: string;
  until: number;
}

export interface NotificationItem {
  id: number;
  text: string;
  tone: 'info' | 'money' | 'warn' | 'mission';
}

export interface OwnedCarRecord {
  modelId: string;
  paintHex: number;
  accentHex: number;
  speedLevel: number;
}

export interface CharacterCustomization {
  outfitId: string;
  jacketHex: number;
  pantsHex: number;
  visorHex: number;
}

export interface WeaponAmmoRecord {
  inClip: number;
  reserve: number;
}

export interface ActiveMissionState {
  id: string;
  title: string;
  description: string;
  reward: number;
  progress: number;
  goal: number;
  targetX: number | null;
  targetZ: number | null;
  timeLeft: number | null;
}

export interface SaveData {
  version: number;
  money: number;
  lastDailyClaimDate: string;
  ownedItems: string[];
  equippedItem: WeaponId;
  weaponAmmo: Record<string, WeaponAmmoRecord>;
  houseStorageItems: string[];
  unlockedFurniture: string[];
  ownedCars: OwnedCarRecord[];
  activeGarageCarId: string;
  customization: CharacterCustomization;
  playerPos: { x: number; y: number; z: number; yaw: number };
  completedMissions: number;
  settings: GameSettings;
}

export interface ActiveCheatsState {
  superJump: boolean;
  superSpeed: boolean;
  moonGravity: boolean;
  infiniteAmmo: boolean;
  infiniteNitro: boolean;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  money: number;
  inVehicle: boolean;
  inBike: boolean;
  vehicleName: string;
  speedKmh: number;
  telemetry: VehicleTelemetry;
  district: string;
  insideBuilding: string | null;
  isSitting: boolean;
  isCrouching: boolean;
  isProne: boolean;
  isFlying: boolean;
  isAiming: boolean;
  cameraMode: CameraViewMode;
  weather: WeatherMode;
  equippedWeaponId: WeaponId;
  equippedItemName: string;
  weaponSlotIndex: number;
  weaponAmmoInClip: number;
  weaponClipSize: number;
  weaponReserveAmmo: number;
  isReloading: boolean;
  zoomLevel: number;
  buildCount: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  isSprinting: boolean;
  nearby: NearbyInteraction | null;
  dialogue: DialogueState | null;
  activeMission: ActiveMissionState | null;
  gpsTarget: { x: number; z: number; label: string } | null;
  blips: MinimapBlip[];
  buildings: Array<{ x: number; z: number; w: number; d: number; kind: 'building' | 'house' | 'special'; label?: string }>;
  activeCheats: ActiveCheatsState;
}

export interface InputState {
  moveX: number;
  moveY: number;
  camStickX: number;
  camStickY: number;
  steerButton: number; // -1 left, 0 none, +1 right
  sprint: boolean;
  crouch: boolean;
  prone: boolean;
  aimActive: boolean;
  flyUp: boolean;
  flyDown: boolean;
  jumpPressed: boolean;
  accelerate: boolean;
  brake: boolean;
  reverse: boolean;
  handbrake: boolean;
  nitro: boolean;
  hornPressed: boolean;
  interactPressed: boolean;
  actionPressed: boolean;
  meleePressed: boolean;
}
