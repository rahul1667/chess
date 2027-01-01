// RoyalChess — 2-Page Flow (Enhanced Home Lobby + Focused Game Room)
// Single clean rule-based count-up timer (0:00 -> ↑) for BOTH players + PeerJS Online Friend Play

(() => {
  const E = window.ChessEngine;
  const PIECES = window.CHESS_PIECES;

  const STORAGE_STATS = 'royalchess_stats_v1';
  const STORAGE_THEME = 'royalchess_theme_v1';
  const STORAGE_SOUND = 'royalchess_sound_v1';
  const STORAGE_3D = 'royalchess_3d_v1';

  const appState = {
    screen: 'home', // 'home' | 'game'
    selectedLobbyMode: null, // 'ai' | 'pvp' | 'online' | null
    lobbyAiLevel: 'medium', // 'easy' | 'medium' | 'hard'
    lobbyAiSide: 'w', // 'w' | 'b' | 'random'

    game: E.createInitialState(),
    mode: 'ai', // active match mode: 'ai' | 'pvp' | 'online'
    difficulty: 'medium',
    playerSide: E.WHITE,
    flipped: false,
    selected: null,
    legalForSelected: [],
    hintMove: null,
    invalidSquare: null,
    invalidTimer: null,
    aiThinking: false,
    aiTimer: null,
    pendingPromotion: null,
    gameOverShown: false,
    resignedWinner: null,

    // Single clean rule-based timer (starts at 0:00 for both players, counts UP on active turn)
    spentMs: { w: 0, b: 0 },
    moveTimesMs: [],
    turnStartedAt: null,
    clockInterval: null,

    // Online Friend state
    online: null,
    onlineColor: null,
    onlineOpponentId: null,
    onlineConnected: false,
    rematchRequestedByMe: false,
    rematchRequestedByPeer: false,

    soundOn: localStorage.getItem(STORAGE_SOUND) !== '0',
    theme: localStorage.getItem(STORAGE_THEME) || 'wood',
    is3d: localStorage.getItem(STORAGE_3D) !== '0',
    stats: loadStats(),
    dragFrom: null,
  };

  // DOM References
  const els = {
    // Home elements
    homeSoundBtn: document.getElementById('homeSoundBtn'),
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
    startAiGameBtn: document.getElementById('startAiGameBtn'),
    startPvpGameBtn: document.getElementById('startPvpGameBtn'),
    onlineStatusDot: document.getElementById('onlineStatusDot'),
    onlineStatusText: document.getElementById('onlineStatusText'),
    myFriendId: document.getElementById('myFriendId'),
    copyIdBtn: document.getElementById('copyIdBtn'),
    refreshIdBtn: document.getElementById('refreshIdBtn'),
    sendChallengeForm: document.getElementById('sendChallengeForm'),
    friendIdInput: document.getElementById('friendIdInput'),
    sendRequestBtn: document.getElementById('sendRequestBtn'),
    cancelRequestBtn: document.getElementById('cancelRequestBtn'),

    // Game Room elements
    backHomeBtn: document.getElementById('backHomeBtn'),
    board: document.getElementById('chessboard'),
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
    topCaptured: document.getElementById('topCaptured'),
    bottomCaptured: document.getElementById('bottomCaptured'),
    topMaterial: document.getElementById('topMaterial'),
    bottomMaterial: document.getElementById('bottomMaterial'),
    topClock: document.getElementById('topClock'),
    bottomClock: document.getElementById('bottomClock'),
    evalFillWhite: document.getElementById('evalFillWhite'),
    evalScore: document.getElementById('evalScore'),
    matchModeLabel: document.getElementById('matchModeLabel'),
    newGameBtn: document.getElementById('newGameBtn'),
    undoBtn: document.getElementById('undoBtn'),
    hintBtn: document.getElementById('hintBtn'),
    resignBtn: document.getElementById('resignBtn'),
    flipBtn: document.getElementById('flipBtn'),
    toggle3dBtn: document.getElementById('toggle3dBtn'),
    movesList: document.getElementById('movesList'),
    moveCountLabel: document.getElementById('moveCountLabel'),
    moveCountBadge: document.getElementById('moveCountBadge'),
    openMovesBtn: document.getElementById('openMovesBtn'),
    movesModal: document.getElementById('movesModal'),
    closeMovesModalBtn: document.getElementById('closeMovesModalBtn'),
    statWins: document.getElementById('statWins'),
    statDraws: document.getElementById('statDraws'),
    statLosses: document.getElementById('statLosses'),

    // Modals
    promoModal: document.getElementById('promoModal'),
    promoChoices: document.getElementById('promoChoices'),
    gameOverModal: document.getElementById('gameOverModal'),
    gameOverIcon: document.getElementById('gameOverIcon'),
    gameOverTitle: document.getElementById('gameOverTitle'),
    gameOverSub: document.getElementById('gameOverSub'),
    gameOverTiming: document.getElementById('gameOverTiming'),
    playAgainBtn: document.getElementById('playAgainBtn'),
    gameOverHomeBtn: document.getElementById('gameOverHomeBtn'),
    closeGameOverBtn: document.getElementById('closeGameOverBtn'),
    challengeModal: document.getElementById('challengeModal'),
    challengeText: document.getElementById('challengeText'),
    acceptChallengeBtn: document.getElementById('acceptChallengeBtn'),
    declineChallengeBtn: document.getElementById('declineChallengeBtn'),
    toast: document.getElementById('toast'),
  };

  let audioCtx = null;
  let toastTimer = null;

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

  function getPieceLabel(pieceType) {
    const names = {
      p: 'Pawn (Pyada)',
      r: 'Rook (Hathi)',
      n: 'Knight (Ghoda)',
      b: 'Bishop (Oont)',
      q: 'Queen (Wazir)',
      k: 'King (Raja)',
    };
    return names[pieceType] || 'Piece';
  }

  function flashInvalidSquare(r, c, pieceType) {
    clearTimeout(appState.invalidTimer);
    appState.invalidSquare = { r, c };
    playErrorSound();

    const inCheck = E.isInCheck(appState.game, appState.game.turn);
    const label = getPieceLabel(pieceType);
    const msg = inCheck
      ? `✕ Illegal move — your King is in check!`
      : `✕ ${label} cannot move there!`;
    showToast(msg);

    // Apply immediately on DOM for instant crisp shake & red X feedback
    document.querySelectorAll('.square.invalid-move').forEach((el) => el.classList.remove('invalid-move'));
    const targetSq = els.board.querySelector(`.square[data-r="${r}"][data-c="${c}"]`);
    if (targetSq) {
      void targetSq.offsetWidth; // restart animation cleanly
      targetSq.classList.add('invalid-move');
    }

    appState.invalidTimer = setTimeout(() => {
      appState.invalidSquare = null;
      document.querySelectorAll('.square.invalid-move').forEach((el) => el.classList.remove('invalid-move'));
    }, 950);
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
    try {
      localStorage.setItem(STORAGE_STATS, JSON.stringify(appState.stats));
    } catch {}
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }

  function apply3dMode(enabled) {
    appState.is3d = Boolean(enabled);
    document.body.classList.toggle('board-3d', appState.is3d);
    if (els.toggle3dBtn) {
      els.toggle3dBtn.classList.toggle('active-3d', appState.is3d);
      els.toggle3dBtn.setAttribute('aria-pressed', String(appState.is3d));
      els.toggle3dBtn.textContent = appState.is3d ? '🧊 3D' : '▦ 2D';
    }
    try {
      localStorage.setItem(STORAGE_3D, appState.is3d ? '1' : '0');
    } catch {}
  }

  function applyTheme(theme) {
    appState.theme = theme;
    document.body.classList.remove('theme-wood', 'theme-green', 'theme-slate');
    document.body.classList.add(`theme-${theme}`);
    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themePick === theme);
    });
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {}
  }

  function toggleSound() {
    appState.soundOn = !appState.soundOn;
    document.querySelectorAll('.sound-icon-mirror').forEach((el) => {
      el.textContent = appState.soundOn ? '🔊' : '🔇';
    });
    try {
      localStorage.setItem(STORAGE_SOUND, appState.soundOn ? '1' : '0');
    } catch {}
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
    document.body.classList.remove('screen-game');
    document.body.classList.add('screen-home');
    renderStats();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function showGame() {
    appState.screen = 'game';
    document.body.classList.remove('screen-home');
    document.body.classList.add('screen-game');
    renderAll();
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

    if (mode === 'online') {
      initOnlineClient();
      if (appState.online) appState.online.connect(false);
    }

    setTimeout(() => {
      els.setupDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  }

  // ---------- Rule-Based Single Count-Up Timer (0:00 -> ↑) ----------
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
    if (appState.screen !== 'game') return;
    if (isGameEffectivelyOver()) return;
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
    if (
      appState.screen === 'game' &&
      !isGameEffectivelyOver() &&
      appState.game.turn === color &&
      appState.turnStartedAt
    ) {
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

  // ---------- Game Flow Helpers ----------
  function isGameEffectivelyOver() {
    if (appState.resignedWinner) return true;
    return E.getGameStatus(appState.game).over;
  }

  function canHumanMoveColor(color) {
    if (isGameEffectivelyOver()) return false;
    if (appState.aiThinking) return false;
    if (appState.pendingPromotion) return false;
    if (color !== appState.game.turn) return false;
    if (appState.mode === 'ai' && color !== appState.playerSide) return false;
    if (appState.mode === 'online') {
      if (!appState.onlineConnected) return false;
      if (color !== appState.onlineColor) return false;
    }
    return true;
  }

  function getDiffLabel(diff) {
    if (diff === 'easy') return 'Easy';
    if (diff === 'hard') return 'Hard';
    return 'Medium';
  }

  function updateGameControlsUI() {
    const isOnline = appState.mode === 'online';
    els.undoBtn.style.display = isOnline ? 'none' : 'inline-flex';
    els.hintBtn.style.display = isOnline ? 'none' : 'inline-flex';
    els.resignBtn.style.display = isOnline && appState.onlineConnected && !isGameEffectivelyOver() ? 'inline-flex' : 'none';
    els.newGameBtn.textContent = isOnline ? '← Leave' : '↻ New';

    if (appState.mode === 'ai') {
      els.matchModeLabel.textContent = `vs Computer • ${getDiffLabel(appState.difficulty)}`;
    } else if (appState.mode === 'pvp') {
      els.matchModeLabel.textContent = '2 Players • Same Device';
    } else {
      els.matchModeLabel.textContent = appState.onlineOpponentId
        ? `Online • Friend ${appState.onlineOpponentId}`
        : 'Online • Friend';
    }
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
    appState.spentMs = { w: 0, b: 0 };
    appState.moveTimesMs = [];
    appState.turnStartedAt = Date.now();
    appState.rematchRequestedByMe = false;
    appState.rematchRequestedByPeer = false;

    if (appState.mode === 'online' && appState.onlineColor) {
      appState.flipped = appState.onlineColor === E.BLACK;
    } else if (appState.mode === 'ai') {
      appState.flipped = appState.playerSide === E.BLACK;
    } else {
      appState.flipped = false;
    }

    els.gameOverModal.classList.remove('open');
    els.promoModal.classList.remove('open');
    els.playAgainBtn.textContent = 'Play Again';

    showGame();
    updateGameControlsUI();
    renderAll();
    startClockIfNeeded();

    if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) {
      scheduleAiMove();
    }
  }

  function scheduleAiMove() {
    if (isGameEffectivelyOver() || appState.mode !== 'ai' || appState.game.turn === appState.playerSide) return;
    appState.aiThinking = true;
    renderPlayerBars();

    const delay = appState.difficulty === 'easy' ? 300 : appState.difficulty === 'medium' ? 420 : 520;
    clearTimeout(appState.aiTimer);
    appState.aiTimer = setTimeout(() => {
      appState.aiThinking = false;
      if (isGameEffectivelyOver() || appState.game.turn === appState.playerSide || appState.screen !== 'game') {
        renderPlayerBars();
        return;
      }
      const best = E.getBestMove(appState.game, appState.difficulty);
      if (best) executeMove(best);
    }, delay);
  }

  function executeMove(move, remoteMeta = null) {
    const moverColor = appState.game.turn;
    const localElapsedMs = appState.turnStartedAt ? Math.max(0, Date.now() - appState.turnStartedAt) : 0;
    const moveDurationMs = remoteMeta && typeof remoteMeta.moveTimeMs === 'number'
      ? Math.max(0, remoteMeta.moveTimeMs)
      : localElapsedMs;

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
    renderAll();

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
    const matching = E.getLegalMovesFrom(appState.game, from.r, from.c).filter(
      (m) => m.to.r === to.r && m.to.c === to.c
    );
    if (matching.length === 0) return false;
    if (matching.some((m) => m.promotion)) {
      openPromotionModal(from, to, appState.game.turn);
      return true;
    }
    executeMove(matching[0]);
    return true;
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
    const colorUndone = appState.game.turn;
    appState.spentMs[colorUndone] = Math.max(0, (appState.spentMs[colorUndone] || 0) - ms);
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
    renderAll();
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
    renderBoard();
    showToast(`Hint: ${E.coordToAlg(hint.from.r, hint.from.c)} → ${E.coordToAlg(hint.to.r, hint.to.c)}`);
  }

  function getTimingSummaryText() {
    const wTimes = [];
    const bTimes = [];
    appState.moveTimesMs.forEach((ms, idx) => {
      if (idx % 2 === 0) wTimes.push(ms);
      else bTimes.push(ms);
    });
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
    if (reason !== 'disconnect') {
      if (appState.mode === 'ai' || appState.mode === 'online') {
        if (!winner) appState.stats.draws++;
        else if (winner === myColor) appState.stats.wins++;
        else appState.stats.losses++;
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
    els.gameOverTiming.textContent = getTimingSummaryText();
    els.playAgainBtn.textContent = appState.mode === 'online' && appState.onlineConnected ? 'Request Rematch' : 'Play Again';
    els.gameOverModal.classList.add('open');
  }

  // ---------- Rendering ----------
  function renderAll() {
    renderBoard();
    renderPlayerBars();
    renderStatus();
    renderEvalBar();
    renderHistory();
    renderStats();
    updateClocksUI();
    updateGameControlsUI();
    els.undoBtn.disabled = appState.game.history.length === 0;
    els.hintBtn.disabled = isGameEffectivelyOver() || appState.aiThinking;
  }

  function renderBoard() {
    const board = appState.game.board;
    const status = E.getGameStatus(appState.game);
    const lastRecord = appState.game.history[appState.game.history.length - 1] || null;
    const lastFrom = lastRecord ? lastRecord.move.from : null;
    const lastTo = lastRecord ? lastRecord.move.to : null;
    const legalTargetSet = new Set(appState.legalForSelected.map((m) => `${m.to.r},${m.to.c}`));

    const rows = appState.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const cols = appState.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const frag = document.createDocumentFragment();

    rows.forEach((r, visualRow) => {
      cols.forEach((c, visualCol) => {
        const sq = document.createElement('div');
        sq.className = `square ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
        sq.dataset.r = String(r);
        sq.dataset.c = String(c);
        sq.setAttribute('role', 'gridcell');

        if ((lastFrom && lastFrom.r === r && lastFrom.c === c) || (lastTo && lastTo.r === r && lastTo.c === c)) {
          sq.classList.add('last-move');
        }
        if (appState.selected && appState.selected.r === r && appState.selected.c === c) {
          sq.classList.add('selected');
        }
        if (
          appState.hintMove &&
          ((appState.hintMove.from.r === r && appState.hintMove.from.c === c) ||
            (appState.hintMove.to.r === r && appState.hintMove.to.c === c))
        ) {
          sq.classList.add('hint');
        }

        if (
          appState.invalidSquare &&
          appState.invalidSquare.r === r &&
          appState.invalidSquare.c === c
        ) {
          sq.classList.add('invalid-move');
        }

        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === appState.game.turn && status.inCheck) {
          sq.classList.add('in-check');
        }

        if (visualCol === 0) {
          const rankEl = document.createElement('span');
          rankEl.className = 'coord rank';
          rankEl.textContent = String(8 - r);
          sq.appendChild(rankEl);
        }
        if (visualRow === 7) {
          const fileEl = document.createElement('span');
          fileEl.className = 'coord file';
          fileEl.textContent = E.FILES[c];
          sq.appendChild(fileEl);
        }

        if (legalTargetSet.has(`${r},${c}`)) {
          const ind = document.createElement('div');
          ind.className = piece ? 'capture-ring' : 'move-dot';
          sq.appendChild(ind);
        }

        if (piece) {
          const wrap = document.createElement('div');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECES[piece.color + piece.type];
          const draggable = canHumanMoveColor(piece.color);
          wrap.draggable = draggable;
          if (draggable) {
            wrap.addEventListener('dragstart', (ev) => {
              appState.dragFrom = { r, c };
              appState.selected = { r, c };
              appState.legalForSelected = E.getLegalMovesFrom(appState.game, r, c);
              ev.dataTransfer.setData('text/plain', `${r},${c}`);
              ev.dataTransfer.effectAllowed = 'move';
            });
            wrap.addEventListener('dragend', () => {
              appState.dragFrom = null;
              document.querySelectorAll('.square.drag-over').forEach((el) => el.classList.remove('drag-over'));
            });
          }
          sq.appendChild(wrap);
        }

        sq.addEventListener('click', () => handleSquareClick(r, c));
        sq.addEventListener('dragover', (ev) => {
          if (!appState.dragFrom) return;
          ev.preventDefault();
          sq.classList.add('drag-over');
        });
        sq.addEventListener('dragleave', () => sq.classList.remove('drag-over'));
        sq.addEventListener('drop', (ev) => {
          ev.preventDefault();
          sq.classList.remove('drag-over');
          if (!appState.dragFrom) return;
          const from = appState.dragFrom;
          appState.dragFrom = null;
          if (from.r === r && from.c === c) return;
          const moved = attemptMove(from, { r, c });
          if (!moved) {
            const p = appState.game.board[from.r]?.[from.c];
            flashInvalidSquare(r, c, p?.type);
          }
        });

        frag.appendChild(sq);
      });
    });

    els.board.innerHTML = '';
    els.board.appendChild(frag);
  }

  function handleSquareClick(r, c) {
    if (isGameEffectivelyOver() || appState.aiThinking || appState.pendingPromotion) return;
    const clickedPiece = appState.game.board[r][c];

    if (appState.selected) {
      if (appState.selected.r === r && appState.selected.c === c) {
        appState.selected = null;
        appState.legalForSelected = [];
        renderBoard();
        return;
      }
      if (attemptMove(appState.selected, { r, c })) return;

      // If user clicked another friendly piece, switch selection smoothly.
      // Otherwise (empty or enemy square that isn't legal), show RED X alert!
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
    renderBoard();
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
        return color === appState.onlineColor ? `You (${sideLabel})` : `Friend ${appState.onlineOpponentId || ''} (${sideLabel})`;
      }
      return color === appState.playerSide ? `You (${sideLabel})` : `Computer (${getDiffLabel(appState.difficulty)})`;
    };

    els.topAvatar.textContent = topColor === E.WHITE ? '♔' : '♚';
    els.topAvatar.classList.toggle('light', topColor === E.WHITE);
    els.bottomAvatar.textContent = bottomColor === E.WHITE ? '♔' : '♚';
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

  function renderEvalBar() {
    const scoreCp = E.evaluateBoard(appState.game);
    const clamped = Math.max(-900, Math.min(900, scoreCp));
    els.evalFillWhite.style.height = `${(50 + (clamped / 900) * 44).toFixed(1)}%`;
    const pawns = (scoreCp / 100).toFixed(1);
    els.evalScore.textContent = scoreCp > 0 ? `+${pawns}` : pawns;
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

  // ---------- Online Friend Setup ----------
  function initOnlineClient() {
    if (appState.online || typeof window.RoyalChessOnline !== 'function') return;
    appState.online = new window.RoyalChessOnline({
      onStatus: (status, msg, myId) => {
        els.myFriendId.textContent = myId || '------';
        els.onlineStatusText.textContent = msg || status;
        const dotClass =
          status === 'connected' ? 'connected'
            : status === 'ready' ? 'ready'
              : status === 'error' ? 'error'
                : 'waiting';
        els.onlineStatusDot.className = `online-dot ${dotClass}`;

        const requesting = status === 'requesting';
        els.sendRequestBtn.style.display = requesting ? 'none' : 'inline-flex';
        els.cancelRequestBtn.style.display = requesting ? 'inline-flex' : 'none';
      },
      onError: (msg) => showToast(msg),
      onIncomingChallenge: ({ fromId }) => {
        els.challengeText.textContent = `Player ${fromId} wants to play live chess with you!`;
        els.challengeModal.classList.add('open');
        playTone(440, 0.14, 'triangle', 0.08, 0);
        playTone(554, 0.18, 'triangle', 0.08, 0.14);
      },
      onChallengeCancelled: () => {
        els.challengeModal.classList.remove('open');
        showToast('Match request cancelled.');
      },
      onDeclined: (fromId) => showToast(`Player ${fromId || 'Friend'} declined the request.`),
      onMatchStart: ({ color, opponentId }) => {
        appState.mode = 'online';
        appState.onlineConnected = true;
        appState.onlineColor = color;
        appState.onlineOpponentId = opponentId;
        els.challengeModal.classList.remove('open');
        startNewGame();
        showToast(`Live match started! You play ${color === E.WHITE ? 'White' : 'Black'}`);
      },
      onRemoteMove: (data) => {
        if (!appState.onlineConnected) return;
        executeMove(
          { from: data.from, to: data.to, promotion: data.promotion || undefined },
          {
            moveTimeMs: data.moveTimeMs,
            totalSpentMs: typeof data.totalSpentMs === 'number' ? data.totalSpentMs : undefined,
          }
        );
      },
      onRemoteResign: () => {
        if (isGameEffectivelyOver()) return;
        stopClock();
        appState.resignedWinner = appState.onlineColor;
        renderAll();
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
      onOpponentDisconnected: () => {
        if (!appState.onlineConnected) return;
        appState.onlineConnected = false;
        stopClock();
        updateGameControlsUI();
        renderAll();
        showToast('Friend disconnected.');
        if (!appState.gameOverShown) showGameOverModal('disconnect', null);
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

  // ---------- Event Binding ----------
  function bindEvents() {
    // Sound toggles
    els.homeSoundBtn.addEventListener('click', toggleSound);
    els.soundToggleBtn.addEventListener('click', toggleSound);

    // Theme pills (synced on both pages)
    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themePick));
    });

    // Home mode cards
    els.pickAiCard.addEventListener('click', () => selectLobbyMode('ai'));
    els.pickPvpCard.addEventListener('click', () => selectLobbyMode('pvp'));
    els.pickOnlineCard.addEventListener('click', () => selectLobbyMode('online'));

    document.querySelectorAll('[data-close-setup]').forEach((btn) => {
      btn.addEventListener('click', () => selectLobbyMode(null));
    });

    // Computer level & side pickers
    document.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.lobbyAiLevel = btn.dataset.level;
        document.querySelectorAll('[data-level]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('[data-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.lobbyAiSide = btn.dataset.side;
        document.querySelectorAll('[data-side]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    els.startAiGameBtn.addEventListener('click', () => {
      appState.mode = 'ai';
      appState.difficulty = appState.lobbyAiLevel;
      appState.playerSide = appState.lobbyAiSide === 'random'
        ? (Math.random() < 0.5 ? E.WHITE : E.BLACK)
        : appState.lobbyAiSide;
      startNewGame();
    });

    els.startPvpGameBtn.addEventListener('click', () => {
      appState.mode = 'pvp';
      appState.playerSide = E.WHITE;
      startNewGame();
    });

    // Online controls on Home
    els.copyIdBtn.addEventListener('click', async () => {
      const id = appState.online?.myId;
      if (!id) return;
      try {
        await navigator.clipboard.writeText(id);
        showToast(`Copied ID: ${id}`);
      } catch {
        showToast(`Your ID: ${id}`);
      }
    });

    els.refreshIdBtn.addEventListener('click', () => {
      if (!appState.online) return;
      if (appState.onlineConnected) {
        showToast('Finish or leave your current match first.');
        return;
      }
      appState.online.connect(true);
    });

    els.friendIdInput.addEventListener('input', () => {
      els.friendIdInput.value = els.friendIdInput.value.replace(/\D/g, '').slice(0, 6);
    });

    els.sendChallengeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!appState.online) return;
      appState.online.sendRequest(els.friendIdInput.value.trim(), 0);
    });

    els.cancelRequestBtn.addEventListener('click', () => {
      appState.online?.cancelOutgoingRequest();
    });

    els.acceptChallengeBtn.addEventListener('click', () => {
      appState.online?.acceptIncomingChallenge();
    });

    els.declineChallengeBtn.addEventListener('click', () => {
      els.challengeModal.classList.remove('open');
      appState.online?.declineIncomingChallenge();
    });

    // Game Room actions
    els.backHomeBtn.addEventListener('click', showHome);
    els.gameOverHomeBtn.addEventListener('click', showHome);

    els.newGameBtn.addEventListener('click', () => {
      if (appState.mode === 'online') {
        showHome();
        return;
      }
      startNewGame();
    });

    els.undoBtn.addEventListener('click', handleUndo);
    els.hintBtn.addEventListener('click', handleHint);
    els.flipBtn.addEventListener('click', () => {
      appState.flipped = !appState.flipped;
      renderAll();
    });

    if (els.toggle3dBtn) {
      els.toggle3dBtn.addEventListener('click', () => {
        apply3dMode(!appState.is3d);
        showToast(appState.is3d ? '3D Board ON' : '2D Board ON');
      });
    }

    // Bulletproof zoom lock: stop pinch-zoom, trackpad zoom, and rapid double-tap zoom during play
    document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    document.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      if (appState.screen !== 'game') return;
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
        // Trigger clean tap click on board if double-tapping a square
        const target = e.target.closest?.('.square');
        if (target) {
          handleSquareClick(Number(target.dataset.r), Number(target.dataset.c));
        }
      }
      lastTouchEnd = now;
    }, { passive: false });

    els.resignBtn.addEventListener('click', () => {
      if (appState.mode !== 'online' || !appState.onlineConnected || isGameEffectivelyOver()) return;
      stopClock();
      appState.online?.sendResign();
      appState.resignedWinner = appState.onlineColor === E.WHITE ? E.BLACK : E.WHITE;
      renderAll();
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
      startNewGame();
    });

    els.closeGameOverBtn.addEventListener('click', () => {
      els.gameOverModal.classList.remove('open');
    });

    els.openMovesBtn.addEventListener('click', () => {
      els.movesModal.classList.add('open');
    });

    els.closeMovesModalBtn.addEventListener('click', () => {
      els.movesModal.classList.remove('open');
    });

    els.movesModal.addEventListener('click', (e) => {
      if (e.target === els.movesModal) els.movesModal.classList.remove('open');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        appState.selected = null;
        appState.legalForSelected = [];
        els.gameOverModal.classList.remove('open');
        els.movesModal.classList.remove('open');
        if (appState.screen === 'game') renderBoard();
      } else if (appState.screen === 'game' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    });
  }

  // ---------- Boot ----------
  function init() {
    document.querySelectorAll('.sound-icon-mirror').forEach((el) => {
      el.textContent = appState.soundOn ? '🔊' : '🔇';
    });
    applyTheme(appState.theme);
    apply3dMode(appState.is3d);
    renderStats();
    bindEvents();
  }

  init();
})();
