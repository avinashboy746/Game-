import fs from 'node:fs';
import path from 'node:path';

const PUBLIC_ASSETS = path.resolve(process.cwd(), 'public', 'assets');
const MANIFEST_PATH = path.join(PUBLIC_ASSETS, 'manifest.json');
const MODEL_EXTS = new Set(['.glb', '.gltf', '.fbx', '.obj']);
const TEX_EXTS = new Set(['.png', '.jpg', '.jpeg', '.ktx2']);

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

const existing = fs.existsSync(MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
  : { version: 2, models: {}, extraBuildings: [], extraEnvironment: [], animations: [], textures: [] };

const allFiles = walk(PUBLIC_ASSETS).map((f) => '/' + path.relative(path.resolve(process.cwd(), 'public'), f).replaceAll(path.sep, '/'));

const findMatch = (folderPrefix, keywords) => {
  const candidates = allFiles.filter(
    (f) => f.startsWith(folderPrefix) && MODEL_EXTS.has(path.extname(f).toLowerCase()),
  );
  for (const kw of keywords) {
    const hit = candidates.find((c) => path.basename(c).toLowerCase().includes(kw));
    if (hit) return hit;
  }
  return candidates[0] || null;
};

const slotRules = {
  player: ['/assets/models/characters/', ['player', 'protagonist', 'indian', 'hero', 'male']],
  npc: ['/assets/models/npcs/', ['citizen', 'npc', 'pedestrian']],
  sedan: ['/assets/models/cars/', ['sedan', 'car']],
  coupe: ['/assets/models/cars/', ['coupe', 'sport_car']],
  suv: ['/assets/models/cars/', ['suv', '4x4', 'jeep']],
  hyper: ['/assets/models/cars/', ['hyper', 'supercar']],
  sport_bike: ['/assets/models/cars/', ['sport_bike', 'ninja', 'motorcycle']],
  super_bike: ['/assets/models/cars/', ['super_bike', 'ducati', 'hayabusa']],
  dirt_bike: ['/assets/models/cars/', ['dirt_bike', 'cross', 'scrambler']],
  tree: ['/assets/models/trees/', ['tree', 'palm']],
  weapon_sidearm: ['/assets/models/weapons/', ['pistol', 'sidearm', 'blaster']],
  weapon_rifle: ['/assets/models/weapons/', ['rifle', 'carbine', 'ak47']],
};

delete existing.models?.police_npc;
delete existing.models?.police_car;

for (const [slot, [prefix, keywords]] of Object.entries(slotRules)) {
  const matched = findMatch(prefix, keywords);
  if (matched) {
    existing.models[slot] = {
      ...(existing.models[slot] || {}),
      path: matched,
      format: path.extname(matched).slice(1).toLowerCase(),
      scale: existing.models[slot]?.scale ?? 1.0,
      required: false,
    };
  }
}

existing.extraBuildings = allFiles.filter(
  (f) => f.startsWith('/assets/models/buildings/') && MODEL_EXTS.has(path.extname(f).toLowerCase()),
);
existing.extraEnvironment = allFiles.filter(
  (f) => f.startsWith('/assets/models/environment/') && MODEL_EXTS.has(path.extname(f).toLowerCase()),
);
existing.animations = allFiles.filter(
  (f) => f.startsWith('/assets/animations/') && MODEL_EXTS.has(path.extname(f).toLowerCase()),
);
existing.textures = allFiles.filter(
  (f) => f.startsWith('/assets/textures/') && TEX_EXTS.has(path.extname(f).toLowerCase()),
);
existing.generatedAt = new Date().toISOString();

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(existing, null, 2));
console.log(`DARK 3D Asset Manifest updated: ${Object.keys(existing.models).length} model slots, ${existing.extraBuildings.length} buildings, ${existing.textures.length} textures.`);
