import type { GameSettings, HudButtonOffsets, SaveData } from './types';

const SAVE_STORAGE_KEY = 'dark3d_mega_save_v2';

export const DEFAULT_BUTTON_OFFSETS: HudButtonOffsets = {
  leftPadX: 0,
  leftPadY: 0,
  rightPadX: 0,
  rightPadY: 0,
  camStickX: 0,
  camStickY: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  musicVolume: 0.55,
  sfxVolume: 0.75,
  quality: 'high',
  shadows: true,
  resolutionScale: 1.0,
  cameraSensitivity: 1.0,
  buttonScale: 1.0,
  hudOpacity: 0.92,
  hapticsEnabled: true,
  hudLayout: 'default',
  buttonOffsets: { ...DEFAULT_BUTTON_OFFSETS },
  weather: 'clear',
  dayCycleSpeed: 1.0,
};

export function createDefaultSaveData(): SaveData {
  return {
    version: 3,
    money: 2200,
    lastDailyClaimDate: '',
    ownedItems: ['pulse_pistol'],
    equippedItem: 'pulse_pistol',
    houseStorageItems: [],
    unlockedFurniture: ['bed', 'sofa', 'storage'],
    ownedCars: [
      {
        modelId: 'obsidian_sedan',
        paintHex: 0x1e293b,
        accentHex: 0x38bdf8,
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
    timeOfDay: 17.5, // Golden dusk start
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
    return {
      ...def,
      ...parsed,
      customization: { ...def.customization, ...(parsed.customization || {}) },
      playerPos: { ...def.playerPos, ...(parsed.playerPos || {}) },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
        buttonOffsets: {
          ...DEFAULT_BUTTON_OFFSETS,
          ...(parsed.settings?.buttonOffsets || {}),
        },
      },
      ownedCars: Array.isArray(parsed.ownedCars) && parsed.ownedCars.length > 0 ? parsed.ownedCars : def.ownedCars,
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : def.ownedItems,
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
