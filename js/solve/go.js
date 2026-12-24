
import { Board, BLACK, WHITE, EDGE, PASS, KOMI } from '../games/gorules.js';

export const LEVELS = {
  easy: { playouts: 120, ms: 600, loose: 0.35 },
  medium: { playouts: 1200, ms: 1500, loose: 0 },
  hard: { playouts: 30000, ms: 3200, loose: 0 },
};

const EXPAND = 3;
const PRIOR = 10;
const RAVE = 1500;
const EXPLORE = 0.2;

export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function playout(b, c, last, komi, rand, first, own) {
  const col = b.color, d = b.d, head = b.head, limit = b.n * b.n * 3;
  let passes = 0, moves = 0;
  while (passes < 2 && moves < limit) {
    let p = 0;
    if (last) {
      let cand = 0, seenN = 0;
      const g = head[last];
      if (col[last] === 3 - c && b.atari(g)) { cand = b.lib(g); seenN = 1; }
      for (let k = 0; k < 4; k++) {
        const q = last + d[k];
        if (col[q] === c && b.atari(head[q])) {
          const l = b.lib(head[q]);
          let room = 0;
          for (let j = 0; j < 4; j++) { const s = l + d[j]; if (col[s] === 0 || (col[s] === c && head[s] !== head[q] && !b.atari(head[s]))) room++; }
          if (room >= 2 && rand() * ++seenN < 1) cand = l;
        }
      }
      if (cand && rand() < 0.9 && b.play(cand, c) >= 0) p = cand;
    }
    if (!p) {
      const ne = b.ne, em = b.empties;
      let i = Math.floor(rand() * ne);
      for (let t = 0; t < ne; t++, i = i + 1 === ne ? 0 : i + 1) {
        const q = em[i];
        if (b.eye(q, c)) continue;
        if (b.play(q, c) >= 0) { p = q; break; }
      }
    }
    if (p) { passes = 0; if (first && !first[p]) first[p] = c; }
    else { passes++; b.ko = 0; }
    last = p; c = 3 - c; moves++;
  }
  let diff = 0;
  const N = b.N, n = b.n;
  for (let r = 1; r <= n; r++) {
    for (let p = r * N + 1, e = p + n; p < e; p++) {
      let w = col[p];
      if (!w) {
        let t = 0;
        for (let k = 0; k < 4; k++) { const cq = col[p + d[k]]; if (cq !== EDGE) t |= cq; }
        w = t === BLACK || t === WHITE ? t : 0;
      }
      if (w === BLACK) { diff++; if (own) own[p]++; }
      else if (w === WHITE) diff--;
    }
  }
  return diff > komi ? 1 : 0;
}

function guess(b, p, c, last, early) {
  const col = b.color, d = b.d, head = b.head, N = b.N, n = b.n;
  const r = Math.floor(p / N), k = p % N;
  const line = Math.min(r, k, n + 1 - r, n + 1 - k);
  let v = 0.5, empty = 0, takes = 0, saves = 0, friends = 0, safe = false;
  for (let j = 0; j < 4; j++) {
    const q = p + d[j], cq = col[q];
    if (cq === 0) empty++;
    else if (cq === 3 - c) { if (b.atari(head[q])) takes += b.size[head[q]]; }
    else if (cq === c) { friends++; if (b.atari(head[q])) saves += b.size[head[q]]; else if (b.cnt[head[q]] > 2) safe = true; }
  }
  if (early) v += line === 1 ? -0.22 : line === 2 ? -0.08 : line <= 4 ? 0.06 : 0;
  else if (line === 1 && !friends && !takes && empty === 3) v -= 0.12;
  if (takes) v += 0.18 + Math.min(0.12, takes * 0.03);
  if (saves && (empty >= 2 || takes)) v += 0.15 + Math.min(0.1, saves * 0.03);
  if (!takes && empty <= 1 && !safe) v -= 0.25;
  if (last) {
    const dr = Math.abs(r - Math.floor(last / N)), dk = Math.abs(k - (last % N));
    if (dr <= 2 && dk <= 2) v += 0.07;
  }
  return v < 0.05 ? 0.05 : v > 0.95 ? 0.95 : v;
}

export class Search {
  constructor(board, turn, { komi = KOMI.area, seed = 1, last = 0, barred = [] } = {}) {
    this.root = board;
    this.turn = turn;
    this.komi = komi;
    this.rand = rng(seed);
    this.last = last;
    this.barred = new Set(barred);
    this.work = new Board(board.n);
    const A = board.N * board.N;
    this.first = new Uint8Array(A);
    this.own = new Float64Array(A);
    this.done = 0;
    this.stones = board.n * board.n - board.ne;
    this.top = { p: 0, c: 3 - turn, v: 0, w: 0, rv: 0, rw: 0, kids: null };
    this.grow(this.top, board, turn, last, true);
  }

  grow(node, b, c, last, isRoot) {
    const kids = [], early = this.stones < b.n * b.n / 4;
    for (let i = 0; i < b.ne; i++) {
      const p = b.empties[i];
      if (p === b.ko || b.eye(p, c) || !b.legal(p, c)) continue;
      if (isRoot && this.barred.has(p)) continue;
      const g = guess(b, p, c, last, early);
      kids.push({ p, c, v: PRIOR, w: PRIOR * g, rv: PRIOR, rw: PRIOR * g, kids: null });
    }
    node.kids = kids;
  }

  pick(node) {
    const kids = node.kids, lg = Math.log(node.v + 1);
    let best = null, top = -1;
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      const beta = k.rv / (k.rv + k.v + (k.v * k.rv) / RAVE);
      const val = (1 - beta) * (k.w / k.v) + beta * (k.rw / k.rv) + EXPLORE * Math.sqrt(lg / k.v);
      if (val > top) { top = val; best = k; }
    }
    return best;
  }

  run(count) {
    const b = this.work, first = this.first, path = [];
    for (let it = 0; it < count; it++) {
      this.root.copy(b);
      first.fill(0);
      path.length = 0;
      let node = this.top, c = this.turn, last = this.last, passes = 0;
      path.push(node);
      while (node.kids) {
        const k = this.pick(node);
        if (!k) { b.ko = 0; passes++; last = 0; c = 3 - c; break; }
        b.play(k.p, c);
        last = k.p; c = 3 - c;
        node = k;
        path.push(node);
        if (!node.kids && node.v >= PRIOR + EXPAND) { this.grow(node, b, c, last, false); }
      }
      const black = playout(b, c, last, this.komi, this.rand, first, this.own);
      for (let i = path.length - 1; i >= 0; i--) {
        const nd = path[i];
        if (nd.kids) {
          const kids = nd.kids;
          for (let j = 0; j < kids.length; j++) {
            const k = kids[j];
            if (first[k.p] === k.c) { k.rv++; k.rw += k.c === BLACK ? black : 1 - black; }
          }
        }
        nd.v++; nd.w += nd.c === BLACK ? black : 1 - black;
        if (nd.p) first[nd.p] = nd.c;
      }
      this.done++;
    }
    return this;
  }

  best() {
    const ranked = (this.top.kids || []).slice().sort((a, b) => b.v - a.v);
    if (!ranked.length) return { p: 0, rate: this.rate(), ranked };
    return { p: ranked[0].p, rate: ranked[0].w / ranked[0].v, ranked };
  }

  rate() {
    const t = this.top;
    return t.v ? 1 - t.w / t.v : 0.5;
  }

  owned() {
    const out = new Float64Array(this.own.length), k = this.done || 1;
    for (let i = 0; i < out.length; i++) out[i] = this.own[i] / k;
    return out;
  }
}

export function estimate(board, turn, { playouts = 300, seed = 1, komi = KOMI.area } = {}) {
  const rand = rng(seed), work = new Board(board.n), own = new Float64Array(board.N * board.N);
  for (let i = 0; i < playouts; i++) {
    board.copy(work);
    playout(work, i % 2 ? turn : 3 - turn, 0, komi, rand, null, own);
  }
  const n = board.n, out = new Array(n * n);
  for (let i = 0; i < n * n; i++) out[i] = own[board.at(i)] / playouts;
  return out;
}

export function deadStones(board, turn, opts = {}) {
  const own = estimate(board, turn, opts), n = board.n, dead = new Set(), done = new Set();
  for (let i = 0; i < n * n; i++) {
    const p = board.at(i), c = board.color[p];
    if (!c || done.has(i)) continue;
    const chain = board.chain(p).map(q => board.pt(q));
    let kept = 0;
    for (const j of chain) { done.add(j); kept += c === BLACK ? own[j] : 1 - own[j]; }
    if (kept / chain.length < 0.4) for (const j of chain) dead.add(j);
  }
  return dead;
}

export function settled(owned, board, sure = 0.85) {
  const n = board.n;
  for (let i = 0; i < n * n; i++) {
    const v = owned[board.at(i)];
    if (v < sure && v > 1 - sure) return false;
  }
  return true;
}

export async function think(G, level = 'medium', { rule = 'area', seed = (Math.random() * 2 ** 31) | 0, stop = {}, wait = defaultWait, clock = defaultClock } = {}) {
  const L = LEVELS[level] || LEVELS.medium;
  const s = makeSearch(G, rule, seed);
  const t0 = clock();
  const ms = L.ms * (G.n > 9 ? 1.4 : 1);
  while (s.done < L.playouts && clock() - t0 < ms) {
    const t = clock();
    do { s.run(8); } while (s.done < L.playouts && clock() - t < 12);
    await wait();
    if (stop.now) return null;
  }
  return decide(G, s, L, rule);
}

export function thinkNow(G, level = 'medium', { rule = 'area', seed = 1, playouts } = {}) {
  const L = LEVELS[level] || LEVELS.medium;
  const s = makeSearch(G, rule, seed);
  s.run(playouts || L.playouts);
  return decide(G, s, L, rule);
}

function makeSearch(G, rule, seed) {
  const b = G.board, barred = [];
  if (G.seen.size > 1) {
    const t = new Board(G.n);
    for (let i = 0; i < b.ne; i++) {
      const p = b.empties[i];
      if (!b.legal(p, G.turn)) continue;
      b.copy(t);
      if (t.play(p, G.turn) > 0 && G.seen.has(t.key())) barred.push(p);
    }
  }
  return new Search(b, G.turn, { komi: KOMI[rule] ?? KOMI.area, seed, last: G.last >= 0 ? b.at(G.last) : 0, barred });
}

function decide(G, s, L, rule) {
  const b = G.board, res = s.best(), out = { playouts: s.done, rate: res.rate };
  if (!res.p) return { ...out, move: PASS };
  const owned = s.owned();
  if (s.done >= 60 && G.count > G.n && settled(owned, b)) return { ...out, move: PASS };
  if (G.passes === 1 && s.done >= 60 && s.rate() > 0.9 && settled(owned, b, 0.7)) return { ...out, move: PASS };
  let pick = res.ranked[0];
  if (L.loose && res.ranked.length > 2 && s.rand() < L.loose) {
    const second = res.ranked[1 + Math.floor(s.rand() * 2)];
    if (second.v > PRIOR + 1) pick = second;
  }
  return { ...out, move: b.pt(pick.p), rate: pick.w / pick.v };
}

const defaultWait = () => new Promise(r => setTimeout(r, 0));
const defaultClock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function reason(G, move) {
  if (move === PASS) return 'pass';
  const b = G.board, c = G.turn, p = b.at(move);
  let takes = 0, saves = 0;
  const seen = new Set();
  for (let k = 0; k < 4; k++) {
    const q = p + b.d[k], cq = b.color[q];
    if (cq !== BLACK && cq !== WHITE) continue;
    const g = b.head[q];
    if (seen.has(g)) continue;
    seen.add(g);
    if (b.atari(g)) { if (cq === c) saves += b.size[g]; else takes += b.size[g]; }
  }
  if (takes) return { takes };
  const t = b.copy();
  if (t.play(p, c) < 0) return {};
  if (saves && t.liberties(p).length > 1) return { saves };
  let threat = 0;
  seen.clear();
  for (let k = 0; k < 4; k++) {
    const q = p + t.d[k];
    if (t.color[q] === 3 - c && !seen.has(t.head[q]) && t.atari(t.head[q])) { seen.add(t.head[q]); threat += t.size[t.head[q]]; }
  }
  if (threat && t.liberties(p).length > 1) return { threat };
  return {};
}
