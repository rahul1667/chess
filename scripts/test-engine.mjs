import assert from 'node:assert';
import E from '../engine.js';

// 1. Starting position legal moves
const s = E.createInitialState();
assert.strictEqual(E.getLegalMoves(s).length, 20, 'Start should have 20 moves');

// 2. Fool's Mate checkmate & SAN
assert(E.makeMove(s, { from: { r: 6, c: 5 }, to: { r: 5, c: 5 } }));
assert(E.makeMove(s, { from: { r: 1, c: 4 }, to: { r: 3, c: 4 } }));
assert(E.makeMove(s, { from: { r: 6, c: 6 }, to: { r: 4, c: 6 } }));
const mate = E.makeMove(s, { from: { r: 0, c: 3 }, to: { r: 4, c: 7 } });
assert.strictEqual(mate.san, 'Qh4#');
assert.strictEqual(mate.status.result, 'checkmate');
assert.strictEqual(mate.status.winner, 'b');

// 3. Undo restores ongoing game
E.undoLastMove(s);
assert.strictEqual(E.getGameStatus(s).over, false);

// 4. Kingside castling
const c = E.createInitialState();
E.makeMove(c, { from: { r: 6, c: 4 }, to: { r: 4, c: 4 } });
E.makeMove(c, { from: { r: 1, c: 4 }, to: { r: 3, c: 4 } });
E.makeMove(c, { from: { r: 7, c: 6 }, to: { r: 5, c: 5 } });
E.makeMove(c, { from: { r: 0, c: 1 }, to: { r: 2, c: 2 } });
E.makeMove(c, { from: { r: 7, c: 5 }, to: { r: 3, c: 1 } });
E.makeMove(c, { from: { r: 1, c: 0 }, to: { r: 2, c: 0 } });
const castle = E.makeMove(c, { from: { r: 7, c: 4 }, to: { r: 7, c: 6 } });
assert.strictEqual(castle.san, 'O-O');

// 5. En passant
const ep = E.createInitialState();
E.makeMove(ep, { from: { r: 6, c: 4 }, to: { r: 4, c: 4 } });
E.makeMove(ep, { from: { r: 1, c: 0 }, to: { r: 2, c: 0 } });
E.makeMove(ep, { from: { r: 4, c: 4 }, to: { r: 3, c: 4 } });
E.makeMove(ep, { from: { r: 1, c: 3 }, to: { r: 3, c: 3 } });
const epRes = E.makeMove(ep, { from: { r: 3, c: 4 }, to: { r: 2, c: 3 } });
assert(epRes && epRes.move.isEnPassant);

// 6. AI move sanity on Easy, Medium, Hard
for (const lvl of ['easy', 'medium', 'hard']) {
  const aiMove = E.getBestMove(c, lvl);
  assert(aiMove && aiMove.from && aiMove.to, `AI (${lvl}) should return a valid move`);
}

console.log('ALL ROYALCHESS ENGINE TESTS PASSED!');
