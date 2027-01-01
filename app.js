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
    clockInterval: null,
    clockExpiredWinner: null,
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
    topClock: document.getElementById('topClock'),
    bottomClock: document.getElementById('bottomClock'),
    evalFillWhite: document.getElementById('evalFillWhite'),
    evalScore: document.getElementById('evalScore'),
    modeAiBtn: document.getElementById('modeAiBtn'),
    modePvpBtn: document.getElementById('modePvpBtn'),
    aiSettings: document.getElementById('aiSettings'),
    difficultySelect: document.getElementById('difficultySelect'),
    sideSelect: document.getElementById('sideSelect'),
    clockSelect: document.getElementById('clockSelect'),
    themeSelect: document.getElementById('themeSelect'),
    newGameBtn: document.getElementById('newGameBtn'),
    undoBtn: document.getElementById('undoBtn'),
    hintBtn: document.getElementById('hintBtn'),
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
    playAgainBtn: document.getElementById('playAgainBtn'),
    closeGameOverBtn: document.getElementById('closeGameOverBtn'),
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

  function stopClock() {
    if (appState.clockInterval) {
      clearInterval(appState.clockInterval);
      appState.clockInterval = null;
    }
  }

  function startClockIfNeeded() {
    stopClock();
    if (appState.timeControlSec === 0) return;
    if (appState.game.history.length === 0) return;
    if (isGameEffectivelyOver()) return;

    appState.clockInterval = setInterval(() => {
      if (isGameEffectivelyOver()) {
        stopClock();
        return;
      }
      const side = appState.game.turn;
      appState.clocks[side] -= 0.25;
      if (appState.clocks[side] <= 0) {
        appState.clocks[side] = 0;
        stopClock();
        appState.clockExpiredWinner = side === E.WHITE ? E.BLACK : E.WHITE;
        renderAll();
        showGameOverModal('timeout', appState.clockExpiredWinner);
      } else {
        updateClocksUI();
      }
    }, 250);
  }

  function updateClocksUI() {
    const bottomColor = appState.flipped ? E.BLACK : E.WHITE;
    const topColor = bottomColor === E.WHITE ? E.BLACK : E.WHITE;

    els.topClock.textContent = formatClock(appState.clocks[topColor]);
    els.bottomClock.textContent = formatClock(appState.clocks[bottomColor]);
    els.topClock.classList.toggle('low', appState.timeControlSec > 0 && appState.clocks[topColor] <= 20);
    els.bottomClock.classList.toggle('low', appState.timeControlSec > 0 && appState.clocks[bottomColor] <= 20);
  }

  // ---------- Game Flow Helpers ----------
  function isGameEffectivelyOver() {
    if (appState.clockExpiredWinner) return true;
    const status = E.getGameStatus(appState.game);
    return status.over;
  }

  function canHumanMoveColor(color) {
    if (isGameEffectivelyOver()) return false;
    if (appState.aiThinking) return false;
    if (appState.pendingPromotion) return false;
    if (color !== appState.game.turn) return false;
    if (appState.mode === 'ai' && color !== appState.playerSide) return false;
    return true;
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
    appState.clockExpiredWinner = null;
    appState.flipped = appState.mode === 'ai' && appState.playerSide === E.BLACK;
    appState.clocks = { w: appState.timeControlSec, b: appState.timeControlSec };
    els.gameOverModal.classList.remove('open');
    els.promoModal.classList.remove('open');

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

  function executeMove(move) {
    const record = E.makeMove(appState.game, move);
    if (!record) return;

    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;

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

  function handleUndo() {
    if (appState.game.history.length === 0) return;
    clearTimeout(appState.aiTimer);
    appState.aiThinking = false;
    appState.clockExpiredWinner = null;
    appState.gameOverShown = false;
    els.gameOverModal.classList.remove('open');

    if (appState.mode === 'ai') {
      // Undo AI move + player move so it's player's turn again
      E.undoLastMove(appState.game);
      if (appState.game.turn !== appState.playerSide && appState.game.history.length > 0) {
        E.undoLastMove(appState.game);
      }
    } else {
      E.undoLastMove(appState.game);
    }

    appState.selected = null;
    appState.legalForSelected = [];
    appState.hintMove = null;
    renderAll();
    if (appState.timeControlSec > 0 && appState.game.history.length > 0) startClockIfNeeded();
    if (appState.mode === 'ai' && appState.game.turn !== appState.playerSide) scheduleAiMove();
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
      icon = appState.mode === 'ai' && winner !== appState.playerSide ? '😔' : '🏆';
    } else if (reason === 'timeout') {
      title = 'Time Out!';
      sub = `${winnerName} wins on time.`;
      icon = appState.mode === 'ai' && winner !== appState.playerSide ? '⏰' : '🏆';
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

    // Update local stats (only count vs AI wins/losses/draws, or draws/wins in general)
    if (appState.mode === 'ai') {
      if (!winner) appState.stats.draws++;
      else if (winner === appState.playerSide) appState.stats.wins++;
      else appState.stats.losses++;
      saveStats();
    } else {
      if (!winner) appState.stats.draws++;
      else appState.stats.wins++;
      saveStats();
    }
    renderStats();

    els.gameOverIcon.textContent = icon;
    els.gameOverTitle.textContent = title;
    els.gameOverSub.textContent = sub;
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
    if (appState.clockExpiredWinner) {
      const w = appState.clockExpiredWinner === E.WHITE ? 'White' : 'Black';
      els.statusText.textContent = `Time Out — ${w} wins`;
      els.statusDot.className = 'status-dot check';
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
      rows.push(`
        <div class="move-row">
          <span class="move-num">${num}.</span>
          <span class="move-san ${wLatest ? 'latest' : ''}">${wMove.san}</span>
          <span class="move-san ${bLatest ? 'latest' : ''}">${bMove ? bMove.san : ''}</span>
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
      appState.mode = 'ai';
      els.modeAiBtn.classList.add('active');
      els.modePvpBtn.classList.remove('active');
      els.aiSettings.style.display = 'grid';
      startNewGame();
    });

    els.modePvpBtn.addEventListener('click', () => {
      appState.mode = 'pvp';
      els.modePvpBtn.classList.add('active');
      els.modeAiBtn.classList.remove('active');
      els.aiSettings.style.display = 'none';
      startNewGame();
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

    els.newGameBtn.addEventListener('click', startNewGame);
    els.undoBtn.addEventListener('click', handleUndo);
    els.hintBtn.addEventListener('click', handleHint);
    els.flipBtn.addEventListener('click', () => {
      appState.flipped = !appState.flipped;
      renderAll();
    });

    els.playAgainBtn.addEventListener('click', startNewGame);
    els.closeGameOverBtn.addEventListener('click', () => {
      els.gameOverModal.classList.remove('open');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        appState.selected = null;
        appState.legalForSelected = [];
        els.gameOverModal.classList.remove('open');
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
    bindEvents();
    renderAll();
  }

  init();
})();
