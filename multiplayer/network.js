import { io } from 'socket.io-client';

export function getMultiplayerServerUrl() {
  try {
    const envUrl = import.meta?.env?.VITE_MULTIPLAYER_URL;
    if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
      return envUrl.trim().replace(/\/+$/, '');
    }
  } catch {
    // fallback to same origin
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:3000';
}

export class MultiplayerNetwork {
  constructor() {
    this.socket = null;
    this.status = 'disconnected'; // 'disconnected' | 'connecting' | 'connected' | 'reconnecting'
    this.latencyMs = 0;
    this.lastHeartbeatSent = 0;
    this.heartbeatTimer = null;
    this.listeners = new Map();
    this.credentials = null;
    this.onStatusChange = null;
    this.onReauthenticated = null;
  }

  setStatus(next) {
    if (this.status === next) return;
    this.status = next;
    this.onStatusChange?.(next, this.latencyMs);
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    if (this.socket) {
      this.socket.on(event, handler);
    }
    return () => this.off(event, handler);
  }

  off(event, handler) {
    this.listeners.get(event)?.delete(handler);
    if (this.socket) {
      this.socket.off(event, handler);
    }
  }

  async connectAndAuthenticate(credentials) {
    this.credentials = credentials;
    this.disconnect(false);
    this.setStatus('connecting');

    const serverUrl = getMultiplayerServerUrl();
    const socket = io(serverUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 12,
      reconnectionDelay: 900,
      reconnectionDelayMax: 4500,
      timeout: 10000,
    });
    this.socket = socket;

    for (const [ev, set] of this.listeners.entries()) {
      for (const fn of set) {
        socket.on(ev, fn);
      }
    }

    socket.on('heartbeat:ack', () => {
      if (this.lastHeartbeatSent > 0) {
        this.latencyMs = Math.max(1, Math.round(performance.now() - this.lastHeartbeatSent));
        this.onStatusChange?.(this.status, this.latencyMs);
      }
    });

    socket.io.on('reconnect_attempt', () => {
      this.setStatus('reconnecting');
    });

    socket.on('connect', () => {
      // If socket reconnects later automatically, re-authenticate into the room
      if (this.status === 'reconnecting' && this.credentials) {
        this.authenticateRoom(this.credentials)
          .then((res) => {
            if (res?.ok) {
              this.setStatus('connected');
              this.onReauthenticated?.(res);
            }
          })
          .catch(() => {});
      }
    });

    socket.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') {
        this.setStatus('disconnected');
      } else {
        this.setStatus('reconnecting');
      }
    });

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Multiplayer server connection timed out.')), 10000);
      socket.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once('connect_error', (err) => {
        clearTimeout(timer);
        reject(new Error(err?.message || 'Could not reach multiplayer server.'));
      });
    });

    const authRes = await this.authenticateRoom(credentials);
    if (!authRes?.ok) {
      this.disconnect(false);
      throw new Error(authRes?.error || 'Room authentication rejected.');
    }

    this.setStatus('connected');
    this.startHeartbeat();
    return authRes;
  }

  authenticateRoom(credentials) {
    return this.emitWithAck('room:authenticate', {
      worldId: credentials.worldId,
      playerId: credentials.playerId,
      playerToken: credentials.playerToken,
    });
  }

  startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.socket?.connected) {
        this.lastHeartbeatSent = performance.now();
        this.socket.emit('heartbeat');
      }
    }, 5000);
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  emit(event, payload) {
    if (this.socket?.connected) {
      this.socket.emit(event, payload);
    }
  }

  emitWithAck(event, payload, timeoutMs = 6000) {
    return new Promise((resolve) => {
      if (!this.socket || !this.socket.connected) {
        resolve({ ok: false, error: 'Not connected to multiplayer server.' });
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: 'Server request timed out.' });
        }
      }, timeoutMs);

      this.socket.emit(event, payload, (res) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(res || { ok: false });
        }
      });
    });
  }

  disconnect(clearCreds = true) {
    this.stopHeartbeat();
    if (clearCreds) {
      this.credentials = null;
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.setStatus('disconnected');
  }
}
