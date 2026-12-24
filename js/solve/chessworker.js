
import { Position } from '../games/chessrules.js';
import { choose, hint } from './chess.js';

self.onmessage = e => {
  const { id, moves, level, what } = e.data;
  const pos = new Position();
  for (const m of moves) pos.make(m);
  if (what === 'hint') self.postMessage({ id, hint: hint(pos) });
  else self.postMessage({ id, move: choose(pos, level) });
};
