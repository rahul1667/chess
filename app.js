// RoyalChess — Interactive UI, Drag & Drop, AI Loop, Sound FX & Clocks

(() => {
  const E = window.ChessEngine;
  const PIECES = window.CHESS_PIECES;

  const STORAGE_STATS = 'royalchess_stats_v1';
  const STORAGE_THEME = 'royalchess_theme_v1';
  const STORAGE_SOUND = 'royalchess_sound_v1';

  const appState = {
    game: E.createInitialState(),
    mode: 'ai', // 'ai' | 'pvp'
    difficulty: 'medium', // 'easy' | 'medium' | 'hard'
    playerSide: E.WHITE, // human side when mode === 'ai'
    flipped: false,
    selected: null, // { r, c }
    legalForSelected: [],
    hintMove: null, // { from, to }
    aiThinking: false,
    aiTimer: null,
    pendingPromotion: null, // { from, to }
    gameOverShown: false,
    timeControlSec: 0,
    clocks: { w: 0, b: 0 },
    spentMs: { w: 0, b: 0 },
    moveTimesMs: [], // per-ply duration aligned with game.history
    turnStartedAt: null,
    clockInterval: null,
    clockExpiredWinner: null,
    resignedWinner: null,
    online: null,
    onlineColor: null, // 'w' | 'b'
    onlineOpponentId: null,
    onlineConnected: false,
    rematchRequestedByMe: false,
    rematchRequestedByPeer: false,
    soundOn: localStorage.getItem(STORAGE_SOUND) !== '0',
    theme: localStorage.getItem(STORAGE_THEME) || 'wood',
    stats: loadStats(),
    dragFrom: null,
  };

  // DOM References
  const els = {
    board: document.getElementById('chessboard'),
    statusDot: document.getElementById('statusDot'),
    statusText: document.getElementById('statusText'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIcon: document.getElementById('soundIcon'),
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
    topTurnTimer: document.getElementById('topTurnTimer'),
    bottomTurnTimer: document.getElementById('bottomTurnTimer'),
    topClock: document.getElementById('topClock'),
    bottomClock: document.getElementById('bottomClock'),
    evalFillWhite: document.getElementById('evalFillWhite'),
    evalScore: document.getElementById('evalScore'),
    modeAiBtn: document.getElementById('modeAiBtn'),
    modePvpBtn: document.getElementById('modePvpBtn'),
    modeOnlineBtn: document.getElementById('modeOnlineBtn'),
    onlineBar: document.getElementById('onlineBar'),
    onlineBarDot: document.getElementById('onlineBarDot'),
    onlineBarText: document.getElementById('onlineBarText'),
    openOnlineModalBtn: document.getElementById('openOnlineModalBtn'),
    aiSettings: document.getElementById('aiSettings'),
    difficultySelect: document.getElementById('difficultySelect'),
    sideSelect: document.getElementById('sideSelect'),
    clockSelect: document.getElementById('clockSelect'),
    themeSelect: document.getElementById('themeSelect'),
    newGameBtn: document.getElementById('newGameBtn'),
    undoBtn: document.getElementById('undoBtn'),
    hintBtn: document.getElementById('hintBtn'),
    resignBtn: document.getElementById('resignBtn'),
    flipBtn: document.getElementById('flipBtn'),
    movesList: document.getElementById('movesList'),
    moveCountLabel: document.getElementById('moveCountLabel'),
    statWins: document.getElementById('statWins'),
    statDraws: document.getElementById('statDraws'),
    statLosses: document.getElementById('statLosses'),
    promoModal: document.getElementById('promoModal'),
    promoChoices: document.getElementById('promoChoices'),
    gameOverModal: document.getElementById('gameOverModal'),
    gameOverIcon: document.getElementById('gameOverIcon'),
    gameOverTitle: document.getElementById('gameOverTitle'),
    gameOverSub: document.getElementById('gameOverSub'),
    gameOverTiming: document.getElementById('gameOverTiming'),
    playAgainBtn: document.getElementById('playAgainBtn'),
    closeGameOverBtn: document.getElementById('closeGameOverBtn'),
    onlineModal: document.getElementById('onlineModal'),
    closeOnlineModalBtn: document.getElementById('closeOnlineModalBtn'),
    onlineModalDot: document.getElementById('onlineModalDot'),
    onlineModalStatus: document.getElementById('onlineModalStatus'),
    myFriendId: document.getElementById('myFriendId'),
    copyIdBtn: document.getElementById('copyIdBtn'),
    refreshIdBtn: document.getElementById('refreshIdBtn'),
    sendChallengeForm: document.getElementById('sendChallengeForm'),
    friendIdInput: document.getElementById('friendIdInput'),
    onlineClockSelect: document.getElementById('onlineClockSelect'),
    sendRequestBtn: document.getElementById('sendRequestBtn'),
    cancelRequestBtn: document.getElementById('cancelRequestBtn'),
    challengeModal: document.getElementById('challengeModal'),
    challengeText: document.getElementById('challengeText'),
    acceptChallengeBtn: document.getElementById('acceptChallengeBtn'),
    declineChallengeBtn: document.getElementById('declineChallengeBtn'),
    toast: document.getElementById('toast'),
  };

  let audioCtx = null;
  let toastTimer = null;

  // ---------- Audio (Web Audio API — zero audio files) ----------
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

  // ---------- Storage Helpers ----------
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
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  // ---------- Theme & Clocks ----------
  function applyTheme(theme) {
    appState.theme = theme;
    document.body.classList.remove('theme-wood', 'theme-green', 'theme-slate');
    document.body.classList.add(`theme-${theme}`);
    els.themeSelect.value = theme;
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {}
  }

  function formatClock(sec) {
    if (appState.timeControlSec === 0) return '∞';
    const clamped = Math.max(0, Math.floor(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function formatDurationShort(ms) {
    const sec = Math.max(0, ms / 1000);
    if (sec < 10) return `${sec.toFixed(1)}s`;
    if (sec < 60) return `${Math.round(sec)}s`;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function formatTurnClock(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function stopClock() {
    if (appState.clockInterval) {
      clearInterval(appState.clockInterval);
      appState.clockInterval = null;
    }
  }

  function startClockIfNeeded() {
    stopClock();
    if (isGameEffectivelyOver()) return;
    if (!appState.turnStartedAt) appState.turnStartedAt = Date.now();

    appState.clockInterval = setInterval(() => {
      if (isGameEffectivelyOver()) {
        stopClock();
        return;
      }
      const side = appState.game.turn;
      if (appState.timeControlSec > 0 && appState.game.history.length > 0) {
        appState.clocks[side] -= 0.25;
        if (appState.clocks[side] <= 0) {
          appState.clocks[side] = 0;
          stopClock();
          appState.clockExpiredWinner = side === E.WHITE ? E.BLACK : E.WHITE;
          renderAll();
          showGameOverModal('timeout', appState.clockExpiredWinner);
          return;
        }
      }
      updateClocksUI();
    }, 250);
  }

  function updateClocksUI() {
    const bottomColor = appState.flipped ? E.BLACK : E.WHITE;
    const topColor = bottomColor === E.WHITE ? E.BLACK : E.WHITE;
    const gameOver = isGameEffectivelyOver();
    const activeTurn = appState.game.turn;
    const elapsedCurrentMs = (!gameOver && appState.turnStartedAt && appState.game.history.length > 0)
      ? Math.max(0, Date.now() - appState.turnStartedAt)
      : 0;

    const timerLabel = (color) => {
      if (!gameOver && activeTurn === color && appState.game.history.length > 0) {
        return `⏱ ${formatTurnClock(elapsedCurrentMs)}`;
      }
      return `Tot ${formatTurnClock(appState.spentMs[color] || 0)}`;
    };

    els.topTurnTimer.textContent = timerLabel(topColor);
    els.bottomTurnTimer.textContent = timerLabel(bottomColor);

    els.topClock.textContent = formatClock(appState.clocks[topColor]);
    els.bottomClock.textContent = formatClock(appState.clocks[bottomColor]);
    els.topClock.classList.toggle('low', appState.timeControlSec > 0 && appState.clocks[topColor] <= 20);
    els.bottomClock.classList.toggle('low', appState.timeControlSec > 0 && appState.clocks[bottomColor] <= 20);
  }

  // ---------- Game Flow Helpers ----------
  function isGameEffectivelyOver() {
    if (appState.clockExpiredWinner || appState.resignedWinner) return true;
    const status = E.getGameStatus(appState.game);
    return status.over;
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

  function updateModeControlsUI() {
    const isOnline = appState.mode === 'online';
    els.modeAiBtn.classList.toggle('active', appState.mode === 'ai');
    els.modePvpBtn.classList.toggle('active', appState.mode === 'pvp');
    els.modeOnlineBtn.classList.toggle('active', isOnline);
    els.aiSettings.style.display = appState.mode === 'ai' ? 'grid' : 'none';
    els.onlineBar.style.display = isOnline ? 'flex' : 'none';
    els.undoBtn.style.display = isOnline ? 'none' : 'inline-flex';
    els.hintBtn.style.display = isOnline ? 'none' : 'inline-flex';
    els.resignBtn.style.display = isOnline && appState.onlineConnected && !isGameEffectivelyOver() ? 'inline-flex' : 'none';
    els.clockSelect.disabled = isOnline && appState.onlineConnected;
  }

  function startNewGame(opts = {}) {
    clearTimeout(appState.aiTimer);
    stopClock();
    appState.game = E.createInitialState();
    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;
    appState.aiThinking = false;
    appState.pendingPromotion = null;
    appState.gameOverShown = false;
    appState.clockExpiredWinner = null;
    appState.resignedWinner = null;
    appState.spentMs = { w: 0, b: 0 };
    appState.moveTimesMs = [];
    appState.turnStartedAt = Date.now();
    appState.rematchRequestedByMe = false;
    appState.rematchRequestedByPeer = false;

    if (typeof opts.timeControlSec === 'number') {
      appState.timeControlSec = opts.timeControlSec;
      els.clockSelect.value = String(opts.timeControlSec);
    }

    if (appState.mode === 'online' && appState.onlineColor) {
      appState.flipped = appState.onlineColor === E.BLACK;
    } else {
      appState.flipped = appState.mode === 'ai' && appState.playerSide === E.BLACK;
    }

    appState.clocks = { w: appState.timeControlSec, b: appState.timeControlSec };
    els.gameOverModal.classList.remove('open');
    els.promoModal.classList.remove('open');
    els.playAgainBtn.textContent = 'Play Again';

    updateModeControlsUI();
    renderAll();

    if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) {
      scheduleAiMove();
    }
  }

  function scheduleAiMove() {
    if (isGameEffectivelyOver()) return;
    if (appState.mode !== 'ai') return;
    if (appState.game.turn === appState.playerSide) return;

    appState.aiThinking = true;
    renderPlayerBars();

    const delay = appState.difficulty === 'easy' ? 280 : appState.difficulty === 'medium' ? 380 : 480;
    clearTimeout(appState.aiTimer);
    appState.aiTimer = setTimeout(() => {
      appState.aiThinking = false;
      if (isGameEffectivelyOver() || appState.game.turn === appState.playerSide) {
        renderPlayerBars();
        return;
      }
      const best = E.getBestMove(appState.game, appState.difficulty);
      if (best) {
        executeMove(best);
      }
    }, delay);
  }

  function executeMove(move, remoteMeta = null) {
    const moverColor = appState.game.turn;
    const isFirstMove = appState.game.history.length === 0;
    const computedMoveMs = remoteMeta && typeof remoteMeta.moveTimeMs === 'number'
      ? Math.max(0, remoteMeta.moveTimeMs)
      : (!isFirstMove && appState.turnStartedAt ? Math.max(0, Date.now() - appState.turnStartedAt) : 0);

    const record = E.makeMove(appState.game, move);
    if (!record) return;

    appState.moveTimesMs.push(computedMoveMs);
    appState.spentMs[moverColor] = (appState.spentMs[moverColor] || 0) + computedMoveMs;

    // Sync exact remaining clock if received from opponent
    if (remoteMeta && typeof remoteMeta.remainingTime === 'number' && appState.timeControlSec > 0) {
      appState.clocks[moverColor] = Math.max(0, remoteMeta.remainingTime);
    }

    appState.turnStartedAt = Date.now();
    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;

    // Broadcast move to online opponent if this was our local move
    if (!remoteMeta && appState.mode === 'online' && appState.onlineConnected && appState.online) {
      appState.online.sendMove({
        from: record.move.from,
        to: record.move.to,
        promotion: record.move.promotion || null,
        moveTimeMs: computedMoveMs,
        remainingTime: appState.clocks[moverColor],
      });
    }

    playMoveSound(record);
    startClockIfNeeded();
    renderAll();

    if (record.status.over) {
      stopClock();
      showGameOverModal(record.status.result, record.status.winner);
    } else if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) {
      scheduleAiMove();
    }
  }

  function attemptMove(from, to) {
    const matching = E.getLegalMovesFrom(appState.game, from.r, from.c).filter(
      (m) => m.to.r === to.r && m.to.c === to.c
    );
    if (matching.length === 0) return false;

    const isPromo = matching.some((m) => m.promotion);
    if (isPromo) {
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
        if (pending) {
          executeMove({ from: pending.from, to: pending.to, promotion: promo });
        }
      });
    });
    els.promoModal.classList.add('open');
  }

  function popTimingForUndo() {
    if (appState.moveTimesMs.length === 0) return;
    const ms = appState.moveTimesMs.pop();
    const colorJustUndone = appState.game.turn; // turn reverted already
    appState.spentMs[colorJustUndone] = Math.max(0, (appState.spentMs[colorJustUndone] || 0) - ms);
  }

  function handleUndo() {
    if (appState.mode === 'online') return;
    if (appState.game.history.length === 0) return;
    clearTimeout(appState.aiTimer);
    appState.aiThinking = false;
    appState.clockExpiredWinner = null;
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
    if (appState.game.history.length > 0) startClockIfNeeded();
    if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) scheduleAiMove();
  }

  function getTimingSummaryText() {
    const wTimes = [];
    const bTimes = [];
    appState.moveTimesMs.forEach((ms, idx) => {
      if (idx % 2 === 0) wTimes.push(ms);
      else bTimes.push(ms);
    });
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    return `White avg: ${formatDurationShort(avg(wTimes))} (${formatTurnClock(appState.spentMs.w)})  •  Black avg: ${formatDurationShort(avg(bTimes))} (${formatTurnClock(appState.spentMs.b)})`;
  }

  function handleHint() {
    if (isGameEffectivelyOver() || appState.aiThinking) return;
    const hint = E.getBestMove(appState.game, 'medium');
    if (!hint) return;
    appState.hintMove = { from: hint.from, to: hint.to };
    appState.selected = null;
    appState.legalForSelected = [];
    renderBoard();
    const moveLabel = `${E.coordToAlg(hint.from.r, hint.from.c)} → ${E.coordToAlg(hint.to.r, hint.to.c)}`;
    showToast(`Hint: ${moveLabel}`);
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
    } else if (reason === 'timeout') {
      title = 'Time Out!';
      sub = `${winnerName} wins on time.`;
      icon = (appState.mode === 'ai' && winner !== appState.playerSide) || (appState.mode === 'online' && winner !== appState.onlineColor) ? '⏰' : '🏆';
    } else if (reason === 'resign') {
      title = 'Resigned';
      sub = `${winnerName} wins by resignation.`;
      icon = appState.mode === 'online' && winner !== appState.onlineColor ? '🏳️' : '🏆';
    } else if (reason === 'disconnect') {
      title = 'Opponent Disconnected';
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

    // Update local stats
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
    updateModeControlsUI();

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
    els.undoBtn.disabled = appState.game.history.length === 0;
    els.hintBtn.disabled = isGameEffectivelyOver() || appState.aiThinking;
  }

  function renderBoard() {
    const board = appState.game.board;
    const status = E.getGameStatus(appState.game);
    const lastRecord = appState.game.history[appState.game.history.length - 1] || null;
    const lastFrom = lastRecord ? lastRecord.move.from : null;
    const lastTo = lastRecord ? lastRecord.move.to : null;

    const legalTargetSet = new Set(
      appState.legalForSelected.map((m) => `${m.to.r},${m.to.c}`)
    );

    const rows = appState.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const cols = appState.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

    const frag = document.createDocumentFragment();

    rows.forEach((r, visualRow) => {
      cols.forEach((c, visualCol) => {
        const sq = document.createElement('div');
        const isLight = (r + c) % 2 === 0;
        sq.className = `square ${isLight ? 'light' : 'dark'}`;
        sq.dataset.r = String(r);
        sq.dataset.c = String(c);
        sq.setAttribute('role', 'gridcell');

        if (
          (lastFrom && lastFrom.r === r && lastFrom.c === c) ||
          (lastTo && lastTo.r === r && lastTo.c === c)
        ) {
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

        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === appState.game.turn && status.inCheck) {
          sq.classList.add('in-check');
        }

        // Coordinates on outer edges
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

        // Legal target indicator
        if (legalTargetSet.has(`${r},${c}`)) {
          const ind = document.createElement('div');
          ind.className = piece ? 'capture-ring' : 'move-dot';
          sq.appendChild(ind);
        }

        // Piece SVG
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
              setTimeout(() => {
                // Keep board crisp during drag
              }, 0);
            });
            wrap.addEventListener('dragend', () => {
              appState.dragFrom = null;
              document.querySelectorAll('.square.drag-over').forEach((el) => el.classList.remove('drag-over'));
            });
          }
          sq.appendChild(wrap);
        }

        // Click-to-move handler
        sq.addEventListener('click', () => handleSquareClick(r, c));

        // Drag targets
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
          attemptMove(from, { r, c });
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

    // If a piece is already selected, try moving to (r, c)
    if (appState.selected) {
      if (appState.selected.r === r && appState.selected.c === c) {
        appState.selected = null;
        appState.legalForSelected = [];
        renderBoard();
        return;
      }

      if (attemptMove(appState.selected, { r, c })) {
        return;
      }
    }

    // Select own piece if legal to move now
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

    const diffLabel = (cap) => {
      if (cap === 'medium') return 'Medium';
      if (cap === 'hard') return 'Hard';
      return 'Easy';
    };

    const nameFor = (color) => {
      const sideLabel = color === E.WHITE ? 'White' : 'Black';
      if (appState.mode === 'pvp') return `Player (${sideLabel})`;
      if (appState.mode === 'online') {
        if (!appState.onlineConnected) return `Friend (${sideLabel})`;
        return color === appState.onlineColor
          ? `You (${sideLabel})`
          : `Friend ${appState.onlineOpponentId || ''} (${sideLabel})`;
      }
      return color === appState.playerSide
        ? `You (${sideLabel})`
        : `Computer (${diffLabel(appState.difficulty)})`;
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
      const w = appState.resignedWinner === E.WHITE ? 'White' : 'Black';
      els.statusText.textContent = `Resigned — ${w} wins`;
      els.statusDot.className = 'status-dot check';
      return;
    }
    if (appState.clockExpiredWinner) {
      const w = appState.clockExpiredWinner === E.WHITE ? 'White' : 'Black';
      els.statusText.textContent = `Time Out — ${w} wins`;
      els.statusDot.className = 'status-dot check';
      return;
    }
    if (appState.mode === 'online' && !appState.onlineConnected) {
      els.statusText.textContent = 'Waiting for friend...';
      els.statusDot.className = 'status-dot';
      return;
    }

    const status = E.getGameStatus(appState.game);
    const turnName = appState.game.turn === E.WHITE ? 'White' : 'Black';

    if (status.result === 'checkmate') {
      const w = status.winner === E.WHITE ? 'White' : 'Black';
      els.statusText.textContent = `Checkmate — ${w} wins!`;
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

    els.statusText.textContent = appState.aiThinking
      ? 'Computer thinking...'
      : `${turnName} to move`;
    els.statusDot.className = `status-dot ${appState.game.turn === E.BLACK ? 'black' : ''}`;
  }

  function renderEvalBar() {
    const scoreCp = E.evaluateBoard(appState.game);
    const clamped = Math.max(-900, Math.min(900, scoreCp));
    // Smooth sigmoid-like mapping to 5%..95%
    const whitePct = 50 + (clamped / 900) * 44;
    els.evalFillWhite.style.height = `${whitePct.toFixed(1)}%`;
    const pawns = (scoreCp / 100).toFixed(1);
    els.evalScore.textContent = scoreCp > 0 ? `+${pawns}` : pawns;
  }

  function renderHistory() {
    const hist = appState.game.history;
    els.moveCountLabel.textContent = `${hist.length} ${hist.length === 1 ? 'ply' : 'plies'}`;
    if (hist.length === 0) {
      els.movesList.innerHTML = '<div class="moves-empty">Make a move to begin the game!</div>';
      return;
    }

    const rows = [];
    for (let i = 0; i < hist.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wMove = hist[i];
      const bMove = hist[i + 1];
      const wLatest = i === hist.length - 1;
      const bLatest = i + 1 === hist.length - 1;
      const wTime = appState.moveTimesMs[i];
      const bTime = appState.moveTimesMs[i + 1];
      const wTimeHtml = typeof wTime === 'number' && i > 0 ? `<span class="move-time">${formatDurationShort(wTime)}</span>` : '';
      const bTimeHtml = bMove && typeof bTime === 'number' ? `<span class="move-time">${formatDurationShort(bTime)}</span>` : '';
      rows.push(`
        <div class="move-row">
          <span class="move-num">${num}.</span>
          <span class="move-san ${wLatest ? 'latest' : ''}"><span>${wMove.san}</span>${wTimeHtml}</span>
          <span class="move-san ${bLatest ? 'latest' : ''}">${bMove ? `<span>${bMove.san}</span>${bTimeHtml}` : ''}</span>
        </div>
      `);
    }
    els.movesList.innerHTML = rows.join('');
    els.movesList.scrollTop = els.movesList.scrollHeight;
  }

  function renderStats() {
    els.statWins.textContent = String(appState.stats.wins);
    els.statDraws.textContent = String(appState.stats.draws);
    els.statLosses.textContent = String(appState.stats.losses);
  }

  // ---------- Online Friend Setup ----------
  function initOnlineClient() {
    if (appState.online || typeof window.RoyalChessOnline !== 'function') return;
    appState.online = new window.RoyalChessOnline({
      onStatus: (status, msg, myId) => {
        els.myFriendId.textContent = myId || '------';
        els.onlineModalStatus.textContent = msg || status;
        els.onlineBarText.textContent = status === 'connected'
          ? `Live vs ${appState.onlineOpponentId || 'Friend'}`
          : (myId ? `ID: ${myId}` : (msg || 'Connecting...'));

        const dotClass =
          status === 'connected' ? 'connected'
            : status === 'ready' ? 'ready'
              : status === 'error' ? 'error'
                : 'waiting';
        els.onlineModalDot.className = `online-dot ${dotClass}`;
        els.onlineBarDot.className = `online-dot ${dotClass}`;

        const requesting = status === 'requesting';
        els.sendRequestBtn.style.display = requesting ? 'none' : 'inline-flex';
        els.cancelRequestBtn.style.display = requesting ? 'inline-flex' : 'none';
      },
      onError: (msg) => {
        showToast(msg);
      },
      onIncomingChallenge: ({ fromId, timeControlSec }) => {
        const tcText = timeControlSec > 0 ? `${Math.round(timeControlSec / 60)} min` : 'Untimed';
        els.challengeText.textContent = `Player ${fromId} wants to play chess (${tcText}).`;
        els.challengeModal.classList.add('open');
        playTone(440, 0.14, 'triangle', 0.08, 0);
        playTone(554, 0.18, 'triangle', 0.08, 0.14);
      },
      onChallengeCancelled: () => {
        els.challengeModal.classList.remove('open');
        showToast('Match request was cancelled.');
      },
      onDeclined: (fromId) => {
        showToast(`Player ${fromId || 'Friend'} declined the request.`);
      },
      onMatchStart: ({ color, opponentId, timeControlSec }) => {
        appState.mode = 'online';
        appState.onlineConnected = true;
        appState.onlineColor = color;
        appState.onlineOpponentId = opponentId;
        els.onlineModal.classList.remove('open');
        els.challengeModal.classList.remove('open');
        startNewGame({ timeControlSec });
        showToast(`Match started! You play ${color === E.WHITE ? 'White' : 'Black'}`);
      },
      onRemoteMove: (data) => {
        if (!appState.onlineConnected) return;
        const latencyMs = data.sentAt ? Math.max(0, Math.min(2000, Date.now() - data.sentAt)) : 0;
        executeMove(
          { from: data.from, to: data.to, promotion: data.promotion || undefined },
          {
            moveTimeMs: data.moveTimeMs,
            remainingTime: typeof data.remainingTime === 'number' ? data.remainingTime : undefined,
            latencyMs,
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
        if (appState.rematchRequestedByMe) {
          acceptRematchAndStart();
        } else {
          showToast('Your friend requested a rematch!');
          els.playAgainBtn.textContent = 'Accept Rematch';
        }
      },
      onRematchAccept: ({ whiteId }) => {
        const iAmWhite = whiteId === appState.online?.myId;
        appState.onlineColor = iAmWhite ? E.WHITE : E.BLACK;
        startNewGame({ timeControlSec: appState.timeControlSec });
        showToast(`Rematch started! You are ${iAmWhite ? 'White' : 'Black'}`);
      },
      onOpponentDisconnected: () => {
        if (!appState.onlineConnected) return;
        appState.onlineConnected = false;
        stopClock();
        updateModeControlsUI();
        renderAll();
        showToast('Opponent disconnected.');
        if (!appState.gameOverShown) {
          showGameOverModal('disconnect', null);
        }
      },
    });
  }

  function acceptRematchAndStart() {
    if (!appState.online || !appState.onlineConnected) return;
    // Swap colors for rematch
    const newColor = appState.onlineColor === E.WHITE ? E.BLACK : E.WHITE;
    const newWhiteId = newColor === E.WHITE ? appState.online.myId : appState.onlineOpponentId;
    appState.onlineColor = newColor;
    appState.online.sendRematchAccept(newWhiteId);
    startNewGame({ timeControlSec: appState.timeControlSec });
    showToast(`Rematch started! You are ${newColor === E.WHITE ? 'White' : 'Black'}`);
  }

  function enterOnlineMode() {
    appState.mode = 'online';
    updateModeControlsUI();
    initOnlineClient();
    if (appState.online) {
      appState.online.connect(false);
    }
    els.onlineModal.classList.add('open');
    renderAll();
  }

  // ---------- Event Listeners ----------
  function bindEvents() {
    els.soundToggleBtn.addEventListener('click', () => {
      appState.soundOn = !appState.soundOn;
      els.soundIcon.textContent = appState.soundOn ? '🔊' : '🔇';
      try {
        localStorage.setItem(STORAGE_SOUND, appState.soundOn ? '1' : '0');
      } catch {}
    });

    els.modeAiBtn.addEventListener('click', () => {
      if (appState.online && appState.onlineConnected) appState.online.leaveMatch();
      appState.onlineConnected = false;
      appState.mode = 'ai';
      updateModeControlsUI();
      startNewGame();
    });

    els.modePvpBtn.addEventListener('click', () => {
      if (appState.online && appState.onlineConnected) appState.online.leaveMatch();
      appState.onlineConnected = false;
      appState.mode = 'pvp';
      updateModeControlsUI();
      startNewGame();
    });

    els.modeOnlineBtn.addEventListener('click', enterOnlineMode);

    els.openOnlineModalBtn.addEventListener('click', () => {
      initOnlineClient();
      if (appState.online && appState.online.status === 'idle') appState.online.connect(false);
      els.onlineModal.classList.add('open');
    });

    els.closeOnlineModalBtn.addEventListener('click', () => {
      els.onlineModal.classList.remove('open');
    });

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
        showToast('Finish or resign current match first.');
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
      const targetId = els.friendIdInput.value.trim();
      const tc = Number(els.onlineClockSelect.value);
      appState.online.sendRequest(targetId, tc);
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

    els.resignBtn.addEventListener('click', () => {
      if (appState.mode !== 'online' || !appState.onlineConnected || isGameEffectivelyOver()) return;
      stopClock();
      appState.online?.sendResign();
      appState.resignedWinner = appState.onlineColor === E.WHITE ? E.BLACK : E.WHITE;
      renderAll();
      showGameOverModal('resign', appState.resignedWinner);
    });

    els.difficultySelect.addEventListener('change', () => {
      appState.difficulty = els.difficultySelect.value;
      renderPlayerBars();
    });

    els.sideSelect.addEventListener('change', () => {
      appState.playerSide = els.sideSelect.value;
      startNewGame();
    });

    els.clockSelect.addEventListener('change', () => {
      appState.timeControlSec = Number(els.clockSelect.value);
      startNewGame();
    });

    els.themeSelect.addEventListener('change', () => {
      applyTheme(els.themeSelect.value);
    });

    els.newGameBtn.addEventListener('click', () => {
      if (appState.mode === 'online') {
        if (appState.onlineConnected) {
          appState.online?.leaveMatch();
          appState.onlineConnected = false;
        }
        els.onlineModal.classList.add('open');
        updateModeControlsUI();
        renderAll();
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

    els.playAgainBtn.addEventListener('click', () => {
      if (appState.mode === 'online' && appState.onlineConnected) {
        if (appState.rematchRequestedByPeer) {
          acceptRematchAndStart();
        } else {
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

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        appState.selected = null;
        appState.legalForSelected = [];
        els.gameOverModal.classList.remove('open');
        els.onlineModal.classList.remove('open');
        renderBoard();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    });
  }

  // ---------- Init ----------
  function init() {
    els.soundIcon.textContent = appState.soundOn ? '🔊' : '🔇';
    applyTheme(appState.theme);
    updateModeControlsUI();
    appState.turnStartedAt = Date.now();
    bindEvents();
    renderAll();
  }

  init();
})();
