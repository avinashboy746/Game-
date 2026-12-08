import React, { useState } from 'react';
import { Compass, Gift, MapPin, Navigation, Target, X } from 'lucide-react';
import { CITY_LANDMARKS, MISSION_TEMPLATES } from '../game/catalog';
import type { HudSnapshot, SaveData } from '../game/types';

interface MapMissionModalProps {
  initialTab: 'map' | 'missions';
  hud: HudSnapshot;
  saveData: SaveData;
  onClose: () => void;
  onSetGps: (target: { x: number; z: number; label: string } | null) => void;
  onFastTravel: (x: number, z: number) => void;
  onStartMission: (id: string) => void;
  onClaimDaily: () => void;
}

export const MapMissionModal: React.FC<MapMissionModalProps> = ({
  initialTab,
  hud,
  saveData,
  onClose,
  onSetGps,
  onFastTravel,
  onStartMission,
  onClaimDaily,
}) => {
  const [tab, setTab] = useState<'map' | 'missions'>(initialTab);
  const today = new Date().toISOString().slice(0, 10);
  const dailyClaimed = saveData.lastDailyClaimDate === today;

  // Map coordinate transform: world -180..+180 -> 0..320px
  const toMapPx = (val: number) => ((val + 180) / 360) * 320;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(5, 8, 16, 0.85)' }}
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sky-500/35 bg-[#0b101d] p-4 text-slate-100 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('map')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-black uppercase cursor-pointer ${
                tab === 'map'
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>City GPS Map</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('missions')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-black uppercase cursor-pointer ${
                tab === 'missions'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Target className="h-4 w-4" />
              <span>Missions &amp; Jobs</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {tab === 'map' ? (
          <div className="grid gap-4 md:grid-cols-[320px_1fr]">
            {/* Interactive Vector Map */}
            <div className="relative mx-auto h-[320px] w-[320px] overflow-hidden rounded-xl border border-slate-700 bg-[#070b14]">
              <svg viewBox="0 0 320 320" className="h-full w-full">
                {/* Road Grid */}
                {[-168, -120, -72, -24, 24, 72, 120, 168].map((r) => {
                  const p = toMapPx(r);
                  return (
                    <g key={r}>
                      <line x1={p} y1={0} x2={p} y2={320} stroke="#1e293b" strokeWidth={5} />
                      <line x1={0} y1={p} x2={320} y2={p} stroke="#1e293b" strokeWidth={5} />
                    </g>
                  );
                })}
                {/* Buildings */}
                {hud.buildings.map((b, i) => (
                  <rect
                    key={i}
                    x={toMapPx(b.x - b.w / 2)}
                    y={toMapPx(b.z - b.d / 2)}
                    width={(b.w / 360) * 320}
                    height={(b.d / 360) * 320}
                    fill={b.kind === 'special' ? '#1e3a5f' : '#263144'}
                  />
                ))}
                {/* GPS Beacon */}
                {hud.gpsTarget && (
                  <circle
                    cx={toMapPx(hud.gpsTarget.x)}
                    cy={toMapPx(hud.gpsTarget.z)}
                    r={9}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2}
                  />
                )}
                {/* Player Marker */}
                <circle
                  cx={toMapPx(hud.playerX)}
                  cy={toMapPx(hud.playerZ)}
                  r={5.5}
                  fill="#38bdf8"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              </svg>

              {/* Landmark Pins */}
              {CITY_LANDMARKS.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  title={lm.name}
                  onClick={() => onSetGps({ x: lm.x, z: lm.z, label: lm.name })}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/70 p-1 shadow cursor-pointer"
                  style={{
                    left: `${toMapPx(lm.x)}px`,
                    top: `${toMapPx(lm.z)}px`,
                    backgroundColor: lm.color,
                  }}
                >
                  <MapPin className="h-2.5 w-2.5 text-slate-950" />
                </button>
              ))}
            </div>

            {/* Landmarks List & Fast Travel / GPS */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-400">
                <span>City Landmarks</span>
                {hud.gpsTarget && (
                  <button
                    type="button"
                    onClick={() => onSetGps(null)}
                    className="text-rose-400 hover:underline cursor-pointer"
                  >
                    Clear GPS
                  </button>
                )}
              </div>

              {CITY_LANDMARKS.map((lm) => {
                const dist = Math.round(Math.hypot(lm.x - hud.playerX, lm.z - hud.playerZ));
                return (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: lm.color }}
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{lm.name}</div>
                        <div className="text-[10px] tabular-nums text-slate-400">{dist}m away</div>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSetGps({ x: lm.x, z: lm.z, label: lm.name });
                          onClose();
                        }}
                        className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/60 px-2 py-1 text-[10px] font-bold text-sky-300 cursor-pointer"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>GPS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravel(lm.x, lm.z);
                          onClose();
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
                      >
                        Go
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Daily Bonus Banner */}
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5">
              <div className="flex items-center gap-3">
                <Gift className="h-6 w-6 text-emerald-400" />
                <div>
                  <div className="text-sm font-black text-white">Daily Bonus Reward</div>
                  <div className="text-xs text-slate-300">
                    Claim +$1,500 virtual currency every day · Completed Missions:{' '}
                    <strong className="text-emerald-300">{saveData.completedMissions}</strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={dailyClaimed}
                onClick={onClaimDaily}
                className="rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-black text-slate-950 uppercase disabled:opacity-45 cursor-pointer"
              >
                {dailyClaimed ? 'Claimed' : 'Claim $1,500'}
              </button>
            </div>

            {/* Active Mission Status */}
            {hud.activeMission && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-950/25 p-3.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-amber-400">
                    Active Mission: {hud.activeMission.title}
                  </span>
                  {hud.activeMission.timeLeft !== null && (
                    <span className="tabular-nums text-xs font-bold text-rose-300">
                      {Math.ceil(hud.activeMission.timeLeft)}s
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-200">{hud.activeMission.description}</p>
              </div>
            )}

            {/* Available Jobs */}
            <div className="grid gap-3 sm:grid-cols-2">
              {MISSION_TEMPLATES.map((m) => {
                const isRunning = hud.activeMission?.id === m.id;
                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-3.5"
                  >
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-sm font-extrabold text-white">{m.title}</span>
                        <span className="text-xs font-black tabular-nums text-emerald-400">
                          +${m.reward}
                        </span>
                      </div>
                      <p className="mb-3 text-xs text-slate-400">{m.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onStartMission(m.id);
                        onClose();
                      }}
                      className={`w-full rounded-lg py-2 text-xs font-black uppercase cursor-pointer ${
                        isRunning
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-sky-500 text-slate-950 hover:brightness-110'
                      }`}
                    >
                      {isRunning ? 'In Progress (Set GPS)' : 'Start Mission'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
