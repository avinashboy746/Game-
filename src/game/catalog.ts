export interface WeaponItemSpec {
  id: string;
  name: string;
  category: 'sidearm' | 'rifle' | 'heavy' | 'gadget';
  price: number;
  damage: number;
  range: number;
  cooldown: number;
  colorHex: number;
  description: string;
}

export interface CarModelSpec {
  id: string;
  name: string;
  variant: 'sedan' | 'coupe' | 'suv' | 'hyper';
  price: number;
  maxSpeed: number;
  accel: number;
  defaultPaint: number;
  description: string;
}

export interface OutfitSpec {
  id: string;
  name: string;
  price: number;
  jacketHex: number;
  pantsHex: number;
  visorHex: number;
}

export interface MissionTemplate {
  id: string;
  title: string;
  description: string;
  reward: number;
  kind: 'delivery' | 'taxi' | 'cores' | 'chase';
  targetX: number;
  targetZ: number;
  goal: number;
  timeLimit: number | null;
}

export interface CityLandmark {
  id: string;
  name: string;
  kind: 'house' | 'gun_shop' | 'dealership' | 'police' | 'hospital' | 'diner' | 'park';
  x: number;
  z: number;
  color: string;
}

export const WEAPON_CATALOG: WeaponItemSpec[] = [
  {
    id: 'pulse_pistol',
    name: 'Pulse Stunner',
    category: 'sidearm',
    price: 450,
    damage: 28,
    range: 26,
    cooldown: 0.35,
    colorHex: 0x38bdf8,
    description: 'Compact arc-pulse sidearm with rapid recharge.',
  },
  {
    id: 'arc_blaster',
    name: 'Arc Blaster X2',
    category: 'sidearm',
    price: 950,
    damage: 42,
    range: 32,
    cooldown: 0.28,
    colorHex: 0x22d3ee,
    description: 'Twin-capacitor kinetic energy launcher.',
  },
  {
    id: 'ion_carbine',
    name: 'Ion Carbine',
    category: 'rifle',
    price: 1850,
    damage: 55,
    range: 46,
    cooldown: 0.18,
    colorHex: 0xf59e0b,
    description: 'Long-range tactical energy carbine.',
  },
  {
    id: 'plasma_repeater',
    name: 'Plasma Repeater',
    category: 'heavy',
    price: 3200,
    damage: 78,
    range: 52,
    cooldown: 0.14,
    colorHex: 0xdc2626,
    description: 'High-output plasma emitter for elite defense.',
  },
];

export const CAR_CATALOG: CarModelSpec[] = [
  {
    id: 'obsidian_sedan',
    name: 'Obsidian Sedan',
    variant: 'sedan',
    price: 1800,
    maxSpeed: 28,
    accel: 15,
    defaultPaint: 0x1e293b,
    description: 'Balanced 4-door city cruiser with smooth handling.',
  },
  {
    id: 'spectre_coupe',
    name: 'Spectre GT Coupe',
    variant: 'coupe',
    price: 3400,
    maxSpeed: 35,
    accel: 19,
    defaultPaint: 0x991b1b,
    description: 'Agile street sports coupe with rear aero wing.',
  },
  {
    id: 'titan_suv',
    name: 'Titan 4x4 SUV',
    variant: 'suv',
    price: 2900,
    maxSpeed: 25,
    accel: 14,
    defaultPaint: 0x064e3b,
    description: 'Heavy-duty urban utility rig built for durability.',
  },
  {
    id: 'phantom_hyper',
    name: 'Phantom V12 Hyper',
    variant: 'hyper',
    price: 6800,
    maxSpeed: 43,
    accel: 24,
    defaultPaint: 0xb91c1c,
    description: 'Top-tier twin-turbine supercar for high-speed runs.',
  },
];

export const PAINT_SWATCHES: Array<{ name: string; hex: number; css: string }> = [
  { name: 'Midnight Slate', hex: 0x0f172a, css: '#0f172a' },
  { name: 'Crimson Red', hex: 0xb91c1c, css: '#b91c1c' },
  { name: 'Cobalt Blue', hex: 0x1e3a8a, css: '#1e3a8a' },
  { name: 'Emerald', hex: 0x065f46, css: '#065f46' },
  { name: 'Cyber Cyan', hex: 0x0891b2, css: '#0891b2' },
  { name: 'Solar Gold', hex: 0xb45309, css: '#b45309' },
  { name: 'Titanium Silver', hex: 0x64748b, css: '#64748b' },
  { name: 'Violet Noir', hex: 0x581c87, css: '#581c87' },
];

export const OUTFIT_CATALOG: OutfitSpec[] = [
  { id: 'street_runner', name: 'Mumbai Street Jacket', price: 0, jacketHex: 0x7f1d1d, pantsHex: 0x111827, visorHex: 0xdc2626 },
  { id: 'kurta_vest', name: 'Obsidian Kurta Vest', price: 350, jacketHex: 0x1e293b, pantsHex: 0xe2e8f0, visorHex: 0xf59e0b },
  { id: 'midnight_denim', name: 'Midnight Denim Fit', price: 600, jacketHex: 0x1e3a8a, pantsHex: 0x0f172a, visorHex: 0x38bdf8 },
  { id: 'royal_sherwani', name: 'Royal Crimson Jacket', price: 1100, jacketHex: 0x991b1b, pantsHex: 0x1c1917, visorHex: 0xfbbf24 },
  { id: 'cyber_tracksuit', name: 'Cyber Tracksuit', price: 850, jacketHex: 0x064e3b, pantsHex: 0x0f172a, visorHex: 0x34d399 },
];

export const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    id: 'courier_north',
    title: 'Neon Courier Run',
    description: 'Deliver the encrypted drive to Northgate Suburbs plaza.',
    reward: 650,
    kind: 'delivery',
    targetX: 0,
    targetZ: -96,
    goal: 1,
    timeLimit: 75,
  },
  {
    id: 'vip_express',
    title: 'VIP Express Drive',
    description: 'Reach Eastwood Diner before the timer expires.',
    reward: 900,
    kind: 'taxi',
    targetX: 48,
    targetZ: 48,
    goal: 1,
    timeLimit: 60,
  },
  {
    id: 'energy_harvest',
    title: 'Grid Core Recovery',
    description: 'Collect 3 glowing Emerald Energy Cores in the city.',
    reward: 750,
    kind: 'cores',
    targetX: -96,
    targetZ: 0,
    goal: 3,
    timeLimit: null,
  },
  {
    id: 'police_evade',
    title: 'Heat Evasion Challenge',
    description: 'Lose a Police Pursuit & reach your Personal House safe zone.',
    reward: 1350,
    kind: 'chase',
    targetX: -96,
    targetZ: 96,
    goal: 1,
    timeLimit: null,
  },
];

export const CITY_LANDMARKS: CityLandmark[] = [
  { id: 'park', name: 'Central Neon Plaza', kind: 'park', x: 0, z: 0, color: '#34d399' },
  { id: 'gun_shop', name: 'Tactical Armory (Gun Shop)', kind: 'gun_shop', x: -48, z: 0, color: '#f59e0b' },
  { id: 'dealership', name: 'Apex Motors Dealership', kind: 'dealership', x: 48, z: 0, color: '#38bdf8' },
  { id: 'police', name: 'Precinct 09 Police Station', kind: 'police', x: 0, z: -48, color: '#60a5fa' },
  { id: 'hospital', name: 'Obsidian Med Center', kind: 'hospital', x: -48, z: -48, color: '#f43f5e' },
  { id: 'diner', name: 'Neon Bites Restaurant', kind: 'diner', x: 48, z: 48, color: '#fb923c' },
  { id: 'house', name: 'Personal House & Garage', kind: 'house', x: -96, z: 96, color: '#a78bfa' },
];
