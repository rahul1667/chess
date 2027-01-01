// RoyalChess — 2-Page Full 3D Chess (Three.js WebGL + PeerJS Online + Rule-Based 0:00 Timer)

(() => {
  const E = window.ChessEngine;
  const PIECES = window.CHESS_PIECES; // used for crisp mini captured-piece icons & promo modal

  const STORAGE_STATS = 'royalchess_stats_v1';
  const STORAGE_THEME = 'royalchess_theme_v1';
  const STORAGE_SOUND = 'royalchess_sound_v1';
  const STORAGE_GUIDES = 'royalchess_move_guides_v1';
  const STORAGE_UNLOCKED_LVL = 'royalchess_ai_unlocked_v1';
  const STORAGE_PROFILE = 'royalchess_profile_v1';
  const STORAGE_FRIENDS = 'royalchess_friends_v1';

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          return {
            name: String(p.name || 'Player').slice(0, 20),
            avatar: String(p.avatar || '♔').slice(0, 4),
            id: /^\d{6}$/.test(String(p.id || '')) ? String(p.id) : null,
          };
        }
      }
    } catch {}
    return { name: 'Player', avatar: '♔', id: null };
  }

  function saveProfileData() {
    try { localStorage.setItem(STORAGE_PROFILE, JSON.stringify(appState.profile)); } catch {}
  }

  function loadFriends() {
    try {
      const raw = localStorage.getItem(STORAGE_FRIENDS);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch {}
    return [];
  }

  function saveFriendsData() {
    try { localStorage.setItem(STORAGE_FRIENDS, JSON.stringify(appState.friends)); } catch {}
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const AI_LEVELS = [
    { id: 1, title: 'Level 1', tag: 'Novice', desc: 'Friendly starter AI', cls: 'easy' },
    { id: 2, title: 'Level 2', tag: 'Apprentice', desc: 'Guards & captures well', cls: 'easy' },
    { id: 3, title: 'Level 3', tag: 'Tactician', desc: 'Plans 2 moves ahead', cls: 'med' },
    { id: 4, title: 'Level 4', tag: 'Club Player', desc: 'Sharp positional play', cls: 'med' },
    { id: 5, title: 'Level 5', tag: 'Master', desc: 'Deep 3-ply search AI', cls: 'hard' },
    { id: 6, title: 'Level 6', tag: 'Grandmaster', desc: 'Tactical quiescence AI', cls: 'hard' },
  ];

  function loadUnlockedLevel() {
    try {
      const n = parseInt(localStorage.getItem(STORAGE_UNLOCKED_LVL) || '1', 10);
      return Number.isFinite(n) ? Math.max(1, Math.min(AI_LEVELS.length, n)) : 1;
    } catch {
      return 1;
    }
  }

  const appState = {
    screen: 'home', // 'home' | 'game'
    selectedLobbyMode: null,
    unlockedLevel: loadUnlockedLevel(),
    lobbyAiLevel: 1,
    lobbyAiSide: 'w',

    game: E.createInitialState(),
    mode: 'ai', // 'ai' | 'pvp' | 'online'
    difficulty: 1,
    newlyUnlockedLevel: null,
    playerSide: E.WHITE,
    flipped: false,
    selected: null,
    legalForSelected: [],
    hintMove: null,
    aiThinking: false,
    aiTimer: null,
    pendingPromotion: null,
    gameOverShown: false,
    resignedWinner: null,

    // Single clean rule-based timer (starts at 0:00 for BOTH players, counts UP on active turn)
    spentMs: { w: 0, b: 0 },
    moveTimesMs: [],
    turnStartedAt: null,
    clockInterval: null,

    // Online Friend state
    online: null,
    onlineColor: null,
    onlineOpponentId: null,
    onlineOpponentProfile: null,
    onlineConnected: false,
    rematchRequestedByMe: false,
    rematchRequestedByPeer: false,

    profile: loadProfile(),
    friends: loadFriends(),
    editingAvatar: '♔',
    pendingSaveFriend: null, // { id, name, avatar }
    pendingAutoInviteId: null,

    soundOn: localStorage.getItem(STORAGE_SOUND) !== '0',
    theme: localStorage.getItem(STORAGE_THEME) || 'wood',
    showMoveGuides: localStorage.getItem(STORAGE_GUIDES) === '1', // OFF by default (optional!)
    stats: loadStats(),
  };

  let board3d = null;
  let audioCtx = null;
  let toastTimer = null;

  const els = {
    homeSoundBtn: document.getElementById('homeSoundBtn'),
    openProfileBtn: document.getElementById('openProfileBtn'),
    homeProfileAvatar: document.getElementById('homeProfileAvatar'),
    homeProfileName: document.getElementById('homeProfileName'),
    profileModal: document.getElementById('profileModal'),
    closeProfileModalBtn: document.getElementById('closeProfileModalBtn'),
    profileForm: document.getElementById('profileForm'),
    profileAvatarPreview: document.getElementById('profileAvatarPreview'),
    profileIdDisplay: document.getElementById('profileIdDisplay'),
    profileNameInput: document.getElementById('profileNameInput'),
    avatarPicker: document.getElementById('avatarPicker'),
    pStatWins: document.getElementById('pStatWins'),
    pStatDraws: document.getElementById('pStatDraws'),
    pStatLosses: document.getElementById('pStatLosses'),
    pStatWinRate: document.getElementById('pStatWinRate'),
    pStatLevel: document.getElementById('pStatLevel'),
    friendsList: document.getElementById('friendsList'),
    friendsCountLabel: document.getElementById('friendsCountLabel'),
    addFriendForm: document.getElementById('addFriendForm'),
    newFriendName: document.getElementById('newFriendName'),
    newFriendId: document.getElementById('newFriendId'),
    saveFriendModal: document.getElementById('saveFriendModal'),
    saveFriendForm: document.getElementById('saveFriendForm'),
    closeSaveFriendBtn: document.getElementById('closeSaveFriendBtn'),
    skipSaveFriendBtn: document.getElementById('skipSaveFriendBtn'),
    saveFriendAvatarPreview: document.getElementById('saveFriendAvatarPreview'),
    saveFriendIdDisplay: document.getElementById('saveFriendIdDisplay'),
    saveFriendNameInput: document.getElementById('saveFriendNameInput'),
    homeStatWins: document.getElementById('homeStatWins'),
    homeStatDraws: document.getElementById('homeStatDraws'),
    homeStatLosses: document.getElementById('homeStatLosses'),
    pickAiCard: document.getElementById('pickAiCard'),
    pickPvpCard: document.getElementById('pickPvpCard'),
    pickOnlineCard: document.getElementById('pickOnlineCard'),
    setupDrawer: document.getElementById('setupDrawer'),
    setupAi: document.getElementById('setupAi'),
    setupPvp: document.getElementById('setupPvp'),
    setupOnline: document.getElementById('setupOnline'),
    levelGrid: document.getElementById('levelGrid'),
    startAiGameBtn: document.getElementById('startAiGameBtn'),
    startPvpGameBtn: document.getElementById('startPvpGameBtn'),
    onlineStatusDot: document.getElementById('onlineStatusDot'),
    onlineStatusText: document.getElementById('onlineStatusText'),
    myFriendId: document.getElementById('myFriendId'),
    copyIdBtn: document.getElementById('copyIdBtn'),
    refreshIdBtn: document.getElementById('refreshIdBtn'),
    shareWhatsappIdBtn: document.getElementById('shareWhatsappIdBtn'),
    homeWhatsappShareBtn: document.getElementById('homeWhatsappShareBtn'),
    sendChallengeForm: document.getElementById('sendChallengeForm'),
    friendIdInput: document.getElementById('friendIdInput'),
    sendRequestBtn: document.getElementById('sendRequestBtn'),
    cancelRequestBtn: document.getElementById('cancelRequestBtn'),

    backHomeBtn: document.getElementById('backHomeBtn'),
    board3dContainer: document.getElementById('board3dContainer'),
    statusDot: document.getElementById('statusDot'),
    statusText: document.getElementById('statusText'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    topPlayerBar: document.getElementById('topPlayerBar'),
    bottomPlayerBar: document.getElementById('bottomPlayerBar'),
    topAvatar: document.getElementById('topAvatar'),
    bottomAvatar: document.getElementById('bottomAvatar'),
    topName: document.getElementById('topName'),
    bottomName: document.getElementById('bottomName'),
    topTurnPill: document.getElementById('topTurnPill'),
    bottomTurnPill: document.getElementById('bottomTurnPill'),
    topEmojiBubble: document.getElementById('topEmojiBubble'),
    bottomEmojiBubble: document.getElementById('bottomEmojiBubble'),
    topCaptured: document.getElementById('topCaptured'),
    bottomCaptured: document.getElementById('bottomCaptured'),
    topMaterial: document.getElementById('topMaterial'),
    bottomMaterial: document.getElementById('bottomMaterial'),
    topClock: document.getElementById('topClock'),
    bottomClock: document.getElementById('bottomClock'),
    startCallBtn: document.getElementById('startCallBtn'),
    topVideoBox: document.getElementById('topVideoBox'),
    bottomVideoBox: document.getElementById('bottomVideoBox'),
    remoteVideo: document.getElementById('remoteVideo'),
    localVideo: document.getElementById('localVideo'),
    remoteCamOff: document.getElementById('remoteCamOff'),
    remoteMicOff: document.getElementById('remoteMicOff'),
    localCamOff: document.getElementById('localCamOff'),
    callControlsStrip: document.getElementById('callControlsStrip'),
    callStatusLabel: document.getElementById('callStatusLabel'),
    toggleMicBtn: document.getElementById('toggleMicBtn'),
    toggleCamBtn: document.getElementById('toggleCamBtn'),
    endCallBtn: document.getElementById('endCallBtn'),
    callInviteModal: document.getElementById('callInviteModal'),
    callInviteText: document.getElementById('callInviteText'),
    acceptCallBtn: document.getElementById('acceptCallBtn'),
    declineCallBtn: document.getElementById('declineCallBtn'),
    matchModeLabel: document.getElementById('matchModeLabel'),
    openOptionsBtn: document.getElementById('openOptionsBtn'),
    optionsModal: document.getElementById('optionsModal'),
    closeOptionsModalBtn: document.getElementById('closeOptionsModalBtn'),
    newGameBtn: document.getElementById('newGameBtn'),
    undoBtn: document.getElementById('undoBtn'),
    hintBtn: document.getElementById('hintBtn'),
    guidesToggleBtn: document.getElementById('guidesToggleBtn'),
    resignBtn: document.getElementById('resignBtn'),
    flipBtn: document.getElementById('flipBtn'),
    openEmojiBtn: document.getElementById('openEmojiBtn'),
    emojiModal: document.getElementById('emojiModal'),
    closeEmojiModalBtn: document.getElementById('closeEmojiModalBtn'),
    emojiGrid: document.getElementById('emojiGrid'),
    openMovesBtn: document.getElementById('openMovesBtn'),
    movesModal: document.getElementById('movesModal'),
    closeMovesModalBtn: document.getElementById('closeMovesModalBtn'),
    movesList: document.getElementById('movesList'),
    moveCountLabel: document.getElementById('moveCountLabel'),
    moveCountBadge: document.getElementById('moveCountBadge'),
    statWins: document.getElementById('statWins'),
    statDraws: document.getElementById('statDraws'),
    statLosses: document.getElementById('statLosses'),

    promoModal: document.getElementById('promoModal'),
    promoChoices: document.getElementById('promoChoices'),
    gameOverModal: document.getElementById('gameOverModal'),
    gameOverIcon: document.getElementById('gameOverIcon'),
    gameOverTitle: document.getElementById('gameOverTitle'),
    gameOverSub: document.getElementById('gameOverSub'),
    unlockBanner: document.getElementById('unlockBanner'),
    gameOverTiming: document.getElementById('gameOverTiming'),
    playAgainBtn: document.getElementById('playAgainBtn'),
    gameOverHomeBtn: document.getElementById('gameOverHomeBtn'),
    closeGameOverBtn: document.getElementById('closeGameOverBtn'),
    disconnectModal: document.getElementById('disconnectModal'),
    disconnectText: document.getElementById('disconnectText'),
    continueWithAiBtn: document.getElementById('continueWithAiBtn'),
    disconnectHomeBtn: document.getElementById('disconnectHomeBtn'),
    challengeModal: document.getElementById('challengeModal'),
    challengeText: document.getElementById('challengeText'),
    acceptChallengeBtn: document.getElementById('acceptChallengeBtn'),
    declineChallengeBtn: document.getElementById('declineChallengeBtn'),
    toast: document.getElementById('toast'),
  };

  // ---------- Audio ----------
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration, type = 'triangle', gainVal = 0.08, delay = 0) {
    if (!appState.soundOn) return;
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playMoveSound(record) {
    if (!appState.soundOn) return;
    if (record.status.result === 'checkmate') {
      playTone(392, 0.18, 'triangle', 0.1, 0);
      playTone(494, 0.18, 'triangle', 0.1, 0.12);
      playTone(587, 0.35, 'triangle', 0.12, 0.24);
      return;
    }
    if (record.status.inCheck) {
      playTone(520, 0.12, 'sawtooth', 0.045, 0);
      playTone(420, 0.14, 'triangle', 0.07, 0.08);
      return;
    }
    if (record.move.isCastle) {
      playTone(230, 0.07, 'triangle', 0.1, 0);
      playTone(300, 0.08, 'triangle', 0.1, 0.09);
      return;
    }
    if (record.move.captured) {
      playTone(150, 0.11, 'square', 0.06, 0);
      playTone(95, 0.13, 'triangle', 0.08, 0.02);
      return;
    }
    playTone(260, 0.065, 'triangle', 0.09, 0);
    playTone(180, 0.05, 'sine', 0.06, 0.02);
  }

  function playErrorSound() {
    if (!appState.soundOn) return;
    playTone(170, 0.11, 'sawtooth', 0.05, 0);
    playTone(125, 0.16, 'sawtooth', 0.055, 0.09);
  }

  function getPieceLabel(t) {
    return ({ p: 'Pawn (Pyada)', r: 'Rook (Hathi)', n: 'Knight (Ghoda)', b: 'Bishop (Oont)', q: 'Queen (Wazir)', k: 'King (Raja)' })[t] || 'Piece';
  }

  function flashInvalidSquare(r, c, pieceType) {
    playErrorSound();
    board3d?.flashInvalid(r, c);
    const inCheck = E.isInCheck(appState.game, appState.game.turn);
    showToast(inCheck ? '✕ Illegal move — your King is in check!' : `✕ ${getPieceLabel(pieceType)} cannot move there!`);
  }

  // ---------- Storage & Toast ----------
  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_STATS);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { wins: 0, draws: 0, losses: 0 };
  }

  function saveStats() {
    try { localStorage.setItem(STORAGE_STATS, JSON.stringify(appState.stats)); } catch {}
  }

  let topEmojiTimer = null;
  let bottomEmojiTimer = null;

  function showEmojiBubble(target, emoji) {
    const el = target === 'top' ? els.topEmojiBubble : els.bottomEmojiBubble;
    if (!el) return;
    el.textContent = emoji;
    el.classList.remove('show');
    void el.offsetWidth; // restart bounce animation cleanly
    el.classList.add('show');

    if (target === 'top') {
      clearTimeout(topEmojiTimer);
      topEmojiTimer = setTimeout(() => el.classList.remove('show'), 2800);
    } else {
      clearTimeout(bottomEmojiTimer);
      bottomEmojiTimer = setTimeout(() => el.classList.remove('show'), 2400);
    }
  }

  function playNoiseBurst(duration, filterFreq, gainVal = 0.08, delay = 0) {
    if (!appState.soundOn) return;
    ensureAudio();
    if (!audioCtx) return;
    const sampleCount = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
    const buffer = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;
    const gain = audioCtx.createGain();
    const start = audioCtx.currentTime + delay;
    gain.gain.setValueAtTime(gainVal, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(start);
  }

  function playGlide(startFreq, endFreq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
    if (!appState.soundOn) return;
    ensureAudio();
    if (!audioCtx) return;
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    gain.gain.setValueAtTime(gainVal, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + duration);
  }

  function playEmojiSound(emoji) {
    if (!appState.soundOn) return;
    switch (emoji) {
      case '😂': // Rapid playful laugh bounce ("ha-ha-ha-ha")
        playGlide(520, 760, 0.08, 'triangle', 0.08, 0);
        playGlide(560, 820, 0.08, 'triangle', 0.08, 0.11);
        playGlide(600, 880, 0.08, 'triangle', 0.08, 0.22);
        playGlide(540, 740, 0.12, 'triangle', 0.07, 0.33);
        break;
      case '😜': // Goofy cartoon boing tease
        playGlide(340, 720, 0.11, 'sine', 0.09, 0);
        playGlide(720, 290, 0.14, 'sine', 0.09, 0.1);
        playGlide(360, 620, 0.11, 'triangle', 0.07, 0.23);
        break;
      case '😎': // Smooth cool major-7th chord
        playTone(330, 0.38, 'triangle', 0.06, 0);
        playTone(415, 0.38, 'triangle', 0.055, 0.04);
        playTone(494, 0.38, 'triangle', 0.055, 0.08);
        playTone(622, 0.42, 'sine', 0.06, 0.12);
        break;
      case '🔥': // Sizzling rising fire whoosh
        playNoiseBurst(0.28, 1600, 0.07, 0);
        playGlide(240, 740, 0.22, 'sawtooth', 0.045, 0.02);
        playTone(880, 0.2, 'triangle', 0.06, 0.18);
        break;
      case '😱': // Dramatic startled gasp
        playGlide(260, 960, 0.22, 'sine', 0.085, 0);
        playGlide(920, 700, 0.16, 'triangle', 0.065, 0.21);
        break;
      case '🤔': // Curious "hmm?" rising question
        playGlide(320, 270, 0.14, 'sine', 0.07, 0);
        playGlide(270, 440, 0.24, 'sine', 0.075, 0.15);
        break;
      case '😤': // Competitive punchy double stomp
        playGlide(180, 90, 0.14, 'square', 0.05, 0);
        playNoiseBurst(0.11, 900, 0.055, 0.02);
        playGlide(210, 95, 0.16, 'sawtooth', 0.055, 0.17);
        break;
      case '💀': // Dramatic low "dun-dun-dunnn" tease
        playTone(196, 0.18, 'sawtooth', 0.045, 0);
        playTone(185, 0.18, 'sawtooth', 0.045, 0.2);
        playGlide(175, 110, 0.48, 'sawtooth', 0.055, 0.4);
        break;
      case '👏': // 4 crisp applause claps
        playNoiseBurst(0.08, 1800, 0.095, 0);
        playNoiseBurst(0.08, 2100, 0.09, 0.12);
        playNoiseBurst(0.08, 1750, 0.095, 0.24);
        playNoiseBurst(0.11, 2000, 0.095, 0.36);
        break;
      case '🫡': // Crisp regal two-note salute
        playTone(392, 0.14, 'triangle', 0.08, 0);
        playTone(523, 0.32, 'triangle', 0.09, 0.14);
        break;
      case '🤝': // Warm friendly chime
        playTone(440, 0.22, 'sine', 0.075, 0);
        playTone(554, 0.24, 'sine', 0.07, 0.1);
        playTone(659, 0.32, 'sine', 0.07, 0.2);
        break;
      case '🏆': // Victory 4-note fanfare
        playTone(523, 0.12, 'triangle', 0.085, 0);
        playTone(659, 0.12, 'triangle', 0.085, 0.11);
        playTone(784, 0.14, 'triangle', 0.09, 0.22);
        playTone(1047, 0.42, 'triangle', 0.1, 0.35);
        break;
      default:
        playTone(580, 0.08, 'triangle', 0.06, 0);
        playTone(760, 0.12, 'triangle', 0.06, 0.06);
    }
  }

  function sendEmojiReaction(emoji) {
    playEmojiSound(emoji);
    showEmojiBubble('bottom', emoji);
    if (appState.mode === 'online' && appState.onlineConnected && appState.online) {
      appState.online.sendEmoji(emoji);
    }
    els.emojiModal?.classList.remove('open');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }

  function applyTheme(theme) {
    appState.theme = theme;
    document.body.classList.remove('theme-wood', 'theme-green', 'theme-slate');
    document.body.classList.add(`theme-${theme}`);
    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themePick === theme);
    });
    board3d?.applyTheme(theme);
    try { localStorage.setItem(STORAGE_THEME, theme); } catch {}
  }

  function toggleSound() {
    appState.soundOn = !appState.soundOn;
    document.querySelectorAll('.sound-icon-mirror').forEach((el) => {
      el.textContent = appState.soundOn ? '🔊' : '🔇';
    });
    try { localStorage.setItem(STORAGE_SOUND, appState.soundOn ? '1' : '0'); } catch {}
  }

  // ---------- 3D Board Init ----------
  function ensureBoard3D() {
    if (board3d) {
      board3d.handleResize();
      return;
    }
    if (typeof window.ChessBoard3D !== 'function') return;
    board3d = new window.ChessBoard3D(els.board3dContainer, {
      onSquareClick: (r, c) => handleSquareClick(r, c),
    });
    board3d.applyTheme(appState.theme);
    board3d.setOverhead(false);
    board3d.setFlipped(appState.flipped, true);
  }

  function findCheckedKingPos() {
    const status = E.getGameStatus(appState.game);
    if (!status.inCheck) return null;
    const turn = appState.game.turn;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = appState.game.board[r][c];
        if (p && p.color === turn && p.type === 'k') return { r, c };
      }
    }
    return null;
  }

  function applyMoveGuidesUI() {
    if (!els.guidesToggleBtn) return;
    els.guidesToggleBtn.classList.toggle('active-3d', appState.showMoveGuides);
    els.guidesToggleBtn.setAttribute('aria-pressed', String(appState.showMoveGuides));
    els.guidesToggleBtn.textContent = appState.showMoveGuides ? '◉ Move Dots: ON' : '◎ Move Dots: OFF';
  }

  function render3DBoard(syncPieces = true) {
    if (!board3d || !board3d.ready) return;
    const lastRecord = appState.game.history[appState.game.history.length - 1] || null;
    const lastMove = lastRecord ? lastRecord.move : null;

    if (syncPieces) {
      board3d.syncBoard(appState.game.board, lastMove);
    }
    board3d.setOverhead(false);
    board3d.setFlipped(appState.flipped);
    board3d.syncOverlays({
      selected: appState.selected,
      legalTargets: appState.showMoveGuides
        ? appState.legalForSelected.map((m) => ({
            r: m.to.r,
            c: m.to.c,
            isCapture: Boolean(m.captured || m.isEnPassant),
          }))
        : [],
      lastMove,
      checkKing: findCheckedKingPos(),
      hintMove: appState.hintMove,
    });
  }

  // ---------- 2-Page Navigation ----------
  function showHome() {
    if (appState.online && appState.onlineConnected) {
      appState.online.leaveMatch();
      appState.onlineConnected = false;
    }
    clearTimeout(appState.aiTimer);
    stopClock();
    appState.aiThinking = false;
    appState.screen = 'home';
    els.gameOverModal.classList.remove('open');
    els.promoModal.classList.remove('open');
    els.movesModal.classList.remove('open');
    els.disconnectModal?.classList.remove('open');
    els.saveFriendModal?.classList.remove('open');
    appState.pendingSaveFriend = null;
    appState.online?.endCall(false);
    resetCallUI();
    document.body.classList.remove('screen-game');
    document.body.classList.add('screen-home');
    renderLevelGrid();
    renderStats();
  }

  function showGame() {
    appState.screen = 'game';
    document.body.classList.remove('screen-home');
    document.body.classList.add('screen-game');
    ensureBoard3D();
    renderAll(true);
    setTimeout(() => {
      board3d?.handleResize();
      render3DBoard(false);
    }, 60);
    setTimeout(() => {
      board3d?.handleResize();
    }, 260);
  }

  function selectLobbyMode(mode) {
    appState.selectedLobbyMode = mode;
    [els.pickAiCard, els.pickPvpCard, els.pickOnlineCard].forEach((c) => {
      c.classList.toggle('active', c.dataset.select === mode);
    });
    if (!mode) {
      els.setupDrawer.hidden = true;
      els.setupAi.hidden = true;
      els.setupPvp.hidden = true;
      els.setupOnline.hidden = true;
      return;
    }
    els.setupDrawer.hidden = false;
    els.setupAi.hidden = mode !== 'ai';
    els.setupPvp.hidden = mode !== 'pvp';
    els.setupOnline.hidden = mode !== 'online';
    if (mode === 'ai') {
      renderLevelGrid();
    }
    if (mode === 'online') {
      initOnlineClient();
      if (appState.online) appState.online.connect(false);
    }
    setTimeout(() => {
      els.setupDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  }

  // ---------- Single Rule-Based Count-Up Timer (0:00 -> ↑) ----------
  function formatClockUp(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (hrs > 0) return `${hrs}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function formatDurationShort(ms) {
    const sec = Math.max(0, ms / 1000);
    if (sec < 10) return `${sec.toFixed(1)}s`;
    if (sec < 60) return `${Math.round(sec)}s`;
    return formatClockUp(ms);
  }

  function stopClock() {
    if (appState.clockInterval) {
      clearInterval(appState.clockInterval);
      appState.clockInterval = null;
    }
  }

  function startClockIfNeeded() {
    stopClock();
    if (appState.screen !== 'game' || isGameEffectivelyOver()) return;
    if (!appState.turnStartedAt) appState.turnStartedAt = Date.now();
    appState.clockInterval = setInterval(() => {
      if (appState.screen !== 'game' || isGameEffectivelyOver()) {
        stopClock();
        return;
      }
      updateClocksUI();
    }, 250);
  }

  function getDisplayedTimeMs(color) {
    const base = appState.spentMs[color] || 0;
    if (appState.screen === 'game' && !isGameEffectivelyOver() && appState.game.turn === color && appState.turnStartedAt) {
      return base + Math.max(0, Date.now() - appState.turnStartedAt);
    }
    return base;
  }

  function updateClocksUI() {
    const bottomColor = appState.flipped ? E.BLACK : E.WHITE;
    const topColor = bottomColor === E.WHITE ? E.BLACK : E.WHITE;
    els.topClock.textContent = formatClockUp(getDisplayedTimeMs(topColor));
    els.bottomClock.textContent = formatClockUp(getDisplayedTimeMs(bottomColor));
  }

  // ---------- Game Flow ----------
  function isGameEffectivelyOver() {
    return Boolean(appState.resignedWinner) || E.getGameStatus(appState.game).over;
  }

  function canHumanMoveColor(color) {
    if (isGameEffectivelyOver() || appState.aiThinking || appState.pendingPromotion) return false;
    if (color !== appState.game.turn) return false;
    if (appState.mode === 'ai' && color !== appState.playerSide) return false;
    if (appState.mode === 'online') {
      if (!appState.onlineConnected || color !== appState.onlineColor) return false;
    }
    return true;
  }

  function getDiffLabel(diff) {
    const n = typeof diff === 'number' ? diff : (diff === 'easy' ? 1 : diff === 'hard' ? 5 : 4);
    const meta = AI_LEVELS.find((l) => l.id === n);
    return meta ? `${meta.title} (${meta.tag})` : `Level ${n}`;
  }

  function renderLevelGrid() {
    if (!els.levelGrid) return;
    if (appState.lobbyAiLevel > appState.unlockedLevel) {
      appState.lobbyAiLevel = appState.unlockedLevel;
    }
    els.levelGrid.innerHTML = AI_LEVELS.map((lvl) => {
      const unlocked = lvl.id <= appState.unlockedLevel;
      const active = unlocked && appState.lobbyAiLevel === lvl.id;
      const beatPrev = lvl.id - 1;
      return `
        <button type="button" class="level-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-level-id="${lvl.id}" ${unlocked ? '' : 'aria-disabled="true"'}>
          <div class="lvl-top-row">
            <span class="lvl-badge ${lvl.cls}">${unlocked ? lvl.tag : '🔒 Locked'}</span>
            ${unlocked && lvl.id < appState.unlockedLevel ? '<span class="lvl-check">✓</span>' : ''}
          </div>
          <strong>${lvl.title}</strong>
          <small>${unlocked ? lvl.desc : `Win Level ${beatPrev} to unlock`}</small>
        </button>
      `;
    }).join('');

    els.levelGrid.querySelectorAll('[data-level-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.levelId);
        if (id > appState.unlockedLevel) {
          playErrorSound();
          btn.classList.remove('locked-shake');
          void btn.offsetWidth;
          btn.classList.add('locked-shake');
          showToast(`🔒 Win Level ${id - 1} first to unlock Level ${id}!`);
          return;
        }
        appState.lobbyAiLevel = id;
        renderLevelGrid();
      });
    });

    els.startAiGameBtn.textContent = `Start Level ${appState.lobbyAiLevel} Match →`;
  }

  function resetCallUI() {
    els.topVideoBox.hidden = true;
    els.bottomVideoBox.hidden = true;
    els.callControlsStrip.hidden = true;
    els.callInviteModal?.classList.remove('open');
    els.remoteVideo.srcObject = null;
    els.localVideo.srcObject = null;
    els.remoteCamOff.hidden = true;
    els.remoteMicOff.hidden = true;
    els.localCamOff.hidden = true;
    els.toggleMicBtn.classList.remove('muted');
    els.toggleMicBtn.textContent = '🎤';
    els.toggleCamBtn.classList.remove('muted');
    els.toggleCamBtn.textContent = '📷';
  }

  function continueOnlineMatchWithComputer() {
    els.disconnectModal?.classList.remove('open');
    appState.online?.endCall(false);
    resetCallUI();
    const fallbackLevel = Math.min(appState.unlockedLevel, 3);
    appState.mode = 'ai';
    appState.onlineConnected = false;
    appState.playerSide = appState.onlineColor || E.WHITE;
    appState.difficulty = fallbackLevel;
    appState.onlineOpponentId = null;
    appState.aiThinking = false;
    updateGameControlsUI();
    renderAll(false);
    startClockIfNeeded();
    showToast(`Continuing vs Computer (${getDiffLabel(fallbackLevel)})!`);
    if (!isGameEffectivelyOver() && appState.game.turn !== appState.playerSide) {
      scheduleAiMove();
    }
  }

  function updateGameControlsUI() {
    const isOnline = appState.mode === 'online';
    document.body.classList.toggle('mode-pvp', appState.mode === 'pvp');
    els.undoBtn.style.display = isOnline ? 'none' : 'inline-flex';
    els.hintBtn.style.display = isOnline ? 'none' : 'inline-flex';
    els.resignBtn.style.display = isOnline && appState.onlineConnected && !isGameEffectivelyOver() ? 'inline-flex' : 'none';
    if (els.startCallBtn) {
      els.startCallBtn.style.display = isOnline && appState.onlineConnected && !appState.online?.callActive ? 'inline-flex' : 'none';
    }
    if (appState.screen === 'game') {
      setTimeout(() => board3d?.handleResize(), 40);
    }
    els.newGameBtn.textContent = isOnline ? '← Leave Match' : '↻ New Match';

    if (appState.mode === 'ai') els.matchModeLabel.textContent = `vs Computer • ${getDiffLabel(appState.difficulty)}`;
    else if (appState.mode === 'pvp') els.matchModeLabel.textContent = '2 Players • Same Device';
    else els.matchModeLabel.textContent = appState.onlineOpponentId ? `Online • Friend ${appState.onlineOpponentId}` : 'Online • Friend';
  }

  function startNewGame() {
    clearTimeout(appState.aiTimer);
    stopClock();
    appState.game = E.createInitialState();
    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;
    appState.aiThinking = false;
    appState.pendingPromotion = null;
    appState.gameOverShown = false;
    appState.resignedWinner = null;
    appState.newlyUnlockedLevel = null;
    appState.spentMs = { w: 0, b: 0 };
    appState.moveTimesMs = [];
    appState.turnStartedAt = Date.now();
    appState.rematchRequestedByMe = false;
    appState.rematchRequestedByPeer = false;

    if (appState.mode === 'online' && appState.onlineColor) appState.flipped = appState.onlineColor === E.BLACK;
    else if (appState.mode === 'ai') appState.flipped = appState.playerSide === E.BLACK;
    else appState.flipped = false;

    els.gameOverModal.classList.remove('open');
    els.promoModal.classList.remove('open');
    els.playAgainBtn.textContent = 'Play Again';

    showGame();
    startClockIfNeeded();

    if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) {
      scheduleAiMove();
    }
  }

  function scheduleAiMove() {
    if (isGameEffectivelyOver() || appState.mode !== 'ai' || appState.game.turn === appState.playerSide) return;
    appState.aiThinking = true;
    renderPlayerBars();
    renderStatus();

    const delay = appState.difficulty <= 2 ? 320 : appState.difficulty <= 4 ? 420 : 520;
    clearTimeout(appState.aiTimer);
    appState.aiTimer = setTimeout(() => {
      appState.aiThinking = false;
      if (isGameEffectivelyOver() || appState.game.turn === appState.playerSide || appState.screen !== 'game') {
        renderPlayerBars();
        renderStatus();
        return;
      }
      const best = E.getBestMove(appState.game, appState.difficulty);
      if (best) executeMove(best);
    }, delay);
  }

  function executeMove(move, remoteMeta = null) {
    const moverColor = appState.game.turn;
    const localElapsedMs = appState.turnStartedAt ? Math.max(0, Date.now() - appState.turnStartedAt) : 0;
    const moveDurationMs = remoteMeta && typeof remoteMeta.moveTimeMs === 'number' ? Math.max(0, remoteMeta.moveTimeMs) : localElapsedMs;

    const record = E.makeMove(appState.game, move);
    if (!record) return;

    appState.moveTimesMs.push(moveDurationMs);
    if (remoteMeta && typeof remoteMeta.totalSpentMs === 'number') {
      appState.spentMs[moverColor] = Math.max(0, remoteMeta.totalSpentMs);
    } else {
      appState.spentMs[moverColor] = (appState.spentMs[moverColor] || 0) + moveDurationMs;
    }

    appState.turnStartedAt = Date.now();
    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;

    if (!remoteMeta && appState.mode === 'online' && appState.onlineConnected && appState.online) {
      appState.online.sendMove({
        from: record.move.from,
        to: record.move.to,
        promotion: record.move.promotion || null,
        moveTimeMs: moveDurationMs,
        totalSpentMs: appState.spentMs[moverColor],
      });
    }

    playMoveSound(record);
    renderAll(true);

    if (record.status.over) {
      stopClock();
      showGameOverModal(record.status.result, record.status.winner);
    } else {
      startClockIfNeeded();
      if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) {
        scheduleAiMove();
      }
    }
  }

  function attemptMove(from, to) {
    const matching = E.getLegalMovesFrom(appState.game, from.r, from.c).filter((m) => m.to.r === to.r && m.to.c === to.c);
    if (matching.length === 0) return false;
    if (matching.some((m) => m.promotion)) {
      openPromotionModal(from, to, appState.game.turn);
      return true;
    }
    executeMove(matching[0]);
    return true;
  }

  function handleSquareClick(r, c) {
    if (isGameEffectivelyOver() || appState.aiThinking || appState.pendingPromotion) return;
    const clickedPiece = appState.game.board[r][c];

    if (appState.selected) {
      if (appState.selected.r === r && appState.selected.c === c) {
        appState.selected = null;
        appState.legalForSelected = [];
        render3DBoard(false);
        return;
      }
      if (attemptMove(appState.selected, { r, c })) return;

      // Switch selection if clicking another friendly piece; otherwise show RED X alert!
      if (!clickedPiece || !canHumanMoveColor(clickedPiece.color)) {
        const selectedPiece = appState.game.board[appState.selected.r]?.[appState.selected.c];
        flashInvalidSquare(r, c, selectedPiece?.type);
        return;
      }
    }

    if (clickedPiece && canHumanMoveColor(clickedPiece.color)) {
      appState.selected = { r, c };
      appState.legalForSelected = E.getLegalMovesFrom(appState.game, r, c);
    } else {
      appState.selected = null;
      appState.legalForSelected = [];
    }
    render3DBoard(false);
  }

  function openPromotionModal(from, to, color) {
    appState.pendingPromotion = { from, to };
    els.promoChoices.innerHTML = ['q', 'r', 'b', 'n']
      .map((p) => `<button type="button" class="promo-btn" data-promo="${p}" aria-label="Promote to ${p}">${PIECES[color + p]}</button>`)
      .join('');
    els.promoChoices.querySelectorAll('[data-promo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const promo = btn.dataset.promo;
        const pending = appState.pendingPromotion;
        appState.pendingPromotion = null;
        els.promoModal.classList.remove('open');
        if (pending) executeMove({ from: pending.from, to: pending.to, promotion: promo });
      });
    });
    els.promoModal.classList.add('open');
  }

  function popTimingForUndo() {
    if (appState.moveTimesMs.length === 0) return;
    const ms = appState.moveTimesMs.pop();
    appState.spentMs[appState.game.turn] = Math.max(0, (appState.spentMs[appState.game.turn] || 0) - ms);
  }

  function handleUndo() {
    if (appState.mode === 'online' || appState.game.history.length === 0) return;
    clearTimeout(appState.aiTimer);
    appState.aiThinking = false;
    appState.resignedWinner = null;
    appState.gameOverShown = false;
    els.gameOverModal.classList.remove('open');

    if (appState.mode === 'ai') {
      E.undoLastMove(appState.game);
      popTimingForUndo();
      if (appState.game.turn !== appState.playerSide && appState.game.history.length > 0) {
        E.undoLastMove(appState.game);
        popTimingForUndo();
      }
    } else {
      E.undoLastMove(appState.game);
      popTimingForUndo();
    }

    appState.turnStartedAt = Date.now();
    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;
    renderAll(true);
    startClockIfNeeded();
    if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) scheduleAiMove();
  }

  function handleHint() {
    if (appState.mode === 'online' || isGameEffectivelyOver() || appState.aiThinking) return;
    const hint = E.getBestMove(appState.game, 'medium');
    if (!hint) return;
    appState.hintMove = { from: hint.from, to: hint.to };
    appState.selected = null;
    appState.legalForSelected = [];
    render3DBoard(false);
    showToast(`Hint: ${E.coordToAlg(hint.from.r, hint.from.c)} → ${E.coordToAlg(hint.to.r, hint.to.c)}`);
  }

  function getTimingSummaryText() {
    const wTimes = [];
    const bTimes = [];
    appState.moveTimesMs.forEach((ms, idx) => (idx % 2 === 0 ? wTimes.push(ms) : bTimes.push(ms)));
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    return `White ${formatClockUp(appState.spentMs.w)} (avg ${formatDurationShort(avg(wTimes))})  •  Black ${formatClockUp(appState.spentMs.b)} (avg ${formatDurationShort(avg(bTimes))})`;
  }

  function showGameOverModal(reason, winner) {
    if (appState.gameOverShown) return;
    appState.gameOverShown = true;

    const winnerName = winner === E.WHITE ? 'White' : winner === E.BLACK ? 'Black' : null;
    let title = 'Game Over';
    let sub = '';
    let icon = '🤝';

    if (reason === 'checkmate') {
      title = 'Checkmate!';
      sub = `${winnerName} wins the game.`;
      icon = (appState.mode === 'ai' && winner !== appState.playerSide) || (appState.mode === 'online' && winner !== appState.onlineColor) ? '😔' : '🏆';
    } else if (reason === 'resign') {
      title = 'Resigned';
      sub = `${winnerName} wins by resignation.`;
      icon = appState.mode === 'online' && winner !== appState.onlineColor ? '🏳️' : '🏆';
    } else if (reason === 'disconnect') {
      title = 'Friend Disconnected';
      sub = 'Your friend left the online match.';
      icon = '📡';
    } else if (reason === 'stalemate') {
      title = 'Stalemate';
      sub = 'Draw — no legal moves remaining.';
    } else if (reason === 'threefold') {
      title = 'Draw';
      sub = 'Threefold repetition.';
    } else if (reason === 'fifty-move') {
      title = 'Draw';
      sub = '50-move rule reached.';
    } else if (reason === 'insufficient') {
      title = 'Draw';
      sub = 'Insufficient material to checkmate.';
    }

    const myColor = appState.mode === 'online' ? appState.onlineColor : appState.playerSide;
    appState.newlyUnlockedLevel = null;
    if (reason !== 'disconnect') {
      if (appState.mode === 'ai' || appState.mode === 'online') {
        if (!winner) appState.stats.draws++;
        else if (winner === myColor) {
          appState.stats.wins++;
          // Permanently unlock the next AI level on win (never locks again!)
          if (appState.mode === 'ai' && typeof appState.difficulty === 'number') {
            const nextLvl = appState.difficulty + 1;
            if (nextLvl <= AI_LEVELS.length && nextLvl > appState.unlockedLevel) {
              appState.unlockedLevel = nextLvl;
              appState.lobbyAiLevel = nextLvl;
              appState.newlyUnlockedLevel = nextLvl;
              try { localStorage.setItem(STORAGE_UNLOCKED_LVL, String(nextLvl)); } catch {}
              renderLevelGrid();
              playEmojiSound('🏆');
            }
          }
        } else appState.stats.losses++;
      } else {
        if (!winner) appState.stats.draws++;
        else appState.stats.wins++;
      }
      saveStats();
    }

    renderStats();
    updateGameControlsUI();
    els.gameOverIcon.textContent = icon;
    els.gameOverTitle.textContent = title;
    els.gameOverSub.textContent = sub;

    if (els.unlockBanner) {
      if (appState.newlyUnlockedLevel) {
        els.unlockBanner.hidden = false;
        els.unlockBanner.textContent = `🎉 Level ${appState.newlyUnlockedLevel} Unlocked Forever!`;
      } else {
        els.unlockBanner.hidden = true;
      }
    }

    els.gameOverTiming.textContent = getTimingSummaryText();
    if (appState.mode === 'online' && appState.onlineConnected) {
      els.playAgainBtn.textContent = 'Request Rematch';
    } else if (appState.newlyUnlockedLevel) {
      els.playAgainBtn.textContent = `Play Level ${appState.newlyUnlockedLevel} →`;
    } else {
      els.playAgainBtn.textContent = 'Play Again';
    }
    els.gameOverModal.classList.add('open');
  }

  // ---------- Rendering ----------
  function renderAll(syncPieces = true) {
    render3DBoard(syncPieces);
    renderPlayerBars();
    renderStatus();
    renderHistory();
    renderStats();
    updateClocksUI();
    updateGameControlsUI();
    els.undoBtn.disabled = appState.game.history.length === 0;
    els.hintBtn.disabled = isGameEffectivelyOver() || appState.aiThinking;
  }

  function renderPlayerBars() {
    const bottomColor = appState.flipped ? E.BLACK : E.WHITE;
    const topColor = bottomColor === E.WHITE ? E.BLACK : E.WHITE;
    const { capturedByWhite, capturedByBlack, diff } = E.getCapturedAndMaterial(appState.game);

    const nameFor = (color) => {
      const sideLabel = color === E.WHITE ? 'White' : 'Black';
      if (appState.mode === 'pvp') return `Player (${sideLabel})`;
      if (appState.mode === 'online') {
        if (!appState.onlineConnected) return `Friend (${sideLabel})`;
        if (color === appState.onlineColor) return `${appState.profile.name || 'You'} (${sideLabel})`;
        const saved = appState.friends.find((f) => f.id === appState.onlineOpponentId);
        const oppName = saved?.name || appState.onlineOpponentProfile?.name || `Friend ${appState.onlineOpponentId || ''}`.trim();
        return `${oppName} (${sideLabel})`;
      }
      return color === appState.playerSide
        ? `${appState.profile.name || 'You'} (${sideLabel})`
        : `Computer (${getDiffLabel(appState.difficulty)})`;
    };

    const avatarFor = (color) => {
      if (appState.mode === 'online' && appState.onlineConnected) {
        if (color === appState.onlineColor) return appState.profile.avatar || (color === E.WHITE ? '♔' : '♚');
        return appState.onlineOpponentProfile?.avatar || '♟';
      }
      if (appState.mode === 'ai' && color === appState.playerSide) {
        return appState.profile.avatar || (color === E.WHITE ? '♔' : '♚');
      }
      return color === E.WHITE ? '♔' : '♚';
    };

    els.topAvatar.textContent = avatarFor(topColor);
    els.topAvatar.classList.toggle('light', topColor === E.WHITE);
    els.bottomAvatar.textContent = avatarFor(bottomColor);
    els.bottomAvatar.classList.toggle('light', bottomColor === E.WHITE);

    els.topName.textContent = nameFor(topColor);
    els.bottomName.textContent = nameFor(bottomColor);

    const isTopActive = !isGameEffectivelyOver() && appState.game.turn === topColor;
    const isBottomActive = !isGameEffectivelyOver() && appState.game.turn === bottomColor;
    els.topPlayerBar.classList.toggle('active', isTopActive);
    els.bottomPlayerBar.classList.toggle('active', isBottomActive);

    els.topTurnPill.textContent = appState.aiThinking && isTopActive ? 'Thinking...' : 'Turn';
    els.bottomTurnPill.textContent = appState.aiThinking && isBottomActive ? 'Thinking...' : 'Your turn';

    const capHtml = (color) => {
      const list = color === E.WHITE ? capturedByWhite : capturedByBlack;
      const oppColor = color === E.WHITE ? 'b' : 'w';
      return list.map((t) => PIECES[oppColor + t]).join('');
    };

    els.topCaptured.innerHTML = capHtml(topColor);
    els.bottomCaptured.innerHTML = capHtml(bottomColor);

    const topAdv = topColor === E.WHITE ? diff : -diff;
    const botAdv = bottomColor === E.WHITE ? diff : -diff;
    els.topMaterial.textContent = topAdv > 0 ? `+${topAdv}` : '';
    els.bottomMaterial.textContent = botAdv > 0 ? `+${botAdv}` : '';
  }

  function renderStatus() {
    if (appState.resignedWinner) {
      els.statusText.textContent = `Resigned — ${appState.resignedWinner === E.WHITE ? 'White' : 'Black'} wins`;
      els.statusDot.className = 'status-dot check';
      return;
    }
    const status = E.getGameStatus(appState.game);
    const turnName = appState.game.turn === E.WHITE ? 'White' : 'Black';

    if (status.result === 'checkmate') {
      els.statusText.textContent = `Checkmate — ${status.winner === E.WHITE ? 'White' : 'Black'} wins!`;
      els.statusDot.className = 'status-dot check';
      return;
    }
    if (status.over) {
      els.statusText.textContent = `Draw (${status.result})`;
      els.statusDot.className = 'status-dot';
      return;
    }
    if (status.inCheck) {
      els.statusText.textContent = `${turnName} in Check!`;
      els.statusDot.className = 'status-dot check';
      return;
    }
    els.statusText.textContent = appState.aiThinking ? 'Computer thinking...' : `${turnName} to move`;
    els.statusDot.className = `status-dot ${appState.game.turn === E.BLACK ? 'black' : ''}`;
  }

  function renderHistory() {
    const hist = appState.game.history;
    els.moveCountLabel.textContent = `${hist.length} ${hist.length === 1 ? 'ply' : 'plies'}`;
    if (els.moveCountBadge) els.moveCountBadge.textContent = String(hist.length);
    if (hist.length === 0) {
      els.movesList.innerHTML = '<div class="moves-empty">Make a move to begin — timer starts on your turn!</div>';
      return;
    }

    const rows = [];
    for (let i = 0; i < hist.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wMove = hist[i];
      const bMove = hist[i + 1];
      const wTime = appState.moveTimesMs[i];
      const bTime = appState.moveTimesMs[i + 1];
      const wTimeHtml = typeof wTime === 'number' ? `<span class="move-time">${formatDurationShort(wTime)}</span>` : '';
      const bTimeHtml = bMove && typeof bTime === 'number' ? `<span class="move-time">${formatDurationShort(bTime)}</span>` : '';
      rows.push(`
        <div class="move-row">
          <span class="move-num">${num}.</span>
          <span class="move-san ${i === hist.length - 1 ? 'latest' : ''}"><span>${wMove.san}</span>${wTimeHtml}</span>
          <span class="move-san ${i + 1 === hist.length - 1 ? 'latest' : ''}">${bMove ? `<span>${bMove.san}</span>${bTimeHtml}` : ''}</span>
        </div>
      `);
    }
    els.movesList.innerHTML = rows.join('');
    els.movesList.scrollTop = els.movesList.scrollHeight;
  }

  function renderStats() {
    const w = String(appState.stats.wins);
    const d = String(appState.stats.draws);
    const l = String(appState.stats.losses);
    els.statWins.textContent = w;
    els.statDraws.textContent = d;
    els.statLosses.textContent = l;
    els.homeStatWins.textContent = w;
    els.homeStatDraws.textContent = d;
    els.homeStatLosses.textContent = l;
  }

  function renderProfileUI() {
    if (els.homeProfileAvatar) els.homeProfileAvatar.textContent = appState.profile.avatar || '♔';
    if (els.homeProfileName) els.homeProfileName.textContent = appState.profile.name || 'Player';
    if (els.profileIdDisplay) els.profileIdDisplay.textContent = appState.profile.id || '------';
    if (els.myFriendId && appState.profile.id) els.myFriendId.textContent = appState.profile.id;
    const total = appState.stats.wins + appState.stats.draws + appState.stats.losses;
    const rate = total > 0 ? Math.round((appState.stats.wins / total) * 100) : 0;
    if (els.pStatWins) els.pStatWins.textContent = String(appState.stats.wins);
    if (els.pStatDraws) els.pStatDraws.textContent = String(appState.stats.draws);
    if (els.pStatLosses) els.pStatLosses.textContent = String(appState.stats.losses);
    if (els.pStatWinRate) els.pStatWinRate.textContent = `${rate}%`;
    if (els.pStatLevel) els.pStatLevel.textContent = `Level ${appState.unlockedLevel} / ${AI_LEVELS.length} Unlocked`;
  }

  function renderFriendsList() {
    if (!els.friendsList) return;
    if (els.friendsCountLabel) els.friendsCountLabel.textContent = `${appState.friends.length} saved`;
    if (appState.friends.length === 0) {
      els.friendsList.innerHTML = '<div class="friends-empty">Connect with a 6-digit ID once — we\'ll ask to save them here for 1-tap Send Request!</div>';
      return;
    }

    els.friendsList.innerHTML = appState.friends.map((f) => `
      <div class="friend-row">
        <div class="friend-meta">
          <div class="friend-avatar">${escapeHtml(f.avatar || '♟')}</div>
          <div style="min-width:0;">
            <div class="friend-name">${escapeHtml(f.name)}</div>
            <div class="friend-id-sub">ID: ${escapeHtml(f.id)}</div>
          </div>
        </div>
        <div class="friend-actions">
          <button type="button" class="btn btn-primary btn-sm friend-send-btn" data-invite-id="${escapeHtml(f.id)}">Send Request</button>
          <button type="button" class="friend-remove-btn" data-remove-id="${escapeHtml(f.id)}" title="Remove friend">×</button>
        </div>
      </div>
    `).join('');

    els.friendsList.querySelectorAll('[data-invite-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.dataset.inviteId;
        initOnlineClient();
        if (appState.online) {
          appState.online.setProfile(appState.profile);
          els.friendIdInput.value = fid;
          if (appState.online.status === 'ready') {
            appState.online.sendRequest(fid, 0);
          } else {
            appState.pendingAutoInviteId = fid;
            if (appState.online.status === 'idle' || appState.online.status === 'error') {
              appState.online.connect(false);
            }
            showToast('Connecting... request will send automatically!');
          }
        }
      });
    });

    els.friendsList.querySelectorAll('[data-remove-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.dataset.removeId;
        appState.friends = appState.friends.filter((x) => x.id !== fid);
        saveFriendsData();
        renderFriendsList();
        showToast('Friend removed.');
      });
    });
  }

  function promptSaveNewFriend(id, profile) {
    if (!/^\d{6}$/.test(String(id || ''))) return;
    if (id === appState.profile.id) return;
    if (appState.friends.some((f) => f.id === id)) return;

    const rawName = String(profile?.name || '').trim();
    const suggestedName = rawName && rawName.toLowerCase() !== 'player'
      ? rawName.slice(0, 18)
      : `Friend ${id}`;
    const avatar = String(profile?.avatar || '♟').slice(0, 4);

    appState.pendingSaveFriend = { id, name: suggestedName, avatar };
    if (els.saveFriendAvatarPreview) els.saveFriendAvatarPreview.textContent = avatar;
    if (els.saveFriendIdDisplay) els.saveFriendIdDisplay.textContent = id;
    if (els.saveFriendNameInput) els.saveFriendNameInput.value = suggestedName;
    els.saveFriendModal?.classList.add('open');
  }

  function closeSaveFriendModal() {
    els.saveFriendModal?.classList.remove('open');
    appState.pendingSaveFriend = null;
  }

  function openProfileModal() {
    appState.editingAvatar = appState.profile.avatar || '♔';
    els.profileNameInput.value = appState.profile.name || 'Player';
    els.profileAvatarPreview.textContent = appState.editingAvatar;
    els.avatarPicker?.querySelectorAll('[data-avatar]').forEach((b) => {
      b.classList.toggle('active', b.dataset.avatar === appState.editingAvatar);
    });
    renderProfileUI();
    els.profileModal?.classList.add('open');
  }

  // ---------- Online Friend ----------
  function initOnlineClient() {
    if (appState.online || typeof window.RoyalChessOnline !== 'function') return;
    appState.online = new window.RoyalChessOnline({
      preferredId: appState.profile.id,
      profile: appState.profile,
      onIdAssigned: (code) => {
        appState.profile.id = code;
        saveProfileData();
        renderProfileUI();
      },
      onStatus: (status, msg, myId) => {
        els.myFriendId.textContent = myId || '------';
        els.onlineStatusText.textContent = msg || status;
        const dotClass = status === 'connected' ? 'connected' : status === 'ready' ? 'ready' : status === 'error' ? 'error' : 'waiting';
        els.onlineStatusDot.className = `online-dot ${dotClass}`;
        const requesting = status === 'requesting';
        els.sendRequestBtn.style.display = requesting ? 'none' : 'inline-flex';
        els.cancelRequestBtn.style.display = requesting ? 'inline-flex' : 'none';
        if (status === 'ready' && appState.pendingAutoInviteId) {
          const autoId = appState.pendingAutoInviteId;
          appState.pendingAutoInviteId = null;
          setTimeout(() => {
            if (appState.online && appState.online.status === 'ready') {
              appState.online.sendRequest(autoId, 0);
            }
          }, 80);
        }
      },
      onError: (msg) => showToast(msg),
      onIncomingChallenge: ({ fromId, profile }) => {
        const saved = appState.friends.find((f) => f.id === fromId);
        const senderName = saved?.name || profile?.name || `Player ${fromId}`;
        const senderAv = saved?.avatar || profile?.avatar || '♟';
        els.challengeText.textContent = `${senderAv} ${senderName} (${fromId}) wants to play live 3D chess with you!`;
        els.challengeModal.classList.add('open');
        playTone(440, 0.14, 'triangle', 0.08, 0);
        playTone(554, 0.18, 'triangle', 0.08, 0.14);
      },
      onChallengeCancelled: () => {
        els.challengeModal.classList.remove('open');
        showToast('Match request cancelled.');
      },
      onDeclined: (fromId) => showToast(`Player ${fromId || 'Friend'} declined the request.`),
      onMatchStart: ({ color, opponentId, opponentProfile }) => {
        appState.mode = 'online';
        appState.onlineConnected = true;
        appState.onlineColor = color;
        appState.onlineOpponentId = opponentId;
        appState.onlineOpponentProfile = opponentProfile || { name: `Friend ${opponentId}`, avatar: '♟' };
        // Update saved friend's avatar if they're already in our friends list
        const saved = appState.friends.find((f) => f.id === opponentId);
        if (saved && opponentProfile?.avatar) {
          saved.avatar = opponentProfile.avatar;
          saveFriendsData();
          renderFriendsList();
        }
        els.challengeModal.classList.remove('open');
        startNewGame();
        const disp = saved?.name || appState.onlineOpponentProfile.name || opponentId;
        showToast(`Live match vs ${disp}! You play ${color === E.WHITE ? 'White' : 'Black'}`);
        // First time connecting with this 6-digit ID? Ask to save friend right away!
        if (!saved && /^\d{6}$/.test(String(opponentId || ''))) {
          setTimeout(() => {
            if (appState.onlineConnected && appState.onlineOpponentId === opponentId) {
              promptSaveNewFriend(opponentId, appState.onlineOpponentProfile);
            }
          }, 260);
        }
      },
      onRemoteMove: (data) => {
        if (!appState.onlineConnected) return;
        executeMove(
          { from: data.from, to: data.to, promotion: data.promotion || undefined },
          { moveTimeMs: data.moveTimeMs, totalSpentMs: typeof data.totalSpentMs === 'number' ? data.totalSpentMs : undefined }
        );
      },
      onRemoteResign: () => {
        if (isGameEffectivelyOver()) return;
        stopClock();
        appState.resignedWinner = appState.onlineColor;
        renderAll(false);
        showGameOverModal('resign', appState.resignedWinner);
      },
      onRematchRequest: () => {
        appState.rematchRequestedByPeer = true;
        if (appState.rematchRequestedByMe) acceptRematchAndStart();
        else {
          showToast('Friend requested a rematch!');
          els.playAgainBtn.textContent = 'Accept Rematch';
        }
      },
      onRematchAccept: ({ whiteId }) => {
        const iAmWhite = whiteId === appState.online?.myId;
        appState.onlineColor = iAmWhite ? E.WHITE : E.BLACK;
        startNewGame();
        showToast(`Rematch! You play ${iAmWhite ? 'White' : 'Black'}`);
      },
      onRemoteEmoji: (emoji, fromId) => {
        showEmojiBubble('top', emoji);
        playEmojiSound(emoji);
        if (fromId) showToast(`Friend ${fromId}: ${emoji}`);
      },
      onIncomingCall: ({ fromId }) => {
        if (els.callInviteText) {
          els.callInviteText.textContent = `Friend ${fromId || ''} wants to start a live video & voice call while playing.`;
        }
        els.callInviteModal?.classList.add('open');
        playTone(620, 0.16, 'sine', 0.08, 0);
        playTone(830, 0.2, 'sine', 0.08, 0.18);
      },
      onLocalStream: (stream, camOn, micOn) => {
        // Show video container FIRST so browser decodes & renders video frames immediately!
        els.bottomVideoBox.hidden = false;
        els.callControlsStrip.hidden = false;
        void els.bottomVideoBox.offsetWidth;

        const video = els.localVideo;
        video.srcObject = stream;
        video.muted = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');
        video.onloadedmetadata = () => video.play?.().catch(() => {});
        video.play?.().catch(() => {});

        const hasVideo = stream.getVideoTracks().length > 0 && camOn;
        els.localCamOff.hidden = hasVideo;
        els.toggleMicBtn.classList.toggle('muted', !micOn);
        els.toggleMicBtn.textContent = micOn ? '🎤' : '🔇';
        els.toggleCamBtn.classList.toggle('muted', !hasVideo);
        els.toggleCamBtn.textContent = hasVideo ? '📷' : '🚫';
        updateGameControlsUI();
        setTimeout(() => board3d?.handleResize(), 80);
      },
      onRemoteStream: (stream) => {
        // Show video container FIRST (never call play() while display:none on Android/iOS!)
        els.topVideoBox.hidden = false;
        void els.topVideoBox.offsetWidth;

        const video = els.remoteVideo;
        video.srcObject = stream;
        video.muted = false;
        video.volume = 1;
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');

        const forcePlay = () => video.play?.().catch(() => {});
        const updateRemoteCamBadge = () => {
          const tracks = stream.getVideoTracks();
          const active = tracks.length > 0 && tracks.some((t) => t.readyState === 'live' && t.enabled);
          els.remoteCamOff.hidden = active;
        };

        video.onloadedmetadata = () => {
          forcePlay();
          updateRemoteCamBadge();
        };
        video.oncanplay = () => {
          forcePlay();
          updateRemoteCamBadge();
        };
        stream.getVideoTracks().forEach((track) => {
          track.onunmute = () => {
            forcePlay();
            updateRemoteCamBadge();
          };
          track.onmute = () => {
            updateRemoteCamBadge();
          };
        });
        stream.onaddtrack = () => {
          forcePlay();
          updateRemoteCamBadge();
        };

        forcePlay();
        updateRemoteCamBadge();
        els.callStatusLabel.textContent = 'Live Call';
        setTimeout(() => {
          forcePlay();
          updateRemoteCamBadge();
          board3d?.handleResize();
        }, 250);
      },
      onCallState: (st) => {
        if (st === 'calling') {
          els.callStatusLabel.textContent = 'Calling...';
          els.callControlsStrip.hidden = false;
        } else if (st === 'active') {
          els.callStatusLabel.textContent = 'Live Call';
          els.callControlsStrip.hidden = false;
        }
        updateGameControlsUI();
      },
      onRemoteMediaState: ({ micOn, camOn }) => {
        els.remoteMicOff.hidden = micOn;
        els.remoteCamOff.hidden = camOn;
      },
      onCallEnded: () => {
        resetCallUI();
        updateGameControlsUI();
        setTimeout(() => board3d?.handleResize(), 80);
      },
      onOpponentDisconnected: () => {
        if (!appState.onlineConnected) return;
        appState.onlineConnected = false;
        updateGameControlsUI();
        renderAll(false);
        if (!isGameEffectivelyOver() && !appState.gameOverShown) {
          stopClock();
          if (els.disconnectText) {
            els.disconnectText.textContent = `Friend ${appState.onlineOpponentId || ''} disconnected. Continue this exact match against the Computer?`;
          }
          els.disconnectModal?.classList.add('open');
          showToast('Opponent disconnected — continue with Computer!');
        } else {
          showToast('Friend left the match.');
        }
      },
    });
  }

  function acceptRematchAndStart() {
    if (!appState.online || !appState.onlineConnected) return;
    const newColor = appState.onlineColor === E.WHITE ? E.BLACK : E.WHITE;
    const newWhiteId = newColor === E.WHITE ? appState.online.myId : appState.onlineOpponentId;
    appState.onlineColor = newColor;
    appState.online.sendRematchAccept(newWhiteId);
    startNewGame();
    showToast(`Rematch! You play ${newColor === E.WHITE ? 'White' : 'Black'}`);
  }

  // ---------- Events ----------
  function bindEvents() {
    els.homeSoundBtn.addEventListener('click', toggleSound);
    els.soundToggleBtn.addEventListener('click', toggleSound);

    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themePick));
    });

    els.pickAiCard.addEventListener('click', () => selectLobbyMode('ai'));
    els.pickPvpCard.addEventListener('click', () => selectLobbyMode('pvp'));
    els.pickOnlineCard.addEventListener('click', () => selectLobbyMode('online'));

    document.querySelectorAll('[data-close-setup]').forEach((btn) => {
      btn.addEventListener('click', () => selectLobbyMode(null));
    });

    document.querySelectorAll('[data-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.lobbyAiSide = btn.dataset.side;
        document.querySelectorAll('[data-side]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    els.startAiGameBtn.addEventListener('click', () => {
      if (appState.lobbyAiLevel > appState.unlockedLevel) {
        appState.lobbyAiLevel = appState.unlockedLevel;
      }
      appState.mode = 'ai';
      appState.difficulty = appState.lobbyAiLevel;
      appState.playerSide = appState.lobbyAiSide === 'random'
        ? (Math.random() < 0.5 ? E.WHITE : E.BLACK)
        : appState.lobbyAiSide;
      startNewGame();
    });

    els.continueWithAiBtn?.addEventListener('click', continueOnlineMatchWithComputer);
    els.disconnectHomeBtn?.addEventListener('click', () => {
      els.disconnectModal?.classList.remove('open');
      showHome();
    });

    els.startPvpGameBtn.addEventListener('click', () => {
      appState.mode = 'pvp';
      appState.playerSide = E.WHITE;
      startNewGame();
    });

    els.copyIdBtn.addEventListener('click', async () => {
      const id = appState.online?.myId;
      if (!id) return;
      try { await navigator.clipboard.writeText(id); showToast(`Copied ID: ${id}`); } catch { showToast(`Your ID: ${id}`); }
    });

    els.refreshIdBtn.addEventListener('click', () => {
      if (!appState.online) return;
      if (appState.onlineConnected) { showToast('Finish or leave your current match first.'); return; }
      appState.online.connect(true);
    });

    const openWhatsAppShare = (includeId = false) => {
      const baseUrl = (location.protocol === 'http:' || location.protocol === 'https:')
        ? `${location.origin}${location.pathname}`
        : 'https://rahul1667.github.io/chess/';
      const myId = appState.online?.myId || appState.profile.id;
      const myName = appState.profile.name && appState.profile.name !== 'Player' ? appState.profile.name : 'Me';
      let msg;
      if (includeId && /^\d{6}$/.test(String(myId || ''))) {
        const inviteUrl = `${baseUrl}?id=${myId}`;
        msg = `♟️ Play live 3D Chess + Video Call with ${myName} on RoyalChess!\n\n🆔 My 6-Digit ID: ${myId}\n🎮 Tap to join & Send Request:\n${inviteUrl}`;
      } else if (/^\d{6}$/.test(String(myId || ''))) {
        const inviteUrl = `${baseUrl}?id=${myId}`;
        msg = `♟️ Join me on RoyalChess — Free 3D Chess with Friends, Voice/Video Call & 6 AI Levels!\n\n🆔 My ID: ${myId}\nPlay now: ${inviteUrl}`;
      } else {
        msg = `♟️ Join me on RoyalChess — Free 3D Chess with Friends, Live Video Call & 6 AI Levels!\nPlay now: ${baseUrl}`;
      }
      const waUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    };

    els.shareWhatsappIdBtn?.addEventListener('click', () => openWhatsAppShare(true));
    els.homeWhatsappShareBtn?.addEventListener('click', () => openWhatsAppShare(false));

    els.friendIdInput.addEventListener('input', () => {
      els.friendIdInput.value = els.friendIdInput.value.replace(/\D/g, '').slice(0, 6);
    });

    els.sendChallengeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      appState.online?.sendRequest(els.friendIdInput.value.trim(), 0);
    });

    els.cancelRequestBtn.addEventListener('click', () => appState.online?.cancelOutgoingRequest());
    els.acceptChallengeBtn.addEventListener('click', () => appState.online?.acceptIncomingChallenge());
    els.declineChallengeBtn.addEventListener('click', () => {
      els.challengeModal.classList.remove('open');
      appState.online?.declineIncomingChallenge();
    });

    els.backHomeBtn.addEventListener('click', showHome);
    els.gameOverHomeBtn.addEventListener('click', showHome);

    els.openOptionsBtn?.addEventListener('click', () => els.optionsModal.classList.add('open'));
    els.closeOptionsModalBtn?.addEventListener('click', () => els.optionsModal.classList.remove('open'));
    els.optionsModal?.addEventListener('click', (e) => {
      if (e.target === els.optionsModal) els.optionsModal.classList.remove('open');
    });

    els.newGameBtn.addEventListener('click', () => {
      els.optionsModal?.classList.remove('open');
      if (appState.mode === 'online') { showHome(); return; }
      startNewGame();
    });

    els.undoBtn.addEventListener('click', handleUndo);
    els.hintBtn.addEventListener('click', () => {
      els.optionsModal?.classList.remove('open');
      handleHint();
    });
    if (els.guidesToggleBtn) {
      els.guidesToggleBtn.addEventListener('click', () => {
        appState.showMoveGuides = !appState.showMoveGuides;
        try { localStorage.setItem(STORAGE_GUIDES, appState.showMoveGuides ? '1' : '0'); } catch {}
        applyMoveGuidesUI();
        render3DBoard(false);
        showToast(appState.showMoveGuides ? 'Move dots ON' : 'Move dots OFF (Pro mode)');
      });
    }
    els.flipBtn.addEventListener('click', () => {
      els.optionsModal?.classList.remove('open');
      appState.flipped = !appState.flipped;
      renderAll(false);
    });

    els.openEmojiBtn?.addEventListener('click', () => els.emojiModal?.classList.add('open'));
    els.closeEmojiModalBtn?.addEventListener('click', () => els.emojiModal?.classList.remove('open'));
    els.emojiModal?.addEventListener('click', (e) => {
      if (e.target === els.emojiModal) els.emojiModal.classList.remove('open');
    });
    els.emojiGrid?.querySelectorAll('[data-emoji]').forEach((btn) => {
      btn.addEventListener('click', () => sendEmojiReaction(btn.dataset.emoji));
    });

    // Live Video Call buttons
    els.startCallBtn?.addEventListener('click', async () => {
      if (!appState.online || !appState.onlineConnected) {
        showToast('Connect with a friend online first.');
        return;
      }
      await appState.online.startCall();
    });

    els.acceptCallBtn?.addEventListener('click', async () => {
      els.callInviteModal?.classList.remove('open');
      await appState.online?.acceptIncomingCall();
    });

    els.declineCallBtn?.addEventListener('click', () => {
      els.callInviteModal?.classList.remove('open');
      appState.online?.declineIncomingCall();
    });

    els.toggleMicBtn?.addEventListener('click', () => {
      const micOn = appState.online?.toggleMic();
      els.toggleMicBtn.classList.toggle('muted', !micOn);
      els.toggleMicBtn.setAttribute('aria-pressed', String(!micOn));
      els.toggleMicBtn.textContent = micOn ? '🎤' : '🔇';
      showToast(micOn ? 'Mic ON' : 'Mic Muted');
    });

    els.toggleCamBtn?.addEventListener('click', () => {
      const camOn = appState.online?.toggleCam();
      els.toggleCamBtn.classList.toggle('muted', !camOn);
      els.toggleCamBtn.setAttribute('aria-pressed', String(!camOn));
      els.toggleCamBtn.textContent = camOn ? '📷' : '🚫';
      els.localCamOff.hidden = camOn;
      showToast(camOn ? 'Camera ON' : 'Camera OFF');
    });

    els.endCallBtn?.addEventListener('click', () => {
      appState.online?.endCall(true);
      showToast('Call ended.');
    });

    els.resignBtn.addEventListener('click', () => {
      if (appState.mode !== 'online' || !appState.onlineConnected || isGameEffectivelyOver()) return;
      stopClock();
      appState.online?.sendResign();
      appState.resignedWinner = appState.onlineColor === E.WHITE ? E.BLACK : E.WHITE;
      renderAll(false);
      showGameOverModal('resign', appState.resignedWinner);
    });

    els.playAgainBtn.addEventListener('click', () => {
      if (appState.mode === 'online' && appState.onlineConnected) {
        if (appState.rematchRequestedByPeer) acceptRematchAndStart();
        else {
          appState.rematchRequestedByMe = true;
          appState.online?.sendRematchRequest();
          els.playAgainBtn.textContent = 'Waiting...';
          showToast('Rematch request sent!');
        }
        return;
      }
      if (appState.mode === 'ai' && appState.newlyUnlockedLevel) {
        appState.difficulty = appState.newlyUnlockedLevel;
      }
      startNewGame();
    });

    els.closeGameOverBtn.addEventListener('click', () => els.gameOverModal.classList.remove('open'));
    els.openMovesBtn.addEventListener('click', () => els.movesModal.classList.add('open'));
    els.closeMovesModalBtn.addEventListener('click', () => els.movesModal.classList.remove('open'));
    els.movesModal.addEventListener('click', (e) => {
      if (e.target === els.movesModal) els.movesModal.classList.remove('open');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        appState.selected = null;
        appState.legalForSelected = [];
        els.gameOverModal.classList.remove('open');
        els.movesModal.classList.remove('open');
        els.optionsModal?.classList.remove('open');
        els.emojiModal?.classList.remove('open');
        els.profileModal?.classList.remove('open');
        closeSaveFriendModal();
        if (appState.screen === 'game') render3DBoard(false);
      } else if (appState.screen === 'game' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    });

    // Profile & Saved Friends Events
    els.openProfileBtn?.addEventListener('click', openProfileModal);
    els.closeProfileModalBtn?.addEventListener('click', () => els.profileModal?.classList.remove('open'));
    els.profileModal?.addEventListener('click', (e) => {
      if (e.target === els.profileModal) els.profileModal.classList.remove('open');
    });
    els.avatarPicker?.querySelectorAll('[data-avatar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.editingAvatar = btn.dataset.avatar;
        els.profileAvatarPreview.textContent = appState.editingAvatar;
        els.avatarPicker.querySelectorAll('[data-avatar]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
    els.profileForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      appState.profile.name = els.profileNameInput.value.trim().slice(0, 20) || 'Player';
      appState.profile.avatar = appState.editingAvatar || '♔';
      saveProfileData();
      appState.online?.setProfile(appState.profile);
      renderProfileUI();
      els.profileModal?.classList.remove('open');
      showToast('Profile saved! ✅');
    });

    els.newFriendId?.addEventListener('input', () => {
      els.newFriendId.value = els.newFriendId.value.replace(/\D/g, '').slice(0, 6);
    });
    els.addFriendForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = els.newFriendName.value.trim().slice(0, 18);
      const id = els.newFriendId.value.replace(/\D/g, '').slice(0, 6);
      if (!name || !/^\d{6}$/.test(id)) {
        showToast('Enter a valid name and 6-digit ID.');
        return;
      }
      if (id === appState.profile.id) {
        showToast('You cannot add your own ID.');
        return;
      }
      const existing = appState.friends.find((f) => f.id === id);
      if (existing) {
        existing.name = name;
        showToast(`Updated friend: ${name}`);
      } else {
        appState.friends.unshift({ id, name, avatar: '♟' });
        showToast(`Saved friend: ${name}!`);
      }
      saveFriendsData();
      renderFriendsList();
      els.addFriendForm.reset();
    });

    // First-time Save Friend Prompt Modal Events
    els.closeSaveFriendBtn?.addEventListener('click', closeSaveFriendModal);
    els.skipSaveFriendBtn?.addEventListener('click', closeSaveFriendModal);
    els.saveFriendModal?.addEventListener('click', (e) => {
      if (e.target === els.saveFriendModal) closeSaveFriendModal();
    });
    els.saveFriendForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const pending = appState.pendingSaveFriend;
      if (!pending) {
        closeSaveFriendModal();
        return;
      }
      const cleanName = (els.saveFriendNameInput?.value || '').trim().slice(0, 18) || pending.name;
      const existing = appState.friends.find((f) => f.id === pending.id);
      if (existing) {
        existing.name = cleanName;
        existing.avatar = pending.avatar || existing.avatar;
      } else {
        appState.friends.unshift({ id: pending.id, name: cleanName, avatar: pending.avatar || '♟' });
      }
      saveFriendsData();
      renderFriendsList();
      renderPlayerBars();
      closeSaveFriendModal();
      showToast(`Saved ${cleanName}! Next time send request in 1 tap.`);
    });

    // Notify opponent immediately when tab/app is closed or refreshed
    const notifyLeave = () => {
      if (appState.mode === 'online' && appState.onlineConnected && appState.online) {
        appState.online.leaveMatch();
      }
    };
    window.addEventListener('pagehide', notifyLeave);
    window.addEventListener('beforeunload', notifyLeave);

    // Recover WebGL 3D board & PeerJS signaling when returning from WhatsApp / background tab on mobile
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (appState.screen === 'game' && board3d) {
          setTimeout(() => board3d.ensureAliveAndRender?.(), 80);
        }
        if (appState.online && appState.online.peer && !appState.online.peer.destroyed && appState.online.peer.disconnected) {
          try { appState.online.peer.reconnect(); } catch {}
        }
      }
    });

    // Lock zoom ONLY on the 3D board container itself — NEVER block Home page scrolling!
    const boardEl = els.board3dContainer;
    if (boardEl) {
      boardEl.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
      boardEl.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length > 1) e.preventDefault();
      }, { passive: false });
      boardEl.addEventListener('wheel', (e) => {
        if (e.ctrlKey) e.preventDefault();
      }, { passive: false });
      let lastBoardTap = 0;
      boardEl.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastBoardTap <= 280) e.preventDefault();
        lastBoardTap = now;
      }, { passive: false });
    }
  }

  function init() {
    document.querySelectorAll('.sound-icon-mirror').forEach((el) => {
      el.textContent = appState.soundOn ? '🔊' : '🔇';
    });
    applyTheme(appState.theme);
    applyMoveGuidesUI();
    renderProfileUI();
    renderFriendsList();
    renderLevelGrid();
    renderStats();
    bindEvents();

    // Auto-open Online Friend drawer with pre-filled ID if opened from a WhatsApp invite link (?id=123456)
    try {
      const params = new URLSearchParams(window.location.search);
      const inviteId = (params.get('id') || '').replace(/\D/g, '').slice(0, 6);
      if (/^\d{6}$/.test(inviteId)) {
        selectLobbyMode('online');
        if (els.friendIdInput) els.friendIdInput.value = inviteId;
        showToast(`Friend ID ${inviteId} loaded! Tap Send Request.`);
      }
    } catch {}
  }

  init();
})();
