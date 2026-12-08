import React from 'react';
import { Download, Globe, Play, Volume2, VolumeX } from 'lucide-react';
import type { LoadingProgress } from '../game/types';

interface LoadingTitleScreenProps {
  progress: LoadingProgress;
  muted: boolean;
  downloadingZip: boolean;
  onToggleMute: () => void;
  onPlay: () => void;
  onDownloadZip: () => void;
  onOpenWebsite: () => void;
}

export const LoadingTitleScreen: React.FC<LoadingTitleScreenProps> = ({
  progress,
  muted,
  downloadingZip,
  onToggleMute,
  onPlay,
  onDownloadZip,
  onOpenWebsite,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-5 sm:p-8"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(12, 8, 12, 0.35) 0%, rgba(9, 9, 13, 0.88) 72%, rgba(6, 6, 9, 0.96) 100%)',
      }}
    >
      {/* Top Bar: Portal, ZIP Download & Audio Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-lg border border-red-600/35 bg-[#0b0c12]/90 px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] text-red-400 uppercase">
          Open World WebGL · Android Ready
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenWebsite}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-red-600/45 bg-[#120b0e]/95 px-3 py-2 text-xs font-bold text-red-200 transition-colors hover:border-red-400 hover:text-white"
          >
            <Globe className="h-3.5 w-3.5 text-red-400" />
            <span>Official Website</span>
          </button>
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={!progress.ready || downloadingZip}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-[#0d1018]/95 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-red-500/50 hover:text-white disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 text-sky-400" />
            <span>{downloadingZip ? 'Packaging ZIP...' : 'Download ZIP'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute background music' : 'Mute background music'}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d1018]/95 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-red-500/50 hover:text-white"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-sky-400" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Music On'}</span>
          </button>
        </div>
      </div>

      {/* Center: Bespoke DARK 3D SVG Logo Lockup + Loading Bar or PLAY CTA */}
      <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
        <svg
          viewBox="0 0 360 110"
          className="mb-3 h-24 w-full max-w-[340px] drop-shadow-[0_10px_24px_rgba(220,38,38,0.32)]"
          role="img"
          aria-label="DARK 3D Logo"
        >
          <defs>
            <linearGradient id="dark3dGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <linearGradient id="accent3d" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
          </defs>
          <polygon
            points="36,18 62,32 62,62 36,76 10,62 10,32"
            fill="#0b0c12"
            stroke="#dc2626"
            strokeWidth="2.5"
          />
          <polygon points="36,27 52,36 52,57 36,66 20,57 20,36" fill="url(#accent3d)" opacity="0.32" />
          <path d="M28 38 L45 47 L28 56 Z" fill="#ef4444" />

          <text
            x="80"
            y="58"
            fill="url(#dark3dGrad)"
            fontSize="44"
            fontWeight="900"
            letterSpacing="4"
            fontFamily="'Chakra Petch', system-ui, sans-serif"
          >
            DARK
          </text>
          <rect x="242" y="21" width="76" height="42" rx="8" fill="url(#accent3d)" />
          <text
            x="280"
            y="53"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="32"
            fontWeight="900"
            letterSpacing="1"
            fontFamily="'Chakra Petch', system-ui, sans-serif"
          >
            3D
          </text>
          <line x1="80" y1="74" x2="318" y2="74" stroke="#dc2626" strokeWidth="1.5" strokeOpacity="0.55" />
          <text
            x="80"
            y="92"
            fill="#94a3b8"
            fontSize="11"
            fontWeight="700"
            letterSpacing="3.5"
            fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          >
            OBSIDIAN METROPOLIS
          </text>
        </svg>

        {!progress.ready ? (
          <div className="mt-2 w-full rounded-xl border border-slate-800 bg-[#0b0c12]/95 p-4 shadow-xl">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold">
              <span className="truncate text-slate-300">{progress.stage}</span>
              <span className="tabular-nums text-red-400">{progress.percent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-3 flex w-full max-w-xs flex-col items-center gap-3">
            <button
              type="button"
              onClick={onPlay}
              className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-8 py-4 text-lg font-black tracking-[0.16em] text-white shadow-[0_12px_32px_rgba(220,38,38,0.4)] transition-transform hover:brightness-110 active:scale-95"
            >
              <Play className="h-5 w-5 fill-white" />
              <span>PLAY</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Control Hint Line */}
      <div className="text-center text-[11px] font-medium tracking-wide text-slate-400">
        Left Stick Move · Right Stick / Drag Camera · Steer · Nitro · Handbrake · Enter Cars &amp; Shops
      </div>
    </div>
  );
};
