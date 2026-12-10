import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Gamepad2,
  HardDrive,
  Lock,
  Mail,
  Play,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { CHEAT_CODES, type CheatCodeSpec } from '../game/cheats';
import { ModelShowcase3D } from './ModelShowcase3D';

export interface ReleaseMeta {
  version: string;
  size: string;
  releaseDate: string;
  minAndroid: string;
  apkUrl: string;
  changelog: string;
}

const DEFAULT_RELEASE: ReleaseMeta = {
  version: 'v3.0.0',
  size: '28.4 MB',
  releaseDate: '2026-12-10',
  minAndroid: 'Android 8.0+ · 2 GB RAM Supported',
  apkUrl: '',
  changelog:
    '2GB RAM Optimization Mode + FPS Limiter, Motorbikes & Superbikes, 6 Firearms with Aim & Reload, Enterable Houses with Interior Loot, Permanent Sunny Daytime City, Smartphone with 24 Cheat Codes, and 1-Click Android Home-Screen Install.',
};

interface WebsitePortalModalProps {
  onClose: () => void;
  onPlayGame: () => void;
  onDownloadBundle?: () => void;
  canInstallPwa?: boolean;
  isPwaInstalled?: boolean;
  onInstallPwa?: () => void;
}

export const WebsitePortalModal: React.FC<WebsitePortalModalProps> = ({
  onClose,
  onPlayGame,
  onDownloadBundle,
  canInstallPwa = false,
  isPwaInstalled = false,
  onInstallPwa,
}) => {
  const [release, setRelease] = useState<ReleaseMeta>(() => {
    try {
      const saved = localStorage.getItem('dark3d_release_config_v3');
      if (saved) return { ...DEFAULT_RELEASE, ...(JSON.parse(saved) as Partial<ReleaseMeta>) };
    } catch {
      // Ignore parse errors
    }
    return DEFAULT_RELEASE;
  });

  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [draftRelease, setDraftRelease] = useState<ReleaseMeta>(release);
  const [apkAlert, setApkAlert] = useState<string | null>(null);
  const [supportSent, setSupportSent] = useState(false);
  const [supportForm, setSupportForm] = useState({ name: '', email: '', topic: 'Install / 2GB RAM Help', message: '' });
  const [cheatFilter, setCheatFilter] = useState<'All' | CheatCodeSpec['category']>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleDownloadApk = () => {
    if (release.apkUrl && /^https?:\/\//i.test(release.apkUrl)) {
      window.open(release.apkUrl, '_blank', 'noopener,noreferrer');
      setApkAlert(null);
      return;
    }
    if (onDownloadBundle) {
      onDownloadBundle();
      setApkAlert(
        'Signed .apk URL is not attached yet — started downloading the Playable Mobile Game Bundle ZIP! On Android Chrome you can also tap "Install Android App" above for instant 1-tap fullscreen app installation.',
      );
      return;
    }
    setApkAlert(
      'Use "Install Android App" above for instant fullscreen installation on Android Chrome, or set an .apk URL inside Admin Config.',
    );
  };

  const handleSaveAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    setRelease(draftRelease);
    try {
      localStorage.setItem('dark3d_release_config_v3', JSON.stringify(draftRelease));
    } catch {
      // ignore storage errors
    }
    setShowAdmin(false);
    setApkAlert(null);
  };

  const handleCopyCheat = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const visibleCheats =
    cheatFilter === 'All' ? CHEAT_CODES : CHEAT_CODES.filter((c) => c.category === cheatFilter);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#09090b] text-[#f4f4f6]"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#24252d] bg-[#09090b]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#24252d] bg-[#141418] px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Game</span>
            </button>
            <span
              className="whitespace-nowrap text-lg font-bold tracking-wider text-white"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              DARK <span className="text-red-500">3D</span>
            </span>
          </div>

          <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-300 md:flex">
            {[
              { id: 'portal-about', label: 'About' },
              { id: 'portal-features', label: 'Features' },
              { id: 'portal-cheats', label: '24 Cheats' },
              { id: 'portal-models', label: '3D Models' },
              { id: 'portal-download', label: 'Download' },
              { id: 'portal-support', label: 'Support' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className="shrink-0 cursor-pointer whitespace-nowrap transition-colors hover:text-white"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => scrollTo('portal-download')}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg bg-red-600 px-4 py-2 text-xs font-extrabold tracking-wider text-white uppercase transition-colors hover:bg-red-500"
          >
            Download Now
          </button>
        </div>
      </header>

      {/* 1. HERO */}
      <section className="relative overflow-hidden border-b border-[#24252d]">
        <img
          src="/src/assets/images/dark3d_hero_banner_1796754622903.jpg"
          alt="DARK 3D Open World City"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(9,9,11,0.96) 0%, rgba(9,9,11,0.82) 52%, rgba(9,9,11,0.45) 100%)',
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
          <div className="max-w-2xl">
            <p className="mb-3 font-mono text-xs font-bold tracking-[0.22em] text-red-500 uppercase">
              2GB RAM Friendly · {release.version} · {release.size}
            </p>
            <h1
              className="text-4xl font-bold tracking-tight text-white uppercase sm:text-6xl"
              style={{ fontFamily: "'Chakra Petch', sans-serif", lineHeight: 1.04 }}
            >
              Sunny Streets. Open World.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Roam a bright sunny 7×7 open-world metropolis as an Indian street hero. Ride Superbikers &amp; Hypercars, walk inside suburban houses for loot crates, use 6 tactical guns, dial 24 cheat codes on your Smartphone, and play smoothly even on 2GB RAM Android phones.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {canInstallPwa && onInstallPwa && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-black tracking-wider text-slate-950 uppercase shadow-lg hover:bg-emerald-400"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Install Android App</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => scrollTo('portal-download')}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-[0_12px_32px_rgba(220,38,38,0.35)] hover:bg-red-500"
              >
                <Download className="h-4 w-4" />
                <span>Download Game</span>
              </button>
              <button
                type="button"
                onClick={onPlayGame}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#2d2e38] bg-[#141418]/90 px-6 py-3.5 text-sm font-bold text-white hover:border-red-500"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Play 3D Now</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT GAME */}
      <section id="portal-about" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">About The Game</p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase sm:text-4xl"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              Built Smooth For Every Android Phone
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              DARK 3D is engineered with dedicated 2GB RAM Lite scaling, FPS Lock (30 / 45 / 60 / Max), crisp sunny daytime visibility, drag-to-customize glossy mobile controls, and offline PWA / Android support.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#24252d] pt-6 font-mono">
              <div>
                <div className="text-2xl font-bold text-white">2 GB</div>
                <div className="text-xs text-slate-400">Min Phone RAM</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-500">24</div>
                <div className="text-xs text-slate-400">Phone Cheats</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-400">14+</div>
                <div className="text-xs text-slate-400">Loot Houses</div>
              </div>
            </div>
          </div>

          <div className="md:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#24252d] bg-[#141418]">
              <img
                src="/src/assets/images/dark3d_screen_plaza_1796754622570.jpg"
                alt="DARK 3D Indian Protagonist in Sunlight Plaza"
                className="aspect-video w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURES */}
      <section id="portal-features" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Core Systems</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          What&apos;s New in {release.version}
        </h2>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: '2GB RAM Lite Mode & FPS Lock',
              desc: 'Run cleanly on budget Android phones with adaptive texture scaling, 30/45/60/Max FPS caps, and smooth joystick & camera sensitivity sliders.',
            },
            {
              title: 'Motorbikes & Hypercars',
              desc: 'Ride leaning Street Sport R1, Dirt Bike, and Ninja Superbike V4 alongside custom Hypercars with Nitro boost & handbrake drifting.',
            },
            {
              title: '6 Weapons + Aim & Reload',
              desc: 'Equip Combat Fist, Pistol, 5-pellet Shotgun, AK-47, Longshot Sniper (ADS Zoom), and explosive RPG-7 with full magazine reload animations.',
            },
            {
              title: 'Enterable Suburban Loot Houses',
              desc: 'Open swinging house doors across outer residential blocks to search bedrooms and collect respawnable Cash, Blue Armor, Medkits & Ammo.',
            },
            {
              title: 'Custom Movable 3D Gaming HUD',
              desc: 'Full glossy circular touch buttons (Shoot, Aim, Attack, Crouch, Prone, Reload, Interact, Pick Up, Fly, Build, Emote) that you can drag & resize anywhere.',
            },
            {
              title: 'Smartphone UI & 24 Cheat Codes',
              desc: 'Open your in-game Android Phone to summon cars or bikes, call NPCs, open GPS Missions, and dial 24 instant vehicle, weapon & sky flight cheats.',
            },
          ].map((feat) => (
            <div key={feat.title} className="rounded-2xl border border-[#24252d] bg-[#141418] p-5">
              <h3 className="text-base font-extrabold text-white">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. 24 CHEAT CODES SECTION */}
      <section id="portal-cheats" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-amber-400 uppercase">
              In-Game Smartphone Codes
            </p>
            <h2
              className="mt-2 flex items-center gap-2 text-3xl font-bold text-white uppercase"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              <Sparkles className="h-6 w-6 text-amber-400" />
              <span>24 Working Cheat Codes</span>
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Tap Copy, then open your Phone button inside DARK 3D and dial any 4-digit code or alias.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Vehicles', 'Weapons', 'Player', 'World'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCheatFilter(cat)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase ${
                  cheatFilter === cat ? 'bg-amber-400 text-slate-950' : 'border border-[#2b2d36] bg-[#141418] text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCheats.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#24252d] bg-[#141418] p-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                    {c.code}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{c.alias}</span>
                </div>
                <div className="mt-1 truncate text-sm font-extrabold text-white">{c.title}</div>
                <div className="mt-0.5 text-xs text-slate-400">{c.effect}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCheat(c.id, c.code)}
                className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#2d2e38] bg-[#1d1e28] px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-400"
              >
                {copiedId === c.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. SCREENSHOTS */}
      <section className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Visual Showcase</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          In-Engine Screenshots
        </h2>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              src: '/src/assets/images/dark3d_screen_pursuit_1796754621082.jpg',
              title: 'High-Speed Highway Run',
              meta: 'Custom Bikes & Cars · Live Telemetry',
            },
            {
              src: '/src/assets/images/dark3d_screen_dealership_1796754623717.jpg',
              title: 'Apex Motors Cars & Bikes',
              meta: 'Custom Paint · Nitro Upgrade',
            },
            {
              src: '/src/assets/images/dark3d_screen_plaza_1796754622570.jpg',
              title: 'Central Sunlight Plaza',
              meta: 'Indian Protagonist · Open City',
            },
          ].map((shot) => (
            <button
              key={shot.title}
              type="button"
              onClick={() => setLightboxImg(shot.src)}
              className="group cursor-pointer overflow-hidden rounded-2xl border border-[#24252d] bg-[#141418] text-left"
            >
              <img
                src={shot.src}
                alt={shot.title}
                className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="p-4">
                <div className="text-sm font-bold text-white">{shot.title}</div>
                <div className="mt-1 font-mono text-xs text-slate-400">{shot.meta}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. 3D MODELS */}
      <section id="portal-models" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Interactive Inspection</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Live 3D Models
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Inspect the actual 3D character, Phantom Hypercar, and Ninja Superbike V4 meshes in real time.
        </p>
        <div className="mt-6">
          <ModelShowcase3D />
        </div>
      </section>

      {/* 7. SYSTEM REQUIREMENTS */}
      <section className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Device Specs</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          2GB RAM Android Requirements
        </h2>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/35 bg-[#141418] p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-black tracking-wider text-emerald-300 uppercase">
              <Smartphone className="h-4 w-4" />
              <span>Minimum Requirements (2GB RAM Lite Mode)</span>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">OS</dt>
                <dd className="font-mono text-white">Android 8.0+ / Chrome</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">Processor</dt>
                <dd className="font-mono text-white">Quad-Core / Snapdragon 450+</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">RAM</dt>
                <dd className="font-mono text-emerald-300">2 GB Memory (Lite Toggle)</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Target FPS</dt>
                <dd className="font-mono text-white">30 / 45 FPS Smooth Cap</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-red-600/40 bg-[#141418] p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-black tracking-wider text-red-400 uppercase">
              <Cpu className="h-4 w-4" />
              <span>Recommended Specs (60 FPS High)</span>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">OS</dt>
                <dd className="font-mono text-white">Android 11 / 12 / 13 / 14 / 15</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">Processor</dt>
                <dd className="font-mono text-white">Snapdragon 730G / Dimensity 700+</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">RAM</dt>
                <dd className="font-mono text-white">4 GB+ Memory</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Storage</dt>
                <dd className="font-mono text-white">120 MB Free Space</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 8. DOWNLOAD GAME DASHBOARD */}
      <section id="portal-download" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-red-600/40 bg-gradient-to-br from-[#141418] to-[#0b0c12] p-6 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-center gap-4">
              <img
                src="/src/assets/images/dark3d_app_icon_1796754622963.jpg"
                alt="DARK 3D Android App Icon"
                className="h-20 w-20 rounded-2xl border border-red-500/40 object-cover shadow-lg"
              />
              <div>
                <p className="font-mono text-xs font-bold tracking-widest text-red-400 uppercase">
                  Direct Android App &amp; Mobile Bundle Download
                </p>
                <h2
                  className="text-2xl font-bold text-white uppercase sm:text-3xl"
                  style={{ fontFamily: "'Chakra Petch', sans-serif" }}
                >
                  DARK 3D · {release.version}
                </h2>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  com.dark3d.openworld · {release.size} · Released {release.releaseDate} · {release.minAndroid}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {onInstallPwa && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-black tracking-wider text-slate-950 uppercase shadow-lg hover:bg-emerald-400"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>{isPwaInstalled ? 'App Installed' : 'Install Android App'}</span>
                </button>
              )}
              {onDownloadBundle && (
                <button
                  type="button"
                  onClick={onDownloadBundle}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-sky-500 px-5 py-3.5 text-sm font-black tracking-wider text-slate-950 uppercase shadow-lg hover:bg-sky-400"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Mobile ZIP</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadApk}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-5 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-lg hover:bg-red-500"
              >
                <Download className="h-4 w-4" />
                <span>{release.apkUrl ? `Download APK (${release.size})` : 'Get Android Build'}</span>
                {release.apkUrl && <ExternalLink className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftRelease(release);
                  setShowAdmin(true);
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2d2e38] bg-[#181922] px-4 py-3.5 text-xs font-bold text-slate-300 hover:border-red-500 hover:text-white"
              >
                <Settings className="h-4 w-4" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {apkAlert && (
            <div className="mt-5 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-3 text-xs leading-relaxed text-emerald-200">
              {apkAlert}
            </div>
          )}

          <div className="mt-8 grid gap-6 border-t border-[#24252d] pt-6 md:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-black tracking-wider text-white uppercase">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Latest Release Notes</span>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{release.changelog}</p>
            </div>
            <div>
              <h3 className="flex items-center gap-2 text-sm font-black tracking-wider text-white uppercase">
                <HardDrive className="h-4 w-4 text-red-400" />
                <span>1-Tap Android Installation</span>
              </h3>
              <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
                <li>Tap <strong>Install Android App</strong> to add DARK 3D directly to your phone home screen (plays fullscreen &amp; offline!).</li>
                <li>Or tap <strong>Download Mobile ZIP</strong> to save the complete playable Three.js game + 3D GLB models locally.</li>
                <li>Have a compiled <code className="font-mono text-xs text-red-300">.apk</code> link? Paste it in <strong>Admin</strong> for direct APK distribution.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* 9. VERSION HISTORY */}
      <section className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Changelog</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Version History
        </h2>

        <div className="mt-6 space-y-3">
          {[
            {
              ver: release.version,
              date: release.releaseDate,
              notes: release.changelog,
            },
            ...[
              {
                ver: 'v2.4.0',
                date: '2026-12-08',
                notes:
                  'Realistic Indian protagonist 3D rig, multi-format GLB/FBX/OBJ loader, racing tachometer, and Capacitor Android support.',
              },
              {
                ver: 'v1.0.0',
                date: '2026-10-04',
                notes:
                  'Initial DARK 3D WebGL release with 3D open-world streets, drivable vehicles, roaming citizens, and touch joystick.',
              },
            ].filter((item) => item.ver !== release.version),
          ].map((row, idx) => (
            <div
              key={`${row.ver}-${idx}`}
              className="flex flex-col justify-between gap-2 rounded-2xl border border-[#24252d] bg-[#141418] p-4 sm:flex-row sm:items-center"
            >
              <div>
                <span className="font-mono text-sm font-bold text-red-400">{row.ver}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="font-mono text-xs text-slate-400">{row.date}</span>
                <p className="mt-1 text-sm text-slate-300">{row.notes}</p>
              </div>
              <Gamepad2 className="hidden h-5 w-5 shrink-0 text-slate-600 sm:block" />
            </div>
          ))}
        </div>
      </section>

      {/* 10. SUPPORT */}
      <section id="portal-support" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Player Support</p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              Contact &amp; Bug Reports
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Need help installing DARK 3D on a 2GB RAM Android device, or reporting a 3D model or control issue? Send a ticket directly to the DARK 3D team.
            </p>
            <div className="mt-6 flex items-center gap-2 text-sm text-slate-300">
              <Mail className="h-4 w-4 text-red-500" />
              <span className="font-mono">support@dark3d-game.example</span>
            </div>
          </div>

          <div className="md:col-span-7">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSupportSent(true);
              }}
              className="space-y-3 rounded-2xl border border-[#24252d] bg-[#141418] p-6"
            >
              {supportSent ? (
                <div className="flex items-center gap-3 py-6 text-emerald-300">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <div>
                    <div className="text-sm font-bold">Support Ticket Recorded</div>
                    <div className="text-xs text-slate-400">
                      Thank you, {supportForm.name || 'Player'}. Your message regarding {supportForm.topic} has been logged.
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Your Name"
                      value={supportForm.name}
                      onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })}
                      className="rounded-xl border border-[#24252d] bg-[#0b0c12] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email Address"
                      value={supportForm.email}
                      onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })}
                      className="rounded-xl border border-[#24252d] bg-[#0b0c12] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                  <select
                    value={supportForm.topic}
                    onChange={(e) => setSupportForm({ ...supportForm, topic: e.target.value })}
                    className="w-full rounded-xl border border-[#24252d] bg-[#0b0c12] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  >
                    <option>Install / 2GB RAM Help</option>
                    <option>Performance / FPS Issue</option>
                    <option>3D Asset / Model Pipeline</option>
                    <option>General Feedback</option>
                  </select>
                  <textarea
                    required
                    rows={3}
                    placeholder="Describe your Android device model and feedback..."
                    value={supportForm.message}
                    onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })}
                    className="w-full rounded-xl border border-[#24252d] bg-[#0b0c12] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-xl bg-red-600 py-3 text-xs font-black tracking-wider text-white uppercase hover:bg-red-500"
                  >
                    Submit Support Request
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#24252d] py-6 text-center font-mono text-xs text-slate-500">
        DARK 3D · Sunny Open World Mobile Game &amp; Android Download Portal
      </footer>

      {/* Screenshot Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <img
            src={lightboxImg}
            alt="Screenshot Zoom"
            className="max-h-[88vh] max-w-5xl rounded-2xl border border-[#24252d] object-contain"
          />
        </div>
      )}

      {/* Admin Release Config Modal */}
      {showAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <form
            onSubmit={handleSaveAdmin}
            className="w-full max-w-md space-y-3 rounded-2xl border border-red-600/40 bg-[#111218] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#24252d] pb-3">
              <div className="flex items-center gap-2 text-sm font-black text-white uppercase">
                <Lock className="h-4 w-4 text-red-500" />
                <span>APK Release Dashboard</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAdmin(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block text-xs font-bold text-slate-300">
              Direct APK Download URL (GitHub Releases, Vercel Blob, S3)
              <input
                type="url"
                placeholder="https://example.com/releases/DARK-3D-v3.0.0.apk"
                value={draftRelease.apkUrl}
                onChange={(e) => setDraftRelease({ ...draftRelease, apkUrl: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-bold text-slate-300">
                Version
                <input
                  type="text"
                  value={draftRelease.version}
                  onChange={(e) => setDraftRelease({ ...draftRelease, version: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs font-bold text-slate-300">
                File Size
                <input
                  type="text"
                  value={draftRelease.size}
                  onChange={(e) => setDraftRelease({ ...draftRelease, size: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
                />
              </label>
            </div>

            <label className="block text-xs font-bold text-slate-300">
              Update Notes
              <textarea
                rows={3}
                value={draftRelease.changelog}
                onChange={(e) => setDraftRelease({ ...draftRelease, changelog: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
              />
            </label>

            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-red-600 py-2.5 text-xs font-black tracking-wider text-white uppercase hover:bg-red-500"
            >
              Save Release Configuration
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
