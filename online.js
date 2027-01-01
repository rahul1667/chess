// RoyalChess — Online Play with Friend (PeerJS WebRTC P2P + 6-Digit IDs)
// Zero backend required! Uses PeerJS cloud signaling + Google STUN servers.

(() => {
  const PEER_PREFIX = 'royalchess-p2p-';
  const MAX_ID_RETRIES = 6;

  function randomSixDigits() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  class RoyalChessOnline {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.conn = null;
      this.myId = null;
      this.remoteId = null;
      this.status = 'idle'; // idle | connecting | ready | requesting | incoming | connected | error
      this.retries = 0;
      this.pendingIncoming = null; // { conn, fromId, timeControlSec }
      this.pendingOutgoing = null; // { targetId, timeControlSec }
      this.isHost = false;
      this.heartbeatTimer = null;
      this.lastSeenAt = 0;
      this.iceDisconnectTimer = null;
    }

    startHeartbeat() {
      this.stopHeartbeat();
      this.lastSeenAt = Date.now();
      this.heartbeatTimer = setInterval(() => {
        if (this.status !== 'connected' || !this.conn) {
          this.stopHeartbeat();
          return;
        }
        // If no data / pong received for 7s, opponent lost connection!
        if (Date.now() - this.lastSeenAt > 7000) {
          this.triggerDisconnect();
          return;
        }
        this.sendRaw({ type: 'PING', ts: Date.now() });
      }, 2200);
    }

    stopHeartbeat() {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      if (this.iceDisconnectTimer) {
        clearTimeout(this.iceDisconnectTimer);
        this.iceDisconnectTimer = null;
      }
    }

    watchPeerConnection(conn) {
      const pc = conn && conn.peerConnection;
      if (!pc) return;
      const checkState = () => {
        if (this.conn !== conn || this.status !== 'connected') return;
        const ice = pc.iceConnectionState;
        const state = pc.connectionState;
        if (ice === 'failed' || ice === 'closed' || state === 'failed' || state === 'closed') {
          this.triggerDisconnect();
        } else if (ice === 'disconnected' || state === 'disconnected') {
          if (!this.iceDisconnectTimer) {
            this.iceDisconnectTimer = setTimeout(() => {
              if (this.conn === conn && this.status === 'connected') {
                const curIce = pc.iceConnectionState;
                const curState = pc.connectionState;
                if (curIce === 'disconnected' || curIce === 'failed' || curIce === 'closed' || curState === 'disconnected' || curState === 'failed' || curState === 'closed') {
                  this.triggerDisconnect();
                }
              }
            }, 3000);
          }
        } else if (ice === 'connected' || ice === 'completed' || state === 'connected') {
          if (this.iceDisconnectTimer) {
            clearTimeout(this.iceDisconnectTimer);
            this.iceDisconnectTimer = null;
          }
          this.lastSeenAt = Date.now();
        }
      };
      pc.addEventListener?.('iceconnectionstatechange', checkState);
      pc.addEventListener?.('connectionstatechange', checkState);
    }

    triggerDisconnect() {
      if (this.status !== 'connected') return;
      this.stopHeartbeat();
      this.closeActiveMatch(true);
      this.setStatus(this.peer && !this.peer.destroyed ? 'ready' : 'idle', 'Online & ready');
    }

    isLibraryLoaded() {
      return typeof window.Peer === 'function';
    }

    setStatus(status, message = '') {
      this.status = status;
      this.cb.onStatus?.(status, message, this.myId);
    }

    connect(forceNewId = false) {
      if (!this.isLibraryLoaded()) {
        this.setStatus('error', 'Online library could not load. Check internet connection.');
        return;
      }

      if (this.peer && !this.peer.destroyed && !forceNewId) {
        if (this.status === 'ready' || this.status === 'connected') return;
      }

      this.destroyPeerOnly();
      this.retries = 0;
      this.openPeerWithRandomId();
    }

    openPeerWithRandomId() {
      const code = randomSixDigits();
      this.myId = code;
      this.setStatus('connecting', 'Generating 6-digit ID...');

      try {
        this.peer = new window.Peer(PEER_PREFIX + code, {
          debug: 0,
          config: {
            iceServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
            ],
          },
        });
      } catch {
        this.setStatus('error', 'Unable to initialize online connection.');
        return;
      }

      this.peer.on('open', () => {
        this.setStatus('ready', 'Online & ready');
      });

      this.peer.on('connection', (incomingConn) => {
        this.handleIncomingConnection(incomingConn);
      });

      this.peer.on('error', (err) => {
        const type = err?.type || '';
        if (type === 'unavailable-id' && this.retries < MAX_ID_RETRIES) {
          this.retries++;
          this.destroyPeerOnly();
          this.openPeerWithRandomId();
          return;
        }
        if (type === 'peer-unavailable') {
          this.pendingOutgoing = null;
          this.setStatus('ready', 'Friend ID not found or offline.');
          this.cb.onError?.('Friend ID not found or currently offline.');
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error') {
          this.setStatus('error', 'Connection error. Check internet & retry.');
          this.cb.onError?.('Network error connecting to online service.');
          return;
        }
        this.cb.onError?.('Could not connect to friend. Please try again.');
        if (!this.conn) this.setStatus('ready', 'Online & ready');
      });

      this.peer.on('disconnected', () => {
        if (this.peer && !this.peer.destroyed && !this.conn) {
          this.setStatus('error', 'Disconnected from signaling server.');
        }
      });
    }

    sendRequest(targetSixDigit, timeControlSec = 0) {
      const clean = String(targetSixDigit || '').replace(/\D/g, '').trim();
      if (!/^\d{6}$/.test(clean)) {
        this.cb.onError?.('Enter a valid 6-digit Friend ID.');
        return false;
      }
      if (clean === this.myId) {
        this.cb.onError?.('You cannot send a request to your own ID.');
        return false;
      }
      if (!this.peer || this.peer.destroyed || this.status === 'connecting') {
        this.cb.onError?.('Still connecting — please wait a second.');
        return false;
      }

      this.closeActiveMatch(false);
      this.pendingOutgoing = { targetId: clean, timeControlSec };
      this.setStatus('requesting', `Sending request to ${clean}...`);

      const conn = this.peer.connect(PEER_PREFIX + clean, {
        reliable: true,
        serialization: 'json',
      });
      this.conn = conn;

      conn.on('open', () => {
        this.remoteId = clean;
        this.sendRaw({
          type: 'CHALLENGE',
          fromId: this.myId,
          timeControlSec,
        });
        this.setStatus('requesting', `Waiting for ${clean} to accept...`);
      });

      conn.on('data', (data) => this.handleData(data, conn));
      conn.on('close', () => this.handleConnectionClosed(conn));
      conn.on('error', () => {
        if (this.conn === conn) {
          this.cb.onError?.('Could not reach friend (network/firewall blocked).');
          this.closeActiveMatch(false);
          this.setStatus('ready', 'Online & ready');
        }
      });

      return true;
    }

    cancelOutgoingRequest() {
      if (this.conn) {
        this.sendRaw({ type: 'CANCEL' });
      }
      this.pendingOutgoing = null;
      this.closeActiveMatch(false);
      this.setStatus('ready', 'Request cancelled.');
    }

    handleIncomingConnection(incomingConn) {
      incomingConn.on('data', (data) => {
        if (data?.type === 'CHALLENGE') {
          // Reject if already in active match
          if (this.conn && this.conn !== incomingConn && this.status === 'connected') {
            incomingConn.send({ type: 'BUSY', fromId: this.myId });
            setTimeout(() => incomingConn.close(), 200);
            return;
          }
          // Reject if another incoming challenge is open
          if (this.pendingIncoming && this.pendingIncoming.conn !== incomingConn) {
            incomingConn.send({ type: 'BUSY', fromId: this.myId });
            setTimeout(() => incomingConn.close(), 200);
            return;
          }
          this.pendingIncoming = {
            conn: incomingConn,
            fromId: data.fromId || 'Friend',
            timeControlSec: Number(data.timeControlSec) || 0,
          };
          this.setStatus('incoming', `Request from ${this.pendingIncoming.fromId}`);
          this.cb.onIncomingChallenge?.({
            fromId: this.pendingIncoming.fromId,
            timeControlSec: this.pendingIncoming.timeControlSec,
          });
          return;
        }
        this.handleData(data, incomingConn);
      });

      incomingConn.on('close', () => {
        if (this.pendingIncoming && this.pendingIncoming.conn === incomingConn) {
          this.pendingIncoming = null;
          this.cb.onChallengeCancelled?.();
          this.setStatus('ready', 'Online & ready');
          return;
        }
        this.handleConnectionClosed(incomingConn);
      });
    }

    acceptIncomingChallenge() {
      if (!this.pendingIncoming) return null;
      const { conn, fromId, timeControlSec } = this.pendingIncoming;
      this.pendingIncoming = null;
      this.conn = conn;
      this.remoteId = fromId;
      this.isHost = false;

      this.sendRaw({
        type: 'ACCEPT',
        fromId: this.myId,
        timeControlSec,
      });

      this.setStatus('connected', `Playing with ${fromId}`);
      this.watchPeerConnection(conn);
      this.startHeartbeat();
      const info = { color: 'b', opponentId: fromId, timeControlSec };
      this.cb.onMatchStart?.(info);
      return info;
    }

    declineIncomingChallenge() {
      if (!this.pendingIncoming) return;
      const { conn } = this.pendingIncoming;
      this.pendingIncoming = null;
      try {
        conn.send({ type: 'DECLINE', fromId: this.myId });
        setTimeout(() => conn.close(), 150);
      } catch {}
      this.setStatus('ready', 'Online & ready');
    }

    handleData(data, conn) {
      if (!data || typeof data !== 'object') return;
      if (this.conn === conn) {
        this.lastSeenAt = Date.now();
      }
      switch (data.type) {
        case 'PING':
          this.sendRaw({ type: 'PONG', ts: data.ts || Date.now() });
          break;
        case 'PONG':
          break;
        case 'CANCEL':
          if (this.pendingIncoming && this.pendingIncoming.conn === conn) {
            this.pendingIncoming = null;
            this.cb.onChallengeCancelled?.();
            this.setStatus('ready', 'Online & ready');
          }
          break;
        case 'BUSY':
          this.pendingOutgoing = null;
          this.closeActiveMatch(false);
          this.setStatus('ready', 'Friend is currently in another game.');
          this.cb.onError?.('Friend is already in another match.');
          break;
        case 'DECLINE':
          this.pendingOutgoing = null;
          this.closeActiveMatch(false);
          this.setStatus('ready', 'Request declined.');
          this.cb.onDeclined?.(data.fromId || this.remoteId);
          break;
        case 'ACCEPT': {
          const tc = Number(this.pendingOutgoing?.timeControlSec ?? data.timeControlSec ?? 0);
          this.pendingOutgoing = null;
          this.isHost = true;
          this.remoteId = data.fromId || this.remoteId;
          this.setStatus('connected', `Playing with ${this.remoteId}`);
          this.watchPeerConnection(conn);
          this.startHeartbeat();
          this.cb.onMatchStart?.({
            color: 'w',
            opponentId: this.remoteId,
            timeControlSec: tc,
          });
          break;
        }
        case 'MOVE':
          this.cb.onRemoteMove?.(data);
          break;
        case 'RESIGN':
          this.cb.onRemoteResign?.();
          break;
        case 'REMATCH_REQUEST':
          this.cb.onRematchRequest?.();
          break;
        case 'REMATCH_ACCEPT':
          this.cb.onRematchAccept?.(data);
          break;
        case 'EMOJI':
          if (data.emoji) this.cb.onRemoteEmoji?.(String(data.emoji).slice(0, 8), data.fromId || this.remoteId);
          break;
        case 'LEAVE':
          this.stopHeartbeat();
          this.closeActiveMatch(true);
          this.setStatus(this.peer && !this.peer.destroyed ? 'ready' : 'idle', 'Online & ready');
          break;
      }
    }

    handleConnectionClosed(conn) {
      if (this.conn !== conn) return;
      const wasPlaying = this.status === 'connected';
      this.stopHeartbeat();
      this.conn = null;
      this.remoteId = null;
      this.pendingOutgoing = null;
      this.setStatus('ready', 'Online & ready');
      if (wasPlaying) {
        this.cb.onOpponentDisconnected?.();
      }
    }

    sendRaw(payload) {
      if (this.conn && this.conn.open) {
        try {
          this.conn.send(payload);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }

    sendMove(payload) {
      return this.sendRaw({ type: 'MOVE', ...payload, sentAt: Date.now() });
    }

    sendResign() {
      return this.sendRaw({ type: 'RESIGN' });
    }

    sendRematchRequest() {
      return this.sendRaw({ type: 'REMATCH_REQUEST' });
    }

    sendRematchAccept(newWhiteId) {
      return this.sendRaw({ type: 'REMATCH_ACCEPT', whiteId: newWhiteId });
    }

    sendEmoji(emoji) {
      return this.sendRaw({ type: 'EMOJI', emoji: String(emoji).slice(0, 8), fromId: this.myId });
    }

    leaveMatch() {
      if (this.conn && this.conn.open) {
        this.sendRaw({ type: 'LEAVE' });
      }
      this.closeActiveMatch(false);
      this.setStatus(this.peer && !this.peer.destroyed ? 'ready' : 'idle', 'Online & ready');
    }

    closeActiveMatch(notifyDisconnect = false) {
      this.stopHeartbeat();
      if (this.conn) {
        const old = this.conn;
        this.conn = null;
        try {
          old.close();
        } catch {}
      }
      this.remoteId = null;
      if (notifyDisconnect) {
        this.cb.onOpponentDisconnected?.();
      }
    }

    destroyPeerOnly() {
      if (this.peer) {
        try {
          this.peer.destroy();
        } catch {}
        this.peer = null;
      }
    }

    destroyAll() {
      this.leaveMatch();
      this.destroyPeerOnly();
      this.myId = null;
      this.setStatus('idle', '');
    }
  }

  window.RoyalChessOnline = RoyalChessOnline;
})();
