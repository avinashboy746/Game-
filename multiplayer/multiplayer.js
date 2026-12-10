import { MultiplayerNetwork } from './network.js';
import {
  ClientRoomApi,
  getSavedPlayerName,
  removeSavedWorld,
  saveWorldToHistory,
  setSavedPlayerName,
  loadSavedWorlds,
} from './roomManager.js';
import { PlayerSyncManager } from './playerSync.js';
import { VehicleSyncManager } from './vehicleSync.js';
import { MultiplayerChatManager } from './multiplayerChat.js';

export class MultiplayerController {
  constructor(callbacks = {}) {
    this.network = new MultiplayerNetwork();
    this.roomApi = new ClientRoomApi();
    this.playerSync = new PlayerSyncManager();
    this.vehicleSync = new VehicleSyncManager();
    this.chat = new MultiplayerChatManager();

    this.callbacks = callbacks; // { onStateChange, onNotify, onSnapshotReady, onKicked, onVehicleForceExit }

    this.active = false;
    this.worldId = '';
    this.worldName = '';
    this.inviteToken = '';
    this.ownerId = '';
    this.selfId = '';
    this.selfName = getSavedPlayerName();
    this.selfToken = '';
    this.maxPlayers = 8;
    this.playersList = [];
    this.serverVehiclesSnapshot = [];
    this.connectionStatus = 'disconnected';
    this.latencyMs = 0;
    this.savedWorlds = loadSavedWorlds();

    this.bindNetworkEvents();
  }

  emitUiState() {
    this.callbacks.onStateChange?.(this.getUiState());
  }

  getUiState() {
    return {
      active: this.active,
      worldId: this.worldId,
      worldName: this.worldName,
      inviteToken: this.inviteToken,
      ownerId: this.ownerId,
      selfId: this.selfId,
      selfName: this.selfName,
      isHost: Boolean(this.selfId && this.ownerId === this.selfId),
      maxPlayers: this.maxPlayers,
      players: [...this.playersList],
      playerCount: this.playersList.length,
      connectionStatus: this.connectionStatus,
      latencyMs: this.latencyMs,
      chatMessages: [...this.chat.messages],
      chatUnread: this.chat.unreadCount,
      chatOpen: this.chat.drawerOpen,
      savedWorlds: [...this.savedWorlds],
    };
  }

  bindNetworkEvents() {
    this.network.onStatusChange = (status, latencyMs) => {
      this.connectionStatus = status;
      this.latencyMs = latencyMs;
      this.emitUiState();
    };

    this.network.onReauthenticated = (authRes) => {
      if (authRes?.snapshot) {
        this.applyFullSnapshot(authRes.snapshot, authRes.selfId);
        this.callbacks.onNotify?.('Reconnected to Online World!', 'money');
      }
    };

    this.network.on('player:joined', (payload) => {
      if (!payload?.player) return;
      const p = payload.player;
      const existsIdx = this.playersList.findIndex((item) => item.id === p.id);
      if (existsIdx >= 0) {
        this.playersList[existsIdx] = p;
      } else {
        this.playersList.push(p);
        if (p.id !== this.selfId) {
          this.callbacks.onNotify?.(`${p.name} joined the world`, 'info');
          this.chat.addSystemMessage(`${p.name} joined the world.`);
        }
      }
      if (typeof payload.maxPlayers === 'number') this.maxPlayers = payload.maxPlayers;
      if (payload.ownerId) this.ownerId = payload.ownerId;
      if (p.id !== this.selfId) {
        this.playerSync.spawnOrUpdatePlayer(p);
      }
      this.emitUiState();
    });

    this.network.on('player:left', (payload) => {
      if (!payload?.playerId) return;
      this.playersList = this.playersList.filter((item) => item.id !== payload.playerId);
      this.playerSync.removePlayer(payload.playerId);
      if (payload.ownerId) this.ownerId = payload.ownerId;
      if (typeof payload.maxPlayers === 'number') this.maxPlayers = payload.maxPlayers;
      if (payload.playerId !== this.selfId) {
        this.callbacks.onNotify?.(`${payload.playerName || 'Player'} left the world`, 'info');
        this.chat.addSystemMessage(`${payload.playerName || 'Player'} left the world.`);
      }
      this.emitUiState();
    });

    this.network.on('player:connection', (payload) => {
      if (!payload?.playerId) return;
      const p = this.playersList.find((item) => item.id === payload.playerId);
      if (p) p.connected = Boolean(payload.connected);
      this.playerSync.setPlayerConnection(payload.playerId, Boolean(payload.connected));
      this.emitUiState();
    });

    this.network.on('player:state', (delta) => {
      this.playerSync.applyStateDelta(delta, this.selfId);
    });

    this.network.on('vehicle:occupied', (payload) => {
      if (!payload?.vehicleId) return;
      this.vehicleSync.applyVehicleOccupied(payload.vehicleId, payload.driverId, payload.driverName);
      this.playerSync.setPlayerVehicle(payload.driverId, payload.vehicleId);
    });

    this.network.on('vehicle:exited', (payload) => {
      if (!payload?.vehicleId) return;
      this.vehicleSync.applyVehicleExited(payload.vehicleId);
      if (payload.playerId) {
        this.playerSync.setPlayerVehicle(payload.playerId, null);
      }
    });

    this.network.on('vehicle:state', (delta) => {
      this.vehicleSync.applyVehicleDelta(delta, this.selfId);
    });

    this.network.on('chat:message', (msg) => {
      this.chat.receiveMessage(msg, this.selfId);
      this.emitUiState();
    });

    this.network.on('room:updated', (payload) => {
      if (typeof payload?.maxPlayers === 'number') this.maxPlayers = payload.maxPlayers;
      if (payload?.ownerId) this.ownerId = payload.ownerId;
      for (const p of this.playersList) {
        p.isHost = p.id === this.ownerId;
      }
      this.emitUiState();
    });

    this.network.on('room:kicked', async (payload) => {
      const reason = payload?.reason || 'Removed from world by host.';
      await this.leaveWorld({ skipApi: true });
      this.callbacks.onKicked?.(reason);
    });
  }

  attachScene(scene, assets, textures) {
    this.playerSync.attachScene(scene, assets, textures);
  }

  applyFullSnapshot(snapshot, selfId) {
    this.worldId = snapshot.worldId;
    this.worldName = snapshot.worldName;
    this.ownerId = snapshot.ownerId;
    if (snapshot.inviteToken) this.inviteToken = snapshot.inviteToken;
    this.maxPlayers = snapshot.maxPlayers;
    this.selfId = selfId;
    this.playersList = Array.isArray(snapshot.players) ? snapshot.players : [];
    this.serverVehiclesSnapshot = Array.isArray(snapshot.vehicles) ? snapshot.vehicles : [];

    this.vehicleSync.applySnapshotVehicles(this.serverVehiclesSnapshot);
    this.playerSync.upsertSnapshotPlayers(this.playersList, this.selfId);
    this.chat.setHistory(snapshot.chat || []);
    this.callbacks.onSnapshotReady?.(snapshot, this.selfId);
    this.emitUiState();
  }

  async createWorld({ hostName, worldName, maxPlayers }) {
    setSavedPlayerName(hostName);
    const created = await this.roomApi.createWorld({ hostName, worldName, maxPlayers });
    const authRes = await this.network.connectAndAuthenticate({
      worldId: created.worldId,
      playerId: created.playerId,
      playerToken: created.playerToken,
    });

    this.active = true;
    this.selfId = created.playerId;
    this.selfToken = created.playerToken;
    this.selfName = created.playerName;
    this.inviteToken = created.inviteToken || '';
    this.savedWorlds = saveWorldToHistory({
      worldId: created.worldId,
      worldName: created.worldName,
      inviteToken: created.inviteToken,
      playerId: created.playerId,
      playerToken: created.playerToken,
      playerName: created.playerName,
      isHost: true,
      maxPlayers: created.maxPlayers,
    });

    this.applyFullSnapshot(authRes.snapshot, created.playerId);
    return this.getUiState();
  }

  /**
   * @param {{ worldId: string; playerName: string; inviteToken?: string; existingPlayerId?: string; existingPlayerToken?: string }} opts
   */
  async joinWorld({
    worldId,
    playerName,
    inviteToken = '',
    existingPlayerId = '',
    existingPlayerToken = '',
  }) {
    setSavedPlayerName(playerName);
    const joined = await this.roomApi.joinWorld({
      worldId,
      playerName,
      inviteToken,
      existingPlayerId,
      existingPlayerToken,
    });

    const authRes = await this.network.connectAndAuthenticate({
      worldId: joined.worldId,
      playerId: joined.playerId,
      playerToken: joined.playerToken,
    });

    this.active = true;
    this.selfId = joined.playerId;
    this.selfToken = joined.playerToken;
    this.selfName = joined.playerName;
    this.inviteToken = joined.inviteToken || inviteToken || '';
    this.savedWorlds = saveWorldToHistory({
      worldId: joined.worldId,
      worldName: joined.worldName,
      inviteToken: this.inviteToken,
      playerId: joined.playerId,
      playerToken: joined.playerToken,
      playerName: joined.playerName,
      isHost: Boolean(joined.isHost),
      maxPlayers: joined.maxPlayers,
    });

    this.applyFullSnapshot(authRes.snapshot, joined.playerId);
    return this.getUiState();
  }

  async leaveWorld({ skipApi = false } = {}) {
    const prevWorldId = this.worldId;
    const prevPlayerId = this.selfId;
    const prevToken = this.selfToken;

    if (!skipApi && this.network.socket?.connected) {
      await this.network.emitWithAck('room:leave', undefined, 2000);
    } else if (!skipApi && prevWorldId && prevPlayerId) {
      await this.roomApi.leaveWorld({
        worldId: prevWorldId,
        playerId: prevPlayerId,
        playerToken: prevToken,
      });
    }

    this.network.disconnect(true);
    this.playerSync.clearSceneObjects();
    this.vehicleSync.clear();
    this.chat.clear();

    this.active = false;
    this.worldId = '';
    this.worldName = '';
    this.inviteToken = '';
    this.ownerId = '';
    this.selfId = '';
    this.selfToken = '';
    this.playersList = [];
    this.serverVehiclesSnapshot = [];
    this.emitUiState();
  }

  deleteSavedWorld(worldId) {
    this.savedWorlds = removeSavedWorld(worldId);
    this.emitUiState();
  }

  async requestEnterVehicle(vehicleId) {
    if (!this.active) return { ok: true };
    if (this.vehicleSync.isVehicleOccupiedByOther(vehicleId, this.selfId)) {
      const driver = this.vehicleSync.getOccupiedLabel(vehicleId) || 'Another player';
      return { ok: false, error: `${driver} is driving this vehicle!` };
    }
    const res = await this.network.emitWithAck('vehicle:enter', { vehicleId }, 4000);
    if (!res?.ok) {
      return { ok: false, error: res?.error || 'Vehicle seat unavailable.' };
    }
    this.vehicleSync.applyVehicleOccupied(vehicleId, this.selfId, this.selfName);
    return { ok: true };
  }

  notifyExitVehicle(dropPos) {
    if (!this.active) return;
    this.network.emit('vehicle:exit', { dropPos });
  }

  async sendChatMessage(rawText) {
    const check = this.chat.validateOutgoing(rawText);
    if (!check.ok) return check;
    const res = await this.network.emitWithAck('chat:send', { text: check.text }, 4000);
    if (!res?.ok) {
      return { ok: false, error: res?.error || 'Failed to send chat.' };
    }
    return { ok: true };
  }

  setChatOpen(open) {
    this.chat.setDrawerOpen(open);
    this.emitUiState();
  }

  async kickPlayer(kickPlayerId) {
    return this.network.emitWithAck('room:manage', { kickPlayerId }, 4000);
  }

  async updateMaxPlayers(maxPlayers) {
    return this.network.emitWithAck('room:manage', { maxPlayers: Number(maxPlayers) }, 4000);
  }

  updateFrame(dt, engineState) {
    if (!this.active) return;

    const vehMap = new Map();
    for (const v of engineState.vehicles) {
      vehMap.set(v.id, v);
    }

    this.vehicleSync.updateRemoteVehiclesInEngine(
      dt,
      engineState.vehicles,
      engineState.currentVehicle,
      this.selfId,
    );
    this.playerSync.updateFrame(dt, vehMap);

    this.playerSync.maybeSendLocalState(this.network, {
      x: engineState.playerPos.x,
      y: engineState.playerPos.y,
      z: engineState.playerPos.z,
      yaw: engineState.playerYaw,
      anim: engineState.activePlayerAnim,
    });

    if (engineState.currentVehicle) {
      this.vehicleSync.maybeSendDrivenVehicle(
        this.network,
        engineState.currentVehicle,
        engineState.brakingNow,
      );
    }
  }
}
