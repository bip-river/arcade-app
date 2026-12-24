
import { sq } from './checkersfig.js';

const GLYPH = { '.': 0, r: 1, R: 2, w: -1, W: -2 };

export function puzzleState(P) {
  const b = P.rows.join('').split('').map(ch => GLYPH[ch]);
  return { b, turn: 1, forced: true, quiet: 0, ply: 0, seen: {}, over: null };
}

export const stepMoves = (P, i) => P.line[i].split('|').map(t => {
  const [from, ...path] = t.trim().split(/\s+/).map(sq);
  return { from, path };
});
const same = (a, b) => a.from === b.from && a.path.join() === b.path.join();

export function puzzleStep(P, i, m) {
  if (!m) return stepMoves(P, i)[0];
  if (!stepMoves(P, i).some(x => same(x, m))) return 'wrong';
  if (i + 1 >= P.line.length) return 'done';
  return (i + 1) % 2 ? 'reply' : 'next';
}

export function puzzleTitle(guide, n) {
  const P = guide.lessons[n], L = guide.levels[P.level];
  return `${L.name} puzzle ${P.n + 1} of ${L.puzzles.length}: ${P.title}`;
}
