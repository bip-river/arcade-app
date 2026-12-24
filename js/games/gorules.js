
export const BLACK = 1, WHITE = 2, EDGE = 3, PASS = -1;
export const other = c => 3 - c;
export const NAME = { [BLACK]: 'Black', [WHITE]: 'White' };

export class Board {
  constructor(n) {
    this.n = n;
    const N = (this.N = n + 2), A = N * N;
    this.color = new Uint8Array(A);
    this.head = new Int16Array(A);
    this.next = new Int16Array(A);
    this.size = new Int16Array(A);
    this.cnt = new Int16Array(A);
    this.sum = new Int32Array(A);
    this.sq = new Int32Array(A);
    this.empties = new Int16Array(n * n);
    this.epos = new Int16Array(A);
    this.ne = 0;
    this.ko = 0;
    this.d = [-N, 1, N, -1];
    this.x = [-N - 1, -N + 1, N + 1, N - 1];
    for (let p = 0; p < A; p++) {
      const r = Math.floor(p / N), c = p % N;
      if (r === 0 || c === 0 || r === N - 1 || c === N - 1) this.color[p] = EDGE;
      else { this.epos[p] = this.ne; this.empties[this.ne++] = p; }
    }
  }

  copy(into = new Board(this.n)) {
    into.color.set(this.color); into.head.set(this.head); into.next.set(this.next);
    into.size.set(this.size); into.cnt.set(this.cnt); into.sum.set(this.sum); into.sq.set(this.sq);
    into.empties.set(this.empties); into.epos.set(this.epos);
    into.ne = this.ne; into.ko = this.ko;
    return into;
  }

  at(i) { return (Math.floor(i / this.n) + 1) * this.N + (i % this.n) + 1; }
  pt(p) { return (Math.floor(p / this.N) - 1) * this.n + (p % this.N) - 1; }

  atari(g) { const c = this.cnt[g]; return c > 0 && c * this.sq[g] === this.sum[g] * this.sum[g]; }
  lib(g) { return this.sum[g] / this.cnt[g]; }

  legal(p, c) {
    const col = this.color, d = this.d;
    if (col[p] !== 0 || p === this.ko) return false;
    for (let k = 0; k < 4; k++) if (col[p + d[k]] === 0) return true;
    const head = this.head, cnt = this.cnt;
    for (let k = 0; k < 4; k++) {
      const q = p + d[k], cq = col[q];
      if (cq === EDGE) continue;
      const g = head[q];
      let a = 0;
      for (let j = 0; j < 4; j++) { const s = p + d[j]; if (col[s] === cq && head[s] === g) a++; }
      if (cq === c ? cnt[g] > a : cnt[g] === a) return true;
    }
    return false;
  }

  play(p, c) {
    if (!this.legal(p, c)) return -1;
    const col = this.color, d = this.d, head = this.head, cnt = this.cnt, sum = this.sum, sq = this.sq, o = 3 - c;
    const e = this.epos[p], lastE = this.empties[--this.ne];
    this.empties[e] = lastE; this.epos[lastE] = e;
    col[p] = c; head[p] = p; this.next[p] = p; this.size[p] = 1; cnt[p] = 0; sum[p] = 0; sq[p] = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + d[k], cq = col[q];
      if (cq === 0) { cnt[p]++; sum[p] += q; sq[p] += q * q; }
      else if (cq !== EDGE) { const g = head[q]; cnt[g]--; sum[g] -= p; sq[g] -= p * p; }
    }
    for (let k = 0; k < 4; k++) {
      const q = p + d[k];
      if (col[q] === c && head[q] !== head[p]) this.join(head[p], head[q]);
    }
    let cap = 0, capAt = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + d[k];
      if (col[q] === o && cnt[head[q]] === 0) { cap += this.lift(head[q]); capAt = q; }
    }
    const g = head[p];
    this.ko = cap === 1 && this.size[g] === 1 && cnt[g] === 1 ? capAt : 0;
    return cap;
  }

  join(a, b) {
    if (this.size[a] < this.size[b]) { const t = a; a = b; b = t; }
    const head = this.head, next = this.next;
    let s = b;
    do { head[s] = a; s = next[s]; } while (s !== b);
    const t = next[a]; next[a] = next[b]; next[b] = t;
    this.size[a] += this.size[b]; this.cnt[a] += this.cnt[b]; this.sum[a] += this.sum[b]; this.sq[a] += this.sq[b];
  }

  lift(g) {
    const col = this.color, d = this.d, head = this.head, next = this.next;
    let s = g, n = 0;
    do {
      const nx = next[s];
      col[s] = 0;
      this.epos[s] = this.ne; this.empties[this.ne++] = s;
      for (let k = 0; k < 4; k++) {
        const q = s + d[k], cq = col[q];
        if (cq === BLACK || cq === WHITE) { const h = head[q]; this.cnt[h]++; this.sum[h] += s; this.sq[h] += s * s; }
      }
      n++; s = nx;
    } while (s !== g);
    return n;
  }

  eye(p, c) {
    const col = this.color, d = this.d, x = this.x;
    let edge = false;
    for (let k = 0; k < 4; k++) {
      const cq = col[p + d[k]];
      if (cq === EDGE) edge = true;
      else if (cq !== c) return false;
    }
    let bad = 0;
    const o = 3 - c;
    for (let k = 0; k < 4; k++) if (col[p + x[k]] === o) bad++;
    return bad < (edge ? 1 : 2);
  }

  chain(p) {
    const out = [];
    if (this.color[p] !== BLACK && this.color[p] !== WHITE) return out;
    let s = p;
    do { out.push(s); s = this.next[s]; } while (s !== p);
    return out;
  }

  liberties(p) {
    const seen = new Set();
    for (const s of this.chain(p)) for (let k = 0; k < 4; k++) if (this.color[s + this.d[k]] === 0) seen.add(s + this.d[k]);
    return [...seen];
  }

  key() {
    let s = '';
    const n = this.n, N = this.N, col = this.color;
    for (let r = 1; r <= n; r++) for (let c = 1; c <= n; c++) s += col[r * N + c];
    return s;
  }
}

export function replay(n, moves = []) {
  const G = { n, board: new Board(n), turn: BLACK, caps: { [BLACK]: 0, [WHITE]: 0 }, passes: 0, last: PASS, taken: [], seen: new Set(), count: 0 };
  G.seen.add(G.board.key());
  for (const m of moves) if (!step(G, m).ok) break;
  return G;
}

export function step(G, m) {
  const b = G.board, c = G.turn;
  if (m === PASS) {
    b.ko = 0; G.passes++; G.last = PASS; G.taken = []; G.turn = other(c); G.count++;
    return { ok: true, captured: [] };
  }
  if (!(m >= 0 && m < G.n * G.n)) return { ok: false, why: 'taken' };
  const p = b.at(m);
  if (b.color[p] !== 0) return { ok: false, why: 'taken' };
  if (p === b.ko) return { ok: false, why: 'ko' };
  if (!b.legal(p, c)) return { ok: false, why: 'suicide' };
  const before = b.copy();
  b.play(p, c);
  const key = b.key();
  if (G.seen.has(key)) { before.copy(b); return { ok: false, why: 'ko' }; }
  G.seen.add(key);
  const captured = [];
  for (let i = 0; i < G.n * G.n; i++) { const q = b.at(i); if (before.color[q] === other(c) && b.color[q] === 0) captured.push(i); }
  G.caps[c] += captured.length;
  G.passes = 0; G.last = m; G.taken = captured; G.turn = other(c); G.count++;
  return { ok: true, captured };
}

export function refusal(G, m) {
  const b = G.board, p = b.at(m);
  if (b.color[p] !== 0) return 'taken';
  if (p === b.ko) return 'ko';
  if (!b.legal(p, G.turn)) return 'suicide';
  const t = b.copy();
  t.play(p, G.turn);
  return G.seen.has(t.key()) ? 'ko' : null;
}

export const over = G => G.passes >= 2;

export const KOMI = { area: 7.5, territory: 6.5 };

export function score(G, dead = new Set(), rule = 'area', komi = KOMI[rule]) {
  const n = G.n, b = G.board, A = n * n;
  const col = new Uint8Array(A), owner = new Uint8Array(A);
  const pris = { [BLACK]: G.caps[BLACK], [WHITE]: G.caps[WHITE] };
  for (let i = 0; i < A; i++) {
    const c = b.color[b.at(i)];
    if (c && dead.has(i)) pris[other(c)]++;
    else col[i] = c;
  }
  const seen = new Uint8Array(A);
  const terr = { [BLACK]: 0, [WHITE]: 0 }, stones = { [BLACK]: 0, [WHITE]: 0 };
  for (let i = 0; i < A; i++) {
    if (col[i]) { stones[col[i]]++; owner[i] = col[i]; continue; }
    if (seen[i]) continue;
    const region = [i], stack = [i];
    let touch = 0;
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), r = Math.floor(j / n), c = j % n;
      for (const k of [r > 0 ? j - n : -1, c < n - 1 ? j + 1 : -1, r < n - 1 ? j + n : -1, c > 0 ? j - 1 : -1]) {
        if (k < 0) continue;
        if (col[k]) touch |= col[k];
        else if (!seen[k]) { seen[k] = 1; region.push(k); stack.push(k); }
      }
    }
    if (touch === BLACK || touch === WHITE) { terr[touch] += region.length; for (const j of region) owner[j] = touch; }
  }
  const black = rule === 'area' ? stones[BLACK] + terr[BLACK] : terr[BLACK] + pris[BLACK];
  const white = (rule === 'area' ? stones[WHITE] + terr[WHITE] : terr[WHITE] + pris[WHITE]) + komi;
  return { black, white, komi, winner: black > white ? BLACK : white > black ? WHITE : 0, margin: Math.abs(black - white), owner };
}
