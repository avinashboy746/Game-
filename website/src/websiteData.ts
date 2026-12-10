export interface WebsiteCheatSpec {
  id: string;
  code: string;
  alias: string;
  title: string;
  category: 'Vehicles' | 'Weapons' | 'Player' | 'World';
  effect: string;
}

export const WEBSITE_CHEAT_CODES: WebsiteCheatSpec[] = [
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

export function downloadPlayableMobileHtml() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>DARK 3D Mobile Edition</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;user-select:none}
    body{overflow:hidden;background:#60a5fa;font-family:system-ui,sans-serif;touch-action:none}
    #hud{position:fixed;inset:0;pointer-events:none;z-index:10;color:#fff}
    .bar{position:absolute;top:12px;left:12px;background:rgba(0,0,0,.78);padding:8px 12px;border-radius:10px;font-size:13px;font-weight:800}
    .joy{position:absolute;bottom:22px;left:22px;width:112px;height:112px;border-radius:50%;background:rgba(20,24,32,.6);border:2px solid rgba(255,255,255,.35);pointer-events:auto;display:flex;align-items:center;justify-content:center}
    .knob{width:46px;height:46px;border-radius:50%;background:#e11d48}
    .acts{position:absolute;bottom:24px;right:20px;display:flex;gap:10px;pointer-events:auto}
    .btn{width:62px;height:62px;border-radius:50%;border:2px solid rgba(255,255,255,.45);background:#18181b;color:#fff;font-weight:900;font-size:11px;cursor:pointer}
  </style>
  <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script>
</head>
<body>
  <div id="hud">
    <div class="bar">DARK 3D · 2GB RAM Mobile · Drag Screen Look</div>
    <div class="joy" id="joy"><div class="knob" id="knob"></div></div>
    <div class="acts">
      <button class="btn" id="btnRide">BIKE</button>
      <button class="btn" id="btnJump" style="background:#dc2626">JUMP</button>
    </div>
  </div>
  <script type="module">
    import * as THREE from 'three';
    const r = new THREE.WebGLRenderer({antialias:false,powerPreference:'default'});
    r.setPixelRatio(1); r.setSize(innerWidth,innerHeight); document.body.appendChild(r.domElement);
    const s = new THREE.Scene(); s.background = new THREE.Color(0x60a5fa); s.fog = new THREE.FogExp2(0xbfdbfe,0.004);
    const c = new THREE.PerspectiveCamera(60,innerWidth/innerHeight,0.2,350);
    s.add(new THREE.HemisphereLight(0x93c5fd,0x3b4d2b,1.1));
    const sun = new THREE.DirectionalLight(0xfffcf5,2.1); sun.position.set(60,90,-50); s.add(sun);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:0x3f4752})); g.rotation.x=-Math.PI/2; s.add(g);
    for(let x=-96;x<=96;x+=48){for(let z=-96;z<=96;z+=48){if(x===0&&z===0)continue;const h=8+((Math.abs(x+z))%18);const b=new THREE.Mesh(new THREE.BoxGeometry(20,h,20),new THREE.MeshStandardMaterial({color:0x334155}));b.position.set(x,h/2,z);s.add(b);}}
    const player = new THREE.Mesh(new THREE.CapsuleGeometry(0.35,1.0,4,8),new THREE.MeshStandardMaterial({color:0xb91c1c})); player.position.set(0,0.9,10); s.add(player);
    let mx=0,my=0,yaw=0,vy=0,riding=false;
    const joy=document.getElementById('joy'),knob=document.getElementById('knob');
    joy.onpointermove=(e)=>{if(e.buttons===0)return;const rc=joy.getBoundingClientRect(),dx=e.clientX-(rc.left+56),dy=e.clientY-(rc.top+56),d=Math.min(40,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);knob.style.transform=\`translate(\${Math.cos(a)*d}px,\${Math.sin(a)*d}px)\`;mx=Math.cos(a)*(d/40);my=-Math.sin(a)*(d/40);};
    joy.onpointerup=()=>{mx=0;my=0;knob.style.transform='';};
    let lx=0; window.onpointerdown=(e)=>{lx=e.clientX}; window.onpointermove=(e)=>{if(e.buttons===1&&e.target===r.domElement){yaw-=(e.clientX-lx)*0.006;lx=e.clientX;}};
    document.getElementById('btnJump').onclick=()=>{if(player.position.y<=0.95)vy=8;};
    document.getElementById('btnRide').onclick=()=>{riding=!riding;player.scale.set(riding?1.2:1,riding?0.7:1,riding?2.2:1);};
    const clk=new THREE.Clock();
    function loop(){requestAnimationFrame(loop);const dt=Math.min(clk.getDelta(),0.05);const spd=riding?18:7;const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);player.position.x+=(fx*my+rx*mx)*spd*dt;player.position.z+=(fz*my+rz*mx)*spd*dt;vy-=20*dt;player.position.y+=vy*dt;if(player.position.y<0.9){player.position.y=0.9;vy=0;}c.position.set(player.position.x+Math.sin(yaw)*7,player.position.y+3.2,player.position.z+Math.cos(yaw)*7);c.lookAt(player.position);r.render(s,c);}
    loop();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DARK-3D-Mobile-Game.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
