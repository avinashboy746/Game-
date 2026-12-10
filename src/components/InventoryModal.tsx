import React from 'react';
import { Backpack, Trash2, X } from 'lucide-react';
import { WEAPON_CATALOG } from '../game/catalog';
import type { SaveData, WeaponId } from '../game/types';

interface InventoryModalProps {
  saveData: SaveData;
  onClose: () => void;
  onSelectSlot: (index: number) => void;
  onDropWeapon: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  saveData,
  onClose,
  onSelectSlot,
  onDropWeapon,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3"
      style={{ backgroundColor: 'rgba(4, 6, 12, 0.82)' }}
    >
      <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-500/35 bg-[#0b101d] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Backpack className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-base font-black uppercase tracking-wider">Inventory &amp; Loadout</h2>
              <p className="text-[11px] text-slate-400">Tap any owned weapon to equip or drop on ground</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {WEAPON_CATALOG.map((w, idx) => {
            const owned = w.id === 'fist' || saveData.ownedItems.includes(w.id as WeaponId);
            const equipped = saveData.equippedItem === w.id;
            const ammo = saveData.weaponAmmo[w.id] || { inClip: w.clipSize, reserve: w.maxReserve };
            return (
              <div
                key={w.id}
                className={`rounded-xl border p-3 ${
                  equipped
                    ? 'border-amber-400 bg-amber-950/25'
                    : owned
                      ? 'border-slate-800 bg-slate-900/75'
                      : 'border-slate-800/50 bg-slate-950/60 opacity-55'
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-black text-white">
                    {idx + 1}. {w.name}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-400">
                    {w.category}
                  </span>
                </div>
                <div className="mb-2 text-[11px] text-slate-400">
                  {w.clipSize > 0
                    ? `Ammo: ${ammo.inClip}/${w.clipSize} (Reserve ${ammo.reserve})`
                    : 'Unlimited melee strike'}
                </div>
                <button
                  type="button"
                  disabled={!owned}
                  onClick={() => {
                    onSelectSlot(idx);
                    onClose();
                  }}
                  className={`w-full cursor-pointer rounded-lg py-1.5 text-[11px] font-black uppercase ${
                    equipped
                      ? 'bg-amber-400 text-slate-950'
                      : owned
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {equipped ? 'Equipped' : owned ? 'Equip Now' : `Locked ($${w.price})`}
                </button>
              </div>
            );
          })}
        </div>

        {saveData.equippedItem !== 'fist' && (
          <button
            type="button"
            onClick={() => {
              onDropWeapon();
              onClose();
            }}
            className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-900/50"
          >
            <Trash2 className="h-4 w-4" />
            <span>Drop Currently Equipped Firearm</span>
          </button>
        )}
      </div>
    </div>
  );
};
