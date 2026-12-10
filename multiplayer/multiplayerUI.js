import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  FolderOpen,
  Link2,
  LogOut,
  MessageSquare,
  Plus,
  Send,
  Settings2,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { buildShareInviteUrl, getSavedPlayerName } from './roomManager.js';

const h = React.createElement;

function formatTime(ts) {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

async function copyText(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   initialView?: string;
 *   prefillWorldId?: string;
 *   prefillToken?: string;
 *   savedWorlds?: Array<any>;
 *   onClose: () => void;
 *   onCreateWorld: (opts: any) => Promise<void>;
 *   onJoinWorld: (opts: any) => Promise<void>;
 *   onDeleteSavedWorld?: (id: string) => void;
 *   onNotify?: (msg: string, tone: any) => void;
 * }} props
 */
export function MultiplayerMenuModal({
  initialView = 'menu',
  prefillWorldId = '',
  prefillToken = '',
  savedWorlds = [],
  onClose,
  onCreateWorld,
  onJoinWorld,
  onDeleteSavedWorld,
  onNotify,
}) {
  const [view, setView] = useState(initialView);
  const [playerName, setPlayerName] = useState(() => getSavedPlayerName());
  const [worldName, setWorldName] = useState('Sunlight City Lobby');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [joinWorldId, setJoinWorldId] = useState(prefillWorldId || '');
  const [joinToken, setJoinToken] = useState(prefillToken || '');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (prefillWorldId) {
      setJoinWorldId(prefillWorldId);
      setJoinToken(prefillToken || '');
      setView('join');
    }
  }, [prefillWorldId, prefillToken]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await onCreateWorld({
        hostName: playerName.trim() || 'Host',
        worldName: worldName.trim() || `${playerName.trim() || 'Host'}'s World`,
        maxPlayers,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to create world.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const cleanId = joinWorldId.trim().toUpperCase();
    if (!cleanId) {
      setErrorMsg('Please enter a World ID (example: D3D-AB12CD).');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      await onJoinWorld({
        worldId: cleanId,
        playerName: playerName.trim() || 'Player',
        inviteToken: joinToken.trim() || undefined,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Could not join world.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejoinSaved = async (saved) => {
    if (busy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await onJoinWorld({
        worldId: saved.worldId,
        playerName: playerName.trim() || saved.playerName || 'Player',
        inviteToken: saved.inviteToken || undefined,
        existingPlayerId: saved.playerId,
        existingPlayerToken: saved.playerToken,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'World is no longer active on server.');
      setView('worlds');
    } finally {
      setBusy(false);
    }
  };

  return h(
    'div',
    {
      className:
        'fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md',
    },
    h(
      'div',
      {
        className:
          'relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-red-600/45 bg-[#0b0d14] text-slate-100 shadow-[0_24px_60px_rgba(0,0,0,0.85)]',
      },
      // Header
      h(
        'div',
        {
          className:
            'flex items-center justify-between border-b border-slate-800 bg-[#111420] px-5 py-4',
        },
        h(
          'div',
          { className: 'flex items-center gap-2.5' },
          h(Users, { className: 'h-5 w-5 text-red-400' }),
          h(
            'div',
            null,
            h(
              'h2',
              { className: 'text-base font-black tracking-wider text-white uppercase' },
              view === 'create'
                ? 'Create Online World'
                : view === 'join'
                  ? 'Join Friend World'
                  : view === 'worlds'
                    ? 'My Worlds'
                    : 'DARK 3D Multiplayer',
            ),
            h(
              'p',
              { className: 'text-[11px] text-slate-400' },
              'Real-Time Co-Op · Shared Cars & Bikes · World Chat',
            ),
          ),
        ),
        h(
          'button',
          {
            type: 'button',
            onClick: view === 'menu' ? onClose : () => { setErrorMsg(''); setView('menu'); },
            className:
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-red-500 hover:text-white',
            title: view === 'menu' ? 'Back to Main Menu' : 'Back',
          },
          view === 'menu' ? h(X, { className: 'h-4 w-4' }) : h(ArrowLeft, { className: 'h-4 w-4' }),
        ),
      ),

      // Body
      h(
        'div',
        { className: 'flex-1 overflow-y-auto p-5' },
        // Shared Player Name input at top
        h(
          'div',
          { className: 'mb-4' },
          h(
            'label',
            { className: 'mb-1.5 block text-[11px] font-bold tracking-wider text-slate-400 uppercase' },
            'Your Multiplayer Name',
          ),
          h('input', {
            type: 'text',
            maxLength: 20,
            value: playerName,
            onChange: (e) => setPlayerName(e.target.value),
            placeholder: 'Enter player name...',
            className:
              'w-full rounded-xl border border-slate-700 bg-[#131724] px-3.5 py-2.5 text-sm font-semibold text-white outline-none focus:border-red-500',
          }),
        ),

        errorMsg &&
          h(
            'div',
            {
              className:
                'mb-4 rounded-xl border border-rose-500/60 bg-rose-950/60 px-3.5 py-2.5 text-xs font-semibold text-rose-200',
            },
            errorMsg,
          ),

        // VIEW: MENU
        view === 'menu' &&
          h(
            'div',
            { className: 'flex flex-col gap-3' },
            h(
              'button',
              {
                type: 'button',
                onClick: () => {
                  setErrorMsg('');
                  setView('create');
                },
                className:
                  'flex w-full cursor-pointer items-center justify-between rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-4 py-3.5 text-left shadow-lg transition-transform hover:brightness-110 active:scale-[0.98]',
              },
              h(
                'div',
                { className: 'flex items-center gap-3' },
                h(Plus, { className: 'h-5 w-5 text-white' }),
                h(
                  'div',
                  null,
                  h('div', { className: 'text-sm font-black tracking-wide text-white uppercase' }, 'CREATE WORLD'),
                  h('div', { className: 'text-[11px] text-rose-100' }, 'Host a new online city room & invite friends'),
                ),
              ),
              h(Crown, { className: 'h-4 w-4 text-amber-200' }),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: () => {
                  setErrorMsg('');
                  setView('join');
                },
                className:
                  'flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-[#141926] px-4 py-3.5 text-left transition-colors hover:border-sky-400 hover:bg-[#192030] active:scale-[0.98]',
              },
              h(
                'div',
                { className: 'flex items-center gap-3' },
                h(UserPlus, { className: 'h-5 w-5 text-sky-400' }),
                h(
                  'div',
                  null,
                  h('div', { className: 'text-sm font-black tracking-wide text-white uppercase' }, 'JOIN WORLD'),
                  h('div', { className: 'text-[11px] text-slate-400' }, 'Enter World ID (e.g. D3D-XXXXXX)'),
                ),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: () => {
                  setErrorMsg('');
                  setView('worlds');
                },
                className:
                  'flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-700 bg-[#141926] px-4 py-3.5 text-left transition-colors hover:border-amber-400 hover:bg-[#192030] active:scale-[0.98]',
              },
              h(
                'div',
                { className: 'flex items-center gap-3' },
                h(FolderOpen, { className: 'h-5 w-5 text-amber-400' }),
                h(
                  'div',
                  null,
                  h('div', { className: 'text-sm font-black tracking-wide text-white uppercase' }, 'MY WORLDS'),
                  h(
                    'div',
                    { className: 'text-[11px] text-slate-400' },
                    `${savedWorlds.length} saved world session${savedWorlds.length === 1 ? '' : 's'}`,
                  ),
                ),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: onClose,
                className:
                  'mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-xs font-black tracking-wider text-slate-200 uppercase hover:border-slate-500 hover:text-white',
              },
              h(ArrowLeft, { className: 'h-4 w-4' }),
              h('span', null, 'BACK'),
            ),
          ),

        // VIEW: CREATE WORLD
        view === 'create' &&
          h(
            'form',
            { onSubmit: handleCreateSubmit, className: 'flex flex-col gap-3.5' },
            h(
              'div',
              null,
              h(
                'label',
                { className: 'mb-1.5 block text-[11px] font-bold tracking-wider text-slate-400 uppercase' },
                'World Name',
              ),
              h('input', {
                type: 'text',
                maxLength: 32,
                value: worldName,
                onChange: (e) => setWorldName(e.target.value),
                placeholder: 'Sunlight City Lobby',
                className:
                  'w-full rounded-xl border border-slate-700 bg-[#131724] px-3.5 py-2.5 text-sm font-semibold text-white outline-none focus:border-red-500',
              }),
            ),
            h(
              'div',
              null,
              h(
                'label',
                { className: 'mb-1.5 block text-[11px] font-bold tracking-wider text-slate-400 uppercase' },
                `Max Player Limit: ${maxPlayers} Players`,
              ),
              h(
                'div',
                { className: 'grid grid-cols-6 gap-1.5' },
                [2, 4, 6, 8, 12, 16].map((num) =>
                  h(
                    'button',
                    {
                      key: num,
                      type: 'button',
                      onClick: () => setMaxPlayers(num),
                      className: `cursor-pointer rounded-lg border py-2 text-xs font-black ${
                        maxPlayers === num
                          ? 'border-red-400 bg-red-600/30 text-white'
                          : 'border-slate-700 bg-[#131724] text-slate-300 hover:border-slate-500'
                      }`,
                    },
                    String(num),
                  ),
                ),
              ),
            ),
            h(
              'button',
              {
                type: 'submit',
                disabled: busy,
                className:
                  'mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-4 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-lg disabled:opacity-50',
              },
              busy ? 'Creating Online World...' : 'Create & Launch World',
            ),
          ),

        // VIEW: JOIN WORLD
        view === 'join' &&
          h(
            'form',
            { onSubmit: handleJoinSubmit, className: 'flex flex-col gap-3.5' },
            h(
              'div',
              null,
              h(
                'label',
                { className: 'mb-1.5 block text-[11px] font-bold tracking-wider text-slate-400 uppercase' },
                'Enter World ID',
              ),
              h('input', {
                type: 'text',
                maxLength: 14,
                value: joinWorldId,
                onChange: (e) => setJoinWorldId(e.target.value.toUpperCase()),
                placeholder: 'D3D-XXXXXX',
                className:
                  'w-full rounded-xl border border-slate-700 bg-[#131724] px-3.5 py-3 text-base font-black tracking-widest text-white uppercase outline-none focus:border-sky-400',
              }),
            ),
            joinToken &&
              h(
                'div',
                {
                  className:
                    'flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-[11px] font-semibold text-emerald-300',
                },
                h(Check, { className: 'h-4 w-4 shrink-0' }),
                h('span', null, 'Secure invite token attached automatically'),
              ),
            h(
              'button',
              {
                type: 'submit',
                disabled: busy,
                className:
                  'mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-lg disabled:opacity-50',
              },
              busy ? 'Joining World...' : 'JOIN WORLD',
            ),
          ),

        // VIEW: MY WORLDS
        view === 'worlds' &&
          h(
            'div',
            { className: 'flex flex-col gap-2.5' },
            savedWorlds.length === 0
              ? h(
                  'div',
                  {
                    className:
                      'rounded-xl border border-slate-800 bg-[#121622] p-5 text-center text-xs text-slate-400',
                  },
                  'No worlds saved yet. Create a new World or join a friend using their World ID!',
                )
              : savedWorlds.map((w) =>
                  h(
                    'div',
                    {
                      key: w.worldId,
                      className:
                        'flex flex-col gap-2 rounded-xl border border-slate-700/80 bg-[#131724] p-3.5',
                    },
                    h(
                      'div',
                      { className: 'flex items-center justify-between gap-2' },
                      h(
                        'div',
                        null,
                        h(
                          'div',
                          { className: 'flex items-center gap-1.5 text-sm font-black text-white' },
                          w.isHost && h(Crown, { className: 'h-3.5 w-3.5 text-amber-400' }),
                          h('span', null, w.worldName),
                        ),
                        h(
                          'div',
                          { className: 'font-mono text-[11px] font-bold text-sky-300' },
                          `${w.worldId} · Max ${w.maxPlayers}`,
                        ),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          disabled: busy,
                          onClick: () => handleRejoinSaved(w),
                          className:
                            'cursor-pointer rounded-lg bg-red-600 px-3 py-1.5 text-xs font-black text-white hover:bg-red-500 disabled:opacity-50',
                        },
                        'Enter',
                      ),
                    ),
                    h(
                      'div',
                      { className: 'flex items-center justify-between gap-2 border-t border-slate-800 pt-2' },
                      h(
                        'div',
                        { className: 'flex items-center gap-1.5' },
                        h(
                          'button',
                          {
                            type: 'button',
                            onClick: async () => {
                              await copyText(w.worldId);
                              onNotify?.(`Copied World ID: ${w.worldId}`, 'info');
                            },
                            className:
                              'flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-slate-500',
                          },
                          h(Copy, { className: 'h-3 w-3' }),
                          h('span', null, 'Copy ID'),
                        ),
                        w.inviteToken &&
                          h(
                            'button',
                            {
                              type: 'button',
                              onClick: async () => {
                                await copyText(buildShareInviteUrl(w.worldId, w.inviteToken));
                                onNotify?.('Copied Invite Link!', 'money');
                              },
                              className:
                                'flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-sky-300 hover:border-sky-500',
                            },
                            h(Link2, { className: 'h-3 w-3' }),
                            h('span', null, 'Copy Invite'),
                          ),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          onClick: () => onDeleteSavedWorld?.(w.worldId),
                          className:
                            'cursor-pointer rounded-md p-1 text-slate-500 hover:bg-rose-950/60 hover:text-rose-400',
                          title: 'Remove from My Worlds',
                        },
                        h(Trash2, { className: 'h-3.5 w-3.5' }),
                      ),
                    ),
                  ),
                ),
          ),
      ),
    ),
  );
}

export function MultiplayerTopRightBar({
  mpState,
  onCopyId,
  onCopyInvite,
  onTogglePlayers,
  onToggleChat,
  onLeaveWorld,
}) {
  if (!mpState?.active) return null;

  const isConnected = mpState.connectionStatus === 'connected';
  const isReconnecting = mpState.connectionStatus === 'reconnecting';

  return h(
    'div',
    {
      className:
        'pointer-events-auto flex max-w-[330px] flex-wrap items-center justify-end gap-1 rounded-xl border border-red-500/45 bg-[#090c14]/92 px-2 py-1 shadow-xl backdrop-blur sm:max-w-none',
    },
    // Connection dot & World ID
    h(
      'div',
      { className: 'flex items-center gap-1.5 pr-1' },
      isConnected
        ? h(Wifi, { className: 'h-3.5 w-3.5 text-emerald-400' })
        : h(WifiOff, { className: `h-3.5 w-3.5 ${isReconnecting ? 'animate-pulse text-amber-400' : 'text-rose-400'}` }),
      h(
        'span',
        { className: 'font-mono text-[11px] font-black tracking-wide text-white' },
        mpState.worldId,
      ),
    ),
    h(
      'button',
      {
        type: 'button',
        onClick: onCopyId,
        className:
          'flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 hover:border-sky-400 hover:text-white',
      },
      h(Copy, { className: 'h-2.5 w-2.5 text-sky-400' }),
      h('span', null, 'COPY ID'),
    ),
    h(
      'button',
      {
        type: 'button',
        onClick: onCopyInvite,
        className:
          'flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 hover:border-emerald-400 hover:text-white',
      },
      h(Link2, { className: 'h-2.5 w-2.5 text-emerald-400' }),
      h('span', null, 'COPY INVITE'),
    ),
    h(
      'button',
      {
        type: 'button',
        onClick: onTogglePlayers,
        className:
          'flex cursor-pointer items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-black text-amber-200 hover:border-amber-400',
      },
      h(Users, { className: 'h-2.5 w-2.5 text-amber-400' }),
      h('span', null, `${mpState.playerCount}/${mpState.maxPlayers}`),
    ),
    h(
      'button',
      {
        type: 'button',
        onClick: onToggleChat,
        className:
          'relative flex cursor-pointer items-center gap-1 rounded-md border border-sky-500/40 bg-sky-950/40 px-1.5 py-0.5 text-[10px] font-black text-sky-200 hover:border-sky-400',
      },
      h(MessageSquare, { className: 'h-2.5 w-2.5 text-sky-400' }),
      h('span', null, 'CHAT'),
      mpState.chatUnread > 0 &&
        h(
          'span',
          {
            className:
              'ml-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white',
          },
          mpState.chatUnread > 9 ? '9+' : String(mpState.chatUnread),
        ),
    ),
    h(
      'button',
      {
        type: 'button',
        onClick: onLeaveWorld,
        className:
          'flex cursor-pointer items-center gap-1 rounded-md border border-rose-500/50 bg-rose-950/60 px-1.5 py-0.5 text-[10px] font-black text-rose-200 hover:bg-rose-800 hover:text-white',
      },
      h(LogOut, { className: 'h-2.5 w-2.5' }),
      h('span', null, 'Leave'),
    ),
  );
}

export function MultiplayerWorldPanels({
  mpState,
  showPlayersPanel,
  onClosePlayersPanel,
  onCloseChat,
  onSendChat,
  onKickPlayer,
  onUpdateMaxPlayers,
  onCopyId,
  onCopyInvite,
  onLeaveWorld,
}) {
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (mpState?.chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [mpState?.chatOpen, mpState?.chatMessages?.length]);

  if (!mpState?.active) return null;

  const submitChat = async (e) => {
    e.preventDefault();
    setChatError('');
    const res = await onSendChat(chatInput);
    if (res?.ok) {
      setChatInput('');
    } else {
      setChatError(res?.error || 'Could not send.');
    }
  };

  return h(
    React.Fragment,
    null,
    // Players & Owner Management Drawer
    showPlayersPanel &&
      h(
        'div',
        {
          className:
            'fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm',
        },
        h(
          'div',
          {
            className:
              'w-full max-w-sm overflow-hidden rounded-2xl border border-red-500/45 bg-[#0b0e17] text-slate-100 shadow-2xl',
          },
          h(
            'div',
            { className: 'flex items-center justify-between border-b border-slate-800 bg-[#121625] px-4 py-3' },
            h(
              'div',
              null,
              h('div', { className: 'text-sm font-black text-white' }, mpState.worldName),
              h(
                'div',
                { className: 'font-mono text-[11px] font-bold text-sky-300' },
                `World ID: ${mpState.worldId} · ${mpState.playerCount}/${mpState.maxPlayers} Online`,
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                onClick: onClosePlayersPanel,
                className:
                  'flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white',
              },
              h(X, { className: 'h-4 w-4' }),
            ),
          ),
          h(
            'div',
            { className: 'max-h-[60dvh] overflow-y-auto p-4' },
            // Quick share buttons
            h(
              'div',
              { className: 'mb-3 grid grid-cols-2 gap-2' },
              h(
                'button',
                {
                  type: 'button',
                  onClick: onCopyId,
                  className:
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-white hover:border-sky-400',
                },
                h(Copy, { className: 'h-3.5 w-3.5 text-sky-400' }),
                h('span', null, 'COPY ID'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  onClick: onCopyInvite,
                  className:
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-bold text-white hover:border-emerald-400',
                },
                h(Link2, { className: 'h-3.5 w-3.5 text-emerald-400' }),
                h('span', null, 'COPY INVITE'),
              ),
            ),

            // Owner Room Limit Controls
            mpState.isHost &&
              h(
                'div',
                { className: 'mb-3 rounded-xl border border-amber-500/35 bg-amber-950/20 p-3' },
                h(
                  'div',
                  { className: 'mb-2 flex items-center gap-1.5 text-[11px] font-black text-amber-300 uppercase' },
                  h(Settings2, { className: 'h-3.5 w-3.5' }),
                  h('span', null, `Owner Room Settings · Max ${mpState.maxPlayers}`),
                ),
                h(
                  'div',
                  { className: 'grid grid-cols-6 gap-1' },
                  [2, 4, 6, 8, 12, 16].map((n) =>
                    h(
                      'button',
                      {
                        key: n,
                        type: 'button',
                        disabled: n < mpState.playerCount,
                        onClick: () => onUpdateMaxPlayers(n),
                        className: `cursor-pointer rounded-md border py-1 text-[11px] font-black disabled:opacity-35 ${
                          mpState.maxPlayers === n
                            ? 'border-amber-400 bg-amber-500/30 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`,
                      },
                      String(n),
                    ),
                  ),
                ),
              ),

            // Connected Players List
            h(
              'div',
              { className: 'mb-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase' },
              'Connected Players',
            ),
            h(
              'div',
              { className: 'flex flex-col gap-1.5' },
              mpState.players.map((p) =>
                h(
                  'div',
                  {
                    key: p.id,
                    className:
                      'flex items-center justify-between rounded-xl border border-slate-800 bg-[#131724] px-3 py-2',
                  },
                  h(
                    'div',
                    { className: 'flex items-center gap-2' },
                    p.isHost
                      ? h(Crown, { className: 'h-3.5 w-3.5 text-amber-400' })
                      : h(UserCheck, { className: 'h-3.5 w-3.5 text-sky-400' }),
                    h(
                      'span',
                      { className: 'text-xs font-bold text-white' },
                      `${p.name}${p.id === mpState.selfId ? ' (You)' : ''}`,
                    ),
                    !p.connected &&
                      h(
                        'span',
                        { className: 'text-[10px] font-semibold text-amber-400' },
                        'Reconnecting...',
                      ),
                  ),
                  mpState.isHost &&
                    p.id !== mpState.selfId &&
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => onKickPlayer(p.id),
                        className:
                          'cursor-pointer rounded-md border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 text-[10px] font-black text-rose-200 hover:bg-rose-700',
                      },
                      'Kick',
                    ),
                ),
              ),
            ),

            h(
              'button',
              {
                type: 'button',
                onClick: onLeaveWorld,
                className:
                  'mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/60 bg-rose-950/70 py-2.5 text-xs font-black tracking-wider text-rose-100 uppercase hover:bg-rose-700',
              },
              h(LogOut, { className: 'h-3.5 w-3.5' }),
              h('span', null, 'Leave World'),
            ),
          ),
        ),
      ),

    // Mobile-Friendly Global Chat Drawer
    mpState.chatOpen &&
      h(
        'div',
        {
          className:
            'pointer-events-auto fixed bottom-24 left-3 z-40 flex max-h-[54dvh] w-[min(340px,90vw)] flex-col overflow-hidden rounded-2xl border border-sky-500/45 bg-[#090d16]/95 text-slate-100 shadow-2xl backdrop-blur-md sm:bottom-28',
        },
        h(
          'div',
          { className: 'flex items-center justify-between border-b border-slate-800 bg-[#101524] px-3.5 py-2.5' },
          h(
            'div',
            { className: 'flex items-center gap-2 text-xs font-black tracking-wide text-white uppercase' },
            h(MessageSquare, { className: 'h-3.5 w-3.5 text-sky-400' }),
            h('span', null, `World Chat (${mpState.playerCount})`),
          ),
          h(
            'button',
            {
              type: 'button',
              onClick: onCloseChat,
              className:
                'flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:text-white',
            },
            h(X, { className: 'h-3.5 w-3.5' }),
          ),
        ),
        h(
          'div',
          { className: 'flex-1 space-y-1.5 overflow-y-auto p-3 text-xs' },
          mpState.chatMessages.length === 0
            ? h('div', { className: 'text-center text-[11px] text-slate-400' }, 'Say hello to players in this world!')
            : mpState.chatMessages.map((m) =>
                h(
                  'div',
                  {
                    key: m.id,
                    className: m.isSystem
                      ? 'rounded-lg bg-slate-800/60 px-2.5 py-1 text-[11px] font-semibold text-amber-300'
                      : 'rounded-lg bg-[#131928] px-2.5 py-1.5',
                  },
                  !m.isSystem &&
                    h(
                      'div',
                      { className: 'mb-0.5 flex items-center justify-between gap-2' },
                      h(
                        'span',
                        {
                          className: `text-[11px] font-black ${
                            m.playerId === mpState.selfId ? 'text-emerald-400' : 'text-sky-300'
                          }`,
                        },
                        m.playerName,
                      ),
                      h('span', { className: 'text-[10px] text-slate-500' }, formatTime(m.timestamp)),
                    ),
                  h('div', { className: 'break-words text-slate-100' }, m.text),
                ),
              ),
          h('div', { ref: chatEndRef }),
        ),
        chatError &&
          h('div', { className: 'px-3 pb-1 text-[10px] font-bold text-rose-400' }, chatError),
        h(
          'form',
          {
            onSubmit: submitChat,
            className: 'flex items-center gap-1.5 border-t border-slate-800 bg-[#0d121f] p-2',
          },
          h('input', {
            type: 'text',
            maxLength: 200,
            value: chatInput,
            onChange: (e) => setChatInput(e.target.value),
            placeholder: 'Message world...',
            className:
              'flex-1 rounded-lg border border-slate-700 bg-[#141a29] px-2.5 py-2 text-xs text-white outline-none focus:border-sky-400',
          }),
          h(
            'button',
            {
              type: 'submit',
              className:
                'flex h-8 w-9 cursor-pointer items-center justify-center rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400',
              title: 'Send Message',
            },
            h(Send, { className: 'h-3.5 w-3.5' }),
          ),
        ),
      ),
  );
}

export { copyText, buildShareInviteUrl };
