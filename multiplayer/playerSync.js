import * as THREE from 'three';

function createNameplateSprite(name, isHost = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rounded dark translucent label pill
    const x = 16;
    const y = 14;
    const w = 288;
    const h = 44;
    const r = 12;

    ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isHost ? '#f59e0b' : '#ef4444';
    ctx.stroke();

    ctx.font = 'bold 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    const display = isHost ? `★ ${name}` : name;
    ctx.fillText(display.slice(0, 20), canvas.width / 2, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.48, 1);
  sprite.position.set(0, 2.32, 0);
  return { sprite, tex, mat };
}

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class PlayerSyncManager {
  constructor() {
    this.remotePlayers = new Map();
    this.scene = null;
    this.assets = null;
    this.textures = null;
    this.lastSendAt = 0;
    this.lastSentPayload = null;
  }

  attachScene(scene, assets, textures) {
    this.scene = scene;
    this.assets = assets;
    this.textures = textures;
  }

  clearSceneObjects() {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removePlayer(id);
    }
  }

  upsertSnapshotPlayers(players, selfId) {
    const incomingIds = new Set();
    for (const p of players) {
      if (p.id === selfId) continue;
      incomingIds.add(p.id);
      this.spawnOrUpdatePlayer(p);
    }
    for (const id of Array.from(this.remotePlayers.keys())) {
      if (!incomingIds.has(id)) {
        this.removePlayer(id);
      }
    }
  }

  spawnOrUpdatePlayer(data) {
    if (!this.scene || !this.assets?.gltfs?.player) return;

    let entry = this.remotePlayers.get(data.id);
    if (!entry) {
      const playerGltf = this.assets.gltfs.player;
      const group = playerGltf.scene.clone(true);
      group.position.set(data.x ?? 0, data.y ?? 0.11, data.z ?? 16);
      group.rotation.y = data.yaw ?? Math.PI;

      const tint = typeof data.outfitColor === 'number' ? data.outfitColor : 0x1d4ed8;
      group.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        if (obj.name === 'JacketMesh' || obj.name.endsWith('Sleeve')) {
          const cloned = obj.material.clone();
          cloned.color.setHex(tint);
          obj.material = cloned;
        }
      });

      if (this.textures?.contactShadow) {
        const shadowPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.0, 1.0),
          new THREE.MeshBasicMaterial({
            map: this.textures.contactShadow,
            transparent: true,
            depthWrite: false,
            opacity: 0.42,
          }),
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = 0.02;
        group.add(shadowPlane);
      }

      const { sprite, tex, mat } = createNameplateSprite(data.name || 'Player', Boolean(data.isHost));
      group.add(sprite);

      this.scene.add(group);

      const mixer = new THREE.AnimationMixer(group);
      const actions = {};
      for (const clip of playerGltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
      }
      const startAnim = data.anim && actions[data.anim] ? data.anim : 'Idle';
      actions[startAnim]?.play();

      entry = {
        id: data.id,
        name: data.name || 'Player',
        isHost: Boolean(data.isHost),
        connected: data.connected !== false,
        group,
        mixer,
        actions,
        activeAnim: startAnim,
        nameplateTex: tex,
        nameplateMat: mat,
        x: data.x ?? 0,
        y: data.y ?? 0.11,
        z: data.z ?? 16,
        yaw: data.yaw ?? Math.PI,
        targetX: data.x ?? 0,
        targetY: data.y ?? 0.11,
        targetZ: data.z ?? 16,
        targetYaw: data.yaw ?? Math.PI,
        targetAnim: startAnim,
        vehicleId: data.vehicleId || null,
      };
      this.remotePlayers.set(data.id, entry);
      return;
    }

    if (typeof data.x === 'number') entry.targetX = data.x;
    if (typeof data.y === 'number') entry.targetY = data.y;
    if (typeof data.z === 'number') entry.targetZ = data.z;
    if (typeof data.yaw === 'number') entry.targetYaw = data.yaw;
    if (typeof data.anim === 'string') entry.targetAnim = data.anim;
    if ('vehicleId' in data) entry.vehicleId = data.vehicleId;
    if (typeof data.connected === 'boolean') entry.connected = data.connected;
  }

  applyStateDelta(delta, selfId) {
    if (!delta || delta.id === selfId) return;
    const entry = this.remotePlayers.get(delta.id);
    if (!entry) return;
    if (typeof delta.x === 'number') entry.targetX = delta.x;
    if (typeof delta.y === 'number') entry.targetY = delta.y;
    if (typeof delta.z === 'number') entry.targetZ = delta.z;
    if (typeof delta.yaw === 'number') entry.targetYaw = delta.yaw;
    if (typeof delta.anim === 'string') entry.targetAnim = delta.anim;
    if ('vehicleId' in delta) entry.vehicleId = delta.vehicleId;
  }

  setPlayerVehicle(playerId, vehicleId) {
    const entry = this.remotePlayers.get(playerId);
    if (!entry) return;
    entry.vehicleId = vehicleId;
  }

  setPlayerConnection(playerId, connected) {
    const entry = this.remotePlayers.get(playerId);
    if (!entry) return;
    entry.connected = connected;
  }

  removePlayer(playerId) {
    const entry = this.remotePlayers.get(playerId);
    if (!entry) return;
    entry.mixer.stopAllAction();
    if (this.scene) {
      this.scene.remove(entry.group);
    }
    entry.nameplateTex?.dispose();
    entry.nameplateMat?.dispose();
    this.remotePlayers.delete(playerId);
  }

  switchAnim(entry, nextName) {
    const resolved = entry.actions[nextName] ? nextName : 'Idle';
    if (entry.activeAnim === resolved) return;
    const prev = entry.actions[entry.activeAnim];
    const next = entry.actions[resolved];
    if (next) {
      next.reset().fadeIn(0.14).play();
      prev?.fadeOut(0.14);
      entry.activeAnim = resolved;
    }
  }

  updateFrame(dt, vehiclesById) {
    const alpha = 1 - Math.exp(-14 * dt);
    for (const entry of this.remotePlayers.values()) {
      const drivenVeh = entry.vehicleId ? vehiclesById?.get(entry.vehicleId) : null;
      if (drivenVeh) {
        if (drivenVeh.isBike) {
          // Visible seated rider on shared bike!
          entry.group.visible = true;
          const fwdX = Math.sin(drivenVeh.yaw);
          const fwdZ = Math.cos(drivenVeh.yaw);
          entry.group.position.set(
            drivenVeh.x - fwdX * 0.2,
            drivenVeh.y + 0.16,
            drivenVeh.z - fwdZ * 0.2,
          );
          const roll = -drivenVeh.steerAngle * (drivenVeh.speed / Math.max(1, drivenVeh.maxSpeed)) * 0.45;
          entry.group.rotation.set(0, drivenVeh.yaw, roll);
          this.switchAnim(entry, 'Sit');
        } else {
          // Hidden inside enclosed cabin of shared car
          entry.group.visible = false;
        }
      } else {
        entry.group.visible = true;
        entry.x += (entry.targetX - entry.x) * alpha;
        entry.y += (entry.targetY - entry.y) * alpha;
        entry.z += (entry.targetZ - entry.z) * alpha;
        entry.yaw = lerpAngle(entry.yaw, entry.targetYaw, alpha);

        entry.group.position.set(entry.x, entry.y, entry.z);
        entry.group.rotation.set(0, entry.yaw, 0);
        this.switchAnim(entry, entry.targetAnim);
      }

      entry.mixer.update(dt);
    }
  }

  maybeSendLocalState(network, state) {
    const now = performance.now();
    if (now - this.lastSendAt < 50) return; // 20 Hz sync rate

    const last = this.lastSentPayload;
    const changed =
      !last ||
      Math.abs(last.x - state.x) > 0.02 ||
      Math.abs(last.y - state.y) > 0.02 ||
      Math.abs(last.z - state.z) > 0.02 ||
      Math.abs(last.yaw - state.yaw) > 0.02 ||
      last.anim !== state.anim ||
      now - this.lastSendAt > 800;

    if (!changed) return;

    this.lastSendAt = now;
    this.lastSentPayload = {
      x: Number(state.x.toFixed(3)),
      y: Number(state.y.toFixed(3)),
      z: Number(state.z.toFixed(3)),
      yaw: Number(state.yaw.toFixed(3)),
      anim: state.anim || 'Idle',
    };
    network.emit('player:update', this.lastSentPayload);
  }
}
