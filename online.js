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
      this.myId = callbacks.preferredId || null;
      this.profile = callbacks.profile || { name: 'Player', avatar: '♔' };
      this.remoteId = null;
      this.remoteProfile = null;
      this.status = 'idle'; // idle | connecting | ready | requesting | incoming | connected | error
      this.retries = 0;
      this.pendingIncoming = null; // { conn, fromId, timeControlSec }
      this.pendingOutgoing = null; // { targetId, timeControlSec }
      this.isHost = false;
      this.heartbeatTimer = null;
      this.lastSeenAt = 0;
      this.iceDisconnectTimer = null;
      this.connectTimeoutTimer = null;
      this.requestTimeoutTimer = null;

      // WebRTC Video/Audio Call state
      this.mediaCall = null;
      this.localStream = null;
      this.remoteStream = null;
      this.callActive = false;
      this.incomingCallObj = null;
      this.micEnabled = true;
      this.camEnabled = true;
      this.callConnectTimer = null;
    }

    async requestLocalMedia() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera/Mic not supported in this browser (HTTPS required).');
      }
      const audioConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

      // 1st attempt: Front camera with flexible constraints
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: { facingMode: 'user' },
        });
        this.micEnabled = true;
        this.camEnabled = stream.getVideoTracks().length > 0;
        return stream;
      } catch (err1) {
        console.warn('Front camera constraint failed, retrying video:true', err1?.name || err1);
      }

      // 2nd attempt: Universal fallback (works on all laptops & Android/iOS cameras)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: true,
        });
        this.micEnabled = true;
        this.camEnabled = stream.getVideoTracks().length > 0;
        return stream;
      } catch (err2) {
        console.warn('Camera failed, falling back to audio-only', err2?.name || err2);
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: false,
        });
        this.micEnabled = true;
        this.camEnabled = false;
        this.cb.onError?.(`Camera unavailable (${err2?.name || 'blocked'}) — audio-only call.`);
        return audioOnly;
      }
    }

    attachCallHandlers(call) {
      if (this.mediaCall && this.mediaCall !== call) {
        try { this.mediaCall.close(); } catch {}
      }
      this.mediaCall = call;
      clearTimeout(this.callConnectTimer);
      this.callConnectTimer = setTimeout(() => {
        if (this.mediaCall === call && !this.remoteStream) {
          this.endCall(true);
          this.cb.onError?.('Video call timed out (network/firewall blocked).');
        }
      }, 10000);

      call.on('stream', (remoteStream) => {
        clearTimeout(this.callConnectTimer);
        this.remoteStream = remoteStream;
        this.callActive = true;
        this.cb.onRemoteStream?.(remoteStream);
        // Send our own cam/mic status right after media connects so both overlays stay accurate
        this.sendRaw({ type: 'CALL_MEDIA_STATE', micOn: this.micEnabled, camOn: this.camEnabled });
      });
      call.on('close', () => {
        clearTimeout(this.callConnectTimer);
        if (this.mediaCall === call) {
          this.endCall(false);
        }
      });
      call.on('error', () => {
        clearTimeout(this.callConnectTimer);
        if (this.mediaCall === call) {
          this.endCall(false);
          this.cb.onError?.('Video call connection failed.');
        }
      });
    }

    async startCall() {
      if (!this.peer || this.peer.destroyed || !this.remoteId || this.status !== 'connected') {
        this.cb.onError?.('Start an online friend match first to call.');
        return false;
      }
      if (this.callActive || this.mediaCall) return true;

      try {
        this.localStream = await this.requestLocalMedia();
      } catch {
        this.cb.onError?.('Microphone/Camera permission denied.');
        return false;
      }

      this.cb.onLocalStream?.(this.localStream, this.camEnabled, this.micEnabled);
      this.callActive = true;
      // Send lightweight invite signal; opponent will answer when they tap Accept
      this.sendRaw({ type: 'CALL_INVITE', fromId: this.myId });
      this.cb.onCallState?.('calling');
      return true;
    }

    async acceptIncomingCall() {
      if (!this.remoteId) return false;
      try {
        this.localStream = await this.requestLocalMedia();
      } catch {
        this.declineIncomingCall();
        this.cb.onError?.('Microphone/Camera permission denied.');
        return false;
      }

      this.cb.onLocalStream?.(this.localStream, this.camEnabled, this.micEnabled);
      this.callActive = true;

      // Send initial media state so friend sees accurate Cam/Mic status immediately
      this.sendRaw({ type: 'CALL_MEDIA_STATE', micOn: this.micEnabled, camOn: this.camEnabled });

      // If caller's PeerJS media call already arrived, answer it; otherwise ask caller to dial us
      if (this.incomingCallObj) {
        const call = this.incomingCallObj;
        this.incomingCallObj = null;
        this.attachCallHandlers(call);
        call.answer(this.localStream);
      } else {
        this.sendRaw({ type: 'CALL_READY', fromId: this.myId, camOn: this.camEnabled });
      }
      this.cb.onCallState?.('active');
      return true;
    }

    declineIncomingCall() {
      this.incomingCallObj = null;
      this.sendRaw({ type: 'CALL_DECLINE', fromId: this.myId });
      this.cb.onCallState?.('idle');
    }

    toggleMic() {
      if (!this.localStream) return this.micEnabled;
      this.micEnabled = !this.micEnabled;
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = this.micEnabled;
      });
      this.sendRaw({ type: 'CALL_MEDIA_STATE', micOn: this.micEnabled, camOn: this.camEnabled });
      return this.micEnabled;
    }

    toggleCam() {
      if (!this.localStream) return this.camEnabled;
      const tracks = this.localStream.getVideoTracks();
      if (tracks.length === 0) {
        this.cb.onError?.('No camera available (audio-only call).');
        return false;
      }
      this.camEnabled = !this.camEnabled;
      tracks.forEach((t) => {
        t.enabled = this.camEnabled;
      });
      this.sendRaw({ type: 'CALL_MEDIA_STATE', micOn: this.micEnabled, camOn: this.camEnabled });
      return this.camEnabled;
    }

    endCall(notifyPeer = true) {
      clearTimeout(this.callConnectTimer);
      this.callConnectTimer = null;
      if (notifyPeer && this.conn && this.conn.open) {
        this.sendRaw({ type: 'CALL_END' });
      }
      if (this.mediaCall) {
        const c = this.mediaCall;
        this.mediaCall = null;
        try { c.close(); } catch {}
      }
      if (this.incomingCallObj) {
        const ic = this.incomingCallObj;
        this.incomingCallObj = null;
        try { ic.close(); } catch {}
      }
      if (this.localStream) {
        this.localStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        this.localStream = null;
      }
      this.remoteStream = null;
      this.callActive = false;
      this.micEnabled = true;
      this.camEnabled = true;
      this.cb.onCallEnded?.();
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
        if (this.peer.disconnected) {
          try {
            this.setStatus('connecting', 'Reconnecting...');
            this.peer.reconnect();
            clearTimeout(this.connectTimeoutTimer);
            this.connectTimeoutTimer = setTimeout(() => {
              if (this.status === 'connecting') {
                this.destroyPeerOnly();
                this.openPeerWithRandomId(true);
              }
            }, 8000);
            return;
          } catch {}
        }
        if (this.status === 'ready' || this.status === 'connected') return;
      }

      this.destroyPeerOnly();
      this.retries = 0;
      this.openPeerWithRandomId(!forceNewId);
    }

    ensureSignalingConnected(callback) {
      if (!this.isLibraryLoaded()) {
        this.setStatus('error', 'Online library could not load. Check internet.');
        return;
      }
      if (!this.peer || this.peer.destroyed) {
        this.connect(false);
        this.waitForReady(callback, 9000);
        return;
      }
      if (this.peer.disconnected) {
        try {
          this.setStatus('connecting', 'Reconnecting...');
          this.peer.reconnect();
        } catch {}
        this.waitForReady(callback, 9000);
        return;
      }
      if (this.peer.open) {
        callback?.();
      } else {
        this.waitForReady(callback, 9000);
      }
    }

    waitForReady(callback, timeoutMs = 9000) {
      const started = Date.now();
      const poll = setInterval(() => {
        if (this.peer && !this.peer.destroyed && this.peer.open && !this.peer.disconnected) {
          clearInterval(poll);
          callback?.();
        } else if (Date.now() - started >= timeoutMs) {
          clearInterval(poll);
          this.setStatus('error', 'Server slow/unreachable. Tap Refresh (↻) to retry.');
          this.cb.onError?.('Connection timed out — check internet & retry.');
        }
      }, 200);
    }

    setProfile(profile) {
      if (!profile) return;
      this.profile = {
        name: String(profile.name || 'Player').trim().slice(0, 20) || 'Player',
        avatar: String(profile.avatar || '♔').slice(0, 4) || '♔',
      };
    }

    openPeerWithRandomId(preferSaved = true) {
      const code = preferSaved && /^\d{6}$/.test(String(this.myId || ''))
        ? String(this.myId)
        : randomSixDigits();
      this.myId = code;
      this.setStatus('connecting', 'Connecting...');
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = setTimeout(() => {
        if (this.status === 'connecting' && this.peer && !this.peer.open) {
          this.setStatus('error', 'Connection slow. Tap ↻ to retry.');
          this.cb.onError?.('Online server timed out. Tap ↻ or check internet.');
        }
      }, 10000);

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
        clearTimeout(this.connectTimeoutTimer);
        this.setStatus('error', 'Unable to initialize online connection.');
        return;
      }

      this.peer.on('open', () => {
        clearTimeout(this.connectTimeoutTimer);
        this.cb.onIdAssigned?.(code);
        this.setStatus('ready', 'Online & ready');
      });

      this.peer.on('connection', (incomingConn) => {
        this.handleIncomingConnection(incomingConn);
      });

      this.peer.on('call', (incomingCall) => {
        if (!this.localStream) {
          this.incomingCallObj = incomingCall;
          return;
        }
        this.attachCallHandlers(incomingCall);
        incomingCall.answer(this.localStream);
        this.cb.onCallState?.('active');
      });

      this.peer.on('error', (err) => {
        clearTimeout(this.connectTimeoutTimer);
        clearTimeout(this.requestTimeoutTimer);
        const type = err?.type || '';
        if (type === 'unavailable-id' && this.retries < MAX_ID_RETRIES) {
          this.retries++;
          this.destroyPeerOnly();
          this.openPeerWithRandomId(false);
          return;
        }
        if (type === 'peer-unavailable') {
          this.pendingOutgoing = null;
          this.closeActiveMatch(false);
          this.setStatus('ready', 'Friend ID not found or offline.');
          this.cb.onError?.('Friend ID not found or currently offline.');
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error') {
          this.pendingOutgoing = null;
          this.setStatus('error', 'Connection error. Check internet & retry.');
          this.cb.onError?.('Network error connecting to online service.');
          return;
        }
        this.cb.onError?.('Could not connect to friend. Please try again.');
        if (!this.conn) this.setStatus('ready', 'Online & ready');
      });

      this.peer.on('disconnected', () => {
        if (this.peer && !this.peer.destroyed) {
          // Silently auto-reconnect signaling on mobile tab switch / flaky Wi-Fi!
          setTimeout(() => {
            if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
              try { this.peer.reconnect(); } catch {}
            }
          }, 800);
          if (!this.conn) this.setStatus('connecting', 'Reconnecting...');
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

      // If signaling dropped on mobile backgrounding, auto-reconnect FIRST then send!
      if (!this.peer || this.peer.destroyed || this.peer.disconnected || !this.peer.open) {
        this.setStatus('requesting', `Reconnecting to invite ${clean}...`);
        this.ensureSignalingConnected(() => this.sendRequest(clean, timeControlSec));
        return true;
      }

      clearTimeout(this.requestTimeoutTimer);
      this.closeActiveMatch(false);
      this.pendingOutgoing = { targetId: clean, timeControlSec };
      this.setStatus('requesting', `Sending request to ${clean}...`);

      let conn;
      try {
        conn = this.peer.connect(PEER_PREFIX + clean, {
          reliable: true,
          serialization: 'json',
        });
      } catch {
        this.pendingOutgoing = null;
        this.setStatus('ready', 'Online & ready');
        this.cb.onError?.('Failed to send request — please retry.');
        return false;
      }
      this.conn = conn;

      // Never let the UI hang forever on mobile if conn.on('open') never arrives!
      this.requestTimeoutTimer = setTimeout(() => {
        if (this.status === 'requesting' && this.conn === conn && !conn.open) {
          this.pendingOutgoing = null;
          this.closeActiveMatch(false);
          this.setStatus('ready', 'Request timed out — friend offline or blocked.');
          this.cb.onError?.('Request timed out. Make sure both phones have the page open!');
        }
      }, 12000);

      conn.on('open', () => {
        clearTimeout(this.requestTimeoutTimer);
        this.remoteId = clean;
        this.sendRaw({
          type: 'CHALLENGE',
          fromId: this.myId,
          profile: this.profile,
          timeControlSec,
        });
        this.setStatus('requesting', `Waiting for ${clean} to accept...`);
      });

      conn.on('data', (data) => this.handleData(data, conn));
      conn.on('close', () => this.handleConnectionClosed(conn));
      conn.on('error', () => {
        clearTimeout(this.requestTimeoutTimer);
        if (this.conn === conn) {
          this.pendingOutgoing = null;
          this.cb.onError?.('Could not reach friend (network/firewall blocked).');
          this.closeActiveMatch(false);
          this.setStatus('ready', 'Online & ready');
        }
      });

      return true;
    }

    cancelOutgoingRequest() {
      clearTimeout(this.requestTimeoutTimer);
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
            profile: data.profile || { name: `Friend ${data.fromId || ''}`.trim(), avatar: '♟' },
            timeControlSec: Number(data.timeControlSec) || 0,
          };
          this.setStatus('incoming', `Request from ${this.pendingIncoming.profile.name}`);
          this.cb.onIncomingChallenge?.({
            fromId: this.pendingIncoming.fromId,
            profile: this.pendingIncoming.profile,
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
      const { conn, fromId, profile, timeControlSec } = this.pendingIncoming;
      this.pendingIncoming = null;
      this.conn = conn;
      this.remoteId = fromId;
      this.remoteProfile = profile || { name: `Friend ${fromId}`, avatar: '♟' };
      this.isHost = false;

      this.sendRaw({
        type: 'ACCEPT',
        fromId: this.myId,
        profile: this.profile,
        timeControlSec,
      });

      this.setStatus('connected', `Playing with ${this.remoteProfile.name}`);
      this.watchPeerConnection(conn);
      this.startHeartbeat();
      const info = { color: 'b', opponentId: fromId, opponentProfile: this.remoteProfile, timeControlSec };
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
          this.remoteProfile = data.profile || { name: `Friend ${this.remoteId}`, avatar: '♟' };
          this.setStatus('connected', `Playing with ${this.remoteProfile.name}`);
          this.watchPeerConnection(conn);
          this.startHeartbeat();
          this.cb.onMatchStart?.({
            color: 'w',
            opponentId: this.remoteId,
            opponentProfile: this.remoteProfile,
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
        case 'CALL_INVITE':
          this.cb.onIncomingCall?.({ fromId: data.fromId || this.remoteId });
          break;
        case 'CALL_READY':
          // Friend accepted! Reconnect signaling if needed and dial them with our live WebRTC media stream
          if (this.peer && !this.peer.destroyed && this.remoteId && this.localStream) {
            const dial = () => {
              const call = this.peer.call(PEER_PREFIX + this.remoteId, this.localStream);
              if (call) {
                this.attachCallHandlers(call);
                this.cb.onCallState?.('active');
              }
              this.sendRaw({ type: 'CALL_MEDIA_STATE', micOn: this.micEnabled, camOn: this.camEnabled });
            };
            if (this.peer.disconnected) {
              try { this.peer.reconnect(); } catch {}
              setTimeout(dial, 450);
            } else {
              dial();
            }
          }
          break;
        case 'CALL_DECLINE':
          this.endCall(false);
          this.cb.onError?.('Friend declined the video call.');
          break;
        case 'CALL_END':
          this.endCall(false);
          break;
        case 'CALL_MEDIA_STATE':
          this.cb.onRemoteMediaState?.({ micOn: data.micOn !== false, camOn: data.camOn !== false });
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
      clearTimeout(this.requestTimeoutTimer);
      this.endCall(false);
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
      clearTimeout(this.connectTimeoutTimer);
      clearTimeout(this.requestTimeoutTimer);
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
