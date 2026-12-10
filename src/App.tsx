import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { LoadingTitleScreen } from './components/LoadingTitleScreen';
import { MapMissionModal } from './components/MapMissionModal';
import { PauseSettingsModal } from './components/PauseSettingsModal';
import { PhoneModal } from './components/PhoneModal';
import { ShopModals } from './components/ShopModals';
import { WebsitePortalModal } from './components/WebsitePortalModal';
import { Dark3DGameEngine } from './game/gameEngine';
import { DEFAULT_BUTTON_OFFSETS, loadSaveData, resetSaveData } from './game/saveSystem';
import type {
  AssetDiagnosticItem,
  GamePhase,
  GameSettings,
  HudButtonOffsets,
  HudSnapshot,
  LoadingProgress,
  NotificationItem,
  OwnedCarRecord,
  SaveData,
} from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';
import { downloadDark3DProjectZip } from './utils/projectZip';
import { MultiplayerController } from '../multiplayer/multiplayer.js';
import { parseInviteFromUrl, loadSavedWorlds } from '../multiplayer/roomManager.js';
import {
  buildShareInviteUrl,
  copyText,
  MultiplayerMenuModal,
  MultiplayerTopRightBar,
  MultiplayerWorldPanels,
} from '../multiplayer/multiplayerUI.js';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  armor: 75,
  maxArmor: 100,
  stamina: 100,
  money: 3500,
  inVehicle: false,
  inBike: false,
  vehicleName: '',
  speedKmh: 0,
  telemetry: {
    speedKmh: 0,
    maxSpeedKmh: 120,
    rpm: 900,
    gear: 'N',
    fuel: 100,
    nitro: 100,
    nitroActive: false,
    handbrakeActive: false,
    reverseActive: false,
    engineHealth: 100,
    engineStatus: 'OK',
    speedWarning: false,
  },
  district: 'Central Sunlight Plaza',
  insideBuilding: null,
  isSitting: false,
  isCrouching: false,
  isProne: false,
  isFlying: false,
  isAiming: false,
  cameraMode: 'back',
  weather: 'clear',
  equippedWeaponId: 'pistol',
  equippedItemName: 'Pulse Pistol',
  weaponSlotIndex: 1,
  weaponAmmoInClip: 12,
  weaponClipSize: 12,
  weaponReserveAmmo: 60,
  isReloading: false,
  zoomLevel: 1,
  buildCount: 0,
  playerX: 0,
  playerZ: 16,
  playerYaw: Math.PI,
  cameraYaw: Math.PI,
  isSprinting: false,
  nearby: null,
  dialogue: null,
  activeMission: null,
  gpsTarget: null,
  blips: [],
  buildings: [],
  activeCheats: {
    superJump: false,
    superSpeed: false,
    moonGravity: false,
    infiniteAmmo: false,
    infiniteNitro: false,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Dark3DGameEngine | null>(null);

  const [initialSave] = useState<SaveData>(() => loadSaveData());
  const [saveData, setSaveData] = useState<SaveData>(initialSave);
  const [settings, setSettings] = useState<GameSettings>(initialSave.settings);
  const [phase, setPhase] = useState<GamePhase>('loading');
  const [progress, setProgress] = useState<LoadingProgress>({
    percent: 0,
    stage: 'Preparing DARK 3D Open World...',
    ready: false,
  });
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    money: initialSave.money,
    weather: initialSave.settings.weather,
  });

  const [activeShopModal, setActiveShopModal] = useState<'gun_shop' | 'dealership' | 'house_storage' | null>(null);
  const [mapModalTab, setMapModalTab] = useState<'map' | 'missions' | null>(null);
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [showWebsitePortal, setShowWebsitePortal] = useState(false);
  const [editingLayout, setEditingLayout] = useState(false);
  const [diagnostics, setDiagnostics] = useState<AssetDiagnosticItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const [mpInvitePrefill] = useState<{ worldId: string; inviteToken: string } | null>(() =>
    parseInviteFromUrl(),
  );
  const [showMpMenu, setShowMpMenu] = useState(false);
  const [showMpPlayersPanel, setShowMpPlayersPanel] = useState(false);
  const mpControllerRef = useRef<MultiplayerController | null>(null);
  const [mpState, setMpState] = useState(() => ({
    active: false,
    worldId: '',
    worldName: '',
    inviteToken: '',
    ownerId: '',
    selfId: '',
    selfName: '',
    isHost: false,
    maxPlayers: 8,
    players: [] as Array<any>,
    playerCount: 0,
    connectionStatus: 'disconnected',
    latencyMs: 0,
    chatMessages: [] as Array<any>,
    chatUnread: 0,
    chatOpen: false,
    savedWorlds: loadSavedWorlds(),
  }));

  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  const phaseRef = useRef<GamePhase>('loading');
  const readyRef = useRef(false);
  const overlayOpenRef = useRef(false);
  const hapticsRef = useRef(settings.hapticsEnabled);
  const inVehicleRef = useRef(hud.inVehicle);

  phaseRef.current = phase;
  readyRef.current = progress.ready;
  overlayOpenRef.current = Boolean(
    activeShopModal ||
      mapModalTab ||
      showWebsitePortal ||
      showPhoneModal ||
      showInventoryModal ||
      showMpMenu ||
      showMpPlayersPanel ||
      mpState.chatOpen,
  );
  hapticsRef.current = settings.hapticsEnabled;
  inVehicleRef.current = hud.inVehicle;

  const dragPointerId = useRef<number | null>(null);
  const lastPointer = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysHeld = useRef<Set<string>>(new Set());
  const mobileJoyMove = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mobileSprint = useRef<boolean>(false);
  const notifIdRef = useRef(1);

  const triggerHaptic = useCallback((style: 'light' | 'medium' | 'heavy') => {
    if (!hapticsRef.current) return;
    if (Capacitor.isNativePlatform()) {
      const mapped =
        style === 'heavy'
          ? ImpactStyle.Heavy
          : style === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Light;
      Haptics.impact({ style: mapped }).catch(() => {});
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ms = style === 'heavy' ? 28 : style === 'medium' ? 16 : 9;
      navigator.vibrate(ms);
    }
  }, []);

  const pushNotification = useCallback((text: string, tone: NotificationItem['tone']) => {
    const id = notifIdRef.current++;
    setNotifications((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const syncMovementToEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const keys = keysHeld.current;
    let kx = 0;
    let ky = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;

    const mx = kx !== 0 ? kx : mobileJoyMove.current.x;
    const my = ky !== 0 ? ky : mobileJoyMove.current.y;
    engine.setMoveInput(mx, my);
    engine.setSprint(keys.has('ShiftLeft') || keys.has('ShiftRight') || mobileSprint.current);
  }, []);

  const handleInstallPwa = useCallback(async () => {
    const res = await promptInstall();
    if (res === 'accepted') {
      pushNotification('DARK 3D Installed to Home Screen!', 'money');
    } else if (res === 'unavailable') {
      pushNotification('Use browser menu -> Add to Home screen / Install App', 'info');
    }
  }, [promptInstall, pushNotification]);

  const handleBackAction = useCallback(() => {
    if (showMpMenu) {
      setShowMpMenu(false);
      return;
    }
    if (showMpPlayersPanel) {
      setShowMpPlayersPanel(false);
      return;
    }
    if (mpState.chatOpen) {
      mpControllerRef.current?.setChatOpen(false);
      return;
    }
    if (showWebsitePortal) {
      setShowWebsitePortal(false);
      return;
    }
    if (showPhoneModal) {
      setShowPhoneModal(false);
      return;
    }
    if (showInventoryModal) {
      setShowInventoryModal(false);
      return;
    }
    if (activeShopModal) {
      setActiveShopModal(null);
      return;
    }
    if (mapModalTab) {
      setMapModalTab(null);
      return;
    }
    if (editingLayout) {
      setEditingLayout(false);
      return;
    }
    if (phaseRef.current === 'playing') {
      if (inVehicleRef.current) {
        engineRef.current?.exitVehicleAction();
        return;
      }
      engineRef.current?.setPhase('paused');
      setPhase('paused');
      return;
    }
    if (phaseRef.current === 'paused') {
      engineRef.current?.setPhase('playing');
      setPhase('playing');
    }
  }, [
    activeShopModal,
    editingLayout,
    mapModalTab,
    mpState.chatOpen,
    showInventoryModal,
    showMpMenu,
    showMpPlayersPanel,
    showPhoneModal,
    showWebsitePortal,
  ]);

  // Native Android Fullscreen StatusBar & Splash initialization
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.hide().catch(() => {});
    const subPromise = CapApp.addListener('backButton', () => {
      if (
        showMpMenu ||
        showMpPlayersPanel ||
        mpState.chatOpen ||
        showWebsitePortal ||
        showPhoneModal ||
        showInventoryModal ||
        activeShopModal ||
        mapModalTab ||
        editingLayout ||
        phaseRef.current === 'playing' ||
        phaseRef.current === 'paused'
      ) {
        handleBackAction();
        return;
      }
      CapApp.minimizeApp().catch(() => {});
    });

    return () => {
      subPromise.then((h) => h.remove()).catch(() => {});
    };
  }, [activeShopModal, editingLayout, handleBackAction, mapModalTab, mpState.chatOpen, showInventoryModal, showMpMenu, showMpPlayersPanel, showPhoneModal, showWebsitePortal]);

  useEffect(() => {
    const mp = new MultiplayerController({
      onStateChange: (nextState: any) => setMpState(nextState),
      onNotify: pushNotification,
      onSnapshotReady: (snapshot: any) => {
        engineRef.current?.syncMultiplayerVehicles(snapshot?.vehicles || []);
      },
      onKicked: (reason: string) => {
        setShowMpPlayersPanel(false);
        engineRef.current?.setMultiplayerMode(false);
        engineRef.current?.setPhase('title');
        setPhase('title');
        pushNotification(reason || 'Removed from world.', 'warn');
      },
    });
    mpControllerRef.current = mp;
    setMpState(mp.getUiState());

    const container = mountRef.current;
    if (!container) return;

    const engine = new Dark3DGameEngine(container, initialSave, {
      onLoadingProgress: (p) => {
        setProgress(p);
        if (p.ready && phaseRef.current === 'loading') {
          setPhase('title');
          setDiagnostics(engine.getAssetDiagnostics());
          if (mpInvitePrefill?.worldId) {
            setShowMpMenu(true);
          }
          if (Capacitor.isNativePlatform()) {
            SplashScreen.hide().catch(() => {});
          }
        }
      },
      onHudUpdate: (snapshot) => setHud(snapshot),
      onSaveUpdate: (s) => setSaveData(s),
      onNotify: pushNotification,
      onOpenModal: (modal) => {
        keysHeld.current.clear();
        syncMovementToEngine();
        setActiveShopModal(modal);
      },
      onHaptic: triggerHaptic,
    });
    engineRef.current = engine;

    return () => {
      mp.leaveWorld({ skipApi: true }).catch(() => {});
      engine.dispose();
      engineRef.current = null;
    };
  }, [initialSave, mpInvitePrefill, pushNotification, syncMovementToEngine, triggerHaptic]);

  const handlePlay = useCallback(() => {
    if (!readyRef.current) return;
    setShowWebsitePortal(false);
    setShowMpMenu(false);
    if (mpControllerRef.current?.active) {
      mpControllerRef.current.leaveWorld().catch(() => {});
    }
    engineRef.current?.setMultiplayerMode(false);
    engineRef.current?.setPhase('playing');
    setPhase('playing');
  }, []);

  const enterMultiplayerWorld = useCallback(
    (nextState: any) => {
      const mp = mpControllerRef.current;
      if (!mp || !engineRef.current) return;
      engineRef.current.setMultiplayerMode(true, mp, {
        selfId: nextState.selfId,
        players: nextState.players,
        vehicles: mp.serverVehiclesSnapshot,
      });
      setShowMpMenu(false);
      setShowWebsitePortal(false);
      engineRef.current.setPhase('playing');
      setPhase('playing');
      pushNotification(`Joined Online World ${nextState.worldId}`, 'money');
    },
    [pushNotification],
  );

  const handleCreateWorld = useCallback(
    async (opts: { hostName: string; worldName: string; maxPlayers: number }) => {
      const mp = mpControllerRef.current;
      if (!mp) throw new Error('Multiplayer engine not ready.');
      const nextState = await mp.createWorld(opts);
      enterMultiplayerWorld(nextState);
    },
    [enterMultiplayerWorld],
  );

  const handleJoinWorld = useCallback(
    async (opts: {
      worldId: string;
      playerName: string;
      inviteToken?: string;
      existingPlayerId?: string;
      existingPlayerToken?: string;
    }) => {
      const mp = mpControllerRef.current;
      if (!mp) throw new Error('Multiplayer engine not ready.');
      const nextState = await mp.joinWorld(opts);
      enterMultiplayerWorld(nextState);
    },
    [enterMultiplayerWorld],
  );

  const handleLeaveMultiplayer = useCallback(async () => {
    setShowMpPlayersPanel(false);
    await mpControllerRef.current?.leaveWorld();
    engineRef.current?.setMultiplayerMode(false);
    engineRef.current?.setPhase('title');
    setPhase('title');
    pushNotification('Left Multiplayer World', 'info');
  }, [pushNotification]);

  const handleCopyWorldId = useCallback(async () => {
    if (!mpState.worldId) return;
    await copyText(mpState.worldId);
    pushNotification(`Copied World ID: ${mpState.worldId}`, 'info');
  }, [mpState.worldId, pushNotification]);

  const handleCopyInvite = useCallback(async () => {
    if (!mpState.worldId) return;
    const link = buildShareInviteUrl(mpState.worldId, mpState.inviteToken);
    await copyText(link);
    pushNotification('Copied Invite Link!', 'money');
  }, [mpState.inviteToken, mpState.worldId, pushNotification]);

  const handlePause = useCallback(() => {
    keysHeld.current.clear();
    syncMovementToEngine();
    setEditingLayout(false);
    engineRef.current?.setPhase('paused');
    setPhase('paused');
  }, [syncMovementToEngine]);

  const handleResume = useCallback(() => {
    engineRef.current?.setPhase('playing');
    setPhase('playing');
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.unlockAudio();
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    engineRef.current?.unlockAudio();
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleUpdateOffsets = useCallback((patch: Partial<HudButtonOffsets>) => {
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        buttonOffsets: { ...prev.buttonOffsets, ...patch },
      };
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleResetOffsets = useCallback(() => {
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        hudLayout: 'default',
        buttonScale: 1.0,
        buttonOffsets: { ...DEFAULT_BUTTON_OFFSETS },
      };
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSaveData(fresh);
    setSettings(fresh.settings);
    engineRef.current?.applyLoadedSaveData(fresh);
    pushNotification('Save Data Reset to Fresh Start', 'info');
    handleResume();
  }, [handleResume, pushNotification]);

  const handleDownloadZip = useCallback(async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      const buffers = engineRef.current?.getGlbBuffers() ?? null;
      await downloadDark3DProjectZip(buffers);
      pushNotification('Mobile Game Bundle Downloaded!', 'money');
    } finally {
      setDownloadingZip(false);
    }
  }, [downloadingZip, pushNotification]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        phaseRef.current === 'title' &&
        readyRef.current &&
        !showWebsitePortal &&
        !showMpMenu &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handlePlay();
        return;
      }

      if (e.code === 'Escape') {
        handleBackAction();
        return;
      }

      if (phaseRef.current !== 'playing' || overlayOpenRef.current) return;

      if (!keysHeld.current.has(e.code)) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (inVehicleRef.current) {
            engineRef.current?.setDrivingControls({ handbrake: true });
          } else {
            engineRef.current?.triggerJump();
          }
        }
        if (e.code === 'KeyN' || e.code === 'ShiftLeft') {
          if (inVehicleRef.current) engineRef.current?.setDrivingControls({ nitro: true });
        }
        if (e.code === 'KeyE' || e.code === 'KeyF') {
          engineRef.current?.triggerInteract();
        }
        if (e.code === 'KeyJ') {
          engineRef.current?.triggerAction();
        }
        if (e.code === 'KeyR') {
          engineRef.current?.reloadWeapon();
        }
        if (e.code === 'KeyQ') {
          engineRef.current?.triggerMeleeAttack();
        }
        if (e.code === 'KeyC') {
          engineRef.current?.toggleCrouch();
        }
        if (e.code === 'KeyZ') {
          engineRef.current?.toggleProne();
        }
        if (e.code === 'KeyV') {
          engineRef.current?.cycleCameraMode();
        }
        if (e.code === 'KeyM') {
          setMapModalTab('map');
        }
        if (e.code === 'KeyP') {
          setShowPhoneModal(true);
        }
        if (e.code === 'KeyI' || e.code === 'Tab') {
          e.preventDefault();
          setShowInventoryModal(true);
        }
        if (e.code === 'KeyH') {
          engineRef.current?.triggerHorn();
        }
        if (e.code === 'Digit1') engineRef.current?.selectWeaponSlot(0);
        if (e.code === 'Digit2') engineRef.current?.selectWeaponSlot(1);
        if (e.code === 'Digit3') engineRef.current?.selectWeaponSlot(2);
        if (e.code === 'Digit4') engineRef.current?.selectWeaponSlot(3);
        if (e.code === 'Digit5') engineRef.current?.selectWeaponSlot(4);
        if (e.code === 'Digit6') engineRef.current?.selectWeaponSlot(5);
      }
      keysHeld.current.add(e.code);
      syncMovementToEngine();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeld.current.delete(e.code);
      if (e.code === 'Space') {
        engineRef.current?.setDrivingControls({ handbrake: false });
      }
      if (e.code === 'KeyN' || e.code === 'ShiftLeft') {
        engineRef.current?.setDrivingControls({ nitro: false });
      }
      syncMovementToEngine();
    };

    const onBlur = () => {
      keysHeld.current.clear();
      mobileJoyMove.current = { x: 0, y: 0 };
      engineRef.current?.setDrivingControls({
        accelerate: false,
        brake: false,
        reverse: false,
        handbrake: false,
        nitro: false,
      });
      syncMovementToEngine();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleBackAction, handlePlay, showMpMenu, showWebsitePortal, syncMovementToEngine]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'playing' || overlayOpenRef.current || editingLayout) return;
    dragPointerId.current = e.pointerId;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'playing' || dragPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastPointer.current.x;
    const dy = e.clientY - lastPointer.current.y;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.rotateCamera(dx, dy);
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerId.current === e.pointerId) {
      dragPointerId.current = null;
    }
  };

  const handleMobileMove = useCallback(
    (mx: number, my: number) => {
      mobileJoyMove.current = { x: mx, y: my };
      syncMovementToEngine();
    },
    [syncMovementToEngine],
  );

  const handleSteerButton = useCallback((dir: number) => {
    engineRef.current?.setSteerButton(dir);
  }, []);

  const handleMobileSprint = useCallback(
    (active: boolean) => {
      mobileSprint.current = active;
      syncMovementToEngine();
    },
    [syncMovementToEngine],
  );

  const handleDrivingControls = useCallback(
    (patch: {
      accelerate?: boolean;
      brake?: boolean;
      reverse?: boolean;
      handbrake?: boolean;
      nitro?: boolean;
    }) => {
      engineRef.current?.setDrivingControls(patch);
    },
    [],
  );

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#1e3a5f]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        className="touch-none-canvas absolute inset-0"
      />

      {/* Loading & Title Screen */}
      {(phase === 'loading' || phase === 'title') && (
        <LoadingTitleScreen
          progress={progress}
          muted={settings.muted}
          downloadingZip={downloadingZip}
          canInstallPwa={canInstall}
          onInstallPwa={handleInstallPwa}
          onToggleMute={handleToggleMute}
          onPlay={handlePlay}
          onMultiplayer={() => setShowMpMenu(true)}
          onDownloadZip={handleDownloadZip}
          onOpenWebsite={() => setShowWebsitePortal(true)}
        />
      )}

      {/* Multiplayer Lobby & Room Menu */}
      {showMpMenu && (
        <MultiplayerMenuModal
          initialView={mpInvitePrefill?.worldId ? 'join' : 'menu'}
          prefillWorldId={mpInvitePrefill?.worldId || ''}
          prefillToken={mpInvitePrefill?.inviteToken || ''}
          savedWorlds={mpState.savedWorlds}
          onClose={() => setShowMpMenu(false)}
          onCreateWorld={handleCreateWorld}
          onJoinWorld={handleJoinWorld}
          onDeleteSavedWorld={(id: string) => mpControllerRef.current?.deleteSavedWorld(id)}
          onNotify={pushNotification}
        />
      )}

      {/* Playing HUD */}
      {phase === 'playing' && (
        <GameHUD
          hud={hud}
          ownedWeapons={saveData.ownedItems}
          buttonScale={settings.buttonScale}
          hudOpacity={settings.hudOpacity}
          hudLayout={settings.hudLayout}
          showDirectionPad={settings.showDirectionPad}
          buttonOffsets={settings.buttonOffsets}
          editingLayout={editingLayout}
          notifications={notifications}
          topRightAddon={
            mpState.active ? (
              <MultiplayerTopRightBar
                mpState={mpState}
                onCopyId={handleCopyWorldId}
                onCopyInvite={handleCopyInvite}
                onTogglePlayers={() => setShowMpPlayersPanel((prev) => !prev)}
                onToggleChat={() => mpControllerRef.current?.setChatOpen(!mpState.chatOpen)}
                onLeaveWorld={handleLeaveMultiplayer}
              />
            ) : null
          }
          onPause={handlePause}
          onBack={handleBackAction}
          onOpenMap={(tab) => setMapModalTab(tab)}
          onOpenPhone={() => setShowPhoneModal(true)}
          onMove={handleMobileMove}
          onSteerButton={handleSteerButton}
          onSprintChange={handleMobileSprint}
          onJump={() => engineRef.current?.triggerJump()}
          onShoot={() => engineRef.current?.triggerAction()}
          onMeleeAttack={() => engineRef.current?.triggerMeleeAttack()}
          onReload={() => engineRef.current?.reloadWeapon()}
          onAimChange={(active) => engineRef.current?.setAiming(active)}
          onInteract={() => engineRef.current?.triggerInteract()}
          onExitVehicle={() => engineRef.current?.exitVehicleAction()}
          onSelectWeaponSlot={(idx) => engineRef.current?.selectWeaponSlot(idx)}
          onDrivingControls={handleDrivingControls}
          onHaptic={triggerHaptic}
          onUpdateOffsets={handleUpdateOffsets}
          onResetOffsets={handleResetOffsets}
          onFinishEditLayout={() => {
            setEditingLayout(false);
            pushNotification('Mobile Control Layout Saved', 'info');
          }}
        />
      )}

      {/* Multiplayer Player List, Owner Room Controls & Chat Drawer */}
      {phase === 'playing' && mpState.active && (
        <MultiplayerWorldPanels
          mpState={mpState}
          showPlayersPanel={showMpPlayersPanel}
          onClosePlayersPanel={() => setShowMpPlayersPanel(false)}
          onCloseChat={() => mpControllerRef.current?.setChatOpen(false)}
          onSendChat={(text: string) =>
            mpControllerRef.current?.sendChatMessage(text) ?? Promise.resolve({ ok: false })
          }
          onKickPlayer={(id: string) => mpControllerRef.current?.kickPlayer(id)}
          onUpdateMaxPlayers={(max: number) => mpControllerRef.current?.updateMaxPlayers(max)}
          onCopyId={handleCopyWorldId}
          onCopyInvite={handleCopyInvite}
          onLeaveWorld={handleLeaveMultiplayer}
        />
      )}

      {/* 3D Shop / Dealership / Safe House Modals */}
      {phase === 'playing' && activeShopModal && (
        <ShopModals
          modal={activeShopModal}
          saveData={saveData}
          onClose={() => setActiveShopModal(null)}
          onBuyOrEquipWeapon={(id) => engineRef.current?.buyOrEquipWeapon(id)}
          onSellWeapon={(id) => engineRef.current?.sellWeapon(id)}
          onBuyCar={(id) => engineRef.current?.buyCar(id)}
          onSellCar={(id) => engineRef.current?.sellCar(id)}
          onCustomizeCar={(patch: Partial<OwnedCarRecord>) =>
            engineRef.current?.customizeActiveCar(patch)
          }
          onRepairVehicle={() => engineRef.current?.repairAndRefuelGarageVehicle()}
          onBuyOrEquipOutfit={(id) => engineRef.current?.buyOrEquipOutfit(id)}
          onToggleStorageItem={(id) => engineRef.current?.toggleHouseStorageItem(id)}
        />
      )}

      {/* City GPS Map & Missions Modal */}
      {phase === 'playing' && mapModalTab && (
        <MapMissionModal
          initialTab={mapModalTab}
          hud={hud}
          saveData={saveData}
          onClose={() => setMapModalTab(null)}
          onSetGps={(t) => engineRef.current?.setGpsTarget(t)}
          onFastTravel={(x, z) => engineRef.current?.teleportToLandmark(x, z)}
          onStartMission={(id) => engineRef.current?.startMission(id)}
          onClaimDaily={() => {
            engineRef.current?.claimDailyBonus();
          }}
        />
      )}

      {/* Android Smartphone UI (Dialer, Contacts, Dispatch, 24 Cheats) */}
      {phase === 'playing' && showPhoneModal && (
        <PhoneModal
          money={hud.money}
          activeCheats={hud.activeCheats}
          onClose={() => setShowPhoneModal(false)}
          onExecuteCheat={(code) =>
            engineRef.current?.executeCheatCode(code) ?? { ok: false, title: 'Offline' }
          }
          onCallContact={(id) =>
            engineRef.current?.callPhoneContact(id) ?? { line: 'No signal.' }
          }
          onSummonVehicle={(preferBike) =>
            engineRef.current?.summonVehicleByType(preferBike)
          }
          onOpenMapTab={(tab) => setMapModalTab(tab)}
        />
      )}

      {/* Player Weapons Inventory Modal */}
      {phase === 'playing' && showInventoryModal && (
        <InventoryModal
          saveData={saveData}
          onClose={() => setShowInventoryModal(false)}
          onSelectSlot={(idx) => engineRef.current?.selectWeaponSlot(idx)}
          onDropWeapon={() => engineRef.current?.dropEquippedWeapon()}
        />
      )}

      {/* Pause & Smooth Settings Modal */}
      {phase === 'paused' && (
        <PauseSettingsModal
          settings={settings}
          downloadingZip={downloadingZip}
          diagnostics={diagnostics}
          onUpdateSettings={handleUpdateSettings}
          onStartEditHudLayout={() => {
            setEditingLayout(true);
            handleResume();
          }}
          onResetHudLayout={handleResetOffsets}
          onResume={handleResume}
          onRespawn={() => {
            engineRef.current?.respawnPlayer();
            handleResume();
          }}
          onResetSave={handleResetSave}
          onDownloadZip={handleDownloadZip}
          onOpenInventory={() => {
            handleResume();
            setShowInventoryModal(true);
          }}
        />
      )}

      {/* Official Website, Downloads & 24 Cheat Codes Portal */}
      {showWebsitePortal && (
        <WebsitePortalModal
          onClose={() => setShowWebsitePortal(false)}
          onPlayGame={handlePlay}
          onDownloadBundle={handleDownloadZip}
          canInstallPwa={canInstall}
          isPwaInstalled={isInstalled}
          onInstallPwa={handleInstallPwa}
        />
      )}
    </div>
  );
}
