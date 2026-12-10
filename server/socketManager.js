import { Server } from 'socket.io';

export function attachSocketManager(httpServer, roomManager) {
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: true,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 12000,
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket) => {
    let boundWorldId = null;
    let boundPlayerId = null;

    socket.on('room:authenticate', (payload, ack) => {
      try {
        const { worldId, playerId, playerToken } = payload || {};
        const auth = roomManager.authenticateSocketPlayer(worldId, playerId, playerToken, socket.id);
        if (!auth.ok) {
          ack?.({ ok: false, error: auth.error });
          return;
        }

        const { room, player } = auth;
        boundWorldId = room.worldId;
        boundPlayerId = player.id;
        socket.join(room.worldId);

        const snapshot = roomManager.serializeRoomSnapshot(room, player.id);
        ack?.({ ok: true, snapshot, selfId: player.id });

        socket.to(room.worldId).emit('player:joined', {
          player: {
            id: player.id,
            name: player.name,
            isHost: player.isHost,
            connected: true,
            x: player.x,
            y: player.y,
            z: player.z,
            yaw: player.yaw,
            anim: player.anim,
            vehicleId: player.vehicleId,
            outfitColor: player.outfitColor,
          },
          playerCount: room.players.size,
          maxPlayers: room.maxPlayers,
          ownerId: room.ownerId,
        });
      } catch {
        ack?.({ ok: false, error: 'Failed to join room socket.' });
      }
    });

    socket.on('player:update', (payload) => {
      if (!boundWorldId || !boundPlayerId || !payload) return;
      const room = roomManager.rooms.get(boundWorldId);
      const player = room?.players.get(boundPlayerId);
      if (!room || !player) return;

      const delta = roomManager.updatePlayerState(room, player, payload);
      socket.to(room.worldId).emit('player:state', delta);
    });

    socket.on('vehicle:enter', (payload, ack) => {
      if (!boundWorldId || !boundPlayerId) {
        ack?.({ ok: false, error: 'Not connected to a room.' });
        return;
      }
      const room = roomManager.rooms.get(boundWorldId);
      const player = room?.players.get(boundPlayerId);
      if (!room || !player) {
        ack?.({ ok: false, error: 'Room session expired.' });
        return;
      }
      const res = roomManager.enterVehicle(room, player, String(payload?.vehicleId || ''));
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ack?.({ ok: true, vehicle: res.vehicle });
      io.to(room.worldId).emit('vehicle:occupied', {
        vehicleId: res.vehicle.id,
        driverId: player.id,
        driverName: player.name,
      });
    });

    socket.on('vehicle:exit', (payload, ack) => {
      if (!boundWorldId || !boundPlayerId) {
        ack?.({ ok: false });
        return;
      }
      const room = roomManager.rooms.get(boundWorldId);
      const player = room?.players.get(boundPlayerId);
      if (!room || !player) {
        ack?.({ ok: false });
        return;
      }
      const res = roomManager.exitVehicle(room, player, payload?.dropPos);
      if (res.ok) {
        ack?.({ ok: true });
        io.to(room.worldId).emit('vehicle:exited', {
          vehicleId: res.vehicleId,
          playerId: player.id,
        });
      } else {
        ack?.({ ok: false });
      }
    });

    socket.on('vehicle:update', (payload) => {
      if (!boundWorldId || !boundPlayerId || !payload?.id) return;
      const room = roomManager.rooms.get(boundWorldId);
      const player = room?.players.get(boundPlayerId);
      if (!room || !player) return;

      const delta = roomManager.updateVehicleState(room, player, payload);
      if (delta) {
        socket.to(room.worldId).emit('vehicle:state', delta);
      }
    });

    socket.on('chat:send', (payload, ack) => {
      if (!boundWorldId || !boundPlayerId) {
        ack?.({ ok: false, error: 'Not connected to a room.' });
        return;
      }
      const room = roomManager.rooms.get(boundWorldId);
      const player = room?.players.get(boundPlayerId);
      if (!room || !player) {
        ack?.({ ok: false, error: 'Room not found.' });
        return;
      }
      const res = roomManager.addChatMessage(room, player, payload?.text);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ack?.({ ok: true, message: res.message });
      io.to(room.worldId).emit('chat:message', res.message);
    });

    socket.on('room:manage', (payload, ack) => {
      if (!boundWorldId || !boundPlayerId) {
        ack?.({ ok: false, error: 'Not in a room.' });
        return;
      }
      const room = roomManager.rooms.get(boundWorldId);
      if (!room) {
        ack?.({ ok: false, error: 'Room missing.' });
        return;
      }
      const res = roomManager.manageRoom(room, boundPlayerId, payload || {});
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      if (res.kickedPlayer) {
        if (res.kickedPlayer.socketId) {
          io.to(res.kickedPlayer.socketId).emit('room:kicked', {
            reason: 'Removed from world by host.',
          });
        }
        io.to(room.worldId).emit('player:left', {
          playerId: res.kickedPlayer.id,
          playerName: res.kickedPlayer.name,
          playerCount: room.players.size,
          maxPlayers: room.maxPlayers,
          ownerId: room.ownerId,
        });
      }
      io.to(room.worldId).emit('room:updated', {
        maxPlayers: room.maxPlayers,
        ownerId: room.ownerId,
        playerCount: room.players.size,
      });
      ack?.({ ok: true, maxPlayers: room.maxPlayers });
    });

    socket.on('room:leave', (ack) => {
      if (!boundWorldId || !boundPlayerId) {
        ack?.({ ok: true });
        return;
      }
      const res = roomManager.leaveRoom(boundWorldId, boundPlayerId);
      socket.leave(boundWorldId);
      if (res.ok && res.room && res.removed) {
        io.to(res.room.worldId).emit('player:left', {
          playerId: res.removed.id,
          playerName: res.removed.name,
          playerCount: res.room.players.size,
          maxPlayers: res.room.maxPlayers,
          ownerId: res.room.ownerId,
        });
      }
      boundWorldId = null;
      boundPlayerId = null;
      ack?.({ ok: true });
    });

    socket.on('heartbeat', () => {
      socket.emit('heartbeat:ack', { t: Date.now() });
    });

    socket.on('disconnect', () => {
      if (!boundWorldId || !boundPlayerId) return;
      const wId = boundWorldId;
      const pId = boundPlayerId;
      const room = roomManager.rooms.get(wId);
      const player = room?.players.get(pId);
      if (room && player) {
        socket.to(wId).emit('player:connection', {
          playerId: pId,
          connected: false,
        });
      }
      roomManager.scheduleDisconnectCleanup(wId, pId, socket.id, (expiredRoom, expiredPlayer, releasedVehId) => {
        if (releasedVehId) {
          io.to(expiredRoom.worldId).emit('vehicle:exited', {
            vehicleId: releasedVehId,
            playerId: expiredPlayer.id,
          });
        }
        io.to(expiredRoom.worldId).emit('player:left', {
          playerId: expiredPlayer.id,
          playerName: expiredPlayer.name,
          playerCount: expiredRoom.players.size,
          maxPlayers: expiredRoom.maxPlayers,
          ownerId: expiredRoom.ownerId,
        });
      });
    });
  });

  return io;
}
