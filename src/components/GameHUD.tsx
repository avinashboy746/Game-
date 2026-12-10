import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bike,
  Car,
  Check,
  Crosshair,
  Flame,
  Hand,
  LogOut,
  MessageSquare,
  Move,
  PackageOpen,
  Pause,
  Phone,
  RotateCcw,
  Shield,
  Target,
} from 'lucide-react';
import type {
  HudButtonOffsets,
  HudLayoutPreset,
  HudSnapshot,
  NotificationItem,
  WeaponId,
} from '../game/types';
import { WEAPON_CATALOG } from '../game/catalog';
import { RacingSpeedometer } from './RacingSpeedometer';

interface GameHUDProps {
  hud: HudSnapshot;
  ownedWeapons: string[];
  buttonScale: number;
  hudOpacity: number;
  hudLayout: HudLayoutPreset;
  showDirectionPad: boolean;
  buttonOffsets: HudButtonOffsets;
  editingLayout: boolean;
  notifications: NotificationItem[];
  onPause: () => void;
  onBack: () => void;
  onOpenMap: (tab: 'map' | 'missions') => void;
  onOpenPhone: () => void;
  onMove: (mx: number, my: number) => void;
  onSteerButton: (dir: number) => void;
  onSprintChange: (active: boolean) => void;
  onJump: () => void;
  onShoot: () => void;
  onMeleeAttack: () => void;
  onReload: () => void;
  onAimChange: (active: boolean) => void;
  onInteract: () => void;
  onExitVehicle: () => void;
  onSelectWeaponSlot: (slotIndex: number) => void;
  onDrivingControls: (patch: {
    accelerate?: boolean;
    brake?: boolean;
    reverse?: boolean;
    handbrake?: boolean;
    nitro?: boolean;
  }) => void;
  onHaptic: (style: 'light' | 'medium' | 'heavy') => void;
  onUpdateOffsets: (patch: Partial<HudButtonOffsets>) => void;
  onResetOffsets: () => void;
  onFinishEditLayout: () => void;
  topRightAddon?: React.ReactNode;
}

const WeaponSilhouetteSvg: React.FC<{ id: WeaponId }> = ({ id }) => {
  switch (id) {
    case 'fist':
      return (
        <svg viewBox="0 0 36 28" className="h-4 w-6 fill-white sm:h-5 sm:w-7">
          <path d="M10 10c0-2 1.4-3.5 3-3.5s2.5 1 2.8 2.2c.4-1.3 1.4-2.2 2.8-2.2s2.4.9 2.7 2c.5-1 1.4-1.6 2.5-1.6 1.7 0 3 1.4 3 3.3v5.8c0 3.7-2.8 6.5-6.5 6.5H15c-3.5 0-6-2.5-6-6v-3.5c0-1.6 1-2.8 2.4-3H10z" />
          <rect x="11" y="23" width="13" height="3" rx="1.2" opacity="0.85" />
        </svg>
      );
    case 'pistol':
      return (
        <svg viewBox="0 0 42 26" className="h-4 w-7 fill-white sm:h-5 sm:w-8">
          <path d="M6 7h28v4.5H20.5l-1.5 2.5h-4.5l-2 9H7.2l2.3-9.5H6V7zm29 1h3v2.5h-3V8z" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 48 24" className="h-4 w-7 fill-white sm:h-5 sm:w-9">
          <path d="M3 14.5l9-3.2h31v2.6H26l-1.5 2.1h-8l-4 3.5-8-1.4 1.2-3.6zm16-4.2h15v1.4H19v-1.4z" />
        </svg>
      );
    case 'ak47':
      return (
        <svg viewBox="0 0 52 24" className="h-4 w-8 fill-white sm:h-5 sm:w-10">
          <path d="M2 13l9-2.8h17l1.5-2h4.5l1.5 2h13v2.2H36l-1.5 2h-3.5l1.8 6.4-3.6.9-2.4-7.3h-6.5l-2 5.2h-3.4l1.2-5.2-6 1.5-5.6 2.8L2 13z" />
        </svg>
      );
    case 'sniper':
      return (
        <svg viewBox="0 0 56 24" className="h-4 w-8 fill-white sm:h-5 sm:w-10">
          <path d="M2 13.5l10-2h39v1.8H35l-2 2.4h-8.5l-1.4 4.8h-3.2l1.1-4.8h-5.8L7.5 18H2v-4.5zm16.5-5.2h12v2.2h-12V8.3zm28 11.4l-1.5-5h2.2l1.8 5h-2.5z" />
        </svg>
      );
    case 'rpg':
      return (
        <svg viewBox="0 0 54 24" className="h-4 w-8 fill-white sm:h-5 sm:w-10">
          <path d="M4 10h28l4-2.5L49 12l-13 4.5L32 14H4v-4zm12 4.2h3v6.5h-3v-6.5zm10 0h2.8v5.5H26v-5.5z" />
        </svg>
      );
  }
};

interface RoundHudButtonProps {
  label: string;
  onClick?: () => void;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
  active?: boolean;
  tone?: 'default' | 'crimson' | 'emerald' | 'amber' | 'sky';
  size?: 'sm' | 'md' | 'lg';
  disabledDrag?: boolean;
  children: React.ReactNode;
}

const RoundHudButton: React.FC<RoundHudButtonProps> = ({
  label,
  onClick,
  onHoldStart,
  onHoldEnd,
  active = false,
  tone = 'default',
  size = 'md',
  disabledDrag = false,
  children,
}) => {
  const dim =
    size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-10 w-10' : 'h-12 w-12';
  const ring = active
    ? tone === 'crimson'
      ? 'border-red-400 shadow-[0_0_16px_rgba(239,68,68,0.65)]'
      : tone === 'amber'
        ? 'border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.6)]'
        : tone === 'emerald'
          ? 'border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.6)]'
          : 'border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.6)]'
    : 'border-slate-500/45 shadow-[0_6px_14px_rgba(0,0,0,0.68)]';

  const bgGradient = active
    ? tone === 'crimson'
      ? 'linear-gradient(155deg, #b91c1c 0%, #7f1d1d 60%, #450a0a 100%)'
      : tone === 'amber'
        ? 'linear-gradient(155deg, #d97706 0%, #92400e 65%, #451a03 100%)'
        : tone === 'emerald'
          ? 'linear-gradient(155deg, #059669 0%, #065f46 65%, #022c22 100%)'
          : 'linear-gradient(155deg, #0284c7 0%, #075985 65%, #0c4a6e 100%)'
    : 'linear-gradient(155deg, #333640 0%, #171920 55%, #0b0c10 100%)';

  return (
    <div className="flex flex-col items-center gap-0.5 select-none">
      <button
        type="button"
        onPointerDown={(e) => {
          if (disabledDrag) return;
          e.stopPropagation();
          if (onHoldStart) onHoldStart();
          else onClick?.();
        }}
        onPointerUp={(e) => {
          if (disabledDrag) return;
          e.stopPropagation();
          onHoldEnd?.();
        }}
        onPointerCancel={() => onHoldEnd?.()}
        onPointerLeave={() => onHoldEnd?.()}
        className={`relative flex ${dim} cursor-pointer items-center justify-center rounded-full border-2 text-white transition-transform active:scale-90 ${ring}`}
        style={{ background: bgGradient }}
      >
        <span
          className="pointer-events-none absolute inset-x-2 top-1 h-2 rounded-full opacity-35"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        <span className="relative z-10">{children}</span>
      </button>
      <span className="rounded-full bg-black/90 px-1.5 py-[1px] text-[9px] font-extrabold tracking-tight text-white shadow">
        {label}
      </span>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  ownedWeapons,
  buttonScale,
  hudOpacity,
  hudLayout,
  showDirectionPad,
  buttonOffsets,
  editingLayout,
  notifications,
  onPause,
  onBack,
  onOpenMap,
  onOpenPhone,
  onMove,
  onSteerButton,
  onSprintChange,
  onJump,
  onShoot,
  onMeleeAttack,
  onReload,
  onAimChange,
  onInteract,
  onExitVehicle,
  onSelectWeaponSlot,
  onDrivingControls,
  onHaptic,
  onUpdateOffsets,
  onResetOffsets,
  onFinishEditLayout,
  topRightAddon,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyZoneRef = useRef<HTMLDivElement | null>(null);

  const joyPointerId = useRef<number | null>(null);
  const fireIntervalRef = useRef<number | null>(null);

  const dragLayoutRef = useRef<{
    target: 'leftPad' | 'rightPad' | 'hotbar' | 'topTools';
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [reverseHeld, setReverseHeld] = useState(false);
  const [nitroHeld, setNitroHeld] = useState(false);
  const [steerLeftHeld, setSteerLeftHeld] = useState(false);
  const [steerRightHeld, setSteerRightHeld] = useState(false);
  const [dpadDir, setDpadDir] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    onDrivingControls({
      accelerate: gasHeld,
      brake: brakeHeld,
      reverse: reverseHeld,
      nitro: nitroHeld,
    });
  }, [gasHeld, brakeHeld, reverseHeld, nitroHeld, onDrivingControls]);

  useEffect(() => {
    const dir = (steerRightHeld ? 1 : 0) - (steerLeftHeld ? 1 : 0);
    onSteerButton(dir);
  }, [steerLeftHeld, steerRightHeld, onSteerButton]);

  useEffect(() => {
    if (!hud.inVehicle) {
      setGasHeld(false);
      setBrakeHeld(false);
      setReverseHeld(false);
      setNitroHeld(false);
      setSteerLeftHeld(false);
      setSteerRightHeld(false);
    }
  }, [hud.inVehicle]);

  useEffect(() => {
    return () => {
      if (fireIntervalRef.current) window.clearInterval(fireIntervalRef.current);
    };
  }, []);

  // Daytime Square Street Mini-Map
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.72;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.fillStyle = '#8bc34a';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(half, half);
    ctx.rotate(hud.cameraYaw);
    ctx.translate(-hud.playerX * scale, -hud.playerZ * scale);

    ctx.fillStyle = '#7cb342';
    ctx.fillRect(-16 * scale, -16 * scale, 32 * scale, 32 * scale);

    ctx.strokeStyle = '#3f4752';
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
        b.kind === 'special' ? '#0284c7' : b.kind === 'house' ? '#92400e' : '#475569';
      ctx.fillRect((b.x - b.w / 2) * scale, (b.z - b.d / 2) * scale, b.w * scale, b.d * scale);
    }

    for (const blip of hud.blips) {
      if (blip.kind === 'gps') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.kind === 'bike') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'car') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(blip.x * scale - 2.8, blip.z * scale - 2.8, 5.6, 5.6);
      } else if (blip.kind === 'loot') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(blip.x * scale - 2.2, blip.z * scale - 2.2, 4.4, 4.4);
      } else if (blip.kind === 'pickup') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'remote_player') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(blip.x * scale, blip.z * scale, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(hud.cameraYaw - hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud]);

  const updateMoveJoy = (clientX: number, clientY: number) => {
    const zone = joyZoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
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

  const startLayoutDrag = (
    target: 'leftPad' | 'rightPad' | 'hotbar' | 'topTools',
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
          : target === 'hotbar'
            ? buttonOffsets.hotbarX
            : buttonOffsets.topToolsX;
    const origY =
      target === 'leftPad'
        ? buttonOffsets.leftPadY
        : target === 'rightPad'
          ? buttonOffsets.rightPadY
          : target === 'hotbar'
            ? buttonOffsets.hotbarY
            : buttonOffsets.topToolsY;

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
    const dx = Math.max(-240, Math.min(240, d.origX + (e.clientX - d.startX)));
    const dy = Math.max(-240, Math.min(240, d.origY + (e.clientY - d.startY)));
    if (d.target === 'leftPad') onUpdateOffsets({ leftPadX: dx, leftPadY: dy });
    else if (d.target === 'rightPad') onUpdateOffsets({ rightPadX: dx, rightPadY: dy });
    else if (d.target === 'hotbar') onUpdateOffsets({ hotbarX: dx, hotbarY: dy });
    else onUpdateOffsets({ topToolsX: dx, topToolsY: dy });
  };

  const endLayoutDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragLayoutRef.current?.pointerId === e.pointerId) {
      dragLayoutRef.current = null;
    }
  };

  const handleDpadPress = (mx: number, my: number) => {
    if (editingLayout) return;
    setDpadDir({ x: mx, y: my });
    onMove(mx, my);
  };

  const handlePrimaryCombatStart = () => {
    onHaptic('medium');
    if (hud.equippedWeaponId === 'fist') {
      onMeleeAttack();
      return;
    }
    onShoot();
    if (fireIntervalRef.current) window.clearInterval(fireIntervalRef.current);
    fireIntervalRef.current = window.setInterval(() => {
      onShoot();
    }, 170);
  };

  const handlePrimaryCombatEnd = () => {
    if (fireIntervalRef.current) {
      window.clearInterval(fireIntervalRef.current);
      fireIntervalRef.current = null;
    }
  };

  const presetInset = hudLayout === 'compact' ? 8 : hudLayout === 'wide' ? 20 : 12;
  const needsReload = hud.weaponClipSize > 0 && hud.weaponAmmoInClip < hud.weaponClipSize;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none" style={{ opacity: hudOpacity }}>
      {/* Center Crosshair When Armed or Aiming */}
      {!hud.inVehicle && (hud.isAiming || hud.equippedWeaponId !== 'fist') && (
        <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`relative flex items-center justify-center transition-all ${
              hud.isAiming ? 'h-9 w-9' : 'h-6 w-6 opacity-75'
            }`}
          >
            <span className="absolute left-0 h-0.5 w-2.5 bg-red-500 shadow" />
            <span className="absolute right-0 h-0.5 w-2.5 bg-red-500 shadow" />
            <span className="absolute top-0 h-2.5 w-0.5 bg-red-500 shadow" />
            <span className="absolute bottom-0 h-2.5 w-0.5 bg-red-500 shadow" />
            <span className="h-1.5 w-1.5 rounded-full bg-white shadow" />
          </div>
          {hud.isAiming && hud.equippedWeaponId === 'sniper' && (
            <div className="pointer-events-none fixed inset-0 -z-10 rounded-full border-[18px] border-black/45" />
          )}
        </div>
      )}

      {/* HUD Customization Banner */}
      {editingLayout && (
        <div className="pointer-events-auto fixed top-3 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400 bg-[#09090d]/95 px-4 py-2 shadow-2xl">
          <Move className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-extrabold text-white">
            Drag control pads to position
          </span>
          <button
            type="button"
            onClick={onResetOffsets}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onFinishEditLayout}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
        </div>
      )}

      {/* TOP-LEFT: Only Back + Pause (Pause opens Settings, Audio, Respawn, Backpack) */}
      <div
        onPointerDown={(e) => startLayoutDrag('topTools', e)}
        onPointerMove={moveLayoutDrag}
        onPointerUp={endLayoutDrag}
        style={{
          left: `${presetInset}px`,
          top: `${presetInset}px`,
          transform: `translate(${buttonOffsets.topToolsX}px, ${buttonOffsets.topToolsY}px) scale(${Math.min(buttonScale, 1.1)})`,
          transformOrigin: 'top left',
        }}
        className={`pointer-events-auto absolute flex items-start gap-2 ${
          editingLayout ? 'rounded-2xl border-2 border-dashed border-amber-400 p-1.5' : ''
        }`}
      >
        <RoundHudButton label="Back" size="sm" onClick={onBack} disabledDrag={editingLayout}>
          <ArrowLeft className="h-4 w-4" />
        </RoundHudButton>
        <RoundHudButton label="Pause" size="sm" onClick={onPause} disabledDrag={editingLayout}>
          <Pause className="h-4 w-4" />
        </RoundHudButton>
      </div>

      {/* Top-Center Notifications */}
      <div className="absolute top-3 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`rounded-lg border px-3 py-1 text-[11px] font-extrabold shadow-lg ${
              n.tone === 'money'
                ? 'border-emerald-400/70 bg-emerald-950/95 text-emerald-200'
                : n.tone === 'warn'
                  ? 'border-rose-400/70 bg-rose-950/95 text-rose-200'
                  : n.tone === 'mission'
                    ? 'border-amber-400/70 bg-amber-950/95 text-amber-200'
                    : 'border-slate-600 bg-black/92 text-white'
            }`}
          >
            {n.text}
          </div>
        ))}
      </div>

      {/* TOP-RIGHT: Optional Multiplayer World Bar + Money, HP/Armor + Square Mini-Map */}
      <div
        style={{ right: `${presetInset}px`, top: `${presetInset}px` }}
        className="absolute flex flex-col items-end gap-2"
      >
        {topRightAddon}
        <div className="flex items-start gap-2.5">
          {/* Money + Red HP Bar + Blue Armor Bar */}
          <div className="flex flex-col items-end gap-1 pt-0.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-black/70 px-2.5 py-0.5 shadow">
              <span className="inline-flex h-4 w-5 items-center justify-center rounded-sm bg-emerald-500 text-[10px] font-black text-slate-950">
                $
              </span>
              <span className="text-sm font-black tracking-tight text-white tabular-nums drop-shadow sm:text-base">
                ${hud.money.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-xs font-black text-red-500 drop-shadow">♥</span>
              <div className="h-3 w-24 overflow-hidden rounded-full border-2 border-black bg-slate-900 shadow-inner sm:w-28">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%`,
                    background: 'linear-gradient(180deg, #f87171 0%, #dc2626 55%, #991b1b 100%)',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Shield className="h-3 w-3 fill-sky-400 text-sky-200" />
              <div className="h-3 w-24 overflow-hidden rounded-full border-2 border-black bg-slate-900 shadow-inner sm:w-28">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100))}%`,
                    background: 'linear-gradient(180deg, #60a5fa 0%, #0284c7 55%, #075985 100%)',
                  }}
                />
              </div>
            </div>

            {hud.weaponClipSize > 0 && (
              <button
                type="button"
                onClick={onReload}
                className="pointer-events-auto cursor-pointer rounded-lg bg-black/75 px-2 py-0.5 text-[10px] font-bold text-slate-200 tabular-nums"
              >
                {hud.isReloading
                  ? 'RELOADING...'
                  : `${hud.equippedItemName}: ${hud.weaponAmmoInClip}/${hud.weaponReserveAmmo}`}
              </button>
            )}
          </div>

          {/* Square Mini-Map with 'N' Badge (Tap to open Full Map & Missions) */}
          <button
            type="button"
            onClick={() => onOpenMap('map')}
            title="Open Full City Map"
            className="pointer-events-auto relative cursor-pointer rounded-xl border-[3px] border-slate-900 bg-black shadow-[0_8px_22px_rgba(0,0,0,0.75)] active:scale-95"
          >
            <span className="absolute -top-2.5 left-1/2 z-10 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-slate-600 bg-black text-[10px] font-black text-white">
              N
            </span>
            <canvas ref={minimapRef} width={88} height={88} className="block rounded-lg" />
          </button>
        </div>

        {/* Right Below Mini-Map: Phone (Order Cars/Bikes + Cheats) + Weapon Bar */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {/* Mobile Weapon Bar (< sm) */}
          <div className="flex sm:hidden items-center gap-1 rounded-xl border border-slate-800 bg-[#0d0e13]/92 p-1 shadow-xl">
            {WEAPON_CATALOG.map((w, idx) => {
              const owned = w.id === 'fist' || ownedWeapons.includes(w.id);
              const active = hud.equippedWeaponId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWeaponSlot(idx)}
                  className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border ${
                    active
                      ? 'border-amber-400 bg-amber-950/40'
                      : owned
                        ? 'border-slate-700 bg-[#1a1c24]'
                        : 'border-slate-800 bg-[#101116] opacity-35'
                  }`}
                >
                  <WeaponSilhouetteSvg id={w.id} />
                </button>
              );
            })}
          </div>

          <RoundHudButton
            label="Phone"
            size="sm"
            active
            tone="emerald"
            onClick={onOpenPhone}
            disabledDrag={editingLayout}
          >
            <Phone className="h-4 w-4 text-emerald-100" />
          </RoundHudButton>
        </div>
      </div>

      {/* Racing Speedometer when driving */}
      {hud.inVehicle && (
        <div className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/2">
          <RacingSpeedometer telemetry={hud.telemetry} vehicleName={hud.vehicleName} />
        </div>
      )}

      {/* NPC / Phone Dialogue Banner */}
      {hud.dialogue && (
        <div className="absolute bottom-36 left-1/2 w-[min(400px,88vw)] -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#0b101d]/95 px-4 py-2.5 shadow-xl">
          <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-black tracking-wide text-amber-400 uppercase">
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{hud.dialogue.speaker}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-100">{hud.dialogue.text}</p>
        </div>
      )}

      {/* BOTTOM-LEFT: Clean Movement Joystick (+ Left/Right steer arrows ONLY when driving) */}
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
              className={`flex h-12 w-14 cursor-pointer items-center justify-center rounded-2xl border-2 text-white active:scale-95 ${
                steerLeftHeld ? 'border-red-400 bg-red-600' : 'border-slate-500/50 bg-[#181a22]/90'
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
              className={`flex h-12 w-14 cursor-pointer items-center justify-center rounded-2xl border-2 text-white active:scale-95 ${
                steerRightHeld ? 'border-red-400 bg-red-600' : 'border-slate-500/50 bg-[#181a22]/90'
              }`}
              aria-label="Steer Right"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <div className="flex flex-col items-center gap-0.5">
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
              className="touch-none-canvas relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-slate-400/50 shadow-2xl"
              style={{
                background: 'radial-gradient(circle, rgba(95,99,108,0.85) 0%, rgba(55,58,66,0.85) 100%)',
              }}
            >
              <span className="pointer-events-none absolute top-1.5 text-[9px] text-slate-300/75">▲</span>
              <span className="pointer-events-none absolute bottom-1.5 text-[9px] text-slate-300/75">▼</span>
              <span className="pointer-events-none absolute left-2 text-[9px] text-slate-300/75">◀</span>
              <span className="pointer-events-none absolute right-2 text-[9px] text-slate-300/75">▶</span>
              <div
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-slate-300/60 shadow-lg"
                style={{
                  background: 'radial-gradient(circle at 35% 30%, #6b7280 0%, #374151 70%, #1f2937 100%)',
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                }}
              />
            </div>
            <span className="rounded-full bg-black/90 px-2 py-[1px] text-[9px] font-extrabold text-white">
              Move
            </span>
          </div>

          {showDirectionPad && (
            <div className="flex flex-col items-center gap-0.5">
              <div className="grid grid-cols-3 gap-1">
                <div />
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleDpadPress(0, 1);
                  }}
                  onPointerUp={() => handleDpadPress(0, 0)}
                  onPointerCancel={() => handleDpadPress(0, 0)}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-500/50 text-white active:scale-90 ${
                    dpadDir.y > 0 ? 'bg-red-600' : 'bg-[#1a1c24]/90'
                  }`}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleDpadPress(-1, 0);
                  }}
                  onPointerUp={() => handleDpadPress(0, 0)}
                  onPointerCancel={() => handleDpadPress(0, 0)}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-500/50 text-white active:scale-90 ${
                    dpadDir.x < 0 ? 'bg-red-600' : 'bg-[#1a1c24]/90'
                  }`}
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="h-9 w-9" />
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleDpadPress(1, 0);
                  }}
                  onPointerUp={() => handleDpadPress(0, 0)}
                  onPointerCancel={() => handleDpadPress(0, 0)}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-500/50 text-white active:scale-90 ${
                    dpadDir.x > 0 ? 'bg-red-600' : 'bg-[#1a1c24]/90'
                  }`}
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleDpadPress(0, -1);
                  }}
                  onPointerUp={() => handleDpadPress(0, 0)}
                  onPointerCancel={() => handleDpadPress(0, 0)}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-500/50 text-white active:scale-90 ${
                    dpadDir.y < 0 ? 'bg-red-600' : 'bg-[#1a1c24]/90'
                  }`}
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <div />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM-CENTER: 6-Slot Weapon Hotbar (Tablet/Desktop >= sm) */}
      <div
        onPointerDown={(e) => startLayoutDrag('hotbar', e)}
        onPointerMove={moveLayoutDrag}
        onPointerUp={endLayoutDrag}
        style={{
          transform: `translate(calc(-50% + ${buttonOffsets.hotbarX}px), ${buttonOffsets.hotbarY}px) scale(${Math.min(buttonScale, 1.15)})`,
          transformOrigin: 'bottom center',
        }}
        className={`pointer-events-auto fixed bottom-3 left-1/2 hidden sm:flex items-center gap-2 ${
          editingLayout ? 'rounded-2xl border-2 border-dashed border-amber-400 p-1.5' : ''
        }`}
      >
        <div className="flex items-center gap-1 rounded-xl border-2 border-slate-800 bg-[#0d0e13]/92 p-1 shadow-2xl">
          {WEAPON_CATALOG.map((w, idx) => {
            const owned = w.id === 'fist' || ownedWeapons.includes(w.id);
            const active = hud.equippedWeaponId === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  if (editingLayout) return;
                  onSelectWeaponSlot(idx);
                }}
                title={`${w.name}${owned ? '' : ` ($${w.price})`}`}
                className={`relative flex h-11 w-12 cursor-pointer items-center justify-center rounded-lg border transition-all ${
                  active
                    ? 'border-amber-400 bg-amber-950/35 shadow-[0_0_12px_rgba(245,158,11,0.55)]'
                    : owned
                      ? 'border-slate-700 bg-[#1a1c24] hover:border-slate-500'
                      : 'border-slate-800/70 bg-[#101116] opacity-40'
                }`}
              >
                <WeaponSilhouetteSvg id={w.id} />
                <span className="absolute right-1 bottom-0.5 text-[8px] font-black text-slate-400">
                  {idx + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM-RIGHT CLUSTER: Context Enter Car/Bike/Loot ONLY when nearby + Ultra-Clean Main Controls */}
      <div
        onPointerDown={(e) => startLayoutDrag('rightPad', e)}
        onPointerMove={moveLayoutDrag}
        onPointerUp={endLayoutDrag}
        style={{
          right: `${presetInset}px`,
          bottom: `${presetInset}px`,
          transform: `translate(${buttonOffsets.rightPadX}px, ${buttonOffsets.rightPadY}px) scale(${buttonScale})`,
          transformOrigin: 'bottom right',
        }}
        className={`pointer-events-auto absolute flex flex-col items-end gap-2 ${
          editingLayout ? 'rounded-2xl border-2 border-dashed border-amber-400 p-2' : ''
        }`}
      >
        {/* Dynamic Context Button: Pops up ONLY when standing right next to a Car / Bike / Loot / Door */}
        {!hud.inVehicle && hud.nearby && !editingLayout && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onHaptic('medium');
              onInteract();
            }}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-amber-200 bg-amber-400 px-4 text-xs font-black tracking-wide text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.55)] active:scale-95"
          >
            {hud.nearby.type === 'bike' ? (
              <Bike className="h-5 w-5" />
            ) : hud.nearby.type === 'car' ? (
              <Car className="h-5 w-5" />
            ) : hud.nearby.type === 'loot_crate' || hud.nearby.type === 'dropped_item' ? (
              <PackageOpen className="h-5 w-5" />
            ) : (
              <Hand className="h-5 w-5" />
            )}
            <span>{hud.nearby.label}</span>
          </button>
        )}

        {!hud.inVehicle ? (
          <div className="flex flex-col items-end gap-2">
            {/* Aim (+ Reload only when magazine is partially empty) */}
            <div className="flex items-center gap-2">
              {needsReload && (
                <RoundHudButton
                  label="Reload"
                  size="sm"
                  active={hud.isReloading}
                  tone="sky"
                  onClick={onReload}
                  disabledDrag={editingLayout}
                >
                  <RotateCcw className="h-4 w-4" />
                </RoundHudButton>
              )}
              {hud.equippedWeaponId !== 'fist' && (
                <RoundHudButton
                  label="Aim"
                  size="sm"
                  active={hud.isAiming}
                  tone="amber"
                  onClick={() => onAimChange(!hud.isAiming)}
                  disabledDrag={editingLayout}
                >
                  <Target className="h-4 w-4" />
                </RoundHudButton>
              )}
            </div>

            {/* Primary 3 Thumb Controls: Sprint, Shoot/Attack, Jump */}
            <div className="flex items-end gap-2.5">
              <RoundHudButton
                label="Sprint"
                size="md"
                active={hud.isSprinting}
                tone="emerald"
                onClick={() => {
                  onHaptic('light');
                  onSprintChange(!hud.isSprinting);
                }}
                disabledDrag={editingLayout}
              >
                <Flame className="h-5 w-5" />
              </RoundHudButton>
              <RoundHudButton
                label={hud.equippedWeaponId === 'fist' ? 'Attack' : 'Shoot'}
                size="lg"
                active={hud.equippedWeaponId !== 'fist'}
                tone="crimson"
                onHoldStart={handlePrimaryCombatStart}
                onHoldEnd={handlePrimaryCombatEnd}
                disabledDrag={editingLayout}
              >
                <Crosshair className="h-6 w-6 stroke-[2.4]" />
              </RoundHudButton>
              <RoundHudButton
                label="Jump"
                size="lg"
                tone="sky"
                onClick={() => {
                  onHaptic('light');
                  onJump();
                }}
                disabledDrag={editingLayout}
              >
                <ArrowUp className="h-6 w-6 stroke-[2.6]" />
              </RoundHudButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-end gap-2">
            {/* Vehicle Top Row: Exit + Nitro */}
            <div className="flex items-center gap-2">
              <RoundHudButton
                label="Exit"
                size="sm"
                tone="amber"
                active
                onClick={onExitVehicle}
                disabledDrag={editingLayout}
              >
                <LogOut className="h-4 w-4" />
              </RoundHudButton>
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
                className={`flex h-10 cursor-pointer items-center gap-1 rounded-full border-2 px-3 text-[10px] font-black active:scale-95 ${
                  nitroHeld
                    ? 'border-cyan-200 bg-cyan-400 text-slate-950'
                    : 'border-cyan-500/60 bg-cyan-950/90 text-cyan-200'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>NITRO</span>
              </button>
            </div>

            {/* Driving Pedals: REV, BRAKE, GAS */}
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
                className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-2 text-[10px] font-black active:scale-95 ${
                  reverseHeld
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-slate-500/60 bg-[#1a1c22]/92 text-white'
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
                className={`flex h-13 w-13 cursor-pointer items-center justify-center rounded-full border-2 text-[10px] font-black active:scale-95 ${
                  brakeHeld
                    ? 'border-rose-300 bg-rose-500 text-white'
                    : 'border-rose-500/70 bg-rose-950/90 text-rose-200'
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
                className={`flex h-15 w-15 cursor-pointer items-center justify-center rounded-full border-2 text-xs font-black shadow-xl active:scale-95 ${
                  gasHeld
                    ? 'border-red-200 bg-red-500 text-white'
                    : 'border-red-400/80 bg-red-600 text-white'
                }`}
              >
                GAS
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
