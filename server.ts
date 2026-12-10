import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { ServerRoomManager } from './server/roomManager.js';
import { attachSocketManager } from './server/socketManager.js';
import { registerMultiplayerRoutes } from './server/server.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const roomManager = new ServerRoomManager();
  const io = attachSocketManager(server, roomManager);

  // Register multiplayer REST APIs BEFORE Vite middleware / static fallback
  registerMultiplayerRoutes(app, roomManager, io);

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`[DARK 3D Server] Running on http://0.0.0.0:${port} (Socket.IO + Vite)`);
  });
}

startServer().catch((err) => {
  console.error('[DARK 3D Server] Fatal startup error:', err);
  process.exit(1);
});
