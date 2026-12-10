export class MultiplayerChatManager {
  constructor() {
    this.messages = [];
    this.unreadCount = 0;
    this.drawerOpen = false;
  }

  setHistory(list) {
    this.messages = Array.isArray(list) ? list.slice(-60) : [];
    this.unreadCount = 0;
  }

  setDrawerOpen(open) {
    this.drawerOpen = Boolean(open);
    if (this.drawerOpen) {
      this.unreadCount = 0;
    }
  }

  receiveMessage(msg, selfPlayerId) {
    if (!msg || !msg.id) return;
    if (this.messages.some((m) => m.id === msg.id)) return;
    this.messages.push(msg);
    if (this.messages.length > 80) {
      this.messages.shift();
    }
    if (!this.drawerOpen && msg.playerId !== selfPlayerId) {
      this.unreadCount += 1;
    }
  }

  addSystemMessage(text) {
    this.messages.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: 'system',
      playerName: 'SYSTEM',
      text,
      timestamp: Date.now(),
      isSystem: true,
    });
    if (this.messages.length > 80) {
      this.messages.shift();
    }
  }

  validateOutgoing(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return { ok: false, error: 'Enter a message first.' };
    if (trimmed.length > 200) return { ok: false, error: 'Message max 200 characters.' };
    return { ok: true, text: trimmed };
  }

  clear() {
    this.messages = [];
    this.unreadCount = 0;
    this.drawerOpen = false;
  }
}
