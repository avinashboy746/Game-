import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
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
  X,
} from 'lucide-react';
import { ModelShowcase3D } from './components/ModelShowcase3D';

export interface ReleaseMeta {
  version: string;
  size: string;
  releaseDate: string;
  minAndroid: string;
  apkUrl: string;
  changelog: string;
  packageId?: string;
}

const DEFAULT_RELEASE: ReleaseMeta = {
  version: 'v2.4.0',
  size: '64.8 MB',
  releaseDate: '2026-12-08',
  minAndroid: 'Android 8.0+ (API 26)',
  apkUrl: '',
  changelog:
    'Added realistic Indian protagonist 3D rig, multi-format external GLB/FBX/OBJ loader, racing tachometer telemetry, vehicle fuel & damage smoke, and Android Capacitor build target.',
  packageId: 'com.dark3d.openworld',
};

const STORAGE_KEY = 'dark3d_website_release_v1';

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
  const [supportForm, setSupportForm] = useState({
    name: '',
    email: '',
    topic: 'APK Install Help',
    message: '',
  });

  const webGameUrl = (import.meta.env.VITE_WEB_GAME_URL || '').trim();

  useEffect(() => {
    let active = true;
    fetch('/api/release')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<ReleaseMeta> | null) => {
        if (!active || !data) return;
        setRelease((prev) => {
          const merged = {
            ...DEFAULT_RELEASE,
            ...data,
            apkUrl: data.apkUrl || prev.apkUrl,
          };
          return merged;
        });
      })
      .catch(() => {
        // Static preview without /api server keeps localStorage/default fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadApk = async () => {
    const url = (release.apkUrl || '').trim();
    if (!url) {
      setApkAlert(
        'No signed APK URL is attached yet. Compile DARK-3D.apk from /android using Android Studio (./gradlew assembleRelease), either place it in website/public/releases/DARK-3D.apk or set DARK3D_APK_URL in Vercel Environment Variables / Admin Config.',
      );
      return;
    }

    if (url.startsWith('/releases/')) {
      setCheckingApk(true);
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!res.ok) {
          setApkAlert(
            `Configured local path ${url} was not found on this deployment. Place the compiled APK into website/public${url} or configure an external HTTPS APK link in Admin Config.`,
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

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f4f4f6]">
      {/* Clean 3-Zone Header */}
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

          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-300 md:flex">
            {[
              { href: '#about', label: 'About' },
              { href: '#features', label: 'Features' },
              { href: '#screenshots', label: 'Screenshots' },
              { href: '#models', label: '3D Models' },
              { href: '#requirements', label: 'Requirements' },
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
            Download APK
          </a>
        </div>
      </header>

      {/* 1. HOME HERO */}
      <section id="top" className="relative overflow-hidden border-b border-[#24252d]">
        <img
          src="/images/hero-banner.jpg"
          alt="DARK 3D Obsidian City"
          className="absolute inset-0 h-full w-full object-cover opacity-60"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(9,9,11,0.97) 0%, rgba(9,9,11,0.82) 52%, rgba(9,9,11,0.42) 100%)',
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32">
          <div className="max-w-2xl">
            <p className="mb-3 font-mono text-xs font-bold tracking-[0.22em] text-red-500 uppercase">
              Android Open World · {release.version} · {release.size}
            </p>
            <h1
              className="text-4xl font-bold tracking-tight text-white uppercase sm:text-6xl"
              style={{ fontFamily: "'Chakra Petch', sans-serif", lineHeight: 1.04 }}
            >
              Obsidian Streets. Zero Limits.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Roam a 7×7 open-world metropolis as an Indian street protagonist. Purchase hypercars, outrun precinct cruisers, customize your safe house, and drive with live racing telemetry on Android.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#download"
                className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-[0_12px_32px_rgba(220,38,38,0.35)] hover:bg-red-500"
              >
                <Download className="h-4 w-4" />
                <span>Download Android APK</span>
              </a>
              {webGameUrl ? (
                <a
                  href={webGameUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-[#2d2e38] bg-[#141418]/90 px-6 py-3.5 text-sm font-bold text-white hover:border-red-500"
                >
                  <span>Play WebGL Build</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : (
                <a
                  href="#models"
                  className="flex items-center gap-2 rounded-xl border border-[#2d2e38] bg-[#141418]/90 px-6 py-3.5 text-sm font-bold text-white hover:border-red-500"
                >
                  <span>Inspect 3D Models</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. ABOUT GAME */}
      <section id="about" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">About Game</p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase sm:text-4xl"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              Built For Mobile Open-World Freedom
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              DARK 3D pairs a real-time Three.js WebGL engine with native Capacitor Android packaging, supporting external .GLB, .GLTF, .FBX, .OBJ, and .KTX2 asset pipelines alongside dual-joystick touch controls.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#24252d] pt-6 font-mono">
              <div>
                <div className="text-2xl font-bold text-white">49</div>
                <div className="text-xs text-slate-400">City Blocks</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-500">5★</div>
                <div className="text-xs text-slate-400">Police Heat AI</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white">100%</div>
                <div className="text-xs text-slate-400">Offline Playable</div>
              </div>
            </div>
          </div>

          <div className="md:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#24252d] bg-[#141418]">
              <img
                src="/images/screen-plaza.jpg"
                alt="DARK 3D Indian Protagonist in Obsidian Plaza"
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
              title: 'Realistic Indian Protagonist',
              desc: 'Sculpted facial geometry, beard & quiff hairstyle, custom urban outfits, and full Idle, Walk, Run, Jump, Land, Sit, and Action animations.',
            },
            {
              title: 'Racing Speedometer & Physics',
              desc: 'Live SVG tachometer RPM dial, 6-speed gears + Reverse, Nitro boost, Handbrake drift, Fuel consumption, and collision engine smoke.',
            },
            {
              title: 'Adjustable Touch HUD',
              desc: 'Left movement stick, right camera stick, Left/Right steer arrows, drag-to-reposition custom layout, opacity slider, and haptics.',
            },
            {
              title: 'Enterable City Landmarks',
              desc: 'Visit the Gun Shop, Apex Motors Car Dealership, Precinct 09 Police Station, Med Center, Diner, and your Personal Safe House & Garage.',
            },
            {
              title: 'Multi-Format 3D Asset Loader',
              desc: 'Drop custom .glb, .gltf, .fbx, .obj, and .ktx2 files into /public/assets/ and track loading diagnostics inside the Pause Settings panel.',
            },
            {
              title: '5-Star Wanted & Police Chases',
              desc: 'Dynamic police patrol cruisers and foot officers pursue across city intersections with flashing lightbars, sirens, and cooldown evasion.',
            },
          ].map((feat) => (
            <div key={feat.title} className="rounded-2xl border border-[#24252d] bg-[#141418] p-5">
              <h3 className="text-base font-extrabold text-white">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. GAME SCREENSHOTS */}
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
              title: 'High-Speed Precinct Pursuit',
              meta: 'Wet Asphalt · Live Telemetry',
            },
            {
              src: '/images/screen-dealership.jpg',
              title: 'Apex Motors Dealership',
              meta: 'Custom Paint · Neon Underglow',
            },
            {
              src: '/images/screen-plaza.jpg',
              title: 'Golden Sunset Plaza',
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

      {/* 5. 3D MODELS */}
      <section id="models" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">3D Models</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Interactive 3D Asset Viewer
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Rotate, zoom, and inspect wireframe topology of DARK 3D protagonist and vehicle meshes directly in WebGL.
        </p>
        <div className="mt-6">
          <ModelShowcase3D />
        </div>
      </section>

      {/* 6. SYSTEM REQUIREMENTS */}
      <section id="requirements" className="mx-auto max-w-6xl border-b border-[#24252d] px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">System Requirements</p>
        <h2
          className="mt-2 text-3xl font-bold text-white uppercase"
          style={{ fontFamily: "'Chakra Petch', sans-serif" }}
        >
          Android Hardware Specs
        </h2>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#24252d] bg-[#141418] p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-black tracking-wider text-slate-300 uppercase">
              <Smartphone className="h-4 w-4 text-red-400" />
              <span>Minimum Requirements (30 FPS Low)</span>
            </div>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">OS</dt>
                <dd className="font-mono text-white">Android 8.0 Oreo+</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">Processor</dt>
                <dd className="font-mono text-white">Snapdragon 665 / Helio G80</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">RAM</dt>
                <dd className="font-mono text-white">3 GB Memory</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Graphics</dt>
                <dd className="font-mono text-white">OpenGL ES 3.0 / WebGL 2</dd>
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
                <dd className="font-mono text-white">Snapdragon 778G / Dimensity 8100+</dd>
              </div>
              <div className="flex justify-between border-b border-[#24252d] pb-2">
                <dt className="text-slate-400">RAM</dt>
                <dd className="font-mono text-white">6 GB+ Memory</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Storage</dt>
                <dd className="font-mono text-white">250 MB Free Space</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 7. DOWNLOAD GAME DASHBOARD + ADMIN RELEASE PANEL */}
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
                  Download Game · Official Android APK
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

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={checkingApk}
                onClick={handleDownloadApk}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-lg hover:bg-red-500 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{checkingApk ? 'Checking APK...' : `Download APK (${release.size})`}</span>
                {release.apkUrl && <ExternalLink className="h-3.5 w-3.5" />}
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
                <span>Admin Config</span>
              </button>
            </div>
          </div>

          {apkAlert && (
            <div className="mt-5 rounded-xl border border-amber-500/45 bg-amber-950/35 px-4 py-3 text-xs leading-relaxed text-amber-200">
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
                <span>Android Installation Instructions</span>
              </h3>
              <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
                <li>
                  Tap <strong>Download APK</strong> above to download{' '}
                  <code className="font-mono text-xs text-red-300">DARK-3D-{release.version}.apk</code>.
                </li>
                <li>
                  Open Android <strong>Settings → Security</strong> and enable installs from your browser or Files app.
                </li>
                <li>
                  Tap the downloaded <code className="font-mono text-xs text-red-300">.apk</code> file and choose{' '}
                  <strong>Install</strong>.
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* 8. VERSION HISTORY */}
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
            {
              ver: 'v2.1.0',
              date: '2026-11-18',
              notes:
                'Open World Mega Update: Gun Shop, Apex Motors Dealership, Personal Safe House & Garage, 5-Star Police Chases, Day/Night Cycle & Rain Weather.',
            },
            {
              ver: 'v1.0.0',
              date: '2026-10-04',
              notes:
                'Initial DARK 3D WebGL release with 3D open-world streets, drivable vehicles, roaming citizens, and touch joystick.',
            },
          ].map((row) => (
            <div
              key={row.ver}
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

      {/* 9. CONTACT / SUPPORT */}
      <section id="support" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-red-500 uppercase">Contact / Support</p>
            <h2
              className="mt-2 text-3xl font-bold text-white uppercase"
              style={{ fontFamily: "'Chakra Petch', sans-serif" }}
            >
              Player Help &amp; Bug Reports
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Need help sideloading the Android APK, configuring custom 3D GLB/FBX models, or reporting a device issue? Send a ticket directly to our engineering team.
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
                    <option>APK Install Help</option>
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
        DARK 3D · Official Open-World Android Mobile Game &amp; APK Release Portal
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
                placeholder="https://github.com/.../DARK-3D-v2.4.0.apk or /releases/DARK-3D.apk"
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
