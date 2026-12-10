import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Backpack,
  Box,
  CheckCircle2,
  CloudRain,
  Cpu,
  Download,
  Gamepad2,
  Gauge,
  Move,
  Play,
  RotateCcw,
  Sliders,
  Sun,
  Trash2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AssetDiagnosticItem,
  GameSettings,
  GraphicsQuality,
  HudLayoutPreset,
  WeatherMode,
} from '../game/types';

interface PauseSettingsModalProps {
  settings: GameSettings;
  downloadingZip: boolean;
  diagnostics: AssetDiagnosticItem[];
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartEditHudLayout: () => void;
  onResetHudLayout: () => void;
  onResume: () => void;
  onRespawn: () => void;
  onResetSave: () => void;
  onDownloadZip: () => void;
  onOpenInventory: () => void;
}

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  settings,
  downloadingZip,
  diagnostics,
  onUpdateSettings,
  onStartEditHudLayout,
  onResetHudLayout,
  onResume,
  onRespawn,
  onResetSave,
  onDownloadZip,
  onOpenInventory,
}) => {
  const [showAssets, setShowAssets] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 6, 10, 0.88)' }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-red-600/35 bg-[#0a0b10] p-5 text-slate-100 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResume}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-slate-500"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <Sliders className="h-4 w-4 text-red-500" />
            <h2 className="text-sm font-black tracking-widest uppercase sm:text-base">
              Smooth Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ muted: !settings.muted })}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold"
          >
            {settings.muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-sky-400" />
            )}
            <span>{settings.muted ? 'Muted' : 'Audio On'}</span>
          </button>
        </div>

        {/* Sunny Weather & Performance (2GB RAM Mode + FPS Cap) */}
        <div className="mb-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-amber-400 uppercase">
            <Sun className="h-3.5 w-3.5" />
            <span>Sunny Daytime &amp; 2GB RAM Performance</span>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Daytime Weather</span>
            <div className="flex gap-1.5">
              {(['clear', 'rain'] as WeatherMode[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onUpdateSettings({ weather: w })}
                  className={`flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold capitalize ${
                    settings.weather === w
                      ? 'bg-red-600 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {w === 'rain' ? <CloudRain className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
                  <span>{w === 'clear' ? 'Bright Sun' : 'Day Rain'}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              <span>2GB RAM Lite Mode</span>
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  lowRamMode: !settings.lowRamMode,
                  quality: !settings.lowRamMode ? 'low' : 'medium',
                  shadows: settings.lowRamMode,
                })
              }
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                settings.lowRamMode
                  ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                  : 'border border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {settings.lowRamMode ? 'ON (2GB Friendly)' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-sky-400" />
              <span>FPS Limit</span>
            </span>
            <div className="flex gap-1.5">
              {([30, 45, 60, 0] as const).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onUpdateSettings({ fpsCap: fps })}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold ${
                    settings.fpsCap === fps
                      ? 'bg-sky-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {fps === 0 ? 'Max' : `${fps}`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Graphics Quality</span>
            <div className="flex gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ quality: q })}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold capitalize ${
                    settings.quality === q
                      ? 'bg-red-600 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Dynamic Shadows</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ shadows: !settings.shadows })}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                settings.shadows
                  ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                  : 'border border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {settings.shadows ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>

        {/* Camera & Joystick Sensitivity Sliders */}
        <div className="mb-4 space-y-2.5 border-t border-slate-800 pt-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-red-400 uppercase">
            <Gamepad2 className="h-3.5 w-3.5" />
            <span>Camera &amp; Joystick Controls</span>
          </div>

          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>Camera Sensitivity ({settings.cameraSensitivity.toFixed(1)}x)</span>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => onUpdateSettings({ cameraSensitivity: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>Joystick Sensitivity ({settings.joystickSensitivity.toFixed(1)}x)</span>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.joystickSensitivity}
              onChange={(e) => onUpdateSettings({ joystickSensitivity: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>Camera Smoothness ({Math.round(settings.cameraSmoothness * 100)}%)</span>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={settings.cameraSmoothness}
              onChange={(e) => onUpdateSettings({ cameraSmoothness: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>Control Button Size ({Math.round(settings.buttonScale * 100)}%)</span>
            <input
              type="range"
              min={0.75}
              max={1.4}
              step={0.05}
              value={settings.buttonScale}
              onChange={(e) => onUpdateSettings({ buttonScale: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>HUD Opacity ({Math.round(settings.hudOpacity * 100)}%)</span>
            <input
              type="range"
              min={0.5}
              max={1.0}
              step={0.05}
              value={settings.hudOpacity}
              onChange={(e) => onUpdateSettings({ hudOpacity: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Direction Buttons (D-Pad)</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ showDirectionPad: !settings.showDirectionPad })}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                settings.showDirectionPad
                  ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                  : 'border border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {settings.showDirectionPad ? 'Visible' : 'Hidden'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Control Edge Spacing</span>
            <div className="flex gap-1.5">
              {(['compact', 'default', 'wide'] as HudLayoutPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateSettings({ hudLayout: preset })}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold capitalize ${
                    settings.hudLayout === preset
                      ? 'bg-red-600 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onStartEditHudLayout}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-950/40 py-2 text-xs font-bold text-amber-300 hover:bg-amber-900/50"
            >
              <Move className="h-3.5 w-3.5" />
              <span>Move Controls on Screen</span>
            </button>
            <button
              type="button"
              onClick={onResetHudLayout}
              className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300"
            >
              Reset Controls
            </button>
          </div>
        </div>

        {/* Sound Settings */}
        <div className="mb-4 space-y-2 border-t border-slate-800 pt-3">
          <div className="text-[11px] font-bold tracking-widest text-red-400 uppercase">Sound &amp; Haptics</div>
          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>Music Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdateSettings({ musicVolume: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>
          <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>SFX Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })}
              className="w-36 accent-red-500"
            />
          </label>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Vibrate className="h-3.5 w-3.5 text-slate-400" />
              Vibration / Haptics
            </span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                settings.hapticsEnabled
                  ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                  : 'border border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {settings.hapticsEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* 3D Asset Manifest Inspector */}
        <div className="mb-4 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setShowAssets((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs font-bold text-slate-200"
          >
            <span className="flex items-center gap-2">
              <Box className="h-3.5 w-3.5 text-red-400" />
              <span>3D Asset Manifest Status ({diagnostics.length})</span>
            </span>
            <span className="text-[11px] text-slate-400">{showAssets ? 'Hide' : 'Inspect'}</span>
          </button>

          {showAssets && (
            <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-[#07080d] p-2.5 text-[11px]">
              {diagnostics.map((item, idx) => (
                <div
                  key={`${item.key}-${idx}`}
                  className="flex items-start justify-between gap-2 border-b border-slate-800/60 pb-1.5 last:border-none last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-slate-200">
                      {item.status === 'error' ? (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      ) : (
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            item.status === 'external' ? 'text-emerald-400' : 'text-sky-400'
                          }`}
                        />
                      )}
                      <span className="truncate">{item.key}</span>
                    </div>
                    <div className="truncate text-[10px] text-slate-400">{item.message}</div>
                  </div>
                  <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                    {item.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 py-3 text-sm font-black tracking-widest text-white uppercase shadow-lg"
          >
            <Play className="h-4 w-4 fill-white" />
            <span>Resume Game</span>
          </button>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              onClick={onRespawn}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-[11px] font-bold text-slate-200 hover:border-slate-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Respawn</span>
            </button>

            <button
              type="button"
              onClick={onOpenInventory}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-amber-500/40 bg-amber-950/40 py-2.5 text-[11px] font-bold text-amber-300 hover:bg-amber-900/50"
            >
              <Backpack className="h-3.5 w-3.5" />
              <span>Backpack</span>
            </button>

            <button
              type="button"
              onClick={onResetSave}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-500/40 bg-rose-950/40 py-2.5 text-[11px] font-bold text-rose-300 hover:bg-rose-900/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset Save</span>
            </button>

            <button
              type="button"
              onClick={onDownloadZip}
              disabled={downloadingZip}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-sky-500/40 bg-sky-950/50 py-2.5 text-[11px] font-bold text-sky-300 hover:bg-sky-900/60 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{downloadingZip ? 'Zipping' : 'Mobile ZIP'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
