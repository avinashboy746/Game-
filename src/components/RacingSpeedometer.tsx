import React from 'react';
import { AlertTriangle, Fuel, Wrench, Zap } from 'lucide-react';
import type { VehicleTelemetry } from '../game/types';

interface RacingSpeedometerProps {
  telemetry: VehicleTelemetry;
  vehicleName: string;
}

export const RacingSpeedometer: React.FC<RacingSpeedometerProps> = ({ telemetry, vehicleName }) => {
  const maxRpm = 8500;
  const rpmRatio = Math.max(0, Math.min(1, telemetry.rpm / maxRpm));
  const totalArc = 240; // degrees from -210 to +30
  const startAngle = -210;
  const currentAngle = startAngle + rpmRatio * totalArc;

  const cx = 74;
  const cy = 74;
  const r = 56;

  const polarToCartesian = (deg: number, radius: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + Math.cos(rad) * radius,
      y: cy + Math.sin(rad) * radius,
    };
  };

  const describeArc = (startDeg: number, endDeg: number, radius: number) => {
    const start = polarToCartesian(startDeg, radius);
    const end = polarToCartesian(endDeg, radius);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  const needleTip = polarToCartesian(currentAngle, r - 9);

  const rpmStroke =
    rpmRatio > 0.84 ? '#ef4444' : rpmRatio > 0.65 ? '#f59e0b' : '#dc2626';

  const statusColor =
    telemetry.engineStatus === 'OK'
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-950/70'
      : telemetry.engineStatus === 'WARN'
        ? 'text-amber-400 border-amber-500/45 bg-amber-950/75'
        : 'text-rose-400 border-rose-500/60 bg-rose-950/85';

  return (
    <div className="pointer-events-none flex items-end gap-2.5 rounded-2xl border border-red-600/35 bg-[#09090d]/92 px-3 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.75)] backdrop-blur-md">
      {/* Radial RPM & Speed Dial */}
      <div className="relative h-[116px] w-[116px] shrink-0 sm:h-[132px] sm:w-[132px]">
        <svg viewBox="0 0 148 148" className="h-full w-full">
          {/* Background Track */}
          <path
            d={describeArc(-210, 30, r)}
            fill="none"
            stroke="#1e2433"
            strokeWidth={9}
            strokeLinecap="round"
          />
          {/* Redline Zone */}
          <path
            d={describeArc(-20, 30, r)}
            fill="none"
            stroke="rgba(239, 68, 68, 0.35)"
            strokeWidth={9}
            strokeLinecap="round"
          />
          {/* Active RPM Arc */}
          {rpmRatio > 0.01 && (
            <path
              d={describeArc(-210, currentAngle, r)}
              fill="none"
              stroke={rpmStroke}
              strokeWidth={9}
              strokeLinecap="round"
            />
          )}

          {/* Tick Marks 0..8 */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
            const ang = -210 + (n / 8) * totalArc;
            const inner = polarToCartesian(ang, r - 11);
            const outer = polarToCartesian(ang, r - 5);
            return (
              <line
                key={n}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={n >= 7 ? '#ef4444' : '#94a3b8'}
                strokeWidth={n % 2 === 0 ? 2 : 1.2}
              />
            );
          })}

          {/* Needle */}
          <line
            x1={cx}
            y1={cy}
            x2={needleTip.x}
            y2={needleTip.y}
            stroke="#f8fafc"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <circle cx={cx} cy={cy} r={5} fill="#dc2626" stroke="#f8fafc" strokeWidth={1.5} />
        </svg>

        {/* Digital Speed + Gear Center Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-5">
          <span
            className={`font-mono text-2xl font-black leading-none tabular-nums sm:text-[26px] ${
              telemetry.speedWarning ? 'text-rose-400' : 'text-white'
            }`}
          >
            {telemetry.speedKmh}
          </span>
          <span className="mt-0.5 text-[9px] font-bold tracking-widest text-slate-400 uppercase">
            KM/H
          </span>
          <div className="mt-1 flex items-center gap-1 rounded border border-red-500/50 bg-red-950/70 px-2 py-0.5 text-[10px] font-black text-red-200">
            <span>GEAR</span>
            <span className="font-mono text-xs text-white">{telemetry.gear}</span>
          </div>
        </div>
      </div>

      {/* Telemetry Bars: Fuel, Nitro, Engine Status, Speed Warning */}
      <div className="flex min-w-[116px] flex-col gap-1.5 pb-1">
        <div className="flex items-center justify-between gap-2">
          <span className="max-w-[92px] truncate text-[10px] font-bold tracking-wide text-slate-300 uppercase">
            {vehicleName}
          </span>
          <span className="font-mono text-[10px] font-bold tabular-nums text-red-400">
            {Math.round(telemetry.rpm)} RPM
          </span>
        </div>

        {/* Fuel */}
        <div>
          <div className="mb-0.5 flex items-center justify-between text-[9px] font-bold text-slate-400">
            <span className="flex items-center gap-1">
              <Fuel className="h-2.5 w-2.5 text-amber-400" />
              FUEL
            </span>
            <span className="tabular-nums text-slate-200">{Math.round(telemetry.fuel)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-150 ${
                telemetry.fuel < 20 ? 'bg-rose-500' : 'bg-amber-400'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, telemetry.fuel))}%` }}
            />
          </div>
        </div>

        {/* Nitro */}
        <div>
          <div className="mb-0.5 flex items-center justify-between text-[9px] font-bold text-slate-400">
            <span className="flex items-center gap-1">
              <Zap className="h-2.5 w-2.5 text-cyan-400" />
              NITRO
            </span>
            <span className="tabular-nums text-slate-200">{Math.round(telemetry.nitro)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                telemetry.nitroActive ? 'bg-white' : 'bg-cyan-400'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, telemetry.nitro))}%` }}
            />
          </div>
        </div>

        {/* Engine Status & Warnings */}
        <div className="mt-0.5 flex items-center justify-between gap-1.5">
          <div className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-black ${statusColor}`}>
            <Wrench className="h-2.5 w-2.5" />
            <span>ENG {telemetry.engineStatus}</span>
          </div>
          {telemetry.speedWarning ? (
            <div className="flex items-center gap-0.5 rounded border border-rose-500/70 bg-rose-950/90 px-1.5 py-0.5 text-[9px] font-black text-rose-300">
              <AlertTriangle className="h-2.5 w-2.5" />
              <span>OVERSPD</span>
            </div>
          ) : telemetry.handbrakeActive ? (
            <div className="rounded border border-amber-500/60 bg-amber-950/85 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
              HBRAKE
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
