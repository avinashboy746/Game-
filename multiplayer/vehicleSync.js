import * as THREE from 'three';

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class VehicleSyncManager {
  constructor() {
    /** @type {Map<string, any>} */
    this.remoteState = new Map();
    this.lastSendAt = 0;
  }

  applySnapshotVehicles(serverVehicles) {
    this.remoteState.clear();
    if (!Array.isArray(serverVehicles)) return;
    for (const v of serverVehicles) {
      this.remoteState.set(v.id, {
        ...v,
        targetX: v.x,
        targetY: v.y,
        targetZ: v.z,
        targetYaw: v.yaw,
      });
    }
  }

  applyVehicleOccupied(vehicleId, driverId, driverName) {
    const rec = this.remoteState.get(vehicleId);
    if (!rec) return;
    rec.driverId = driverId;
    rec.driverName = driverName;
  }

  applyVehicleExited(vehicleId) {
    const rec = this.remoteState.get(vehicleId);
    if (!rec) return;
    rec.driverId = null;
    rec.driverName = null;
    rec.speed = 0;
    rec.braking = false;
  }

  applyVehicleDelta(delta, selfPlayerId) {
    if (!delta?.id) return;
    const rec = this.remoteState.get(delta.id);
    if (!rec) return;
    if (delta.driverId === selfPlayerId) return; // local simulation owns it while driving
    rec.targetX = delta.x;
    rec.targetY = delta.y;
    rec.targetZ = delta.z;
    rec.targetYaw = delta.yaw;
    rec.speed = delta.speed;
    rec.steerAngle = delta.steerAngle;
    rec.accel = delta.accel;
    rec.braking = Boolean(delta.braking);
    if ('driverId' in delta) rec.driverId = delta.driverId;
  }

  isVehicleOccupiedByOther(vehicleId, selfPlayerId) {
    const rec = this.remoteState.get(vehicleId);
    return Boolean(rec && rec.driverId && rec.driverId !== selfPlayerId);
  }

  getOccupiedLabel(vehicleId) {
    const rec = this.remoteState.get(vehicleId);
    return rec?.driverName || null;
  }

  updateRemoteVehiclesInEngine(dt, vehicles, currentLocalVehicle, selfPlayerId) {
    const alpha = 1 - Math.exp(-15 * dt);
    for (const car of vehicles) {
      if (car === currentLocalVehicle) continue;
      const net = this.remoteState.get(car.id);
      if (!net) continue;

      // Interpolate remote-controlled or authoritative parked vehicles
      if (net.driverId && net.driverId !== selfPlayerId) {
        car.x += (net.targetX - car.x) * alpha;
        car.y += (net.targetY - car.y) * alpha;
        car.z += (net.targetZ - car.z) * alpha;
        car.yaw = lerpAngle(car.yaw, net.targetYaw, alpha);
        car.speed = net.speed ?? 0;
        car.steerAngle = THREE.MathUtils.damp(car.steerAngle, net.steerAngle ?? 0, 12, dt);

        car.group.position.set(car.x, car.y, car.z);
        car.group.rotation.y = car.yaw;

        const wheelSpin = (car.speed * dt) / (car.isBike ? 0.34 : 0.38);
        for (const w of car.wheels) w.rotation.x += wheelSpin;
        if (car.steerFL) car.steerFL.rotation.y = car.steerAngle;
        if (car.steerFR) car.steerFR.rotation.y = car.steerAngle;
        if (car.chassis) {
          const leanMult = car.isBike ? -0.45 : 0.08;
          const targetRoll = car.steerAngle * (car.speed / Math.max(1, car.maxSpeed)) * leanMult;
          car.chassis.rotation.z = THREE.MathUtils.damp(car.chassis.rotation.z, targetRoll, 9, dt);
        }
        for (const tl of car.taillights) {
          if (tl.material) {
            tl.material.emissiveIntensity = net.braking ? 4.4 : 1.4;
          }
        }
      } else if (!net.driverId) {
        // Gentle snap if slightly drifted from snapshot
        if (Math.hypot(net.targetX - car.x, net.targetZ - car.z) > 0.05) {
          car.x += (net.targetX - car.x) * alpha;
          car.y += (net.targetY - car.y) * alpha;
          car.z += (net.targetZ - car.z) * alpha;
          car.yaw = lerpAngle(car.yaw, net.targetYaw, alpha);
          car.group.position.set(car.x, car.y, car.z);
          car.group.rotation.y = car.yaw;
        }
        for (const tl of car.taillights) {
          if (tl.material) tl.material.emissiveIntensity = 1.1;
        }
      }
    }
  }

  maybeSendDrivenVehicle(network, car, brakingNow) {
    if (!car) return;
    const now = performance.now();
    if (now - this.lastSendAt < 50) return; // 20 Hz updates
    this.lastSendAt = now;

    network.emit('vehicle:update', {
      id: car.id,
      x: Number(car.x.toFixed(3)),
      y: Number(car.y.toFixed(3)),
      z: Number(car.z.toFixed(3)),
      yaw: Number(car.yaw.toFixed(3)),
      speed: Number(car.speed.toFixed(2)),
      steerAngle: Number(car.steerAngle.toFixed(3)),
      accel: Number((car.accel || 0).toFixed(2)),
      braking: Boolean(brakingNow),
    });
  }

  clear() {
    this.remoteState.clear();
  }
}
