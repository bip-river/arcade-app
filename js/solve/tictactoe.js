
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const other = p => (p === 'X' ? 'O' : 'X');
export const empty = () => new Array(9).fill(null);
export const moves = b => b.flatMap((c, i) => (c ? [] : [i]));

export function winner(b) {
  for (const line of LINES) {
    const [a, c, d] = line;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { player: b[a], line };
  }
  return null;
}
export const full = b => b.every(Boolean);
export const over = b => !!winner(b) || full(b);

export function winsFor(b, p) {
  const out = new Set();
  for (const line of LINES) {
    const mine = line.filter(i => b[i] === p), free = line.filter(i => !b[i]);
    if (mine.length === 2 && free.length === 1) out.add(free[0]);
  }
  return [...out];
}

const neg = v => (v === 0 ? 0 : -v);
const seen = new Map();
export function value(b, p) {
  const key = b.map(c => c || '-').join('') + p;
  if (seen.has(key)) return seen.get(key);
  let v;
  if (winner(b)) v = -1;
  else if (full(b)) v = 0;
  else {
    v = -1;
    for (const i of moves(b)) {
      b[i] = p;
      v = Math.max(v, neg(value(b, other(p))));
      b[i] = null;
      if (v === 1) break;
    }
  }
  seen.set(key, v);
  return v;
}

export function rate(b, p) {
  return moves(b).map(i => {
    b[i] = p;
    const v = neg(value(b, other(p)));
    b[i] = null;
    return { move: i, value: v };
  });
}

export function best(b, p) {
  const rated = rate(b, p);
  const top = Math.max(...rated.map(r => r.value));
  const keep = rated.filter(r => r.value === top);
  if (top !== 0) return keep.map(r => r.move);
  const traps = keep.map(r => {
    b[r.move] = p;
    const replies = rate(b, other(p));
    b[r.move] = null;
    return { move: r.move, traps: replies.filter(x => x.value < 0).length };
  });
  const most = Math.max(...traps.map(t => t.traps));
  return traps.filter(t => t.traps === most).map(t => t.move);
}

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

export const LEVELS = {
  easy: { sees: 0.45, plans: 0 },
  medium: { sees: 1, plans: 0.5 },
  hard: { sees: 1, plans: 1 },
};

export function choose(b, p, level = 'hard', rnd = Math.random) {
  const L = LEVELS[level] || LEVELS.hard;
  const free = moves(b);
  if (!free.length) return null;
  const win = winsFor(b, p);
  if (win.length && rnd() < L.sees) return pick(win, rnd);
  const block = winsFor(b, other(p));
  if (block.length && rnd() < L.sees) return pick(block, rnd);
  if (rnd() < L.plans) return pick(best(b, p), rnd);
  return pick(free, rnd);
}

export function hint(b, p) {
  if (over(b)) return null;
  const win = winsFor(b, p);
  if (win.length) return { move: win[0], why: 'This finishes your line.' };
  const good = best(b, p);
  const block = winsFor(b, other(p));
  if (block.length) {
    const move = good.find(i => block.includes(i)) ?? block[0];
    return { move, why: block.length > 1 ? 'Block here. There are two lines to stop, so this can only slow the loss.' : 'Block here, or the other side finishes a line.' };
  }
  const move = good.includes(4) ? 4 : good[0];
  b[move] = p;
  const two = winsFor(b, p).length;
  const forced = value(b, other(p)) === -1;
  b[move] = null;
  if (two >= 2) return { move, why: 'This makes two lines at once. Only one can be blocked.' };
  if (forced) return { move, why: 'This forces a win in a few moves.' };
  if (moves(b).length === 9) return { move, why: 'A corner or the center gives you the most lines.' };
  if (move === 4) return { move, why: 'The center is on four lines.' };
  if (two === 1) return { move, why: 'This makes two in a row, so the other side has to block.' };
  return { move, why: 'This is the safest square. The others let the other side make two lines at once.' };
}
