import React, { useState } from 'react';
import {
  Bike,
  Car,
  Check,
  Copy,
  Hash,
  HeartHandshake,
  Phone,
  PhoneCall,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { PHONE_CONTACTS } from '../game/catalog';
import { CHEAT_CODES, type CheatCodeSpec } from '../game/cheats';
import type { ActiveCheatsState } from '../game/types';

interface PhoneModalProps {
  money: number;
  activeCheats: ActiveCheatsState;
  onClose: () => void;
  onExecuteCheat: (code: string) => { ok: boolean; title: string };
  onCallContact: (contactId: string) => { line: string };
  onSummonVehicle: (preferBike: boolean) => void;
  onOpenMapTab: (tab: 'map' | 'missions') => void;
}

const QUICK_ORDER_VEHICLES = [
  { code: '1002', name: 'Ninja Superbike V4', kind: 'bike' as const, badge: 'Fastest Bike' },
  { code: '1001', name: 'Street Sport Bike R1', kind: 'bike' as const, badge: 'Sport Bike' },
  { code: '1003', name: 'Cross Dirt Bike', kind: 'bike' as const, badge: 'Off-Road Bike' },
  { code: '1004', name: 'Phantom V12 Hypercar', kind: 'car' as const, badge: 'Top Car' },
  { code: '1005', name: 'Spectre GT Coupe', kind: 'car' as const, badge: 'Street GT' },
  { code: '1006', name: 'Titan 4x4 SUV', kind: 'car' as const, badge: 'Heavy SUV' },
  { code: '1007', name: 'Obsidian City Sedan', kind: 'car' as const, badge: 'Sedan' },
];

export const PhoneModal: React.FC<PhoneModalProps> = ({
  money,
  activeCheats,
  onClose,
  onExecuteCheat,
  onCallContact,
  onSummonVehicle,
  onOpenMapTab,
}) => {
  const [tab, setTab] = useState<'order' | 'dialer' | 'cheats' | 'contacts'>('order');
  const [dialInput, setDialInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string>('Tap any Car or Bike to order it right in front of you!');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cheatFilter, setCheatFilter] = useState<'All' | CheatCodeSpec['category']>('All');

  const handleDialDigit = (d: string) => {
    setDialInput((prev) => (prev.length < 10 ? prev + d : prev));
  };

  const handleTriggerCheat = (codeValue?: string, closeOnSuccess = false) => {
    const target = (codeValue ?? dialInput).trim();
    if (!target) return;
    const res = onExecuteCheat(target);
    setStatusMsg(res.ok ? `Delivered: ${res.title}` : `Unknown code "${target}" — see 24 Cheats tab`);
    if (res.ok && !codeValue) setDialInput('');
    if (res.ok && closeOnSuccess) onClose();
  };

  const handleCopyCode = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const filteredCheats =
    cheatFilter === 'All' ? CHEAT_CODES : CHEAT_CODES.filter((c) => c.category === cheatFilter);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3"
      style={{ backgroundColor: 'rgba(4, 6, 12, 0.82)' }}
    >
      {/* Sleek Android Smartphone */}
      <div className="flex max-h-[92dvh] w-full max-w-[380px] flex-col overflow-hidden rounded-[34px] border-[5px] border-slate-700 bg-[#0b0e17] text-slate-100 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        {/* Status Bar */}
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#070910] px-5 pt-3 pb-2.5">
          <span className="text-[11px] font-bold text-emerald-400">5G · PHONE</span>
          <div className="h-3.5 w-16 rounded-full border border-slate-800 bg-black" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black text-emerald-400 tabular-nums">
              ${money.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Phone"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-slate-800 text-slate-300 hover:bg-rose-600 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs: Order Ride First! */}
        <div className="grid grid-cols-4 gap-1 border-b border-slate-800 bg-[#0d111d] p-2 text-[10px] font-extrabold uppercase">
          {[
            { id: 'order' as const, label: 'Order Ride', icon: Car },
            { id: 'dialer' as const, label: 'Dialer', icon: Hash },
            { id: 'cheats' as const, label: '24 Cheats', icon: Sparkles },
            { id: 'contacts' as const, label: 'Contacts', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl py-2 transition-colors ${
                  active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Screen Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'order' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSummonVehicle(true);
                    onClose();
                  }}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-red-600 py-3 text-xs font-black uppercase text-white shadow active:scale-95"
                >
                  <Bike className="h-4 w-4" />
                  <span>Quick Bike</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSummonVehicle(false);
                    onClose();
                  }}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-sky-500 py-3 text-xs font-black uppercase text-slate-950 shadow active:scale-95"
                >
                  <Car className="h-4 w-4" />
                  <span>My Garage Car</span>
                </button>
              </div>

              <div className="pt-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                1-Tap Vehicle Delivery (Spawns Right Ahead)
              </div>

              <div className="space-y-2">
                {QUICK_ORDER_VEHICLES.map((v) => (
                  <button
                    key={v.code}
                    type="button"
                    onClick={() => handleTriggerCheat(v.code, true)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/85 p-3 text-left transition-colors hover:border-emerald-400 active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          v.kind === 'bike' ? 'bg-red-600/25 text-red-400' : 'bg-sky-500/20 text-sky-400'
                        }`}
                      >
                        {v.kind === 'bike' ? <Bike className="h-4 w-4" /> : <Car className="h-4 w-4" />}
                      </div>
                      <div>
                        <div className="text-xs font-black text-white">{v.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {v.badge} · Code {v.code}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950">
                      Order
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleTriggerCheat('5002', true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/35 py-2.5 text-xs font-bold text-amber-300"
              >
                <HeartHandshake className="h-4 w-4" />
                <span>Order Supply Loot Crate (5002)</span>
              </button>
            </div>
          )}

          {tab === 'dialer' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-800 bg-[#070910] p-3 text-center">
                <div className="text-[10px] font-bold tracking-widest text-sky-400 uppercase">
                  Cheat &amp; Car Dialer
                </div>
                <input
                  type="text"
                  value={dialInput}
                  onChange={(e) => setDialInput(e.target.value.toUpperCase())}
                  placeholder="1002 or 3001"
                  className="mt-1 w-full bg-transparent text-center font-mono text-2xl font-black tracking-widest text-white outline-none placeholder:text-slate-600"
                />
                <div className="mt-1 min-h-[16px] text-[11px] font-semibold text-amber-300">
                  {statusMsg}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', 'CLR'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      if (key === 'CLR') setDialInput('');
                      else handleDialDigit(key);
                    }}
                    className="flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-base font-black text-white hover:border-sky-400 active:scale-95"
                  >
                    {key}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDialInput((prev) => prev.slice(0, -1))}
                  className="cursor-pointer rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-bold text-slate-300"
                >
                  Del
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerCheat()}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-sm font-black uppercase text-slate-950 shadow-lg active:scale-95"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>Dial / Spawn</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'cheats' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1">
                {(['All', 'Vehicles', 'Weapons', 'Player', 'World'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCheatFilter(cat)}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-[10px] font-bold uppercase ${
                      cheatFilter === cat ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {filteredCheats.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                          {c.code}
                        </span>
                        <span className="truncate text-xs font-bold text-white">{c.title}</span>
                      </div>
                      <div className="truncate text-[10px] text-slate-400">{c.effect}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(c.id, c.code)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300"
                        title="Copy Cheat Code"
                      >
                        {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTriggerCheat(c.code, c.category === 'Vehicles')}
                        className="cursor-pointer rounded-lg bg-sky-500 px-2.5 py-1.5 text-[10px] font-black uppercase text-slate-950"
                      >
                        Use
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'contacts' && (
            <div className="space-y-2.5">
              {PHONE_CONTACTS.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: c.accent }}
                      />
                      <span className="truncate text-xs font-black text-white">{c.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">{c.role}</div>
                    <div className="font-mono text-[10px] text-sky-400">{c.number}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (c.actionType === 'open_missions') {
                        onClose();
                        onOpenMapTab('missions');
                        return;
                      }
                      const res = onCallContact(c.id);
                      setStatusMsg(res.line);
                    }}
                    className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-[11px] font-black text-slate-950 active:scale-95"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call</span>
                  </button>
                </div>
              ))}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-[10px] text-slate-400">
                Active Toggles:{' '}
                {[
                  activeCheats.superJump && 'SuperJump',
                  activeCheats.superSpeed && 'SuperSpeed',
                  activeCheats.moonGravity && 'MoonGravity',
                  activeCheats.infiniteAmmo && 'InfAmmo',
                  activeCheats.infiniteNitro && 'InfNitro',
                ]
                  .filter(Boolean)
                  .join(' · ') || 'None'}
              </div>
            </div>
          )}
        </div>

        {/* Home Bar */}
        <div className="flex items-center justify-center bg-[#070910] py-2">
          <div className="h-1 w-24 rounded-full bg-slate-700" />
        </div>
      </div>
    </div>
  );
};
