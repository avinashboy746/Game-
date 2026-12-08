import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Car,
  Check,
  Compass,
  Crosshair,
  Flame,
  MessageSquare,
  Move,
  Pause,
  RotateCcw,
  Star,
  Target,
  Volume1,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { HudButtonOffsets, HudLayoutPreset, HudSnapshot, NotificationItem } from '../game/types';
import { RacingSpeedometer } from './RacingSpeedometer';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  buttonScale: number;
  hudOpacity: number;
  hudLayout: HudLayoutPreset;
  buttonOffsets: HudButtonOffsets;
  editingLayout: boolean;
  notifications: NotificationItem[];
  onToggleMute: () => void;
  onPause: () => void;
  onOpenMap: (tab: 'map' | 'missions') => void;
  onCycleCamera: () => void;
  onMove: (mx: number, my: number) => void;
  onSteerButton: (dir: number) => void;
  onCamStick: (cx: number, cy: number) => void;
  onSprintChange: (active: boolean) => void;
  onJump: () => void;
  onAction: () => void;
  onInteract: () => void;
  onDrivingControls: (patch: {
    accelerate?: boolean;
    brake?: boolean;
    reverse?: boolean;
    handbrake?: boolean;
    nitro?: boolean;
  }) => void;
  onHorn: () => void;
  onHaptic: (style: 'light' | 'medium' | 'heavy') => void;
  onUpdateOffsets: (patch: Partial<HudButtonOffsets>) => void;
  onResetOffsets: () => void;
  onFinishEditLayout: () => void;
}

function formatGameClock(hourFloat: number): string {
  const h = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  buttonScale,
  hudOpacity,
  hudLayout,
  buttonOffsets,
  editingLayout,
  notifications,
  onToggleMute,
  onPause,
  onOpenMap,
  onCycleCamera,
  onMove,
  onSteerButton,
  onCamStick,
  onSprintChange,
  onJump,
  onAction,
  onInteract,
  onDrivingControls,
  onHorn,
  onHaptic,
  onUpdateOffsets,
  onResetOffsets,
  onFinishEditLayout,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyZoneRef = useRef<HTMLDivElement | null>(null);
  const camZoneRef = useRef<HTMLDivElement | null>(null);

  const joyPointerId = useRef<number | null>(null);
  const camPointerId = useRef<number | null>(null);
  const dragLayoutRef = useRef<{
    target: 'leftPad' | 'rightPad' | 'camStick';
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [camKnobOffset, setCamKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [reverseHeld, setReverseHeld] = useState(false);
  const [handbrakeHeld, setHandbrakeHeld] = useState(false);
  const [nitroHeld, setNitroHeld] = useState(false);
  const [steerLeftHeld, setSteerLeftHeld] = useState(false);
  const [steerRightHeld, setSteerRightHeld] = useState(false);

  useEffect(() => {
    onDrivingControls({
      accelerate: gasHeld,
      brake: brakeHeld,
      reverse: reverseHeld,
      handbrake: handbrakeHeld,
      nitro: nitroHeld,
    });
  }, [gasHeld, brakeHeld, reverseHeld, handbrakeHeld, nitroHeld, onDrivingControls]);

  useEffect(() => {
    const dir = (steerRightHeld ? 1 : 0) - (steerLeftHeld ? 1 : 0);
    onSteerButton(dir);
  }, [steerLeftHeld, steerRightHeld, onSteerButton]);

  // Clear held driving pedals when exiting a vehicle
  useEffect(() => {
    if (!hud.inVehicle) {
      setGasHeld(false);
      setBrakeHeld(false);
      setReverseHeld(false);
      setHandbrakeHeld(false);
      setNitroHeld(false);
      setSteerLeftHeld(false);
      setSteerRightHeld(false);
    }
  }, [hud.inVehicle]);

  // Render Rotating Radar Mini-Map
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.78;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(half, half);
    ctx.rotate(hud.cameraYaw);
    ctx.translate(-hud.playerX * scale, -hud.playerZ * scale);

    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 10 * scale;
    for (const r of [-168, -120, -72, -24, 24, 72, 120, 168]) {
      ctx.beginPath();
      ctx.moveTo(r * scale, -180 * scale);
      ctx.lineTo(r * scale, 180 * scale);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-180 * scale, r * scale);
      ctx.lineTo(180 * scale, r * scale);
      ctx.stroke();
    }

    for (const b of hud.buildings) {
      ctx.fillStyle =
        b.kind === 'special' ? '#dc2626' : b.kind === 'building' ? '#334155' : '#475569';
      ctx.fillRect((b.x - b.w / 2) * scale, (b.z - b.d / 2) * scale, b.w * scale, b.d * scale);
    }

    for (const blip of hud.blips) {
      if (blip.kind === 'gps') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.kind === 'police_car') {
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(blip.x * scale - 3.5, blip.z * scale - 3.5, 7, 7);
      } else if (blip.kind === 'car') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(blip.x * scale - 3, blip.z * scale - 3, 6, 6);
      } else if (blip.kind === 'pickup') {
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'police_npc') {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(hud.cameraYaw - hud.playerYaw);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }, [hud]);

  const updateMoveJoy = (clientX: number, clientY: number) => {
    const zone = joyZoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const updateCamJoy = (clientX: number, clientY: number) => {
    const zone = camZoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setCamKnobOffset({ x: dx, y: dy });
    onCamStick(dx / maxR, dy / maxR);
  };

  const startLayoutDrag = (
    target: 'leftPad' | 'rightPad' | 'camStick',
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    if (!editingLayout) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const origX =
      target === 'leftPad'
        ? buttonOffsets.leftPadX
        : target === 'rightPad'
          ? buttonOffsets.rightPadX
          : buttonOffsets.camStickX;
    const origY =
      target === 'leftPad'
        ? buttonOffsets.leftPadY
        : target === 'rightPad'
          ? buttonOffsets.rightPadY
          : buttonOffsets.camStickY;
    dragLayoutRef.current = {
      target,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
    };
  };

  const moveLayoutDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragLayoutRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = Math.max(-140, Math.min(140, d.origX + (e.clientX - d.startX)));
    const dy = Math.max(-140, Math.min(140, d.origY + (e.clientY - d.startY)));
    if (d.target === 'leftPad') onUpdateOffsets({ leftPadX: dx, leftPadY: dy });
    else if (d.target === 'rightPad') onUpdateOffsets({ rightPadX: dx, rightPadY: dy });
    else onUpdateOffsets({ camStickX: dx, camStickY: dy });
  };

  const endLayoutDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragLayoutRef.current?.pointerId === e.pointerId) {
      dragLayoutRef.current = null;
    }
  };

  const presetInset = hudLayout === 'compact' ? 8 : hudLayout === 'wide' ? 28 : 16;
  const healthColor =
    hud.health > 60 ? 'bg-emerald-400' : hud.health > 30 ? 'bg-amber-400' : 'bg-rose-500';
  const gpsDist = hud.gpsTarget
    ? Math.round(Math.hypot(hud.gpsTarget.x - hud.playerX, hud.gpsTarget.z - hud.playerZ))
    : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none" style={{ opacity: hudOpacity }}>
      {/* Layout Customizer Banner */}
      {editingLayout && (
        <div className="pointer-events-auto fixed top-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-amber-400 bg-[#09090d]/95 px-4 py-2.5 shadow-2xl">
          <Move className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-extrabold text-white">
            Drag Joystick, Camera Stick &amp; Action Pad to reposition
          </span>
          <button
            type="button"
            onClick={onResetOffsets}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onFinishEditLayout}
            className="flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Save Layout</span>
          </button>
        </div>
      )}

      {/* Top-Left Status Cluster */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 sm:top-4 sm:left-4">
        <div className="flex items-center gap-2">
          <div className="rounded-xl border border-emerald-500/45 bg-[#09090d]/92 px-3 py-1.5 text-sm font-black tabular-nums text-emerald-300 shadow-lg">
            ${hud.money.toLocaleString()}
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#09090d]/90 px-2.5 py-1.5 text-[11px] font-bold tabular-nums text-slate-200">
            {formatGameClock(hud.timeOfDay)} · {hud.weather.toUpperCase()}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#09090d]/90 px-3 py-1.5 shadow-lg">
          <span className="text-[11px] font-black tracking-wider text-emerald-400">HP</span>
          <div className="h-2.5 w-24 overflow-hidden rounded-full bg-slate-800 sm:w-28">
            <div
              className={`h-full transition-all duration-150 ${healthColor}`}
              style={{ width: `${Math.max(0, Math.min(100, hud.health))}%` }}
            />
          </div>
          <span className="tabular-nums text-xs font-bold text-slate-100">{hud.health}</span>
        </div>

        {hud.wantedLevel > 0 && (
          <div className="flex items-center gap-1 rounded-lg border border-rose-500/60 bg-rose-950/90 px-2.5 py-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-3.5 w-3.5 ${
                  star <= hud.wantedLevel ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                }`}
              />
            ))}
            <span className="ml-1 text-[10px] font-black uppercase text-rose-200">WANTED</span>
          </div>
        )}

        {!hud.inVehicle && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#09090d]/85 px-2.5 py-1">
            <span className="text-[10px] font-bold tracking-wider text-sky-400">STM</span>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-all duration-100"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
            {hud.equippedItemName && (
              <span className="ml-1 text-[10px] font-bold text-amber-300">{hud.equippedItemName}</span>
            )}
          </div>
        )}

        <div className="w-fit rounded-lg border border-slate-800 bg-[#09090d]/85 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
          {hud.insideBuilding ? `Inside: ${hud.insideBuilding}` : hud.district}
        </div>

        {(hud.activeMission || hud.gpsTarget) && (
          <div className="max-w-[230px] rounded-lg border border-amber-400/45 bg-[#09090d]/92 px-2.5 py-1.5 text-[11px]">
            {hud.activeMission && (
              <div className="font-bold text-amber-300">
                {hud.activeMission.title}
                {hud.activeMission.timeLeft !== null && ` (${Math.ceil(hud.activeMission.timeLeft)}s)`}
              </div>
            )}
            {hud.gpsTarget && gpsDist !== null && (
              <div className="tabular-nums text-sky-300">
                GPS: {hud.gpsTarget.label} · {gpsDist}m
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top-Center Notifications */}
      <div className="absolute top-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`rounded-lg border px-3 py-1.5 text-xs font-extrabold shadow-lg ${
              n.tone === 'money'
                ? 'border-emerald-400/60 bg-emerald-950/95 text-emerald-200'
                : n.tone === 'warn'
                  ? 'border-rose-400/60 bg-rose-950/95 text-rose-200'
                  : n.tone === 'mission'
                    ? 'border-amber-400/60 bg-amber-950/95 text-amber-200'
                    : 'border-red-500/50 bg-[#09090d]/95 text-slate-100'
            }`}
          >
            {n.text}
          </div>
        ))}
      </div>

      {/* Top-Right Radar & Quick Controls */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2 sm:top-4 sm:right-4">
        <button
          type="button"
          onClick={() => onOpenMap('map')}
          title="Open Full City GPS Map"
          className="pointer-events-auto cursor-pointer rounded-full active:scale-95"
        >
          <canvas
            ref={minimapRef}
            width={106}
            height={106}
            className="rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
          />
        </button>
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenMap('missions')}
            aria-label="Missions and Daily Bonus"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-500/40 bg-[#0d0e14]/92 text-amber-300 active:scale-95"
          >
            <Target className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenMap('map')}
            aria-label="Open GPS Map"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-[#0d0e14]/92 text-sky-300 active:scale-95"
          >
            <Compass className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCycleCamera}
            aria-label="Switch Camera View"
            className="flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-800 bg-[#0d0e14]/92 px-2 text-[10px] font-bold uppercase text-slate-200 active:scale-95"
          >
            <Camera className="h-3.5 w-3.5 text-red-400" />
            <span className="hidden sm:inline">{hud.cameraMode}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-[#0d0e14]/92 text-slate-100 active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-[#0d0e14]/92 text-slate-100 active:scale-95"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Racing Speedometer (Bottom-Center when driving) */}
      {hud.inVehicle && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 md:block">
          <RacingSpeedometer telemetry={hud.telemetry} vehicleName={hud.vehicleName} />
        </div>
      )}
      {hud.inVehicle && (
        <div className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/2 md:hidden">
          <RacingSpeedometer telemetry={hud.telemetry} vehicleName={hud.vehicleName} />
        </div>
      )}

      {/* NPC Dialogue Toast */}
      {hud.dialogue && (
        <div className="absolute bottom-44 left-1/2 w-[min(420px,88vw)] -translate-x-1/2 rounded-xl border border-amber-400/45 bg-[#0b101d]/95 px-4 py-3 shadow-xl">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-amber-400 uppercase">
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{hud.dialogue.speaker}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">{hud.dialogue.text}</p>
        </div>
      )}

      {/* Bottom-Left: Large Movement Joystick + Optional Left/Right Vehicle Steer Arrows */}
      <div
        onPointerDown={(e) => startLayoutDrag('leftPad', e)}
        onPointerMove={moveLayoutDrag}
        onPointerUp={endLayoutDrag}
        style={{
          left: `${presetInset}px`,
          bottom: `${presetInset}px`,
          transform: `translate(${buttonOffsets.leftPadX}px, ${buttonOffsets.leftPadY}px) scale(${buttonScale})`,
          transformOrigin: 'bottom left',
        }}
        className={`pointer-events-auto absolute flex flex-col items-start gap-2 ${
          editingLayout ? 'rounded-2xl border-2 border-dashed border-amber-400 p-2' : ''
        }`}
      >
        {hud.inVehicle && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                if (editingLayout) return;
                e.stopPropagation();
                onHaptic('light');
                setSteerLeftHeld(true);
              }}
              onPointerUp={() => setSteerLeftHeld(false)}
              onPointerCancel={() => setSteerLeftHeld(false)}
              onPointerLeave={() => setSteerLeftHeld(false)}
              className={`flex h-12 w-14 cursor-pointer items-center justify-center rounded-xl border text-white active:scale-95 ${
                steerLeftHeld
                  ? 'border-red-400 bg-red-600'
                  : 'border-slate-700 bg-[#0d0e14]/88'
              }`}
              aria-label="Steer Left"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                if (editingLayout) return;
                e.stopPropagation();
                onHaptic('light');
                setSteerRightHeld(true);
              }}
              onPointerUp={() => setSteerRightHeld(false)}
              onPointerCancel={() => setSteerRightHeld(false)}
              onPointerLeave={() => setSteerRightHeld(false)}
              className={`flex h-12 w-14 cursor-pointer items-center justify-center rounded-xl border text-white active:scale-95 ${
                steerRightHeld
                  ? 'border-red-400 bg-red-600'
                  : 'border-slate-700 bg-[#0d0e14]/88'
              }`}
              aria-label="Steer Right"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}

        <div
          ref={joyZoneRef}
          onPointerDown={(e) => {
            if (editingLayout) return;
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            joyPointerId.current = e.pointerId;
            updateMoveJoy(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (editingLayout || joyPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            updateMoveJoy(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerId.current !== e.pointerId) return;
            e.stopPropagation();
            joyPointerId.current = null;
            setKnobOffset({ x: 0, y: 0 });
            onMove(0, 0);
          }}
          onPointerCancel={(e) => {
            if (joyPointerId.current !== e.pointerId) return;
            joyPointerId.current = null;
            setKnobOffset({ x: 0, y: 0 });
            onMove(0, 0);
          }}
          className="touch-none-canvas flex h-32 w-32 items-center justify-center rounded-full border-2 border-slate-500/40 bg-[#09090d]/60 shadow-xl"
        >
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-red-300/80 bg-red-600/80 shadow-lg"
            style={{ transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)` }}
          >
            <div className="h-2.5 w-2.5 rounded-full bg-white/85" />
          </div>
        </div>
      </div>

      {/* Bottom-Right: Independent Camera Stick + Action / Full Driving Cluster */}
      <div
        style={{
          right: `${presetInset}px`,
          bottom: `${presetInset}px`,
        }}
        className="pointer-events-auto absolute flex flex-col items-end gap-2"
      >
        {/* Dedicated Enter / Exit Vehicle & Interact Prompt */}
        {hud.nearby && !editingLayout && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onHaptic('medium');
              onInteract();
            }}
            className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-400 px-3.5 text-xs font-black tracking-wide text-slate-950 shadow-lg active:scale-95"
          >
            {hud.nearby.type === 'car' ? <Car className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
            <span>{hud.nearby.label}</span>
          </button>
        )}

        <div className="flex items-end gap-2.5">
          {/* Independent Right Camera Stick */}
          <div
            onPointerDown={(e) => startLayoutDrag('camStick', e)}
            onPointerMove={moveLayoutDrag}
            onPointerUp={endLayoutDrag}
            style={{
              transform: `translate(${buttonOffsets.camStickX}px, ${buttonOffsets.camStickY}px) scale(${buttonScale})`,
              transformOrigin: 'bottom right',
            }}
            className={editingLayout ? 'rounded-2xl border-2 border-dashed border-amber-400 p-1' : ''}
          >
            <div
              ref={camZoneRef}
              onPointerDown={(e) => {
                if (editingLayout) return;
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                camPointerId.current = e.pointerId;
                updateCamJoy(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (editingLayout || camPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                updateCamJoy(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (camPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                camPointerId.current = null;
                setCamKnobOffset({ x: 0, y: 0 });
                onCamStick(0, 0);
              }}
              onPointerCancel={(e) => {
                if (camPointerId.current !== e.pointerId) return;
                camPointerId.current = null;
                setCamKnobOffset({ x: 0, y: 0 });
                onCamStick(0, 0);
              }}
              className="touch-none-canvas flex h-20 w-20 items-center justify-center rounded-full border border-slate-500/45 bg-[#09090d]/65"
              title="Independent Camera Joystick"
            >
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/70 bg-slate-700/85 text-[8px] font-black text-white"
                style={{ transform: `translate3d(${camKnobOffset.x}px, ${camKnobOffset.y}px, 0)` }}
              >
                CAM
              </div>
            </div>
          </div>

          {/* Right Action / Driving Pad */}
          <div
            onPointerDown={(e) => startLayoutDrag('rightPad', e)}
            onPointerMove={moveLayoutDrag}
            onPointerUp={endLayoutDrag}
            style={{
              transform: `translate(${buttonOffsets.rightPadX}px, ${buttonOffsets.rightPadY}px) scale(${buttonScale})`,
              transformOrigin: 'bottom right',
            }}
            className={editingLayout ? 'rounded-2xl border-2 border-dashed border-amber-400 p-2' : ''}
          >
            {!hud.inVehicle ? (
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (editingLayout) return;
                    e.stopPropagation();
                    onHaptic('light');
                    onAction();
                  }}
                  className="flex h-13 w-13 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border border-amber-400/70 bg-amber-500/90 text-[9px] font-black text-slate-950 active:scale-95"
                >
                  <Crosshair className="h-4 w-4" />
                  <span>ACT</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (editingLayout) return;
                    e.stopPropagation();
                    onHaptic('light');
                    onSprintChange(!hud.isSprinting);
                  }}
                  className={`flex h-13 w-13 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border text-[9px] font-extrabold active:scale-95 ${
                    hud.isSprinting
                      ? 'border-red-300 bg-red-500 text-white'
                      : 'border-slate-700 bg-[#0d0e14]/90 text-slate-200'
                  }`}
                >
                  <Zap className="h-4 w-4" />
                  <span>RUN</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (editingLayout) return;
                    e.stopPropagation();
                    onHaptic('light');
                    onJump();
                  }}
                  className="flex h-15 w-15 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border border-red-400/75 bg-red-600 text-[10px] font-black text-white shadow-lg active:scale-95"
                >
                  <ArrowUp className="h-5 w-5 stroke-[2.5]" />
                  <span>JUMP</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-end gap-2">
                {/* Secondary driving row: Nitro, Horn, Handbrake */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (editingLayout) return;
                      e.stopPropagation();
                      onHaptic('medium');
                      setNitroHeld(true);
                    }}
                    onPointerUp={() => setNitroHeld(false)}
                    onPointerCancel={() => setNitroHeld(false)}
                    onPointerLeave={() => setNitroHeld(false)}
                    className={`flex h-11 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-[10px] font-black active:scale-95 ${
                      nitroHeld
                        ? 'border-cyan-200 bg-cyan-400 text-slate-950'
                        : 'border-cyan-500/45 bg-cyan-950/85 text-cyan-200'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>NITRO</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (editingLayout) return;
                      e.stopPropagation();
                      onHaptic('light');
                      setHandbrakeHeld(true);
                    }}
                    onPointerUp={() => setHandbrakeHeld(false)}
                    onPointerCancel={() => setHandbrakeHeld(false)}
                    onPointerLeave={() => setHandbrakeHeld(false)}
                    className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border px-2.5 text-[10px] font-black active:scale-95 ${
                      handbrakeHeld
                        ? 'border-amber-200 bg-amber-400 text-slate-950'
                        : 'border-amber-500/45 bg-amber-950/85 text-amber-200'
                    }`}
                  >
                    HBRAKE
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (editingLayout) return;
                      e.stopPropagation();
                      onHaptic('light');
                      onHorn();
                    }}
                    className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-[#0d0e14]/90 text-amber-400 active:scale-95"
                    aria-label="Car Horn"
                  >
                    <Volume1 className="h-4 w-4" />
                  </button>
                </div>

                {/* Primary Pedals: Reverse, Brake, Gas */}
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (editingLayout) return;
                      e.stopPropagation();
                      onHaptic('light');
                      setReverseHeld(true);
                    }}
                    onPointerUp={() => setReverseHeld(false)}
                    onPointerCancel={() => setReverseHeld(false)}
                    onPointerLeave={() => setReverseHeld(false)}
                    className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl border text-[10px] font-black active:scale-95 ${
                      reverseHeld
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-slate-700 bg-[#0d0e14]/90 text-slate-200'
                    }`}
                  >
                    REV
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (editingLayout) return;
                      e.stopPropagation();
                      onHaptic('light');
                      setBrakeHeld(true);
                    }}
                    onPointerUp={() => setBrakeHeld(false)}
                    onPointerCancel={() => setBrakeHeld(false)}
                    onPointerLeave={() => setBrakeHeld(false)}
                    className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl border text-[11px] font-black active:scale-95 ${
                      brakeHeld
                        ? 'border-rose-300 bg-rose-500 text-white'
                        : 'border-rose-500/60 bg-rose-950/90 text-rose-200'
                    }`}
                  >
                    BRAKE
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      if (editingLayout) return;
                      e.stopPropagation();
                      onHaptic('light');
                      setGasHeld(true);
                    }}
                    onPointerUp={() => setGasHeld(false)}
                    onPointerCancel={() => setGasHeld(false)}
                    onPointerLeave={() => setGasHeld(false)}
                    className={`flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl border text-xs font-black shadow-lg active:scale-95 ${
                      gasHeld
                        ? 'border-red-200 bg-red-500 text-white'
                        : 'border-red-500/75 bg-red-600 text-white'
                    }`}
                  >
                    GAS
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
