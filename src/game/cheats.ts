export interface CheatCodeSpec {
  id: string;
  code: string;
  alias: string;
  title: string;
  category: 'Vehicles' | 'Weapons' | 'Player' | 'World';
  effect: string;
}

export const CHEAT_CODES: CheatCodeSpec[] = [
  { id: 'spawn_sport_bike', code: '1001', alias: 'BIKE1', title: 'Street Sport Bike R1', category: 'Vehicles', effect: 'Spawns a fast Street Sport Bike right ahead of you.' },
  { id: 'spawn_super_bike', code: '1002', alias: 'V4BIKE', title: 'Ninja Superbike V4', category: 'Vehicles', effect: 'Spawns the top-speed Superbike V4 on the street.' },
  { id: 'spawn_dirt_bike', code: '1003', alias: 'DIRTBK', title: 'Cross Dirt Bike', category: 'Vehicles', effect: 'Spawns an agile off-road Cross Dirt Bike.' },
  { id: 'spawn_hyper', code: '1004', alias: 'HYPERX', title: 'Phantom V12 Hypercar', category: 'Vehicles', effect: 'Spawns a custom Phantom Hypercar immediately.' },
  { id: 'spawn_coupe', code: '1005', alias: 'SPECTRE', title: 'Spectre GT Coupe', category: 'Vehicles', effect: 'Spawns a tuned Spectre GT street sports car.' },
  { id: 'spawn_suv', code: '1006', alias: 'TITAN4X', title: 'Titan 4x4 SUV', category: 'Vehicles', effect: 'Spawns a heavy-duty Titan 4x4 SUV.' },
  { id: 'spawn_sedan', code: '1007', alias: 'SEDAN', title: 'Obsidian City Sedan', category: 'Vehicles', effect: 'Spawns an Obsidian Sedan beside your location.' },

  { id: 'full_health', code: '2001', alias: 'HEAL100', title: 'Full Health Restore', category: 'Player', effect: 'Instantly restores your Health bar to 100%.' },
  { id: 'full_armor', code: '2002', alias: 'ARMOR', title: 'Max Blue Armor', category: 'Player', effect: 'Fills tactical Blue Armor shield to 100%.' },
  { id: 'max_vitals', code: '2003', alias: 'VITALS', title: 'Health + Armor + Stamina', category: 'Player', effect: 'Refills Health, Armor, and Stamina to 100%.' },
  { id: 'add_cash', code: '2004', alias: 'CASH25K', title: '+$25,000 Virtual Cash', category: 'Player', effect: 'Credits +$25,000 virtual currency to your wallet.' },
  { id: 'infinite_nitro', code: '2005', alias: 'NITROX', title: 'Infinite Vehicle Nitro', category: 'Player', effect: 'Toggles unlimited Nitro boost in cars & bikes.' },

  { id: 'unlock_all_weapons', code: '3001', alias: 'ARSENAL', title: 'Unlock All 6 Weapons', category: 'Weapons', effect: 'Unlocks Pistol, Shotgun, AK-47, Sniper & RPG.' },
  { id: 'max_ammo', code: '3002', alias: 'AMMO99', title: 'Max Ammo & Reload', category: 'Weapons', effect: 'Refills clip and reserve ammo for every gun.' },
  { id: 'infinite_ammo', code: '3003', alias: 'INFAMMO', title: 'Infinite Ammo Mode', category: 'Weapons', effect: 'Toggles infinite no-reload ammo.' },
  { id: 'equip_rpg', code: '3004', alias: 'RPGBOOM', title: 'Heavy RPG-7 Launcher', category: 'Weapons', effect: 'Unlocks and equips the explosive RPG-7.' },
  { id: 'equip_sniper', code: '3005', alias: 'SNIPER', title: 'Longshot Sniper Rifle', category: 'Weapons', effect: 'Unlocks and equips the Longshot Sniper.' },

  { id: 'super_jump', code: '4001', alias: 'SJUMP', title: 'Super Jump', category: 'Player', effect: 'Toggles 2.2x rooftop-clearing jump power.' },
  { id: 'super_speed', code: '4002', alias: 'FLASH', title: 'Super Sprint Speed', category: 'Player', effect: 'Toggles 1.9x fast character run speed.' },
  { id: 'fly_mode', code: '4003', alias: 'SKYFLY', title: 'Sky Wing Flight', category: 'Player', effect: 'Toggles free 3D aerial flight above the city.' },
  { id: 'moon_gravity', code: '4004', alias: 'MOON', title: 'Moon Gravity', category: 'World', effect: 'Toggles low-gravity float jumps & stunts.' },

  { id: 'repair_vehicle', code: '5001', alias: 'FIXCAR', title: 'Repair & Refuel Ride', category: 'World', effect: 'Restores 100% fuel, nitro & engine health.' },
  { id: 'supply_drop', code: '5002', alias: 'CRATE', title: 'Airdrop Supply Crate', category: 'World', effect: 'Drops a lootable cash, armor & ammo crate ahead.' },
  { id: 'tp_downtown', code: '5003', alias: 'PLAZA', title: 'Teleport Central Plaza', category: 'World', effect: 'Instant fast-travel to Central Sunlight Plaza.' },
];
