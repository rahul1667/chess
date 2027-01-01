// RoyalChess — Complete Legal Chess Engine + Alpha-Beta AI
// Works cleanly in both browser (window.ChessEngine) and Node.js (module.exports)

(function (global) {
  'use strict';

  const WHITE = 'w';
  const BLACK = 'b';
  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const MATERIAL_POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  // Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [5,  5,  10, 27, 27, 10, 5,  5],
      [0,  0,  0,  24, 24, 0,  0,  0],
      [5, -5, -10, 0,  0, -10,-5,  5],
      [5,  10, 10,-20,-20, 10, 10, 5],
      [0,  0,  0,  0,  0,  0,  0,  0],
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50],
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5, 10, 10,  5,  0,-10],
      [-10,  5,  5, 10, 10,  5,  5,-10],
      [-10,  0, 10, 10, 10, 10,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20],
    ],
    r: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [5, 10, 10, 10, 10, 10, 10,  5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [0,  0,  0,  5,  5,  0,  0,  0],
    ],
    q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [ -5,  0,  5,  5,  5,  5,  0, -5],
      [  0,  0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20],
    ],
    k: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [ 20, 20,  0,  0,  0,  0, 20, 20],
      [ 20, 30, 10,  0,  0, 10, 30, 20],
    ],
    kEnd: [
      [-50,-40,-30,-20,-20,-30,-40,-50],
      [-30,-20,-10,  0,  0,-10,-20,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-30,  0,  0,  0,  0,-30,-30],
      [-50,-30,-30,-30,-30,-30,-30,-50],
    ],
  };

  function opp(color) {
    return color === WHITE ? BLACK : WHITE;
  }

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function coordToAlg(r, c) {
    return `${FILES[c]}${8 - r}`;
  }

  function createInitialState() {
    const emptyRow = () => Array(8).fill(null);
    const board = [
      ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'].map((t) => ({ type: t, color: BLACK })),
      Array.from({ length: 8 }, () => ({ type: 'p', color: BLACK })),
      emptyRow(),
      emptyRow(),
      emptyRow(),
      emptyRow(),
      Array.from({ length: 8 }, () => ({ type: 'p', color: WHITE })),
      ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'].map((t) => ({ type: t, color: WHITE })),
    ];

    const state = {
      board,
      turn: WHITE,
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null, // { r, c } target square
      halfmoveClock: 0,
      fullmoveNumber: 1,
      history: [], // stack of undo snapshots + move info
      positionCounts: {},
    };
    const key = getPositionKey(state);
    state.positionCounts[key] = 1;
    return state;
  }

  function cloneState(state) {
    return {
      board: state.board.map((row) => row.map((p) => (p ? { type: p.type, color: p.color } : null))),
      turn: state.turn,
      castling: { ...state.castling },
      enPassant: state.enPassant ? { ...state.enPassant } : null,
      halfmoveClock: state.halfmoveClock,
      fullmoveNumber: state.fullmoveNumber,
      history: [],
      positionCounts: { ...state.positionCounts },
    };
  }

  function getPositionKey(state) {
    let s = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) {
          empty++;
        } else {
          if (empty) {
            s += empty;
            empty = 0;
          }
          s += p.color === WHITE ? p.type.toUpperCase() : p.type;
        }
      }
      if (empty) s += empty;
      if (r < 7) s += '/';
    }
    const cRights = [
      state.castling.wK ? 'K' : '',
      state.castling.wQ ? 'Q' : '',
      state.castling.bK ? 'k' : '',
      state.castling.bQ ? 'q' : '',
    ].join('') || '-';
    const ep = state.enPassant ? coordToAlg(state.enPassant.r, state.enPassant.c) : '-';
    return `${s} ${state.turn} ${cRights} ${ep}`;
  }

  function findKing(board, color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === color && p.type === 'k') return { r, c };
      }
    }
    return null;
  }

  function isSquareAttacked(board, r, c, byColor) {
    // Pawn attacks
    const pawnDir = byColor === WHITE ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = r + pawnDir;
      const pc = c + dc;
      if (inBounds(pr, pc)) {
        const p = board[pr][pc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }

    // Knight attacks
    const knightDeltas = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of knightDeltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'n') return true;
      }
    }

    // King attacks
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const kr = r + dr;
        const kc = c + dc;
        if (inBounds(kr, kc)) {
          const p = board[kr][kc];
          if (p && p.color === byColor && p.type === 'k') return true;
        }
      }
    }

    // Straight sliders (rook/queen)
    const orth = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of orth) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // Diagonal sliders (bishop/queen)
    const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diag) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return false;
  }

  function isInCheck(state, color = state.turn) {
    const k = findKing(state.board, color);
    if (!k) return false;
    return isSquareAttacked(state.board, k.r, k.c, opp(color));
  }

  function generatePseudoMovesForSquare(state, r, c) {
    const p = state.board[r][c];
    if (!p || p.color !== state.turn) return [];
    const moves = [];
    const enemy = opp(p.color);

    const addMove = (toR, toC, extra = {}) => {
      moves.push({
        from: { r, c },
        to: { r: toR, c: toC },
        piece: p.type,
        color: p.color,
        captured: state.board[toR][toC] ? state.board[toR][toC].type : null,
        ...extra,
      });
    };

    if (p.type === 'p') {
      const dir = p.color === WHITE ? -1 : 1;
      const startRow = p.color === WHITE ? 6 : 1;
      const promoRow = p.color === WHITE ? 0 : 7;

      const oneR = r + dir;
      if (inBounds(oneR, c) && !state.board[oneR][c]) {
        if (oneR === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n']) addMove(oneR, c, { promotion: promo });
        } else {
          addMove(oneR, c);
          const twoR = r + 2 * dir;
          if (r === startRow && !state.board[twoR][c]) {
            addMove(twoR, c, { doublePush: true });
          }
        }
      }

      for (const dc of [-1, 1]) {
        const capC = c + dc;
        if (!inBounds(oneR, capC)) continue;
        const target = state.board[oneR][capC];
        if (target && target.color === enemy) {
          if (oneR === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n']) addMove(oneR, capC, { promotion: promo });
          } else {
            addMove(oneR, capC);
          }
        } else if (state.enPassant && state.enPassant.r === oneR && state.enPassant.c === capC) {
          addMove(oneR, capC, { captured: 'p', isEnPassant: true });
        }
      }
    } else if (p.type === 'n') {
      const deltas = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [dr, dc] of deltas) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = state.board[nr][nc];
        if (!target || target.color === enemy) addMove(nr, nc);
      }
    } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
      const dirs = [];
      if (p.type === 'b' || p.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (p.type === 'r' || p.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = state.board[nr][nc];
          if (!target) {
            addMove(nr, nc);
          } else {
            if (target.color === enemy) addMove(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (p.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = state.board[nr][nc];
          if (!target || target.color === enemy) addMove(nr, nc);
        }
      }

      // Castling
      const backRow = p.color === WHITE ? 7 : 0;
      if (r === backRow && c === 4 && !isSquareAttacked(state.board, backRow, 4, enemy)) {
        const canK = p.color === WHITE ? state.castling.wK : state.castling.bK;
        const canQ = p.color === WHITE ? state.castling.wQ : state.castling.bQ;

        if (
          canK &&
          !state.board[backRow][5] &&
          !state.board[backRow][6] &&
          state.board[backRow][7]?.type === 'r' &&
          state.board[backRow][7]?.color === p.color &&
          !isSquareAttacked(state.board, backRow, 5, enemy) &&
          !isSquareAttacked(state.board, backRow, 6, enemy)
        ) {
          addMove(backRow, 6, { isCastle: 'K' });
        }

        if (
          canQ &&
          !state.board[backRow][3] &&
          !state.board[backRow][2] &&
          !state.board[backRow][1] &&
          state.board[backRow][0]?.type === 'r' &&
          state.board[backRow][0]?.color === p.color &&
          !isSquareAttacked(state.board, backRow, 3, enemy) &&
          !isSquareAttacked(state.board, backRow, 2, enemy)
        ) {
          addMove(backRow, 2, { isCastle: 'Q' });
        }
      }
    }

    return moves;
  }

  function applyMoveRaw(state, move) {
    const snapshot = {
      fromPiece: state.board[move.from.r][move.from.c],
      toPiece: state.board[move.to.r][move.to.c],
      castling: { ...state.castling },
      enPassant: state.enPassant ? { ...state.enPassant } : null,
      halfmoveClock: state.halfmoveClock,
      fullmoveNumber: state.fullmoveNumber,
      turn: state.turn,
      enPassantCaptured: null,
      rookFrom: null,
      rookTo: null,
      positionKey: null,
    };

    const moving = { type: move.promotion || move.piece, color: move.color };
    state.board[move.from.r][move.from.c] = null;
    state.board[move.to.r][move.to.c] = moving;

    if (move.isEnPassant) {
      const capRow = move.from.r;
      snapshot.enPassantCaptured = { r: capRow, c: move.to.c, piece: state.board[capRow][move.to.c] };
      state.board[capRow][move.to.c] = null;
    }

    if (move.isCastle === 'K') {
      const row = move.from.r;
      snapshot.rookFrom = { r: row, c: 7 };
      snapshot.rookTo = { r: row, c: 5 };
      state.board[row][5] = state.board[row][7];
      state.board[row][7] = null;
    } else if (move.isCastle === 'Q') {
      const row = move.from.r;
      snapshot.rookFrom = { r: row, c: 0 };
      snapshot.rookTo = { r: row, c: 3 };
      state.board[row][3] = state.board[row][0];
      state.board[row][0] = null;
    }

    // Update castling rights
    if (move.piece === 'k') {
      if (move.color === WHITE) {
        state.castling.wK = false;
        state.castling.wQ = false;
      } else {
        state.castling.bK = false;
        state.castling.bQ = false;
      }
    }
    if (move.from.r === 7 && move.from.c === 0) state.castling.wQ = false;
    if (move.from.r === 7 && move.from.c === 7) state.castling.wK = false;
    if (move.from.r === 0 && move.from.c === 0) state.castling.bQ = false;
    if (move.from.r === 0 && move.from.c === 7) state.castling.bK = false;
    if (move.to.r === 7 && move.to.c === 0) state.castling.wQ = false;
    if (move.to.r === 7 && move.to.c === 7) state.castling.wK = false;
    if (move.to.r === 0 && move.to.c === 0) state.castling.bQ = false;
    if (move.to.r === 0 && move.to.c === 7) state.castling.bK = false;

    // Update en passant square
    if (move.doublePush) {
      state.enPassant = { r: (move.from.r + move.to.r) / 2, c: move.from.c };
    } else {
      state.enPassant = null;
    }

    if (move.piece === 'p' || move.captured) {
      state.halfmoveClock = 0;
    } else {
      state.halfmoveClock++;
    }

    if (state.turn === BLACK) state.fullmoveNumber++;
    state.turn = opp(state.turn);

    const posKey = getPositionKey(state);
    snapshot.positionKey = posKey;
    state.positionCounts[posKey] = (state.positionCounts[posKey] || 0) + 1;

    return snapshot;
  }

  function undoMoveRaw(state, move, snapshot) {
    if (snapshot.positionKey) {
      state.positionCounts[snapshot.positionKey]--;
      if (state.positionCounts[snapshot.positionKey] <= 0) {
        delete state.positionCounts[snapshot.positionKey];
      }
    }
    state.board[move.from.r][move.from.c] = snapshot.fromPiece;
    state.board[move.to.r][move.to.c] = snapshot.toPiece;
    if (snapshot.enPassantCaptured) {
      const ep = snapshot.enPassantCaptured;
      state.board[ep.r][ep.c] = ep.piece;
    }
    if (snapshot.rookFrom && snapshot.rookTo) {
      state.board[snapshot.rookFrom.r][snapshot.rookFrom.c] = state.board[snapshot.rookTo.r][snapshot.rookTo.c];
      state.board[snapshot.rookTo.r][snapshot.rookTo.c] = null;
    }
    state.castling = snapshot.castling;
    state.enPassant = snapshot.enPassant;
    state.halfmoveClock = snapshot.halfmoveClock;
    state.fullmoveNumber = snapshot.fullmoveNumber;
    state.turn = snapshot.turn;
  }

  function getLegalMoves(state) {
    const legal = [];
    const moverColor = state.turn;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p || p.color !== moverColor) continue;
        const pseudo = generatePseudoMovesForSquare(state, r, c);
        for (const m of pseudo) {
          const snap = applyMoveRaw(state, m);
          const kingSafe = !isInCheck(state, moverColor);
          undoMoveRaw(state, m, snap);
          if (kingSafe) legal.push(m);
        }
      }
    }
    return legal;
  }

  function getLegalMovesFrom(state, r, c) {
    return getLegalMoves(state).filter((m) => m.from.r === r && m.from.c === c);
  }

  function buildSAN(state, move, allLegalBefore) {
    if (move.isCastle === 'K') return 'O-O';
    if (move.isCastle === 'Q') return 'O-O-O';

    let san = '';
    if (move.piece !== 'p') {
      san += move.piece.toUpperCase();
      const siblings = allLegalBefore.filter(
        (m) =>
          m.piece === move.piece &&
          m.to.r === move.to.r &&
          m.to.c === move.to.c &&
          (m.from.r !== move.from.r || m.from.c !== move.from.c)
      );
      if (siblings.length > 0) {
        const sameFile = siblings.some((m) => m.from.c === move.from.c);
        const sameRank = siblings.some((m) => m.from.r === move.from.r);
        if (!sameFile) san += FILES[move.from.c];
        else if (!sameRank) san += String(8 - move.from.r);
        else san += coordToAlg(move.from.r, move.from.c);
      }
    } else if (move.captured) {
      san += FILES[move.from.c];
    }

    if (move.captured) san += 'x';
    san += coordToAlg(move.to.r, move.to.c);
    if (move.promotion) san += `=${move.promotion.toUpperCase()}`;
    return san;
  }

  function isInsufficientMaterial(board) {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'k') pieces.push({ ...p, sqColor: (r + c) % 2 });
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
    if (
      pieces.length === 2 &&
      pieces[0].type === 'b' &&
      pieces[1].type === 'b' &&
      pieces[0].sqColor === pieces[1].sqColor
    ) {
      return true;
    }
    return false;
  }

  function getGameStatus(state) {
    const legal = getLegalMoves(state);
    const inCheck = isInCheck(state, state.turn);

    if (legal.length === 0) {
      if (inCheck) {
        return { over: true, result: 'checkmate', winner: opp(state.turn), inCheck: true, legalCount: 0 };
      }
      return { over: true, result: 'stalemate', winner: null, inCheck: false, legalCount: 0 };
    }

    const posKey = getPositionKey(state);
    if (state.positionCounts[posKey] >= 3) {
      return { over: true, result: 'threefold', winner: null, inCheck, legalCount: legal.length };
    }
    if (state.halfmoveClock >= 100) {
      return { over: true, result: 'fifty-move', winner: null, inCheck, legalCount: legal.length };
    }
    if (isInsufficientMaterial(state.board)) {
      return { over: true, result: 'insufficient', winner: null, inCheck, legalCount: legal.length };
    }

    return { over: false, result: 'ongoing', winner: null, inCheck, legalCount: legal.length };
  }

  function makeMove(state, move) {
    const legalBefore = getLegalMoves(state);
    const chosen = legalBefore.find(
      (m) =>
        m.from.r === move.from.r &&
        m.from.c === move.from.c &&
        m.to.r === move.to.r &&
        m.to.c === move.to.c &&
        (m.promotion || null) === (move.promotion || null)
    );
    if (!chosen) return null;

    let san = buildSAN(state, chosen, legalBefore);
    const snapshot = applyMoveRaw(state, chosen);
    const status = getGameStatus(state);

    if (status.result === 'checkmate') san += '#';
    else if (status.inCheck) san += '+';

    const record = { move: chosen, snapshot, san, status };
    state.history.push(record);
    return record;
  }

  function undoLastMove(state) {
    if (state.history.length === 0) return null;
    const record = state.history.pop();
    undoMoveRaw(state, record.move, record.snapshot);
    return record;
  }

  function getCapturedAndMaterial(state) {
    const capturedByWhite = [];
    const capturedByBlack = [];
    let wMat = 0;
    let bMat = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        if (p.color === WHITE) wMat += MATERIAL_POINTS[p.type];
        else bMat += MATERIAL_POINTS[p.type];
      }
    }

    const order = { q: 1, r: 2, b: 3, n: 4, p: 5 };
    for (const h of state.history) {
      if (h.move.captured) {
        if (h.move.color === WHITE) capturedByWhite.push(h.move.captured);
        else capturedByBlack.push(h.move.captured);
      }
    }
    capturedByWhite.sort((a, b) => order[a] - order[b]);
    capturedByBlack.sort((a, b) => order[a] - order[b]);

    return {
      capturedByWhite,
      capturedByBlack,
      diff: wMat - bMat, // positive = white up
    };
  }

  // ---------- Evaluation & AI ----------
  function evaluateBoard(state) {
    let score = 0;
    let nonPawnMaterial = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p || p.type === 'k' || p.type === 'p') continue;
        nonPawnMaterial += PIECE_VALUES[p.type];
      }
    }
    const isEndgame = nonPawnMaterial <= 2600;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        const tableKey = p.type === 'k' && isEndgame ? 'kEnd' : p.type;
        const pstRow = p.color === WHITE ? r : 7 - r;
        const val = PIECE_VALUES[p.type] + PST[tableKey][pstRow][c];
        score += p.color === WHITE ? val : -val;
      }
    }

    return score; // positive = good for White
  }

  function moveOrderScore(m) {
    let s = 0;
    if (m.captured) s += 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece];
    if (m.promotion) s += PIECE_VALUES[m.promotion];
    if (m.isCastle) s += 60;
    return s;
  }

  function minimax(state, depth, alpha, beta, maximizing) {
    const legal = getLegalMoves(state);
    if (legal.length === 0) {
      if (isInCheck(state, state.turn)) {
        // Prefer faster mate
        return maximizing ? -100000 - depth : 100000 + depth;
      }
      return 0; // Stalemate
    }
    if (depth === 0) return evaluateBoard(state);

    legal.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

    if (maximizing) {
      let best = -Infinity;
      for (const m of legal) {
        const snap = applyMoveRaw(state, m);
        const val = minimax(state, depth - 1, alpha, beta, false);
        undoMoveRaw(state, m, snap);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        const snap = applyMoveRaw(state, m);
        const val = minimax(state, depth - 1, alpha, beta, true);
        undoMoveRaw(state, m, snap);
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  // Quiescence search (captures only) for Level 6 Grandmaster strength without horizon blunders
  function quiescence(state, alpha, beta, maximizing, qDepth = 2) {
    const standPat = evaluateBoard(state);
    if (qDepth === 0) return standPat;

    if (maximizing) {
      if (standPat >= beta) return beta;
      if (alpha < standPat) alpha = standPat;
      const captures = getLegalMoves(state).filter((m) => m.captured || m.promotion);
      captures.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
      for (const m of captures) {
        const snap = applyMoveRaw(state, m);
        const score = quiescence(state, alpha, beta, false, qDepth - 1);
        undoMoveRaw(state, m, snap);
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    } else {
      if (standPat <= alpha) return alpha;
      if (beta > standPat) beta = standPat;
      const captures = getLegalMoves(state).filter((m) => m.captured || m.promotion);
      captures.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
      for (const m of captures) {
        const snap = applyMoveRaw(state, m);
        const score = quiescence(state, alpha, beta, true, qDepth - 1);
        undoMoveRaw(state, m, snap);
        if (score <= alpha) return alpha;
        if (score < beta) beta = score;
      }
      return beta;
    }
  }

  function minimaxAdvanced(state, depth, alpha, beta, maximizing, useQuiescence) {
    const legal = getLegalMoves(state);
    if (legal.length === 0) {
      if (isInCheck(state, state.turn)) {
        return maximizing ? -100000 - depth : 100000 + depth;
      }
      return 0;
    }
    if (depth === 0) {
      return useQuiescence
        ? quiescence(state, alpha, beta, maximizing, 2)
        : evaluateBoard(state);
    }

    legal.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

    if (maximizing) {
      let best = -Infinity;
      for (const m of legal) {
        const snap = applyMoveRaw(state, m);
        const val = minimaxAdvanced(state, depth - 1, alpha, beta, false, useQuiescence);
        undoMoveRaw(state, m, snap);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        const snap = applyMoveRaw(state, m);
        const val = minimaxAdvanced(state, depth - 1, alpha, beta, true, useQuiescence);
        undoMoveRaw(state, m, snap);
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function getBestMove(state, level = 'medium') {
    const sim = cloneState(state);
    const legal = getLegalMoves(sim);
    if (legal.length === 0) return null;

    // Normalize numeric (1..6) or legacy string ('easy'|'medium'|'hard') levels
    let lvl = 3;
    if (typeof level === 'number') {
      lvl = Math.max(1, Math.min(6, Math.round(level)));
    } else if (level === 'easy') lvl = 1;
    else if (level === 'medium') lvl = 4;
    else if (level === 'hard') lvl = 5;

    // Level 1: Novice (relaxed random + light capture bias)
    if (lvl === 1) {
      const captures = legal.filter((m) => m.captured);
      if (captures.length > 0 && Math.random() < 0.45) {
        return captures[Math.floor(Math.random() * captures.length)];
      }
      return legal[Math.floor(Math.random() * legal.length)];
    }

    const maximizing = sim.turn === WHITE;
    legal.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));

    // Level 2: Apprentice (1-ply greedy eval with gentle randomness)
    if (lvl === 2) {
      const scored = legal.map((m) => {
        const snap = applyMoveRaw(sim, m);
        const val = evaluateBoard(sim) + (Math.random() - 0.5) * 180;
        undoMoveRaw(sim, m, snap);
        return { m, val };
      });
      scored.sort((a, b) => (maximizing ? b.val - a.val : a.val - b.val));
      const pool = scored.slice(0, Math.min(3, scored.length));
      return pool[Math.floor(Math.random() * pool.length)].m;
    }

    // Levels 3–6: Escalating alpha-beta search depth, precision & quiescence
    const depth = lvl <= 4 ? 2 : 3;
    const noiseAmp = lvl === 3 ? 85 : lvl === 4 ? 12 : lvl === 5 ? 4 : 0;
    const useQuiescence = lvl === 6;

    let bestScore = maximizing ? -Infinity : Infinity;
    let bestMoves = [];

    for (const m of legal) {
      const snap = applyMoveRaw(sim, m);
      const rawScore = minimaxAdvanced(sim, depth - 1, -Infinity, Infinity, !maximizing, useQuiescence);
      const score = rawScore + (noiseAmp > 0 ? (Math.random() - 0.5) * noiseAmp : 0);
      undoMoveRaw(sim, m, snap);

      if (maximizing) {
        if (score > bestScore + 1) {
          bestScore = score;
          bestMoves = [m];
        } else if (Math.abs(score - bestScore) <= 1) {
          bestMoves.push(m);
        }
      } else {
        if (score < bestScore - 1) {
          bestScore = score;
          bestMoves = [m];
        } else if (Math.abs(score - bestScore) <= 1) {
          bestMoves.push(m);
        }
      }
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)] || legal[0];
  }

  const API = {
    WHITE,
    BLACK,
    FILES,
    createInitialState,
    cloneState,
    coordToAlg,
    isInCheck,
    getLegalMoves,
    getLegalMovesFrom,
    getGameStatus,
    makeMove,
    undoLastMove,
    getCapturedAndMaterial,
    evaluateBoard,
    getBestMove,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  } else {
    global.ChessEngine = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
