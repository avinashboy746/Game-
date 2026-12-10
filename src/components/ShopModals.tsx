import React, { useState } from 'react';
import { Car, Check, Palette, Shield, Sparkles, User, Wrench, X, Zap } from 'lucide-react';
import {
  CAR_CATALOG,
  OUTFIT_CATALOG,
  PAINT_SWATCHES,
  WEAPON_CATALOG,
} from '../game/catalog';
import type { OwnedCarRecord, SaveData, WeaponId } from '../game/types';

interface ShopModalsProps {
  modal: 'gun_shop' | 'dealership' | 'house_storage';
  saveData: SaveData;
  onClose: () => void;
  onBuyOrEquipWeapon: (id: WeaponId) => void;
  onSellWeapon: (id: WeaponId) => void;
  onBuyCar: (id: string) => void;
  onSellCar: (id: string) => void;
  onCustomizeCar: (patch: Partial<OwnedCarRecord>) => void;
  onRepairVehicle: () => void;
  onBuyOrEquipOutfit: (id: string) => void;
  onToggleStorageItem: (id: string) => void;
}

export const ShopModals: React.FC<ShopModalsProps> = ({
  modal,
  saveData,
  onClose,
  onBuyOrEquipWeapon,
  onSellWeapon,
  onBuyCar,
  onSellCar,
  onCustomizeCar,
  onRepairVehicle,
  onBuyOrEquipOutfit,
  onToggleStorageItem,
}) => {
  const [houseTab, setHouseTab] = useState<'wardrobe' | 'storage'>('wardrobe');
  const activeGarageCar =
    saveData.ownedCars.find((c) => c.modelId === saveData.activeGarageCarId) ||
    saveData.ownedCars[0];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(5, 8, 16, 0.84)' }}
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sky-500/35 bg-[#0b101d] p-4 text-slate-100 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            {modal === 'gun_shop' && <Zap className="h-5 w-5 text-amber-400" />}
            {modal === 'dealership' && <Car className="h-5 w-5 text-sky-400" />}
            {modal === 'house_storage' && <User className="h-5 w-5 text-violet-400" />}
            <div>
              <h2 className="text-base font-black tracking-wider uppercase sm:text-lg">
                {modal === 'gun_shop'
                  ? 'Tactical Armory — Gun Shop'
                  : modal === 'dealership'
                    ? 'Apex Motors & Personal Garage'
                    : 'Safe House Wardrobe & Storage'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {modal === 'gun_shop'
                  ? 'Armorer Rex · Purchase, equip, or sell tactical gear'
                  : modal === 'dealership'
                    ? 'Buy cars, customize paint & tune your garage ride'
                    : 'Customize outfits & manage personal locker items'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-black tabular-nums text-emerald-300">
              ${saveData.money.toLocaleString()}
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
        </div>

        {/* === GUN SHOP === */}
        {modal === 'gun_shop' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {WEAPON_CATALOG.map((w) => {
              const owned = saveData.ownedItems.includes(w.id);
              const equipped = saveData.equippedItem === w.id;
              const stored = saveData.houseStorageItems.includes(w.id);
              return (
                <div
                  key={w.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                    equipped
                      ? 'border-amber-400/70 bg-amber-950/20'
                      : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-white">{w.name}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-400">
                        {w.category}
                      </span>
                    </div>
                    <p className="mb-3 text-xs text-slate-400">{w.description}</p>
                    <div className="mb-3 grid grid-cols-3 gap-1.5 text-[11px] text-slate-300">
                      <div className="rounded bg-slate-950/70 px-2 py-1">
                        DMG <strong className="text-amber-400">{w.damage}</strong>
                      </div>
                      <div className="rounded bg-slate-950/70 px-2 py-1">
                        RNG <strong className="text-sky-400">{w.range}m</strong>
                      </div>
                      <div className="rounded bg-slate-950/70 px-2 py-1">
                        SPD <strong className="text-emerald-400">{(1 / w.cooldown).toFixed(1)}/s</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onBuyOrEquipWeapon(w.id)}
                      className={`flex-1 rounded-lg py-2 text-xs font-black uppercase cursor-pointer ${
                        equipped
                          ? 'bg-amber-400 text-slate-950'
                          : owned
                            ? 'bg-sky-500 text-slate-950 hover:brightness-110'
                            : 'bg-emerald-500 text-slate-950 hover:brightness-110'
                      }`}
                    >
                      {equipped
                        ? 'Equipped'
                        : owned
                          ? stored
                            ? 'Owned (Stored)'
                            : 'Equip'
                          : `Buy $${w.price}`}
                    </button>
                    {owned && (
                      <button
                        type="button"
                        onClick={() => onSellWeapon(w.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-2 text-[11px] font-bold text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                      >
                        Sell ${Math.round(w.price * 0.7)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* === CAR DEALERSHIP & GARAGE CUSTOMIZATION === */}
        {modal === 'dealership' && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {CAR_CATALOG.map((car) => {
                const owned = saveData.ownedCars.some((c) => c.modelId === car.id);
                const active = saveData.activeGarageCarId === car.id;
                return (
                  <div
                    key={car.id}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                      active ? 'border-sky-400 bg-sky-950/25' : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-sm font-extrabold text-white">{car.name}</span>
                        {owned && (
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            OWNED
                          </span>
                        )}
                      </div>
                      <p className="mb-2.5 text-xs text-slate-400">{car.description}</p>
                      <div className="mb-3 flex gap-2 text-[11px] text-slate-300">
                        <span className="rounded bg-slate-950/70 px-2 py-1">
                          Top Speed <strong>{Math.round(car.maxSpeed * 3.6)} km/h</strong>
                        </span>
                        <span className="rounded bg-slate-950/70 px-2 py-1">
                          Accel <strong>{car.accel}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onBuyCar(car.id)}
                        className={`flex-1 rounded-lg py-2 text-xs font-black uppercase cursor-pointer ${
                          active
                            ? 'bg-sky-400 text-slate-950'
                            : owned
                              ? 'bg-slate-700 text-white hover:bg-slate-600'
                              : 'bg-emerald-500 text-slate-950 hover:brightness-110'
                        }`}
                      >
                        {active ? 'Parked in Garage' : owned ? 'Set Active Car' : `Buy $${car.price}`}
                      </button>
                      {owned && saveData.ownedCars.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onSellCar(car.id)}
                          className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-2 text-[11px] font-bold text-rose-300 cursor-pointer"
                        >
                          Sell ${Math.round(car.price * 0.75)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {activeGarageCar && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black tracking-wider text-sky-400 uppercase">
                    <Palette className="h-4 w-4" />
                    <span>Customize Active Garage Vehicle</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onRepairVehicle}
                      className="flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/60"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      <span>Repair &amp; Fuel ($60)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCustomizeCar({ speedLevel: Math.min(3, activeGarageCar.speedLevel + 1) })
                      }
                      disabled={activeGarageCar.speedLevel >= 3}
                      className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 disabled:opacity-45"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {activeGarageCar.speedLevel >= 3
                          ? 'Max Engine Lv.3'
                          : `Tune Engine Lv.${activeGarageCar.speedLevel + 1} ($600)`}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-400">Body Paint</div>
                  <div className="flex flex-wrap gap-2">
                    {PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.name}
                        type="button"
                        title={sw.name}
                        onClick={() => onCustomizeCar({ paintHex: sw.hex })}
                        className={`flex h-8 w-8 items-center justify-center rounded-full border-2 cursor-pointer ${
                          activeGarageCar.paintHex === sw.hex
                            ? 'border-white scale-110'
                            : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: sw.css }}
                      >
                        {activeGarageCar.paintHex === sw.hex && <Check className="h-3.5 w-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-400">Neon Underglow</div>
                  <div className="flex flex-wrap gap-2">
                    {[0x38bdf8, 0xf43f5e, 0x34d399, 0xfbbf24, 0xa855f7, 0xffffff].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onCustomizeCar({ accentHex: hex })}
                        className={`h-7 w-7 rounded-lg border-2 cursor-pointer ${
                          activeGarageCar.accentHex === hex ? 'border-white scale-110' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: `#${hex.toString(16).padStart(6, '0')}` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === PERSONAL HOUSE WARDROBE & STORAGE === */}
        {modal === 'house_storage' && (
          <div>
            <div className="mb-4 flex gap-2">
              <button
                type="button"
                onClick={() => setHouseTab('wardrobe')}
                className={`flex-1 rounded-lg py-2 text-xs font-black uppercase cursor-pointer ${
                  houseTab === 'wardrobe'
                    ? 'bg-violet-500 text-white'
                    : 'border border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                Outfits &amp; Visor
              </button>
              <button
                type="button"
                onClick={() => setHouseTab('storage')}
                className={`flex-1 rounded-lg py-2 text-xs font-black uppercase cursor-pointer ${
                  houseTab === 'storage'
                    ? 'bg-violet-500 text-white'
                    : 'border border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                Storage Locker
              </button>
            </div>

            {houseTab === 'wardrobe' ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {OUTFIT_CATALOG.map((o) => {
                  const unlocked =
                    o.price === 0 || saveData.houseStorageItems.includes(`outfit_${o.id}`);
                  const active = saveData.customization.outfitId === o.id;
                  return (
                    <div
                      key={o.id}
                      className={`flex items-center justify-between rounded-xl border p-3 ${
                        active ? 'border-violet-400 bg-violet-950/30' : 'border-slate-800 bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="h-9 w-9 rounded-lg border border-white/20"
                          style={{
                            backgroundColor: `#${o.jacketHex.toString(16).padStart(6, '0')}`,
                          }}
                        />
                        <div>
                          <div className="text-xs font-bold text-white">{o.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {unlocked ? 'Unlocked' : `$${o.price}`}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuyOrEquipOutfit(o.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-black uppercase cursor-pointer ${
                          active
                            ? 'bg-violet-400 text-slate-950'
                            : unlocked
                              ? 'bg-slate-700 text-white'
                              : 'bg-emerald-500 text-slate-950'
                        }`}
                      >
                        {active ? 'Active' : unlocked ? 'Wear' : `Buy $${o.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {saveData.ownedItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No gear owned yet. Visit the Tactical Armory to purchase equipment!
                  </p>
                ) : (
                  saveData.ownedItems.map((itemId, idx) => {
                    const spec = WEAPON_CATALOG.find((w) => w.id === itemId);
                    if (!spec) return null;
                    const inLocker = saveData.houseStorageItems.includes(itemId);
                    return (
                      <div
                        key={`${itemId}-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <Shield className="h-4 w-4 text-violet-400" />
                          <div>
                            <div className="text-xs font-bold text-white">{spec.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {inLocker ? 'Stored in Safe House Locker' : 'Carried in Backpack'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleStorageItem(itemId)}
                          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-violet-400 cursor-pointer"
                        >
                          {inLocker ? 'Retrieve' : 'Store'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
