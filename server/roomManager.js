import crypto from 'node:crypto';

const CITY_LIMIT = 182;

const INITIAL_SHARED_VEHICLES = [
  { id: 'mp_veh_0', name: 'Spectre GT Coupe', variant: 'coupe', isBike: false, x: -18, y: 0.02, z: 10, yaw: 0, paintHex: 0xb91c1c },
  { id: 'mp_veh_1', name: 'Obsidian Sedan', variant: 'sedan', isBike: false, x: 20, y: 0.02, z: -12, yaw: Math.PI, paintHex: 0x0f172a },
  { id: 'mp_veh_2', name: 'Titan 4x4 SUV', variant: 'suv', isBike: false, x: -6, y: 0.02, z: -20, yaw: Math.PI / 2, paintHex: 0x047857 },
  { id: 'mp_veh_3', name: 'Street Sport R1', variant: 'sport_bike', isBike: true, x: 8, y: 0.02, z: 19, yaw: -Math.PI / 2, paintHex: 0xdc2626 },
  { id: 'mp_veh_4', name: 'Cross Dirt Bike', variant: 'dirt_bike', isBike: true, x: -16, y: 0.02, z: -14, yaw: Math.PI / 4, paintHex: 0x16a34a },
  { id: 'mp_veh_5', name: 'Phantom V12 Hyper', variant: 'hyper', isBike: false, x: 0, y: 0.02, z: 75, yaw: Math.PI / 2, paintHex: 0x6d28d9 },
  { id: 'mp_veh_6', name: 'Ninja Superbike V4', variant: 'super_bike', isBike: true, x: 14, y: 0.02, z: 4, yaw: 0, paintHex: 0x0284c7 },
  { id: 'mp_veh_7', name: 'City Cruiser Sedan', variant: 'sedan', isBike: false, x: -72, y: 0.02, z: -18, yaw: 0, paintHex: 0xeab308 },
  { id: 'mp_veh_8', name: 'Eastside Hypercar', variant: 'hyper', isBike: false, x: 72, y: 0.02, z: 14, yaw: Math.PI, paintHex: 0x1d4ed8 },
  { id: 'mp_veh_9', name: 'Northgate Dirt Bike', variant: 'dirt_bike', isBike: true, x: 24, y: 0.02, z: -72, yaw: Math.PI / 2, paintHex: 0xd97706 },
  { id: 'mp_veh_10', name: 'Southside Superbike', variant: 'super_bike', isBike: true, x: -24, y: 0.02, z: 72, yaw: -Math.PI / 2, paintHex: 0xef4444 },
  { id: 'mp_veh_11', name: 'Suburban SUV', variant: 'suv', isBike: false, x: -84, y: 0.02, z: 96, yaw: 0, paintHex: 0x334155 },
];

export function sanitizeText(input, maxLen = 24, fallback = 'Player') {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.replace(/[<>\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

export function clampCoord(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-CITY_LIMIT, Math.min(CITY_LIMIT, num));
}

export function clampNum(val, min, max, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export class ServerRoomManager {
  constructor() {
    /** @type {Map<string, any>} */
    this.rooms = new Map();
    /** @type {Map<string, any>} */
    this.disconnectTimers = new Map();
  }

  generateWorldId() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt++) {
      const bytes = crypto.randomBytes(6);
      let code = 'D3D-';
      for (let i = 0; i < 6; i++) {
        code += chars[bytes[i] % chars.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `D3D-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  generateToken(byteLen = 16) {
    return crypto.randomBytes(byteLen).toString('hex');
  }

  normalizeWorldId(raw) {
    if (typeof raw !== 'string') return '';
    return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
  }

  createRoom({ hostName, worldName, maxPlayers }) {
    const worldId = this.generateWorldId();
    const inviteToken = this.generateToken(10);
    const hostId = `p_${this.generateToken(6)}`;
    const hostToken = this.generateToken(16);
    const limit = clampNum(maxPlayers, 2, 16, 8);
    const safeHostName = sanitizeText(hostName, 20, 'Host');
    const safeWorldName = sanitizeText(worldName, 32, `${safeHostName}'s World`);

    const vehicles = new Map();
    for (const v of INITIAL_SHARED_VEHICLES) {
      vehicles.set(v.id, {
        ...v,
        speed: 0,
        steerAngle: 0,
        accel: 0,
        braking: false,
        driverId: null,
        driverName: null,
      });
    }

    const room = {
      worldId,
      worldName: safeWorldName,
      inviteToken,
      ownerId: hostId,
      ownerName: safeHostName,
      maxPlayers: limit,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      players: new Map(),
      vehicles,
      chat: [],
    };

    room.players.set(hostId, {
      id: hostId,
      token: hostToken,
      name: safeHostName,
      isHost: true,
      connected: false,
      socketId: null,
      x: 0,
      y: 0.11,
      z: 16,
      yaw: Math.PI,
      anim: 'Idle',
      vehicleId: null,
      outfitColor: 0x7f1d1d,
      lastMoveAt: Date.now(),
      lastChatAt: 0,
      joinedAt: Date.now(),
    });

    this.rooms.set(worldId, room);

    return {
      worldId,
      worldName: room.worldName,
      inviteToken,
      maxPlayers: room.maxPlayers,
      playerId: hostId,
      playerToken: hostToken,
      playerName: safeHostName,
      isHost: true,
    };
  }

  validateAndPrepareJoin({ worldId, playerName, inviteToken, existingPlayerId, existingPlayerToken }) {
    const normId = this.normalizeWorldId(worldId);
    const room = this.rooms.get(normId);
    if (!room) {
      return { ok: false, status: 404, error: 'World ID not found. Check the code and try again.' };
    }

    room.lastActivityAt = Date.now();

    // Check reconnect token first
    if (existingPlayerId && existingPlayerToken) {
      const existing = room.players.get(existingPlayerId);
      if (existing && existing.token === existingPlayerToken) {
        return {
          ok: true,
          reconnected: true,
          worldId: room.worldId,
          worldName: room.worldName,
          inviteToken: room.ownerId === existing.id ? room.inviteToken : undefined,
          maxPlayers: room.maxPlayers,
          playerId: existing.id,
          playerToken: existing.token,
          playerName: existing.name,
          isHost: room.ownerId === existing.id,
        };
      }
    }

    // Validate invite token if provided (if room has open World ID joins, allow valid ID; if token supplied, verify it matches)
    if (inviteToken && typeof inviteToken === 'string' && inviteToken.trim() && inviteToken.trim() !== room.inviteToken) {
      return { ok: false, status: 403, error: 'Invalid invite token for this world.' };
    }

    // Count connected / active players
    if (room.players.size >= room.maxPlayers) {
      return { ok: false, status: 409, error: `World is full (${room.players.size}/${room.maxPlayers} players).` };
    }

    const playerId = `p_${this.generateToken(6)}`;
    const playerToken = this.generateToken(16);
    const safeName = sanitizeText(playerName, 20, `Player ${room.players.size + 1}`);
    const spawnOffset = ((room.players.size % 6) - 2.5) * 2.2;
    const colors = [0x1d4ed8, 0x047857, 0xb45309, 0x6d28d9, 0xbe123c, 0x0f766e];

    room.players.set(playerId, {
      id: playerId,
      token: playerToken,
      name: safeName,
      isHost: false,
      connected: false,
      socketId: null,
      x: spawnOffset,
      y: 0.11,
      z: 18 + (room.players.size % 3) * 1.5,
      yaw: Math.PI,
      anim: 'Idle',
      vehicleId: null,
      outfitColor: colors[room.players.size % colors.length],
      lastMoveAt: Date.now(),
      lastChatAt: 0,
      joinedAt: Date.now(),
    });

    return {
      ok: true,
      reconnected: false,
      worldId: room.worldId,
      worldName: room.worldName,
      maxPlayers: room.maxPlayers,
      playerId,
      playerToken,
      playerName: safeName,
      isHost: false,
    };
  }

  getRoomInfo(worldId) {
    const normId = this.normalizeWorldId(worldId);
    const room = this.rooms.get(normId);
    if (!room) return null;
    return {
      worldId: room.worldId,
      worldName: room.worldName,
      ownerName: room.ownerName,
      playerCount: room.players.size,
      maxPlayers: room.maxPlayers,
      createdAt: room.createdAt,
    };
  }

  authenticateSocketPlayer(worldId, playerId, playerToken, socketId) {
    const normId = this.normalizeWorldId(worldId);
    const room = this.rooms.get(normId);
    if (!room) return { ok: false, error: 'World does not exist.' };
    const player = room.players.get(playerId);
    if (!player || player.token !== playerToken) {
      return { ok: false, error: 'Unauthorized player session for this world.' };
    }

    const timerKey = `${normId}:${playerId}`;
    if (this.disconnectTimers.has(timerKey)) {
      clearTimeout(this.disconnectTimers.get(timerKey));
      this.disconnectTimers.delete(timerKey);
    }

    player.connected = true;
    player.socketId = socketId;
    room.lastActivityAt = Date.now();
    return { ok: true, room, player };
  }

  serializeRoomSnapshot(room, forPlayerId) {
    const players = [];
    for (const p of room.players.values()) {
      players.push({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        connected: p.connected,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        anim: p.anim,
        vehicleId: p.vehicleId,
        outfitColor: p.outfitColor,
      });
    }
    const vehicles = [];
    for (const v of room.vehicles.values()) {
      vehicles.push({ ...v });
    }
    return {
      worldId: room.worldId,
      worldName: room.worldName,
      ownerId: room.ownerId,
      inviteToken: room.ownerId === forPlayerId ? room.inviteToken : undefined,
      maxPlayers: room.maxPlayers,
      players,
      vehicles,
      chat: room.chat.slice(-40),
    };
  }

  updatePlayerState(room, player, payload) {
    const now = Date.now();
    const dt = Math.max(0.016, Math.min(1.5, (now - player.lastMoveAt) / 1000));
    const nx = clampCoord(payload.x);
    const ny = clampNum(payload.y, -2, 85, 0.11);
    const nz = clampCoord(payload.z);

    // Basic server-side anti-cheat speed validation (allows teleport cheats or high-speed cars up to generous cap, blocks absurd NaN/out-of-bounds)
    const dist = Math.hypot(nx - player.x, nz - player.z);
    const maxPlausible = (player.vehicleId ? 75 : 32) * dt + 28;
    if (dist <= maxPlausible || now - player.lastMoveAt > 1200) {
      player.x = nx;
      player.y = ny;
      player.z = nz;
    }

    player.yaw = clampNum(payload.yaw, -Math.PI * 4, Math.PI * 4, player.yaw);
    const allowedAnims = new Set(['Idle', 'Walk', 'Run', 'Jump', 'Land', 'Sit', 'Crouch', 'Prone', 'Action', 'Reload', 'Wave']);
    player.anim = allowedAnims.has(payload.anim) ? payload.anim : 'Idle';
    player.lastMoveAt = now;
    room.lastActivityAt = now;

    return {
      id: player.id,
      x: Number(player.x.toFixed(3)),
      y: Number(player.y.toFixed(3)),
      z: Number(player.z.toFixed(3)),
      yaw: Number(player.yaw.toFixed(3)),
      anim: player.anim,
      vehicleId: player.vehicleId,
    };
  }

  enterVehicle(room, player, vehicleId) {
    const veh = room.vehicles.get(vehicleId);
    if (!veh) return { ok: false, error: 'Vehicle not found.' };
    if (veh.driverId && veh.driverId !== player.id) {
      return { ok: false, error: `${veh.driverName || 'Another player'} is already driving this vehicle!` };
    }
    // Release any previous vehicle player was driving
    if (player.vehicleId && player.vehicleId !== vehicleId) {
      const prev = room.vehicles.get(player.vehicleId);
      if (prev && prev.driverId === player.id) {
        prev.driverId = null;
        prev.driverName = null;
      }
    }
    veh.driverId = player.id;
    veh.driverName = player.name;
    player.vehicleId = veh.id;
    room.lastActivityAt = Date.now();
    return { ok: true, vehicle: { ...veh } };
  }

  exitVehicle(room, player, dropPos) {
    if (!player.vehicleId) return { ok: false };
    const veh = room.vehicles.get(player.vehicleId);
    if (veh && veh.driverId === player.id) {
      veh.driverId = null;
      veh.driverName = null;
      veh.speed = 0;
      veh.accel = 0;
      veh.braking = false;
    }
    const prevVehId = player.vehicleId;
    player.vehicleId = null;
    if (dropPos) {
      player.x = clampCoord(dropPos.x);
      player.y = clampNum(dropPos.y, -2, 60, 0.11);
      player.z = clampCoord(dropPos.z);
    }
    room.lastActivityAt = Date.now();
    return { ok: true, vehicleId: prevVehId, playerId: player.id };
  }

  updateVehicleState(room, player, payload) {
    const veh = room.vehicles.get(payload.id);
    if (!veh || veh.driverId !== player.id) {
      return null;
    }
    veh.x = clampCoord(payload.x);
    veh.y = clampNum(payload.y, -2, 60, 0.02);
    veh.z = clampCoord(payload.z);
    veh.yaw = clampNum(payload.yaw, -Math.PI * 4, Math.PI * 4, veh.yaw);
    veh.speed = clampNum(payload.speed, -25, 65, 0);
    veh.steerAngle = clampNum(payload.steerAngle, -0.9, 0.9, 0);
    veh.accel = clampNum(payload.accel, -1, 1, 0);
    veh.braking = Boolean(payload.braking);

    player.x = veh.x;
    player.y = veh.y + (veh.isBike ? 0.16 : 0.45);
    player.z = veh.z;
    player.yaw = veh.yaw;
    room.lastActivityAt = Date.now();

    return {
      id: veh.id,
      x: Number(veh.x.toFixed(3)),
      y: Number(veh.y.toFixed(3)),
      z: Number(veh.z.toFixed(3)),
      yaw: Number(veh.yaw.toFixed(3)),
      speed: Number(veh.speed.toFixed(2)),
      steerAngle: Number(veh.steerAngle.toFixed(3)),
      accel: Number(veh.accel.toFixed(2)),
      braking: veh.braking,
      driverId: veh.driverId,
    };
  }

  addChatMessage(room, player, rawText) {
    const now = Date.now();
    if (now - player.lastChatAt < 350) {
      return { ok: false, error: 'Slow down chat messages slightly.' };
    }
    const text = sanitizeText(rawText, 200, '');
    if (!text) {
      return { ok: false, error: 'Message cannot be empty.' };
    }
    player.lastChatAt = now;
    room.lastActivityAt = now;
    const msg = {
      id: `chat_${this.generateToken(5)}`,
      playerId: player.id,
      playerName: player.name,
      text,
      timestamp: now,
    };
    room.chat.push(msg);
    if (room.chat.length > 80) room.chat.shift();
    return { ok: true, message: msg };
  }

  manageRoom(room, requesterId, { maxPlayers, kickPlayerId }) {
    if (room.ownerId !== requesterId) {
      return { ok: false, error: 'Only the World Owner can manage this room.' };
    }
    if (typeof maxPlayers === 'number') {
      room.maxPlayers = clampNum(maxPlayers, Math.max(2, room.players.size), 16, room.maxPlayers);
    }
    let kickedPlayer = null;
    if (kickPlayerId && kickPlayerId !== requesterId && room.players.has(kickPlayerId)) {
      kickedPlayer = room.players.get(kickPlayerId);
      this.removePlayerImmediate(room, kickPlayerId);
    }
    room.lastActivityAt = Date.now();
    return { ok: true, maxPlayers: room.maxPlayers, kickedPlayer };
  }

  removePlayerImmediate(room, playerId) {
    const p = room.players.get(playerId);
    if (!p) return null;
    if (p.vehicleId) {
      const veh = room.vehicles.get(p.vehicleId);
      if (veh && veh.driverId === playerId) {
        veh.driverId = null;
        veh.driverName = null;
        veh.speed = 0;
      }
    }
    room.players.delete(playerId);

    // Promote new host if owner leaves and others remain
    if (room.ownerId === playerId && room.players.size > 0) {
      const nextOwner = room.players.values().next().value;
      if (nextOwner) {
        nextOwner.isHost = true;
        room.ownerId = nextOwner.id;
        room.ownerName = nextOwner.name;
      }
    }
    return p;
  }

  leaveRoom(worldId, playerId, playerToken) {
    const normId = this.normalizeWorldId(worldId);
    const room = this.rooms.get(normId);
    if (!room) return { ok: false };
    const p = room.players.get(playerId);
    if (!p || (playerToken && p.token !== playerToken)) return { ok: false };

    const timerKey = `${normId}:${playerId}`;
    if (this.disconnectTimers.has(timerKey)) {
      clearTimeout(this.disconnectTimers.get(timerKey));
      this.disconnectTimers.delete(timerKey);
    }

    const removed = this.removePlayerImmediate(room, playerId);
    if (room.players.size === 0) {
      setTimeout(() => {
        const check = this.rooms.get(normId);
        if (check && check.players.size === 0 && Date.now() - check.lastActivityAt > 10 * 60 * 1000) {
          this.rooms.delete(normId);
        }
      }, 10 * 60 * 1000);
    }
    return { ok: true, room, removed };
  }

  scheduleDisconnectCleanup(worldId, playerId, socketId, onExpire) {
    const normId = this.normalizeWorldId(worldId);
    const room = this.rooms.get(normId);
    if (!room) return;
    const player = room.players.get(playerId);
    if (!player || player.socketId !== socketId) return;

    player.connected = false;
    const timerKey = `${normId}:${playerId}`;
    if (this.disconnectTimers.has(timerKey)) {
      clearTimeout(this.disconnectTimers.get(timerKey));
    }
    // 18s reconnect grace window for mobile switching / brief drops
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(timerKey);
      const currentRoom = this.rooms.get(normId);
      const currentPlayer = currentRoom?.players.get(playerId);
      if (currentRoom && currentPlayer && !currentPlayer.connected) {
        const releasedVehId = currentPlayer.vehicleId;
        this.removePlayerImmediate(currentRoom, playerId);
        onExpire(currentRoom, currentPlayer, releasedVehId);
      }
    }, 18000);
    this.disconnectTimers.set(timerKey, timer);
  }
}
