import { WEAPON_CATALOG } from './catalog';
import type { GameSettings, HudButtonOffsets, SaveData, WeaponAmmoRecord } from './types';

const SAVE_STORAGE_KEY = 'dark3d_mega_save_v3';

export const DEFAULT_BUTTON_OFFSETS: HudButtonOffsets = {
  leftPadX: 0,
  leftPadY: 0,
  rightPadX: 0,
  rightPadY: 0,
  camStickX: 0,
  camStickY: 0,
  hotbarX: 0,
  hotbarY: 0,
  topToolsX: 0,
  topToolsY: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  musicVolume: 0.5,
  sfxVolume: 0.75,
  quality: 'medium',
  shadows: true,
  resolutionScale: 0.9,
  cameraSensitivity: 1.0,
  joystickSensitivity: 1.0,
  cameraSmoothness: 0.75,
  fpsCap: 60,
  lowRamMode: false,
  buttonScale: 1.0,
  hudOpacity: 0.94,
  hapticsEnabled: true,
  showDirectionPad: false,
  hudLayout: 'default',
  buttonOffsets: { ...DEFAULT_BUTTON_OFFSETS },
  weather: 'clear',
};

function createDefaultWeaponAmmo(): Record<string, WeaponAmmoRecord> {
  const rec: Record<string, WeaponAmmoRecord> = {};
  for (const w of WEAPON_CATALOG) {
    rec[w.id] = { inClip: w.clipSize, reserve: w.maxReserve };
  }
  return rec;
}

export function createDefaultSaveData(): SaveData {
  return {
    version: 4,
    money: 2800,
    lastDailyClaimDate: '',
    ownedItems: ['fist', 'pistol'],
    equippedItem: 'pistol',
    weaponAmmo: createDefaultWeaponAmmo(),
    houseStorageItems: [],
    unlockedFurniture: ['bed', 'sofa', 'storage'],
    ownedCars: [
      {
        modelId: 'obsidian_sedan',
        paintHex: 0x1e293b,
        accentHex: 0x38bdf8,
        speedLevel: 1,
      },
      {
        modelId: 'sport_bike',
        paintHex: 0xdc2626,
        accentHex: 0xfbbf24,
        speedLevel: 1,
      },
    ],
    activeGarageCarId: 'obsidian_sedan',
    customization: {
      outfitId: 'street_runner',
      jacketHex: 0x7f1d1d,
      pantsHex: 0x111827,
      visorHex: 0xdc2626,
    },
    playerPos: { x: 0, y: 0.11, z: 16, yaw: Math.PI },
    completedMissions: 0,
    settings: {
      ...DEFAULT_SETTINGS,
      buttonOffsets: { ...DEFAULT_BUTTON_OFFSETS },
    },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const def = createDefaultSaveData();
    const owned = Array.isArray(parsed.ownedItems) ? parsed.ownedItems : def.ownedItems;
    if (!owned.includes('fist')) owned.unshift('fist');
    return {
      ...def,
      ...parsed,
      customization: { ...def.customization, ...(parsed.customization || {}) },
      playerPos: { ...def.playerPos, ...(parsed.playerPos || {}) },
      weaponAmmo: { ...def.weaponAmmo, ...(parsed.weaponAmmo || {}) },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
        buttonOffsets: {
          ...DEFAULT_BUTTON_OFFSETS,
          ...(parsed.settings?.buttonOffsets || {}),
        },
      },
      ownedCars: Array.isArray(parsed.ownedCars) && parsed.ownedCars.length > 0 ? parsed.ownedCars : def.ownedCars,
      ownedItems: owned,
      houseStorageItems: Array.isArray(parsed.houseStorageItems) ? parsed.houseStorageItems : [],
    };
  } catch {
    return createDefaultSaveData();
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSaveData();
  writeSaveData(fresh);
  return fresh;
}
