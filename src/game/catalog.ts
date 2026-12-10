import type { VehicleVariant, WeaponId } from './types';

export interface WeaponItemSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: 'melee' | 'sidearm' | 'shotgun' | 'rifle' | 'sniper' | 'heavy';
  price: number;
  damage: number;
  range: number;
  cooldown: number;
  clipSize: number;
  maxReserve: number;
  reloadSec: number;
  pellets: number;
  spread: number;
  splashRadius: number;
  boltSpeed: number;
  colorHex: number;
  description: string;
}

export interface CarModelSpec {
  id: string;
  name: string;
  variant: VehicleVariant;
  isBike: boolean;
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
  kind: 'delivery' | 'taxi' | 'cores' | 'stunt';
  targetX: number;
  targetZ: number;
  goal: number;
  timeLimit: number | null;
}

export interface CityLandmark {
  id: string;
  name: string;
  kind: 'house' | 'gun_shop' | 'dealership' | 'job_hub' | 'hospital' | 'diner' | 'park';
  x: number;
  z: number;
  color: string;
}

export interface PhoneContactSpec {
  id: string;
  name: string;
  role: string;
  number: string;
  accent: string;
  lines: string[];
  actionLabel?: string;
  actionType?: 'summon_car' | 'summon_bike' | 'heal_drop' | 'open_missions';
}

export const WEAPON_CATALOG: WeaponItemSpec[] = [
  {
    id: 'fist',
    name: 'Combat Fist',
    shortName: 'FIST',
    category: 'melee',
    price: 0,
    damage: 24,
    range: 2.8,
    cooldown: 0.36,
    clipSize: 0,
    maxReserve: 0,
    reloadSec: 0,
    pellets: 0,
    spread: 0,
    splashRadius: 0,
    boltSpeed: 0,
    colorHex: 0xf8fafc,
    description: 'Fast unarmed close-combat strike. Always available.',
  },
  {
    id: 'pistol',
    name: 'Pulse Pistol',
    shortName: 'PISTOL',
    category: 'sidearm',
    price: 450,
    damage: 30,
    range: 34,
    cooldown: 0.28,
    clipSize: 12,
    maxReserve: 72,
    reloadSec: 1.0,
    pellets: 1,
    spread: 0.015,
    splashRadius: 0,
    boltSpeed: 42,
    colorHex: 0x38bdf8,
    description: 'Accurate tactical 9mm sidearm with crisp handling.',
  },
  {
    id: 'shotgun',
    name: 'Combat Shotgun',
    shortName: 'SHOTGUN',
    category: 'shotgun',
    price: 1100,
    damage: 22,
    range: 22,
    cooldown: 0.65,
    clipSize: 6,
    maxReserve: 36,
    reloadSec: 1.4,
    pellets: 5,
    spread: 0.14,
    splashRadius: 0,
    boltSpeed: 38,
    colorHex: 0xfb923c,
    description: 'Pump-action 12-gauge firing 5 spread pellets per blast.',
  },
  {
    id: 'ak47',
    name: 'AK-47 Tactical',
    shortName: 'AK-47',
    category: 'rifle',
    price: 1950,
    damage: 38,
    range: 52,
    cooldown: 0.14,
    clipSize: 30,
    maxReserve: 150,
    reloadSec: 1.35,
    pellets: 1,
    spread: 0.035,
    splashRadius: 0,
    boltSpeed: 52,
    colorHex: 0xf59e0b,
    description: 'High-rate automatic assault rifle for mid-range firefights.',
  },
  {
    id: 'sniper',
    name: 'Longshot Sniper',
    shortName: 'SNIPER',
    category: 'sniper',
    price: 2800,
    damage: 115,
    range: 105,
    cooldown: 0.85,
    clipSize: 5,
    maxReserve: 25,
    reloadSec: 1.65,
    pellets: 1,
    spread: 0.002,
    splashRadius: 0,
    boltSpeed: 88,
    colorHex: 0x34d399,
    description: 'Precision bolt-action sniper rifle with ADS zoom optics.',
  },
  {
    id: 'rpg',
    name: 'RPG-7 Launcher',
    shortName: 'RPG-7',
    category: 'heavy',
    price: 4200,
    damage: 140,
    range: 70,
    cooldown: 1.15,
    clipSize: 1,
    maxReserve: 8,
    reloadSec: 1.85,
    pellets: 1,
    spread: 0.01,
    splashRadius: 5.5,
    boltSpeed: 30,
    colorHex: 0xef4444,
    description: 'Explosive rocket launcher with area blast impact.',
  },
];

export const CAR_CATALOG: CarModelSpec[] = [
  {
    id: 'obsidian_sedan',
    name: 'Obsidian Sedan',
    variant: 'sedan',
    isBike: false,
    price: 1800,
    maxSpeed: 28,
    accel: 15,
    defaultPaint: 0x1e293b,
    description: 'Balanced 4-door city cruiser with smooth handling.',
  },
  {
    id: 'sport_bike',
    name: 'Street Sport R1 Bike',
    variant: 'sport_bike',
    isBike: true,
    price: 1250,
    maxSpeed: 38,
    accel: 24,
    defaultPaint: 0xdc2626,
    description: 'Lean-in cornering motorbike built for rapid traffic weaving.',
  },
  {
    id: 'dirt_bike',
    name: 'Cross Dirt Bike',
    variant: 'dirt_bike',
    isBike: true,
    price: 1450,
    maxSpeed: 33,
    accel: 26,
    defaultPaint: 0x16a34a,
    description: 'High-suspension off-road bike with explosive low-end torque.',
  },
  {
    id: 'super_bike',
    name: 'Ninja Superbike V4',
    variant: 'super_bike',
    isBike: true,
    price: 3600,
    maxSpeed: 46,
    accel: 29,
    defaultPaint: 0x0284c7,
    description: 'Track-spec superbike with razor aerodynamics & 165+ km/h top speed.',
  },
  {
    id: 'spectre_coupe',
    name: 'Spectre GT Coupe',
    variant: 'coupe',
    isBike: false,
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
    isBike: false,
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
    isBike: false,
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
    title: 'Sunlight Courier Run',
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
    id: 'bike_stunt_run',
    title: 'Metro Hub Speed Run',
    description: 'Race across town to Metro Transport Hub before time runs out!',
    reward: 1350,
    kind: 'stunt',
    targetX: 0,
    targetZ: -48,
    goal: 1,
    timeLimit: 52,
  },
];

export const CITY_LANDMARKS: CityLandmark[] = [
  { id: 'park', name: 'Central Sunlight Plaza', kind: 'park', x: 0, z: 0, color: '#34d399' },
  { id: 'gun_shop', name: 'Tactical Armory (Gun Shop)', kind: 'gun_shop', x: -48, z: 0, color: '#f59e0b' },
  { id: 'dealership', name: 'Apex Motors Cars & Bikes', kind: 'dealership', x: 48, z: 0, color: '#38bdf8' },
  { id: 'job_hub', name: 'Metro Transport & Job Hub', kind: 'job_hub', x: 0, z: -48, color: '#60a5fa' },
  { id: 'hospital', name: 'Sunshine Med Center', kind: 'hospital', x: -48, z: -48, color: '#f43f5e' },
  { id: 'diner', name: 'City Bites Restaurant', kind: 'diner', x: 48, z: 48, color: '#fb923c' },
  { id: 'house', name: 'Personal House & Garage', kind: 'house', x: -96, z: 96, color: '#a78bfa' },
];

export const PHONE_CONTACTS: PhoneContactSpec[] = [
  {
    id: 'kabir',
    name: 'Kabir (Street Guide)',
    role: 'Best Friend · City Intel',
    number: '+91 98201 44010',
    accent: '#38bdf8',
    lines: [
      'Bro, check the houses in the outer blocks — you can walk straight through their doors and loot cash & armor!',
      'Try dialing Cheat Code 1002 in the Phone Dialer to drop a Ninja Superbike V4 right beside you!',
    ],
    actionLabel: 'Open Missions',
    actionType: 'open_missions',
  },
  {
    id: 'arjun',
    name: 'Mechanic Arjun',
    role: 'Apex Motors Delivery',
    number: '+91 98201 77231',
    accent: '#f59e0b',
    lines: [
      'Your personal ride is fueled and ready! Tell me where you are and I will drop your car right at the curb.',
      'Need two wheels instead? Tap Summon Bike anytime on your smartphone.',
    ],
    actionLabel: 'Deliver Personal Car',
    actionType: 'summon_car',
  },
  {
    id: 'bike_club',
    name: 'Rohan (Biker Club)',
    role: 'Superbike Dispatch',
    number: '+91 98201 55908',
    accent: '#ef4444',
    lines: [
      'Sending a fresh Street Sport R1 right to your GPS pin. Wear your helmet and watch the corners!',
    ],
    actionLabel: 'Deliver Street Bike',
    actionType: 'summon_bike',
  },
  {
    id: 'rex',
    name: 'Armorer Rex',
    role: 'Tactical Armory Owner',
    number: '+91 98201 11890',
    accent: '#fb923c',
    lines: [
      'Shotguns, AK-47s, Snipers, and RPG-7s are stocked west of Central Plaza. Aim before firing for laser accuracy!',
    ],
  },
  {
    id: 'sera',
    name: 'Dr. Sera',
    role: 'Sunshine Med Center',
    number: '+91 98201 30099',
    accent: '#10b981',
    lines: [
      'Sending an emergency Med & Shield supply drop near your location. Stay safe out there!',
    ],
    actionLabel: 'Request Med Crate',
    actionType: 'heal_drop',
  },
];
