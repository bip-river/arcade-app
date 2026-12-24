
import {
  Position, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, from, to, promo, kind, EP, CASTLE_K, CASTLE_Q, sqOf,
} from '../games/chessrules.js';

export const LEVELS = {
  easy: { depth: 1, noise: 140, wild: 0.25, ms: 400 },
  medium: { depth: 3, noise: 24, ms: 1200 },
  hard: { depth: 30, noise: 0, ms: 1500 },
};

const MATE = 30000, INF = 32000;
const VALUE = [0, 100, 320, 330, 500, 900, 0];
const PHASE = [0, 0, 1, 1, 2, 4, 0];

const MG = [], EG = [];
{
  const mid = (f, r) => 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
  const near = (f, r) => 7 - (Math.abs(f - 3.5) + Math.abs(r - 3.5));
  const table = fn => { const t = new Int16Array(128); for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) t[r * 16 + f] = Math.round(fn(f, r)); return t; };
  MG[PAWN] = table((f, r) => {
    if (r === 0 || r === 7) return 0;
    let v = (r - 1) * 4 + [0, 0, 4, 12, 12, 4, 0, 0][f] * Math.min(r, 4) / 2;
    if (r === 1 && (f === 3 || f === 4)) v -= 18;
    if (r === 1 && (f <= 2 || f >= 5)) v += 8;
    if (r === 2 && (f === 2 || f === 5)) v -= 6;
    return v;
  });
  EG[PAWN] = table((f, r) => (r === 0 || r === 7 ? 0 : [0, 0, 6, 14, 28, 50, 80][r]));
  MG[KNIGHT] = table((f, r) => near(f, r) * 9 - 34 + (r === 0 ? -12 : 0));
  EG[KNIGHT] = table((f, r) => near(f, r) * 6 - 24);
  MG[BISHOP] = table((f, r) => near(f, r) * 4 - 12 + (r === 0 ? -10 : 0) + (f === r || f + r === 7 ? 6 : 0));
  EG[BISHOP] = table((f, r) => near(f, r) * 3 - 10);
  MG[ROOK] = table((f, r) => (r === 6 ? 18 : 0) + [0, 0, 4, 8, 8, 4, 0, 0][f]);
  EG[ROOK] = table((f, r) => (r === 6 ? 10 : 0));
  MG[QUEEN] = table((f, r) => mid(f, r) * 3 - 4 + (r === 0 ? -4 : 0));
  EG[QUEEN] = table((f, r) => near(f, r) * 4 - 12);
  MG[KING] = table((f, r) => (r === 0 ? [18, 30, 8, -14, -6, -10, 32, 20][f] : r === 1 ? -22 : -55 - r * 4));
  EG[KING] = table((f, r) => near(f, r) * 9 - 30);
}
const flip = sq => sq ^ 0x70;

const pawnFile = [new Int8Array(10), new Int8Array(10)];
const pawnLow = [new Int8Array(10), new Int8Array(10)];
export function evaluate(pos) {
  const b = pos.b;
  let mg = 0, eg = 0, phase = 0;
  const bishops = [0, 0], pieces = [0, 0];
  for (let c = 0; c < 2; c++) { pawnFile[c].fill(0); pawnLow[c].fill(9); }
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const pc = b[sq];
    if (!pc) continue;
    const t = pc & 7, c = pc >> 3, s = c ? flip(sq) : sq, sign = c ? -1 : 1;
    mg += sign * (VALUE[t] + MG[t][s]);
    eg += sign * (VALUE[t] + EG[t][s]);
    phase += PHASE[t];
    if (t === PAWN) {
      const f = (sq & 7) + 1, r = s >> 4;
      pawnFile[c][f]++;
      if (r < pawnLow[c][f]) pawnLow[c][f] = r;
    } else if (t !== KING) {
      pieces[c]++;
      if (t === BISHOP) bishops[c]++;
    }
  }
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const pc = b[sq], t = pc & 7;
    if (t !== PAWN && t !== ROOK) continue;
    const c = pc >> 3, sign = c ? -1 : 1, f = (sq & 7) + 1, r = (c ? flip(sq) : sq) >> 4, mine = pawnFile[c], theirs = pawnFile[c ^ 1];
    if (t === ROOK) {
      if (!mine[f]) { const v = theirs[f] ? 8 : 16; mg += sign * v; eg += sign * v / 2; }
      continue;
    }
    if (mine[f] > 1) { mg -= sign * 7; eg -= sign * 12; }
    if (!mine[f - 1] && !mine[f + 1]) { mg -= sign * 10; eg -= sign * 10; }
    const low = pawnLow[c ^ 1];
    const clear = d => !theirs[f + d] || 7 - low[f + d] <= r;
    if (clear(0) && clear(-1) && clear(1)) {
      const v = [0, 4, 8, 16, 32, 56, 90][r];
      mg += sign * v / 2; eg += sign * v;
    }
  }
  for (let c = 0; c < 2; c++) {
    const sign = c ? -1 : 1;
    if (bishops[c] >= 2) { mg += sign * 28; eg += sign * 40; }
    const k = pos.king[c], kr = (c ? flip(k) : k) >> 4;
    if (kr <= 1) {
      const up = c ? -16 : 16, own = PAWN | (c << 3);
      let shield = 0;
      for (let d = -1; d <= 1; d++) {
        const s = k + up + d;
        if (s & 0x88) continue;
        if (b[s] === own) shield += 9; else if (!((s + up) & 0x88) && b[s + up] === own) shield += 4;
      }
      mg += sign * shield;
    }
  }
  for (let c = 0; c < 2; c++) {
    if (pieces[c] === 0 && pieces[c ^ 1] > 0 && !pawnFile[c].some(Boolean)) {
      const k = pos.king[c], o = pos.king[c ^ 1], sign = c ? 1 : -1;
      const edge = Math.max(Math.abs((k & 7) - 3.5), Math.abs((k >> 4) - 3.5));
      const apart = Math.abs((k & 7) - (o & 7)) + Math.abs((k >> 4) - (o >> 4));
      eg += sign * (edge * 16 + (14 - apart) * 6);
    }
  }
  if (phase > 24) phase = 24;
  const v = ((mg * phase + eg * (24 - phase)) / 24) | 0;
  return (pos.turn ? -v : v) + 8;
}

const TT_BITS = 17, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
const ttLo = new Int32Array(TT_SIZE), ttHi = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE);
const ttScore = new Int16Array(TT_SIZE), ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE);
const EXACT = 1, LOWER = 2, UPPER = 3;
const history = new Int32Array(16 * 128);
const killers = new Int32Array(128 * 2);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

let nodes = 0, deadline = 0, stopped = false;

function order(pos, moves, ttm, ply) {
  const b = pos.b, n = moves.length, scores = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const m = moves[i];
    if (m === ttm) { scores[i] = 1 << 30; continue; }
    const cap = b[(m >> 7) & 127] & 7, pc = b[m & 127];
    if (cap || ((m >> 17) & 7) === EP) scores[i] = (1 << 24) + (cap || 1) * 16 - (pc & 7);
    else if ((m >> 14) & 7) scores[i] = (1 << 23) + ((m >> 14) & 7);
    else if (m === killers[ply * 2]) scores[i] = (1 << 22) + 1;
    else if (m === killers[ply * 2 + 1]) scores[i] = 1 << 22;
    else scores[i] = history[pc * 128 + ((m >> 7) & 127)];
  }
  return scores;
}
function pick(moves, scores, i) {
  let best = i;
  for (let j = i + 1; j < moves.length; j++) if (scores[j] > scores[best]) best = j;
  if (best !== i) {
    const m = moves[i]; moves[i] = moves[best]; moves[best] = m;
    const s = scores[i]; scores[i] = scores[best]; scores[best] = s;
  }
  return moves[i];
}

function quiesce(pos, alpha, beta, ply) {
  nodes++;
  const stand = evaluate(pos);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (ply > 60) return stand;
  const us = pos.turn, moves = pos.pseudo(true), scores = order(pos, moves, 0, 0);
  for (let i = 0; i < moves.length; i++) {
    const m = pick(moves, scores, i);
    const cap = pos.b[(m >> 7) & 127] & 7;
    if (stand + VALUE[cap] + 200 < alpha && !((m >> 14) & 7)) continue;
    pos.make(m);
    if (pos.attacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
    const v = -quiesce(pos, -beta, -alpha, ply + 1);
    pos.unmake();
    if (v > alpha) { alpha = v; if (v >= beta) break; }
  }
  return alpha;
}

function search(pos, depth, alpha, beta, ply, nullOk) {
  if ((++nodes & 2047) === 0 && now() > deadline) stopped = true;
  if (stopped) return 0;
  if (ply && (pos.half >= 100 || pos.repeats() >= 2 || pos.bare())) return 0;
  const us = pos.turn, check = pos.inCheck();
  if (check) depth++;
  if (depth <= 0) return quiesce(pos, alpha, beta, ply);
  if (ply > 60) return evaluate(pos);

  const slot = pos.lo & TT_MASK, hit = ttLo[slot] === pos.lo && ttHi[slot] === pos.hi;
  let ttm = 0;
  if (hit) {
    ttm = ttMove[slot];
    if (ply && ttDepth[slot] >= depth) {
      let v = ttScore[slot];
      if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply;
      const fl = ttFlag[slot];
      if (fl === EXACT || (fl === LOWER && v >= beta) || (fl === UPPER && v <= alpha)) return v;
    }
  }

  if (nullOk && !check && depth >= 3 && ply && beta < MATE - 200 && hasPieces(pos, us)) {
    pos.makeNull();
    const v = -search(pos, depth - 3, -beta, -beta + 1, ply + 1, false);
    pos.unmakeNull();
    if (stopped) return 0;
    if (v >= beta) return beta;
  }

  const moves = pos.pseudo(), scores = order(pos, moves, ttm, ply);
  let best = -INF, bestMove = 0, tried = 0, flag = UPPER;
  for (let i = 0; i < moves.length; i++) {
    const m = pick(moves, scores, i);
    const quiet = !pos.b[(m >> 7) & 127] && !((m >> 14) & 7) && ((m >> 17) & 7) !== EP;
    const pc = pos.b[m & 127];
    pos.make(m);
    if (pos.attacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
    tried++;
    let v;
    if (tried === 1) v = -search(pos, depth - 1, -beta, -alpha, ply + 1, true);
    else {
      const less = quiet && !check && depth >= 3 && tried > 4 ? (tried > 12 ? 2 : 1) : 0;
      v = -search(pos, depth - 1 - less, -alpha - 1, -alpha, ply + 1, true);
      if (v > alpha && (less || v < beta)) v = -search(pos, depth - 1, -beta, -alpha, ply + 1, true);
    }
    pos.unmake();
    if (stopped) return 0;
    if (v > best) {
      best = v; bestMove = m;
      if (v > alpha) {
        alpha = v; flag = EXACT;
        if (v >= beta) {
          flag = LOWER;
          if (quiet) {
            if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
            history[pc * 128 + ((m >> 7) & 127)] += depth * depth;
          }
          break;
        }
      }
    }
  }
  if (!tried) return check ? -MATE + ply : 0;
  let store = best;
  if (store > MATE - 200) store += ply; else if (store < -MATE + 200) store -= ply;
  ttLo[slot] = pos.lo; ttHi[slot] = pos.hi; ttMove[slot] = bestMove; ttScore[slot] = store; ttDepth[slot] = depth; ttFlag[slot] = flag;
  return best;
}

function hasPieces(pos, c) {
  const b = pos.b, own = c << 3;
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const pc = b[sq];
    if (pc && (pc >> 3) === c && (pc & 7) !== PAWN && (pc & 7) !== KING) return true;
  }
  return false;
}

function reset() {
  history.fill(0); killers.fill(0);
  nodes = 0; stopped = false;
}

export function best(pos, { depth = 30, ms = 1500 } = {}) {
  reset();
  deadline = now() + ms;
  const root = pos.legal();
  if (!root.length) return { move: 0, score: 0, depth: 0, nodes: 0 };
  let move = root[0], score = 0, reached = 0;
  for (let d = 1; d <= depth; d++) {
    const v = search(pos, d, -INF, INF, 0, false);
    if (stopped) break;
    const slot = pos.lo & TT_MASK;
    if (ttLo[slot] === pos.lo && ttHi[slot] === pos.hi && root.includes(ttMove[slot])) move = ttMove[slot];
    score = v; reached = d;
    if (Math.abs(v) > MATE - 200 || root.length === 1) break;
    if (now() - (deadline - ms) > ms * 0.55) break;
  }
  return { move, score, depth: reached, nodes };
}

export function rate(pos, depth, ms = 2000) {
  reset();
  deadline = now() + ms;
  const out = [];
  for (const m of pos.legal()) {
    pos.make(m);
    const v = -search(pos, depth - 1, -INF, INF, 1, true);
    pos.unmake();
    out.push({ move: m, score: stopped ? -INF : v });
    if (stopped) { stopped = false; deadline = now() + 50; }
  }
  return out.sort((a, b) => b.score - a.score);
}

const BOOK = [
  'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3',
  'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7',
  'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3',
  'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4',
  'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3',
  'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g7g6',
  'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7',
  'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5',
  'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3',
  'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 e7e6',
  'd2d4 g8f6 c2c4 e7e6 g1f3 d7d5 b1c3 f8e7',
  'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3',
  'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6',
  'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3',
  'g1f3 d7d5 d2d4 g8f6 c2c4 e7e6',
];
function bookMove(pos, random) {
  const played = pos.moves().map(m => 'abcdefgh'[from(m) & 7] + ((from(m) >> 4) + 1) + 'abcdefgh'[to(m) & 7] + ((to(m) >> 4) + 1)).join(' ');
  const next = [];
  for (const line of BOOK) {
    if (!line.startsWith(played) || line.length <= played.length) continue;
    const word = line.slice(played.length).trim().split(' ')[0];
    if (played.length && line[played.length] !== ' ') continue;
    next.push(word);
  }
  if (!next.length) return 0;
  const word = next[Math.floor(random() * next.length)];
  const f = sqOf(word.slice(0, 2)), t = sqOf(word.slice(2, 4));
  return pos.legal().find(m => from(m) === f && to(m) === t) || 0;
}

export function choose(pos, level = 'medium', random = Math.random) {
  const L = LEVELS[level] || LEVELS.medium;
  const legal = pos.legal();
  if (!legal.length) return 0;
  if (legal.length === 1) return legal[0];
  if (pos.moveCount() < 10 && pos.full === 1 + (pos.moveCount() >> 1) && level !== 'easy') {
    const m = bookMove(pos, random);
    if (m) return m;
  }
  if (!L.noise) return best(pos, { depth: L.depth, ms: L.ms }).move;
  const rated = rate(pos, L.depth, L.ms);
  if (rated[0].score > MATE - 200) return rated[0].move;
  let pickMove = rated[0].move, top = -INF;
  const noise = L.noise * (L.wild && random() < L.wild ? 3 : 1);
  for (const r of rated) {
    const v = r.score + (random() * 2 - 1) * noise;
    if (v > top) { top = v; pickMove = r.move; }
  }
  return pickMove;
}

export function hint(pos, ms = 700) {
  const res = best(pos, { ms });
  const m = res.move;
  if (!m) return null;
  const us = pos.turn, wasCheck = pos.inCheck();
  const cap = kind(m) === EP ? PAWN : pos.b[to(m)] & 7, moved = pos.b[from(m)] & 7;
  const threatened = !wasCheck && moved !== KING && moved !== PAWN && cheaplyAttacked(pos, from(m), us);
  pos.make(m);
  const check = pos.inCheck(), mate = check && !pos.legal().length;
  const safe = !cheaplyAttacked(pos, to(m), us);
  pos.unmake();
  let why = 'best', piece = 0;
  if (mate) why = 'mate';
  else if (wasCheck) why = 'check-escape';
  else if (promo(m)) why = 'promote';
  else if (cap && (safe || VALUE[cap] > VALUE[moved] + 50)) { why = 'wins'; piece = cap; }
  else if (cap) { why = 'trade'; piece = cap; }
  else if (kind(m) === CASTLE_K || kind(m) === CASTLE_Q) why = 'castle';
  else if (threatened && safe) { why = 'saves'; piece = moved; }
  else if (check) why = 'check';
  return { move: m, why, piece, score: res.score };
}

function cheaplyAttacked(pos, sq, c) {
  const pc = pos.b[sq];
  if (!pc) return false;
  const them = c ^ 1;
  if (!pos.attacked(sq, them)) return false;
  if (!pos.attacked(sq, c)) return true;
  const mine = VALUE[pc & 7];
  const saveTurn = pos.turn;
  pos.turn = them;
  const cheaper = pos.pseudo(true).some(m => to(m) === sq && VALUE[pos.b[from(m)] & 7] + 50 < mine);
  pos.turn = saveTurn;
  return cheaper;
}

export { Position };
