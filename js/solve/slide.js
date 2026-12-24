
export const SIZE = 6, EXIT_ROW = 2;

const KINDS = [[2, true], [2, true], [3, true], [2, false], [3, false]];
export function parseLevel(text) {
  const parts = text.split('.');
  if (parts.length !== 5 || parts[0].length !== 1) throw new Error('Not a level: ' + text);
  const blocks = [];
  parts.forEach((list, k) => {
    for (const ch of list) {
      const at = parseInt(ch, 36);
      blocks.push({ r: Math.floor(at / 6), c: at % 6, len: KINDS[k][0], h: KINDS[k][1] });
    }
  });
  return blocks;
}
export function writeLevel(blocks, pos = startOf(blocks)) {
  const parts = ['', '', '', '', ''];
  blocks.forEach((b, i) => {
    const r = b.h ? b.r : pos[i], c = b.h ? pos[i] : b.c;
    parts[i === 0 ? 0 : (b.h ? 1 : 3) + (b.len === 3 ? 1 : 0)] += (r * 6 + c).toString(36);
  });
  return parts.join('.');
}

export const startOf = blocks => blocks.map(b => (b.h ? b.c : b.r));
export const solved = pos => pos[0] === SIZE - 2;

export function grid(blocks, pos) {
  const g = new Int8Array(36).fill(-1);
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (pos[i] < 0 || pos[i] + b.len > SIZE) return null;
    for (let k = 0; k < b.len; k++) {
      const at = b.h ? b.r * 6 + pos[i] + k : (pos[i] + k) * 6 + b.c;
      if (g[at] !== -1) return null;
      g[at] = i;
    }
  }
  return g;
}

export function reach(blocks, pos, i, g = grid(blocks, pos)) {
  const b = blocks[i];
  const at = p => (b.h ? b.r * 6 + p : p * 6 + b.c);
  let lo = pos[i], hi = pos[i];
  while (lo > 0 && g[at(lo - 1)] === -1) lo--;
  while (hi + b.len < SIZE && g[at(hi + b.len)] === -1) hi++;
  return [lo, hi];
}

export function moves(blocks, pos, g = grid(blocks, pos)) {
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    const [lo, hi] = reach(blocks, pos, i, g);
    for (let p = lo; p <= hi; p++) if (p !== pos[i]) out.push([i, p]);
  }
  return out;
}

export const keyOf = pos => { let k = 0; for (let i = 0; i < pos.length; i++) k = k * 5 + pos[i]; return k; };
const unkey = (k, n) => { const pos = new Array(n); for (let i = n - 1; i >= 0; i--) { pos[i] = k % 5; k = Math.floor(k / 5); } return pos; };

export function chart(blocks, pos, limit = 400000) {
  const n = blocks.length, pow = new Array(n), g = new Int8Array(36), p = new Array(n);
  for (let i = n - 1, m = 1; i >= 0; i--, m *= 5) pow[i] = m;
  const goalStep = pow[0] * (SIZE - 2);
  const each = (key, visit) => {
    for (let i = n - 1, k = key; i >= 0; i--) { p[i] = k % 5; k = (k - p[i]) / 5; }
    g.fill(-1);
    for (let i = 0; i < n; i++) { const b = blocks[i]; for (let k = 0; k < b.len; k++) g[b.h ? b.r * 6 + p[i] + k : (p[i] + k) * 6 + b.c] = i; }
    for (let i = 0; i < n; i++) {
      const b = blocks[i], base = b.h ? b.r * 6 : b.c, step = b.h ? 1 : 6;
      for (let q = p[i] - 1; q >= 0 && g[base + q * step] === -1; q--) visit(key + (q - p[i]) * pow[i]);
      for (let q = p[i] + 1; q + b.len <= SIZE && g[base + (q + b.len - 1) * step] === -1; q++) visit(key + (q - p[i]) * pow[i]);
    }
  };
  const start = keyOf(pos), seen = new Set([start]), all = [start], goals = [];
  let full = false;
  const add = k => { if (!seen.has(k)) { if (seen.size >= limit) full = true; else { seen.add(k); all.push(k); } } };
  for (let at = 0; at < all.length; at++) {
    const key = all[at];
    if (Math.floor(key / pow[0]) === SIZE - 2) goals.push(key);
    each(key, add);
    if (full) return null;
  }
  const dist = new Map();
  let front = goals, d = 0, far = 0, farKey = goals.length ? goals[0] : -1, next;
  for (const k of goals) dist.set(k, 0);
  const reachNew = k => { if (!dist.has(k)) { dist.set(k, d); next.push(k); far = d; farKey = k; } };
  while (front.length) {
    next = [];
    d++;
    for (const key of front) each(key, reachNew);
    front = next;
  }
  return { dist, size: seen.size, far, farKey, farPos: farKey < 0 ? null : unkey(farKey, n) };
}

export function bestMoves(blocks, pos, ch) {
  const d = ch.dist.get(keyOf(pos));
  if (!d) return [];
  return moves(blocks, pos).filter(([i, to]) => { const q = pos.slice(); q[i] = to; return ch.dist.get(keyOf(q)) === d - 1; });
}

export function solve(blocks, pos, ch = chart(blocks, pos)) {
  const out = [];
  if (!ch || !ch.dist.has(keyOf(pos))) return null;
  pos = pos.slice();
  while (!solved(pos)) { const m = bestMoves(blocks, pos, ch)[0]; out.push(m); pos[m[0]] = m[1]; }
  return out;
}
