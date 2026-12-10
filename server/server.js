import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ServerRoomManager } from './roomManager.js';
import { attachSocketManager } from './socketManager.js';

export function registerMultiplayerRoutes(app, roomManager, io) {
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/multiplayer/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'dark3d-multiplayer',
      activeWorlds: roomManager.rooms.size,
      timestamp: Date.now(),
    });
  });

  app.post('/api/multiplayer/rooms/create', (req, res) => {
    try {
      const { hostName, worldName, maxPlayers } = req.body || {};
      const created = roomManager.createRoom({ hostName, worldName, maxPlayers });
      res.status(201).json({ ok: true, ...created });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to create multiplayer world.' });
    }
  });

  app.post('/api/multiplayer/rooms/join', (req, res) => {
    try {
      const { worldId, playerName, inviteToken, existingPlayerId, existingPlayerToken } = req.body || {};
      const joined = roomManager.validateAndPrepareJoin({
        worldId,
        playerName,
        inviteToken,
        existingPlayerId,
        existingPlayerToken,
      });
      if (!joined.ok) {
        res.status(joined.status || 400).json({ ok: false, error: joined.error });
        return;
      }
      res.json(joined);
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to join multiplayer world.' });
    }
  });

  app.post('/api/multiplayer/rooms/leave', (req, res) => {
    try {
      const { worldId, playerId, playerToken } = req.body || {};
      const result = roomManager.leaveRoom(worldId, playerId, playerToken);
      if (result.ok && result.room && result.removed && io) {
        io.to(result.room.worldId).emit('player:left', {
          playerId: result.removed.id,
          playerName: result.removed.name,
          playerCount: result.room.players.size,
          maxPlayers: result.room.maxPlayers,
          ownerId: result.room.ownerId,
        });
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to leave room.' });
    }
  });

  app.get('/api/multiplayer/rooms/:worldId', (req, res) => {
    const info = roomManager.getRoomInfo(req.params.worldId);
    if (!info) {
      res.status(404).json({ ok: false, error: 'World not found.' });
      return;
    }
    res.json({ ok: true, world: info });
  });
}

export function createStandaloneMultiplayerServer() {
  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const roomManager = new ServerRoomManager();
  const io = attachSocketManager(server, roomManager);

  // Allow CORS for standalone deployment when frontend is hosted on another origin
  app.use((req, res, next) => {
    const allowedOrigin = process.env.ALLOWED_ORIGIN || req.headers.origin || '*';
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  registerMultiplayerRoutes(app, roomManager, io);

  return { app, server, roomManager, io };
}

const isDirectEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  const port = Number(process.env.PORT || 3001);
  const { server } = createStandaloneMultiplayerServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`[DARK 3D Multiplayer Server] listening on http://0.0.0.0:${port}`);
  });
}
