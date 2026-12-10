import JSZip from 'jszip';
import type { ModelKey } from '../game/assetPipeline';

const STANDALONE_INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="theme-color" content="#07090f" />
  <title>DARK 3D — Open World 3D Mobile Game</title>
  <link rel="stylesheet" href="css/style.css" />
  <script type="importmap">
    {
      "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
        "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="viewport"></div>

  <!-- Loading / Title Screen -->
  <div id="title-screen" class="overlay-screen">
    <div class="title-card">
      <div class="brand-badge">SUNLIGHT OPEN WORLD 3D</div>
      <h1 class="logo-text">DARK <span>3D</span></h1>
      <p class="subtitle">Bright Daytime City · Bikes &amp; Cars · 2GB RAM Friendly</p>

      <div id="loading-box">
        <div class="progress-track">
          <div id="progress-fill"></div>
        </div>
        <div id="loading-status">Initializing WebGL...</div>
      </div>

      <div id="start-actions" class="hidden">
        <button id="btn-play" class="btn-primary">PLAY</button>
      </div>

      <button id="btn-title-mute" class="btn-secondary">Music: ON</button>
      <p class="hint-line">Left Stick / WASD Move · Drag Screen Look · Jump · Enter Cars &amp; Bikes</p>
    </div>
  </div>

  <!-- Game HUD -->
  <div id="hud" class="hidden">
    <div class="hud-top-left">
      <div class="stat-pill">
        <span class="label">HP</span>
        <div class="bar-track"><div id="hp-bar" class="bar-fill"></div></div>
        <span id="hp-val" class="val">100</span>
      </div>
      <div id="district-label" class="district-tag">Central Sunlight Plaza</div>
      <div id="speed-tag" class="speed-tag hidden">0 KM/H</div>
    </div>

    <div class="hud-top-right">
      <canvas id="minimap" width="120" height="120"></canvas>
      <div class="top-buttons">
        <button id="btn-hud-mute" class="icon-btn" aria-label="Toggle Mute">♪</button>
        <button id="btn-pause" class="icon-btn" aria-label="Pause">❚❚</button>
      </div>
    </div>

    <div id="dialogue-box" class="dialogue-box hidden">
      <strong id="dialogue-speaker"></strong>
      <p id="dialogue-text"></p>
    </div>

    <!-- Mobile Joystick -->
    <div id="joystick-zone" class="joystick-zone">
      <div class="joystick-base">
        <div id="joystick-knob" class="joystick-knob"></div>
      </div>
    </div>

    <!-- Right Action Buttons -->
    <div id="action-pad" class="action-pad">
      <button id="btn-interact" class="action-btn interact hidden">ENTER</button>
      <div id="foot-controls" class="control-row">
        <button id="btn-run" class="action-btn">RUN</button>
        <button id="btn-jump" class="action-btn primary">JUMP</button>
      </div>
      <div id="drive-controls" class="control-row hidden">
        <button id="btn-horn" class="action-btn">HORN</button>
        <button id="btn-brake" class="action-btn danger">BRAKE</button>
        <button id="btn-gas" class="action-btn primary">GAS</button>
      </div>
    </div>
  </div>

  <!-- Pause / Settings Modal -->
  <div id="pause-modal" class="overlay-screen hidden">
    <div class="modal-card">
      <h2>PAUSED</h2>
      <div class="setting-row">
        <label>Music Mute</label>
        <button id="btn-settings-mute" class="btn-secondary">Unmuted</button>
      </div>
      <div class="setting-row">
        <label>Graphics Quality</label>
        <select id="select-quality">
          <option value="high">High</option>
          <option value="medium" selected>Medium (Android)</option>
          <option value="low">Low (2GB RAM Mode)</option>
        </select>
      </div>
      <div class="modal-actions">
        <button id="btn-resume" class="btn-primary">RESUME</button>
        <button id="btn-respawn" class="btn-secondary">RESPAWN AT PLAZA</button>
      </div>
    </div>
  </div>

  <script type="module" src="js/main.js"></script>
</body>
</html>
`;

const STANDALONE_STYLE_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-user-select: none; }
html, body {
  width: 100%; height: 100%; overflow: hidden;
  background: #07090f; color: #f1f5f9;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  touch-action: none;
}
#viewport { position: fixed; inset: 0; touch-action: none; }
.hidden { display: none !important; }

.overlay-screen {
  position: fixed; inset: 0; z-index: 30;
  display: flex; align-items: center; justify-content: center;
  background: rgba(7, 9, 15, 0.72);
  padding: 20px;
}
.title-card, .modal-card {
  width: min(420px, 92vw);
  background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 16px;
  padding: 28px 24px;
  text-align: center;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}
.brand-badge {
  display: inline-block; font-size: 11px; letter-spacing: 0.2em;
  color: #38bdf8; margin-bottom: 10px; font-weight: 700;
}
.logo-text { font-size: 46px; font-weight: 900; letter-spacing: 0.08em; }
.logo-text span { color: #38bdf8; }
.subtitle { color: #94a3b8; font-size: 13px; margin: 6px 0 22px; }

.progress-track {
  width: 100%; height: 8px; border-radius: 99px;
  background: #1e293b; overflow: hidden; margin-bottom: 10px;
}
#progress-fill {
  width: 0%; height: 100%;
  background: linear-gradient(90deg, #0ea5e9, #22d3ee);
  transition: width 0.2s ease;
}
#loading-status { font-size: 12px; color: #cbd5e1; margin-bottom: 16px; }
.hint-line { font-size: 11px; color: #64748b; margin-top: 16px; }

.btn-primary {
  width: 100%; padding: 14px 20px; border: none; border-radius: 10px;
  background: linear-gradient(135deg, #0ea5e9, #0284c7);
  color: #fff; font-weight: 800; font-size: 16px; letter-spacing: 0.1em;
  cursor: pointer; margin-bottom: 10px;
}
.btn-secondary {
  width: 100%; padding: 10px 16px; border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.8); color: #e2e8f0;
  font-weight: 600; font-size: 13px; cursor: pointer;
}

#hud { position: fixed; inset: 0; pointer-events: none; z-index: 20; }
.hud-top-left { position: absolute; top: 14px; left: 14px; display: flex; flex-direction: column; gap: 6px; }
.stat-pill {
  display: flex; align-items: center; gap: 8px;
  background: rgba(15, 23, 42, 0.85); padding: 7px 12px;
  border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.2);
}
.stat-pill .label { font-size: 11px; font-weight: 800; color: #34d399; }
.bar-track { width: 96px; height: 8px; background: #1e293b; border-radius: 4px; overflow: hidden; }
.bar-fill { width: 100%; height: 100%; background: #10b981; }
.stat-pill .val { font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
.district-tag, .speed-tag {
  background: rgba(15, 23, 42, 0.82); padding: 4px 10px;
  border-radius: 8px; font-size: 11px; color: #cbd5e1; width: fit-content;
}
.speed-tag { color: #38bdf8; font-weight: 800; }

.hud-top-right {
  position: absolute; top: 14px; right: 14px;
  display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
}
#minimap {
  border-radius: 50%; border: 2px solid rgba(56, 189, 248, 0.45);
  background: rgba(9, 13, 24, 0.88);
}
.top-buttons { display: flex; gap: 8px; pointer-events: auto; }
.icon-btn {
  width: 40px; height: 40px; border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.88); color: #f8fafc;
  font-weight: 700; cursor: pointer;
}

.joystick-zone {
  position: absolute; bottom: 26px; left: 26px;
  width: 128px; height: 128px; pointer-events: auto; touch-action: none;
}
.joystick-base {
  width: 100%; height: 100%; border-radius: 50%;
  background: rgba(15, 23, 42, 0.55);
  border: 2px solid rgba(148, 163, 184, 0.35);
  display: flex; align-items: center; justify-content: center;
}
.joystick-knob {
  width: 52px; height: 52px; border-radius: 50%;
  background: rgba(56, 189, 248, 0.85);
  border: 2px solid #e0f2fe;
}

.action-pad {
  position: absolute; bottom: 26px; right: 22px;
  display: flex; flex-direction: column; align-items: flex-end; gap: 10px;
  pointer-events: auto;
}
.control-row { display: flex; gap: 10px; }
.action-btn {
  min-width: 66px; height: 66px; border-radius: 16px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.85); color: #f8fafc;
  font-weight: 800; font-size: 12px; cursor: pointer; padding: 0 14px;
}
.action-btn.primary { background: rgba(14, 165, 233, 0.9); border-color: #38bdf8; }
.action-btn.danger { background: rgba(220, 38, 38, 0.88); border-color: #f87171; }
.action-btn.interact { background: rgba(245, 158, 11, 0.92); color: #0f172a; height: 46px; }

.dialogue-box {
  position: absolute; bottom: 170px; left: 50%; transform: translateX(-50%);
  width: min(440px, 88vw); background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 12px;
  padding: 12px 16px;
}
.dialogue-box strong { color: #fbbf24; font-size: 12px; display: block; margin-bottom: 4px; }
.dialogue-box p { font-size: 13px; color: #e2e8f0; }

.setting-row {
  display: flex; justify-content: space-between; align-items: center;
  margin: 14px 0; font-size: 14px;
}
.setting-row select {
  background: #1e293b; color: #fff; border: 1px solid #475569;
  padding: 6px 10px; border-radius: 8px;
}
.modal-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 18px; }
`;

const STANDALONE_MAIN_JS = `import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const viewport = document.getElementById('viewport');
const progressFill = document.getElementById('progress-fill');
const loadingStatus = document.getElementById('loading-status');
const loadingBox = document.getElementById('loading-box');
const startActions = document.getElementById('start-actions');
const titleScreen = document.getElementById('title-screen');
const hud = document.getElementById('hud');
const pauseModal = document.getElementById('pause-modal');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x60a5fa);
scene.fog = new THREE.FogExp2(0xbfdbfe, 0.0026);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 500);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

// Sunny Daytime Lighting
scene.add(new THREE.HemisphereLight(0x93c5fd, 0x3b4d2b, 1.05));
const sun = new THREE.DirectionalLight(0xfffcf5, 2.35);
sun.position.set(80, 110, -70);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

// Ground & City Grid
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500),
  new THREE.MeshStandardMaterial({ color: 0x3f4752, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const colliders = [];
const blocks = [-96, -48, 0, 48, 96];
const blockGeo = new THREE.BoxGeometry(36, 0.14, 36);
const blockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
const bMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.4 });

for (const bx of blocks) {
  for (const bz of blocks) {
    const sw = new THREE.Mesh(blockGeo, blockMat);
    sw.position.set(bx, 0.04, bz);
    sw.receiveShadow = true;
    scene.add(sw);
    if (bx === 0 && bz === 0) continue;
    const h = (Math.abs(bx) <= 48 && Math.abs(bz) <= 48) ? 20 + ((bx * bz) & 15) : 6;
    const b = new THREE.Mesh(new THREE.BoxGeometry(20, h, 20), bMat);
    b.position.set(bx, h / 2 + 0.11, bz);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    colliders.push({ minX: bx - 10, maxX: bx + 10, minZ: bz - 10, maxZ: bz + 10 });
  }
}

// Web Audio Synth
let audioCtx = null;
let muted = false;
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    setInterval(() => {
      if (!audioCtx || muted || audioCtx.state !== 'running') return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 73.42;
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.26);
    }, 520);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

// Load real GLB models via GLTFLoader
const gltfLoader = new GLTFLoader();
const models = {};
const modelPaths = {
  player: 'assets/models/player.glb',
  sedan: 'assets/models/sedan.glb',
  coupe: 'assets/models/coupe.glb',
  suv: 'assets/models/suv.glb',
  hyper: 'assets/models/hyper.glb',
  sport_bike: 'assets/models/sport_bike.glb',
  super_bike: 'assets/models/super_bike.glb',
  dirt_bike: 'assets/models/dirt_bike.glb',
  npc: 'assets/models/npc.glb',
  tree: 'assets/models/tree.glb',
};

let playing = false;
let paused = false;
let playerGroup = new THREE.Group();
let playerMixer = null;
const playerPos = new THREE.Vector3(0, 0.11, 16);
let playerYaw = Math.PI;
let playerVelY = 0;
let onGround = true;
let camYaw = Math.PI;
let camPitch = 0.35;
const vehicles = [];
const npcs = [];
let activeCar = null;
const input = { mx: 0, my: 0, sprint: false, jump: false, gas: false, brake: false };

async function boot() {
  const keys = Object.keys(modelPaths);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    loadingStatus.textContent = 'Loading ' + modelPaths[k] + '...';
    progressFill.style.width = Math.round(((i + 1) / keys.length) * 100) + '%';
    models[k] = await gltfLoader.loadAsync(modelPaths[k]);
  }

  // Spawn Player
  playerGroup = models.player.scene;
  playerGroup.position.copy(playerPos);
  scene.add(playerGroup);
  playerMixer = new THREE.AnimationMixer(playerGroup);
  if (models.player.animations[0]) playerMixer.clipAction(models.player.animations[0]).play();

  // Spawn Cars & Bikes
  [
    { k: 'coupe', x: -18, z: 10, name: 'Spectre GT' },
    { k: 'sedan', x: 20, z: -12, name: 'Obsidian Sedan' },
    { k: 'super_bike', x: -6, z: -16, name: 'Ninja Superbike V4' },
    { k: 'sport_bike', x: 10, z: 14, name: 'Street Sport R1' },
  ].forEach((v) => {
    const g = models[v.k].scene.clone(true);
    g.position.set(v.x, 0.02, v.z);
    scene.add(g);
    vehicles.push({ group: g, x: v.x, z: v.z, yaw: 0, speed: 0, name: v.name });
  });

  // Spawn NPCs
  for (let i = 0; i < 10; i++) {
    const g = models.npc.scene.clone(true);
    const nx = ((i % 5) - 2) * 28 + 12;
    const nz = (Math.floor(i / 5) - 0.5) * 32;
    g.position.set(nx, 0.11, nz);
    scene.add(g);
    npcs.push({ group: g, x: nx, z: nz, yaw: i, name: 'Citizen ' + (i + 1) });
  }

  loadingBox.classList.add('hidden');
  startActions.classList.remove('hidden');
}

boot();

// Controls
const keysDown = new Set();
window.addEventListener('keydown', (e) => {
  keysDown.add(e.code);
  if (e.code === 'Space') input.jump = true;
  if (e.code === 'KeyE' || e.code === 'KeyF') toggleInteract();
});
window.addEventListener('keyup', (e) => keysDown.delete(e.code));

function toggleInteract() {
  if (activeCar) {
    activeCar = null;
    playerGroup.visible = true;
    document.getElementById('foot-controls').classList.remove('hidden');
    document.getElementById('drive-controls').classList.add('hidden');
    return;
  }
  for (const v of vehicles) {
    if (Math.hypot(v.x - playerPos.x, v.z - playerPos.z) < 4.0) {
      activeCar = v;
      playerGroup.visible = false;
      document.getElementById('foot-controls').classList.add('hidden');
      document.getElementById('drive-controls').classList.remove('hidden');
      return;
    }
  }
}

document.getElementById('btn-play').onclick = () => {
  initAudio();
  playing = true;
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
};
document.getElementById('btn-pause').onclick = () => {
  paused = true;
  pauseModal.classList.remove('hidden');
};
document.getElementById('btn-resume').onclick = () => {
  paused = false;
  pauseModal.classList.add('hidden');
};
document.getElementById('btn-respawn').onclick = () => {
  activeCar = null;
  playerGroup.visible = true;
  playerPos.set(0, 0.11, 16);
  paused = false;
  pauseModal.classList.add('hidden');
};
document.getElementById('btn-jump').onclick = () => (input.jump = true);
document.getElementById('btn-interact').onclick = toggleInteract;
document.getElementById('btn-run').onclick = () => (input.sprint = !input.sprint);

const toggleMute = () => {
  muted = !muted;
  document.getElementById('btn-title-mute').textContent = muted ? 'Music: OFF' : 'Music: ON';
};
document.getElementById('btn-title-mute').onclick = toggleMute;
document.getElementById('btn-hud-mute').onclick = toggleMute;
document.getElementById('btn-settings-mute').onclick = toggleMute;

// Drag camera rotation
let dragId = null;
let lastX = 0, lastY = 0;
viewport.addEventListener('pointerdown', (e) => { dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY; });
viewport.addEventListener('pointermove', (e) => {
  if (dragId !== e.pointerId) return;
  camYaw -= (e.clientX - lastX) * 0.005;
  camPitch = Math.max(0.1, Math.min(1.0, camPitch + (e.clientY - lastY) * 0.005));
  lastX = e.clientX; lastY = e.clientY;
});
viewport.addEventListener('pointerup', () => (dragId = null));

const clock = new THREE.Clock();
const mmCtx = document.getElementById('minimap').getContext('2d');

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (!playing) {
    const t = performance.now() * 0.00025;
    camera.position.set(Math.cos(t) * 32, 14, Math.sin(t) * 32);
    camera.lookAt(0, 3, 0);
  } else if (!paused) {
    let mx = input.mx, my = input.my;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) mx -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) mx += 1;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) my += 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) my -= 1;

    if (activeCar) {
      const accel = (my > 0 || input.gas) ? 14 : (my < 0 || input.brake) ? -16 : 0;
      activeCar.speed = Math.max(-10, Math.min(26, activeCar.speed + accel * dt));
      if (accel === 0) activeCar.speed *= Math.exp(-1.5 * dt);
      activeCar.yaw -= mx * 1.8 * dt * Math.sign(activeCar.speed || 1);
      activeCar.x += Math.sin(activeCar.yaw) * activeCar.speed * dt;
      activeCar.z += Math.cos(activeCar.yaw) * activeCar.speed * dt;
      activeCar.group.position.set(activeCar.x, 0.02, activeCar.z);
      activeCar.group.rotation.y = activeCar.yaw;
      playerPos.set(activeCar.x, 0.5, activeCar.z);
    } else {
      const spd = (input.sprint || keysDown.has('ShiftLeft')) ? 11 : 6;
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      const dx = fx * my + rx * mx;
      const dz = fz * my + rz * mx;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        playerPos.x += (dx / len) * spd * dt;
        playerPos.z += (dz / len) * spd * dt;
        playerYaw = Math.atan2(dx, dz);
      }
      if (input.jump && onGround) { playerVelY = 8; onGround = false; }
      input.jump = false;
      playerVelY -= 20 * dt;
      playerPos.y += playerVelY * dt;
      if (playerPos.y <= 0.11) { playerPos.y = 0.11; playerVelY = 0; onGround = true; }
      playerGroup.position.copy(playerPos);
      playerGroup.rotation.y = playerYaw;
      playerMixer?.update(dt);
    }

    const nearCar = vehicles.find((v) => Math.hypot(v.x - playerPos.x, v.z - playerPos.z) < 4);
    const btnInt = document.getElementById('btn-interact');
    if (activeCar || nearCar) {
      btnInt.classList.remove('hidden');
      btnInt.textContent = activeCar ? 'EXIT' : 'ENTER';
    } else {
      btnInt.classList.add('hidden');
    }

    const dist = activeCar ? 7.5 : 6;
    camera.position.set(
      playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * dist,
      playerPos.y + 1.5 + Math.sin(camPitch) * dist,
      playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * dist
    );
    camera.lookAt(playerPos.x, playerPos.y + 1.4, playerPos.z);

    mmCtx.clearRect(0, 0, 120, 120);
    mmCtx.fillStyle = '#7cb342';
    mmCtx.fillRect(0, 0, 120, 120);
    mmCtx.fillStyle = '#ffffff';
    mmCtx.beginPath();
    mmCtx.arc(60, 60, 4, 0, Math.PI * 2);
    mmCtx.fill();
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
`;

const STANDALONE_README = `# DARK 3D (v3.0.0) — Open World 3D Mobile Game

A playable Android-friendly 3D open-world game built with HTML5, CSS3, JavaScript, Three.js, and binary GLTF/GLB assets (optimized for 2GB RAM Android devices).

## Project Structure
- \`index.html\` — Game shell, loading screen, mobile HUD, and pause/settings menu
- \`css/style.css\` — Responsive mobile-first styles
- \`js/main.js\` — Three.js WebGL engine, GLTFLoader asset pipeline, bikes & cars, AI NPCs, and Web Audio synthesizer
- \`assets/models/*.glb\` — Exported 3D GLB models (\`player.glb\`, \`sedan.glb\`, \`coupe.glb\`, \`suv.glb\`, \`hyper.glb\`, \`sport_bike.glb\`, \`super_bike.glb\`, \`dirt_bike.glb\`, \`npc.glb\`, \`tree.glb\`)

## How to Run
Serve the folder with any static HTTP server (required for ES modules & GLB fetching):
\`\`\`bash
npx serve .
# or
python3 -m http.server 3000
\`\`\`
Then open \`http://localhost:3000\` on desktop or Android Chrome.
`;

export async function downloadDark3DProjectZip(
  glbBuffers: Record<ModelKey, ArrayBuffer> | null,
): Promise<void> {
  const zip = new JSZip();
  zip.file('index.html', STANDALONE_INDEX_HTML);
  zip.file('css/style.css', STANDALONE_STYLE_CSS);
  zip.file('js/main.js', STANDALONE_MAIN_JS);
  zip.file('README.md', STANDALONE_README);

  if (glbBuffers) {
    const modelsFolder = zip.folder('assets/models');
    if (modelsFolder) {
      (Object.keys(glbBuffers) as ModelKey[]).forEach((key) => {
        modelsFolder.file(`${key}.glb`, glbBuffers[key]);
      });
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DARK-3D-v3.0.0-Project.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
