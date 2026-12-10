import { getMultiplayerServerUrl } from './network.js';

const MY_WORLDS_KEY = 'dark3d_my_worlds_v1';
const PLAYER_NAME_KEY = 'dark3d_mp_player_name_v1';

export function getSavedPlayerName() {
  try {
    const raw = localStorage.getItem(PLAYER_NAME_KEY);
    if (raw && raw.trim()) return raw.trim().slice(0, 20);
  } catch {
    // ignore
  }
  return 'Runner';
}

export function setSavedPlayerName(name) {
  try {
    const clean = String(name || '').trim().slice(0, 20);
    if (clean) localStorage.setItem(PLAYER_NAME_KEY, clean);
  } catch {
    // ignore
  }
}

export function loadSavedWorlds() {
  try {
    const raw = localStorage.getItem(MY_WORLDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const unique = [];
    for (const w of parsed) {
      if (w?.worldId && !seen.has(w.worldId)) {
        seen.add(w.worldId);
        unique.push(w);
      }
    }
    return unique.slice(0, 20);
  } catch {
    return [];
  }
}

export function saveWorldToHistory(entry) {
  try {
    const list = loadSavedWorlds().filter((w) => w.worldId !== entry.worldId);
    list.unshift({
      worldId: entry.worldId,
      worldName: entry.worldName || `World ${entry.worldId}`,
      inviteToken: entry.inviteToken || '',
      playerId: entry.playerId,
      playerToken: entry.playerToken,
      playerName: entry.playerName,
      isHost: Boolean(entry.isHost),
      maxPlayers: entry.maxPlayers || 8,
      lastPlayedAt: Date.now(),
    });
    localStorage.setItem(MY_WORLDS_KEY, JSON.stringify(list.slice(0, 15)));
    return list.slice(0, 15);
  } catch {
    return [];
  }
}

export function removeSavedWorld(worldId) {
  try {
    const next = loadSavedWorlds().filter((w) => w.worldId !== worldId);
    localStorage.setItem(MY_WORLDS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function buildShareInviteUrl(worldId, inviteToken) {
  const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const params = new URLSearchParams();
  params.set('world', worldId);
  if (inviteToken) params.set('token', inviteToken);
  return `${base}?${params.toString()}`;
}

export function parseInviteFromUrl() {
  try {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const world = params.get('world');
    if (!world) return null;
    return {
      worldId: world.trim().toUpperCase(),
      inviteToken: (params.get('token') || '').trim(),
    };
  } catch {
    return null;
  }
}

export class ClientRoomApi {
  constructor() {
    this.baseUrl = getMultiplayerServerUrl();
  }

  async createWorld({ hostName, worldName, maxPlayers }) {
    const res = await fetch(`${this.baseUrl}/api/multiplayer/rooms/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName, worldName, maxPlayers }),
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not create world.');
    }
    return data;
  }

  async joinWorld({ worldId, playerName, inviteToken, existingPlayerId, existingPlayerToken }) {
    const res = await fetch(`${this.baseUrl}/api/multiplayer/rooms/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        worldId,
        playerName,
        inviteToken,
        existingPlayerId,
        existingPlayerToken,
      }),
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not join world.');
    }
    return data;
  }

  async leaveWorld({ worldId, playerId, playerToken }) {
    try {
      await fetch(`${this.baseUrl}/api/multiplayer/rooms/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ worldId, playerId, playerToken }),
      });
    } catch {
      // ignore network error on leave
    }
  }

  async fetchWorldInfo(worldId) {
    const res = await fetch(`${this.baseUrl}/api/multiplayer/rooms/${encodeURIComponent(worldId)}`);
    const data = await res.json().catch(() => ({ ok: false }));
    if (!res.ok || !data.ok) return null;
    return data.world;
  }
}
