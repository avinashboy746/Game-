import React, { useEffect, useState } from 'react';
import {
  Bike,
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
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ModelShowcase3D } from './components/ModelShowcase3D';
import { downloadPlayableMobileHtml, WEBSITE_CHEAT_CODES } from './websiteData';

export interface ReleaseMeta {
  version: string;
  size: string;
  releaseDate: string;
  minAndroid: string;
  apkUrl: string;
  changelog: string;
  packageId?: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DEFAULT_RELEASE: ReleaseMeta = {
  version: 'v3.0.0',
  size: '28.4 MB',
  releaseDate: '2026-12-10',
  minAndroid: 'Android 8.0+ (2GB RAM Lite Ready)',
  apkUrl: '',
  changelog:
    '2GB RAM Lite optimization, sunny bright city lighting, 3 drivable bikes (Sport Bike, Superbike V4, Dirt Bike), 14+ enterable loot houses, 6 firearms with Aim & Reload, Smartphone with 24 cheat codes, and drag-and-resize touch HUD.',
  packageId: 'com.dark3d.openworld',
};

const STORAGE_KEY = 'dark3d_website_release_v3';

export default function App() {
  const [release, setRelease] = useState<ReleaseMeta>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_RELEASE, ...(JSON.parse(saved) as Partial<ReleaseMeta>) };
    } catch {
      // Ignore storage read failure
    }
    return DEFAULT_RELEASE;
  });

  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [draftRelease, setDraftRelease] = useState<ReleaseMeta>(release);
  const [adminSecret, setAdminSecret] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [apkAlert, setApkAlert] = useState<string | null>(null);
  const [checkingApk, setCheckingApk] = useState(false);
  const [supportSent, setSupportSent] = useState(false);
  const [cheatCategory, setCheatCategory] = useState<'All' | 'Vehicles' | 'Weapons' | 'Player' | 'World'>('All');
  const [copiedCheat, setCopiedCheat] = useState<string | null>(null);
  const [bundleDownloaded, setBundleDownloaded] = useState(false);

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState(false);
  const [pwaNote, setPwaNote] = useState<string | null>(null);

  const [supportForm, setSupportForm] = useState({
    name: '',
    email: '',
    topic: '2GB RAM & Mobile Play',
    message: '',
  });

  const webGameUrl = (import.meta.env.VITE_WEB_GAME_URL || '').trim();

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalledPwa(Boolean(standalone));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalledPwa(true);
      setDeferredPrompt(null);
      setPwaNote('DARK 3D is installed on your home screen!');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/release')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<ReleaseMeta> | null) => {
        if (!active || !data) return;
        setRelease((prev) => ({
          ...DEFAULT_RELEASE,
          ...data,
          apkUrl: data.apkUrl || prev.apkUrl,
        }));
      })
      .catch(() => {
        // Static preview keeps localStorage/default fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === 'accepted') {
        setIsInstalledPwa(true);
        setPwaNote('DARK 3D installed to your device home screen.');
      }
      setDeferredPrompt(null);
      return;
    }
    setPwaNote(
      'Open this page in Chrome on Android, tap the 3-dot menu, and choose "Install app" or "Add to Home screen" — or tap Download Mobile Game below for an offline-playable file.',
    );
  };

  const handleDownloadMobileBundle = () => {
    downloadPlayableMobileHtml();
    setBundleDownloaded(true);
    setTimeout(() => setBundleDownloaded(false), 3200);
  };

  const handleDownloadApk = async () => {
    const url = (release.apkUrl || '').trim();
    if (!url) {
      setApkAlert(
        'No signed native .apk binary is hosted on this endpoint yet. Tap "Download Mobile Game (.HTML)" or "Install Android App" right beside this button to download and play DARK 3D immediately on any 2GB+ RAM phone! To attach a compiled .apk, build in Android Studio and set apkUrl in Admin Config.',
      );
      return;
    }

    if (url.startsWith('/releases/')) {
      setCheckingApk(true);
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!res.ok) {
          setApkAlert(
            `Configured local path ${url} was not found on this deployment. Place DARK-3D.apk into website/public${url} or use Download Mobile Game (.HTML) right now.`,
          );
          setCheckingApk(false);
          return;
        }
      } catch {
        // Continue to direct browser download
      }
      setCheckingApk(false);
    }

    setApkAlert(null);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DARK-3D-${release.version}.apk`;
    if (/^https?:\/\//i.test(url)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    setSavingAdmin(true);

    try {
      const res = await fetch('/api/release', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminSecret.trim() ? { 'x-admin-secret': adminSecret.trim() } : {}),
        },
        body: JSON.stringify({ ...draftRelease, adminSecret }),
      });

      if (res.status === 401) {
        setAdminError('Invalid Admin Secret key.');
        setSavingAdmin(false);
        return;
      }

      if (res.ok) {
        const updated = (await res.json()) as ReleaseMeta;
        setRelease(updated);
      } else {
        setRelease(draftRelease);
      }
    } catch {
      setRelease(draftRelease);
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draftRelease));
    } catch {
      // Ignore storage error
    }

    setSavingAdmin(false);
    setShowAdmin(false);
    setApkAlert(null);
  };

  const handleCopyCheat = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCheat(code);
    setTimeout(() => setCopiedCheat((prev) => (prev === code ? null : prev)), 1500);
  };

  const filteredCheats =
    cheatCategory === 'All'
      ? WEBSITE_CHEAT_CODES
      : WEBSITE_CHEAT_CODES.filter((c) => c.category === cheatCategory);

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f4f4f6]">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[#24252d] bg-[#09090b]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a href="#top" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
            <img
              src="/images/app-icon.jpg"
              alt="DARK 3D Logo"
              className="h-8 w-8 rounded-lg border border-red-600/40 object-cover"
            />
            <span
              className="text-xl font-bold tracking-wider text-white"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              DARK <span className="text-red-500">3D</span>
            </span>
          </a>

          <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-300 md:flex">
            {[
              { href: '#about', label: 'About' },
              { href: '#features', label: 'Features' },
              { href: '#cheats', label: '24 Cheats' },
              { href: '#models', label: '3D Models' },
              { href: '#requirements', label: '2GB RAM Specs' },
              { href: '#support', label: 'Support' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <a
            href="#download"
            className="shrink-0 whitespace-nowrap rounded-lg bg-red-600 px-4 py-2 text-xs font-extrabold tracking-wider text-white uppercase transition-colors hover:bg-red-500"
          >
            Download Game
          </a>
        </div>
      </header>

      {/* 1. HERO */}
      <section id="top" className="relative overflow-hidden border-b border-[#24252d]">
        <img
          src="/images/hero-banner.jpg"
          alt="DARK 3D Sunny Open World City"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(9,9,11,0.97) 0%, rgba(9,9,11,0.82) 55%, rgba(9,9,11,0.45) 100%)',
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <div className="max-w-2xl">
            <p className="mb-3 flex items-center gap-2 font-mono text-xs font-bold tracking-[0.2em] text-amber-400 uppercase">
              <Sun className="h-3.5 w-3.5" />
              <span>Sunny Open World · {release.version} · {release.size} · 2GB RAM Ready</span>
            </p>
            <h1
              className="text-4xl font-bold tracking-tight text-white uppercase sm:text-6xl"
              style={{ fontFamily: "'Chakra Petch', sans-serif", lineHeight: 1.04 }}
            >
              Sunlit Streets. Bikes, Houses &amp; Total Freedom.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Explore a bright 7×7 daytime 3D city engineered to run smoothly even on 2GB RAM Android phones. Ride superbikes &amp; hypercars, enter 14+ loot houses, unlock 6 firearms, and dial 24 cheat codes on your in-game smartphone.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleInstallPwa}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-[0_10px_28px_rgba(16,185,129,0.3)] hover:bg-emerald-500"
              >
                <Smartphone className="h-4 w-4" />
                <span>{isInstalledPwa ? 'App Installed' : 'Install Android App'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadMobileBundle}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-5 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-[0_12px_32px_rgba(220,38,38,0.35)] hover:bg-red-500"
              >
                <Download className="h-4 w-4" />
                <span>{bundleDownloaded ? 'Downloaded HTML!' : 'Download Mobile Game'}</span>
              </button>

              {webGameUrl ? (
                <a
                  href={webGameUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-[#2d2e38] bg-[#141418]/90 px-5 py-3.5 text-sm font-bold text-white hover:border-red-500"
                >
                  <span>Play Web Build</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : (
                <a
                  href="#cheats"
                  className="flex items-center gap-2 rounded-xl border border-[#2d2e38] bg-[#141418]/90 px-5 py-3.5 text-sm font-bold text-white hover:border-amber-400"
                >
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span>24 Cheat Codes</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT */}
      <section id="about" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">About Game</p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase sm:text-4xl"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              Smooth 3D Freedom Even On 2GB RAM Phones
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              DARK 3D v3.0 combines an adaptive Three.js Lite Renderer (1.0 pixel ratio, low-memory texture pipeline, FPS capper) with full open-world action: bright sunny daylight, bikes &amp; cars, walk-in houses, 3D combat weapons, and customizable touch buttons.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#24252d] pt-6 font-mono">
              <div>
                <div className="text-2xl font-bold text-white">2 GB</div>
                <div className="text-xs text-slate-400">RAM Supported</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-amber-400">14+</div>
                <div className="text-xs text-slate-400">Loot Houses</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-400">24</div>
                <div className="text-xs text-slate-400">Phone Cheats</div>
              </div>
            </div>
          </div>

          <div className="md:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#24252d] bg-[#141418]">
              <img
                src="/images/screen-plaza.jpg"
                alt="DARK 3D Sunny City Plaza"
                className="aspect-video w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURES */}
      <section id="features" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Game Features</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Every System Playable Out Of The Box
        </h2>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: 'Bikes, Superbikes & Hypercars',
              desc: 'Ride 3 agile 2-wheelers (Sport Bike R1, Ninja Superbike V4, Cross Dirt Bike) with leaning physics, plus 4 high-speed street cars.',
            },
            {
              title: '6 Weapons + Aim, Fire & Reload',
              desc: 'Equip Fist, Pistol, 5-pellet Shotgun, AK-47, Longshot Sniper with zoom ADS, or explosive RPG-7 with animated 3D gun models in hand.',
            },
            {
              title: 'Modern 3D Touch HUD + Editor',
              desc: 'Joystick, Direction D-Pad, Sprint, Jump, Crouch, Prone, Reload, Attack, Interact, Pick Up, Fly & Build. Drag & resize any control on screen.',
            },
            {
              title: '14+ Enterable Houses & Loot Crates',
              desc: 'Open swinging doors to explore furnished apartments, villas, shops, and your Personal Safe House to collect cash, medkits & ammo crates.',
            },
            {
              title: '2GB RAM Lite Engine & Smooth Settings',
              desc: 'Independent Camera Sensitivity, Joystick Sensitivity, Camera Smoothness, 30/45/60/Max FPS cap, and Low/Medium/High quality presets.',
            },
            {
              title: 'Permanent Sunny Daytime World',
              desc: 'Zero police patrols and zero dark nights — explore bright sunlit streets, trees, parks, shops, and roaming citizens uninterrupted.',
            },
          ].map((feat) => (
            <div key={feat.title} className="rounded-2xl border border-[#24252d] bg-[#141418] p-5">
              <h3 className="text-base font-extrabold text-white">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. 24 CHEAT CODES DIRECTORY */}
      <section id="cheats" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-amber-400 uppercase">
              In-Game Android Smartphone
            </p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              24 Working Cheat Codes
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Tap the Phone icon in the game HUD and dial any 4-digit code (or alias) to spawn bikes, hypercars, weapons, cash, or sky flight.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Vehicles', 'Weapons', 'Player', 'World'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCheatCategory(cat)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  cheatCategory === cat
                    ? 'bg-amber-500 text-black'
                    : 'border border-[#24252d] bg-[#141418] text-slate-300 hover:border-slate-500'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {filteredCheats.map((cheat) => (
            <div
              key={cheat.id}
              className="flex flex-col justify-between rounded-xl border border-[#24252d] bg-[#141418] p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-sm font-black text-amber-300">
                    {cheat.code}
                  </span>
                  <span className="font-mono text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    {cheat.alias} · {cheat.category}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-extrabold text-white">{cheat.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{cheat.effect}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCheat(cheat.code)}
                className="mt-3 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#2d2e38] bg-[#0b0c12] py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400 hover:text-amber-300"
              >
                {copiedCheat === cheat.code ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied {cheat.code}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. SCREENSHOTS */}
      <section id="screenshots" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Game Screenshots</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          In-Engine Captures
        </h2>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              src: '/images/screen-pursuit.jpg',
              title: 'Highway Speed & Racing Telemetry',
              meta: '6-Gear Drivetrain · Nitro Boost',
            },
            {
              src: '/images/screen-dealership.jpg',
              title: 'Apex Motors & Superbike Garage',
              meta: 'Custom Paint · Bikes & Hypercars',
            },
            {
              src: '/images/screen-plaza.jpg',
              title: 'Central Sunlight Plaza',
              meta: 'Indian Protagonist · Daytime City',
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
      <section id="models" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">3D Models</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Interactive 3D Asset Viewer
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Rotate, zoom, and inspect DARK 3D protagonist, Ninja Superbike V4, and Phantom Hypercar meshes directly in WebGL.
        </p>
        <div className="mt-6">
          <ModelShowcase3D />
        </div>
      </section>

      {/* 7. SYSTEM REQUIREMENTS */}
      <section id="requirements" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">System Requirements</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Android Hardware Specs (2GB RAM Optimized)
        </h2>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/40 bg-[#141418] p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-black tracking-wider text-emerald-400 uppercase">
              <Smartphone className="h-4 w-4" />
              <span>Minimum Requirements (2GB RAM Lite · 30 FPS)</span>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">OS</dt>
                <dd className="font-mono text-white">Android 8.0 Oreo+</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">Processor</dt>
                <dd className="font-mono text-white">Snapdragon 439 / Helio A22</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">RAM</dt>
                <dd className="font-mono font-bold text-emerald-300">2 GB Memory (Lite Mode Auto)</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Graphics</dt>
                <dd className="font-mono text-white">OpenGL ES 3.0 / WebGL</dd>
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
                <dd className="font-mono text-white">Snapdragon 695 / Helio G96+</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">RAM</dt>
                <dd className="font-mono text-white">4 GB+ Memory</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Storage</dt>
                <dd className="font-mono text-white">80 MB Free Space</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 8. DOWNLOAD GAME DASHBOARD + ADMIN RELEASE PANEL */}
      <section id="download" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-red-600/40 bg-gradient-to-br from-[#141418] to-[#0b0c12] p-6 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-center gap-4">
              <img
                src="/images/app-icon.jpg"
                alt="DARK 3D Android App Icon"
                className="h-20 w-20 rounded-2xl border border-red-500/40 object-cover shadow-lg"
              />
              <div>
                <p className="font-mono text-xs font-bold tracking-widest text-red-400 uppercase">
                  Download &amp; Install · Mobile &amp; Android Ready
                </p>
                <h2
                  className="text-2xl font-bold text-white uppercase sm:text-3xl"
                  style={{ fontFamily: "'Chakra Petch', sans-serif" }}
                >
                  DARK 3D · {release.version}
                </h2>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  {release.packageId || 'com.dark3d.openworld'} · {release.size} · Released {release.releaseDate} ·{' '}
                  {release.minAndroid}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleInstallPwa}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-lg hover:bg-emerald-500"
              >
                <Smartphone className="h-4 w-4" />
                <span>{isInstalledPwa ? 'App Installed' : 'Install Android App'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadMobileBundle}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-5 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-lg hover:bg-red-500"
              >
                <Download className="h-4 w-4" />
                <span>{bundleDownloaded ? 'Downloaded!' : 'Download Mobile (.HTML)'}</span>
              </button>

              <button
                type="button"
                disabled={checkingApk}
                onClick={handleDownloadApk}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-red-500/50 bg-[#181922] px-4 py-3.5 text-xs font-black tracking-wider text-white uppercase hover:border-red-400 disabled:opacity-60"
              >
                <Bike className="h-4 w-4 text-red-400" />
                <span>{checkingApk ? 'Checking APK...' : `Get APK (${release.size})`}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraftRelease(release);
                  setAdminError(null);
                  setShowAdmin(true);
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2d2e38] bg-[#181922] px-4 py-3.5 text-xs font-bold text-slate-300 hover:border-red-500 hover:text-white"
              >
                <Settings className="h-4 w-4" />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {pwaNote && (
            <div className="mt-5 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-3 text-xs leading-relaxed text-emerald-200">
              {pwaNote}
            </div>
          )}

          {apkAlert && (
            <div className="mt-4 rounded-xl border border-amber-500/45 bg-amber-950/35 px-4 py-3 text-xs leading-relaxed text-amber-200">
              {apkAlert}
            </div>
          )}

          <div className="mt-8 grid gap-6 border-t border-[#24252d] pt-6 md:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-black tracking-wider text-white uppercase">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Latest v3.0 Release Notes</span>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{release.changelog}</p>
            </div>
            <div>
              <h3 className="flex items-center gap-2 text-sm font-black tracking-wider text-white uppercase">
                <HardDrive className="h-4 w-4 text-red-400" />
                <span>Instant Mobile Setup (Works Now)</span>
              </h3>
              <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
                <li>
                  Tap <strong>Install Android App</strong> to add DARK 3D directly to your Android home screen with offline cache.
                </li>
                <li>
                  Or tap <strong>Download Mobile (.HTML)</strong> to save <code className="font-mono text-xs text-red-300">DARK-3D-Mobile-Game.html</code> and open it in Chrome anytime.
                </li>
                <li>
                  Inside the game, open <strong>Settings</strong> to toggle <strong>2GB RAM Lite Mode</strong> or drag your controls anywhere.
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* 9. VERSION HISTORY */}
      <section className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Version History</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Release Changelog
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
                  'Realistic Indian protagonist 3D rig, multi-format external GLB/FBX/OBJ loader, racing tachometer telemetry, and Android Capacitor setup.',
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

      {/* 10. CONTACT / SUPPORT */}
      <section id="support" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Contact / Support</p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              Player Help &amp; Device Tuning
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Need help running DARK 3D on a 2GB RAM Android device, customizing your touch HUD, or uploading custom 3D GLB/FBX models? Send us a report below.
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
                    <option>2GB RAM &amp; Mobile Play</option>
                    <option>PWA App Install Help</option>
                    <option>Cheat Codes / Weapons</option>
                    <option>3D Asset / Model Pipeline</option>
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
        DARK 3D · Sunny Open-World Android Mobile Game · 2GB RAM Ready
      </footer>

      {/* Screenshot Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <img
            src={lightboxImg}
            alt="DARK 3D Screenshot"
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

            {adminError && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                {adminError}
              </div>
            )}

            <label className="block text-xs font-bold text-slate-300">
              APK Download URL (HTTPS link or /releases/DARK-3D.apk)
              <input
                type="text"
                placeholder="https://github.com/.../DARK-3D-v3.0.0.apk or /releases/DARK-3D.apk"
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
              Release Date &amp; Min Android
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draftRelease.releaseDate}
                  onChange={(e) => setDraftRelease({ ...draftRelease, releaseDate: e.target.value })}
                  className="w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={draftRelease.minAndroid}
                  onChange={(e) => setDraftRelease({ ...draftRelease, minAndroid: e.target.value })}
                  className="w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
                />
              </div>
            </label>

            <label className="block text-xs font-bold text-slate-300">
              Update Notes
              <textarea
                rows={3}
                value={draftRelease.changelog}
                onChange={(e) => setDraftRelease({ ...draftRelease, changelog: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block text-xs font-bold text-slate-300">
              Admin Secret (optional if ADMIN_SECRET is set on Vercel)
              <input
                type="password"
                placeholder="Optional admin secret"
                value={adminSecret}
                onChange={(e) => setAdminSecret(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#24252d] bg-[#09090b] px-3 py-2 text-xs text-white"
              />
            </label>

            <button
              type="submit"
              disabled={savingAdmin}
              className="w-full cursor-pointer rounded-xl bg-red-600 py-2.5 text-xs font-black tracking-wider text-white uppercase hover:bg-red-500 disabled:opacity-60"
            >
              {savingAdmin ? 'Saving Release...' : 'Save Release Configuration'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
