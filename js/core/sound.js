
import { store } from './store.js';
import { haptics } from './haptics.js';
import { SCALE, INSTRUMENTS, DEFAULT_INSTRUMENT, HALL_SEND, BOWL_ATTACK, BOWL_RELEASE, BOWL_STEP, hallImpulse } from './instruments.js';

export { INSTRUMENTS };
import { scoreRig, warmScore } from './scoresound.js';
import { LOUD, LEAD_LOUD } from './voices.js';
import { rec, wind, VIOLIN, FIDDLE } from '../scores/shared.js';
import { SCORES } from '../scores/index.js';
import { scoreFor, keyFor, SUGGESTED } from '../scores/suggested.js';
import { hiddenIn } from '../scores/fits.js';
import * as W from './water.js';
import { banksOf, load, ready, keep, stockUp, index as recordingsList } from './recordings.js';
export { SCORES };

const ROLE = { card: 'place', slide: 'place', dig: 'place', chain: 'place', pair: 'place', single: 'place', match: 'place', lay: 'place', land: 'place', home: 'home', clear: 'home',
  merge: 'home', rows: 'home', level: 'home', draw: 'stock', gather: 'stock', hand: 'stock', pass: 'flip', flip: 'flip', turn: 'flip', flow: 'flip', jump: 'place', flag: 'flip', unflag: 'flip', select: 'flip', invalid: 'invalid',
  undo: 'undo', deal: 'deal', win: 'win', over: 'over', boom: 'over', roll: 'place', knock: 'flip', drop: 'invalid', mark: 'place', reply: 'stock', shoot: 'place', lower: 'stock',
  stick: 'flip', carve: 'place', close: 'home', milepost: 'home', stud: 'place', ring: 'home', bump: 'flip', domino: 'place', step: 'place', chess: 'place',
  stone: 'place', reversi: 'place', move: 'place', bear: 'home', dice: 'flip', digit: 'place', pencil: 'flip', stitch: 'place', tack: 'flip', trick: 'place', take: 'stock',
  bumper: 'place', sling: 'flip', target: 'place', bank: 'home', climb: 'home', loop: 'home', lane: 'place', lanes: 'home', chime: 'place', chimes: 'home', hole: 'home', holeout: 'flip', moonshot: 'place', fullmoon: 'home', twinkle: 'flip', constellation: 'home', chart: 'home',
  plunge: 'stock', saved: 'flip', tilt: 'invalid', drain: 'invalid', paddle: 'flip', miss: 'invalid',
  stride: 'flip', key: 'home', door: 'home', locked: 'invalid', lever: 'flip', stairs: 'home',
  grow: 'place', set: 'flip', fence: 'home', crack: 'invalid', cleared: 'home', board: 'stock', bounce: 'flip' };
export const SCORE_ONLY = new Set(['bounce']);


const WAYS = {
  chime: o => ['place', { ...o, ring: o.row || 0, keep: true }],
  bounce: o => ['flip', { ...o, bounce: true, tapped: false }],
  crack: o => ['invalid', { ...o, tapped: false }],
  fence: o => ['home', o.n >= 4 ? { ...o, peal: Math.max(2, Math.min(7, Math.round(o.n / 4) + 1)) } : { ...o, rank: 1 + (o.n || 1) }],
  cleared: o => ['home', { ...o, cleared: true, peal: 8 }],
  stride: o => ['flip', { ...o, stride: true, tapped: false }],
  key: o => ['home', { ...o, rank: 1 }],
  door: o => ['home', { ...o, door: true, rank: 4 }],
  lever: o => ['flip', { ...o, lever: o.open ? 1 : 0 }],
  stairs: o => ['home', { ...o, peal: 8 }],
  encore: o => ['home', { ...o, replay: true, peal: 8 }],
  extra: o => ['home', { ...o, rank: 5 }],
  stitch: o => ['place', o.lines ? { ...o, ring: Math.min(4, o.lines) } : o],
  rows: o => (o.n >= 3 ? ['home', { ...o, peal: o.n + 2 }] : ['place', { ...o, ring: o.n * 2 - 1 }]),
  level: o => ['home', { ...o, rank: o.level || 2 }],
  ring: o => ['home', { ...o, rank: o.last ? 6 : Math.min(5, 1 + (o.i || 1)) }],
  move: o => ['place', o.hit ? { ...o, ring: 2 } : o],
  bear: o => ['home', { ...o, rank: o.n }],
  chain: o => ['place', o.n >= 2 ? { ...o, ring: o.n - 2 } : o],
  merge: o => { const s = Math.log2(Math.max(4, ...(o.values || []))) - 2; return o.best ? ['home', { ...o, rank: s + 1 }] : ['place', { ...o, ring: s }]; },
  clear: o => ['home', o.n ? { ...o, peal: Math.max(2, Math.min(8, Math.round(o.n / 5))) } : o],
  card: o => [o.cell ? 'stock' : 'place', o],
  pair: o => (o.row ? ['home', { ...o, rank: o.row }] : ['place', o]),
  single: o => (o.row ? ['home', { ...o, rank: o.row }] : ['place', o]),
  flow: o => (o.long ? ['home', { ...o, rank: 6 }] : o.cross ? ['home', { ...o, rank: 3 }] : ['flip', o]),
  shift: o => (o.reach ? ['home', { ...o, rank: o.reach * 3 }] : ['place', o.red ? { ...o, ring: 1 } : o]),
  digit: o => (o.nine ? ['home', { ...o, rank: 6 }] : ['place', o.units ? { ...o, ring: o.units } : o]),
  pencil: o => ['flip', { ...o, pencil: true }],
  pop: o => ['home', o.drop ? { ...o, peal: Math.min(8, 1 + o.drop) } : { ...o, rank: Math.max(1, (o.n || 3) - 2) }],
  close: o => ['home', { ...o, rank: 2 }],
  milepost: o => ['home', { ...o, rank: 6 }],
  domino: o => (o.out ? ['home', { ...o, rank: 6 }] : o.scored ? ['home', { ...o, rank: Math.min(8, o.scored / 5) }] : ['place', o.double ? { ...o, ring: 2 } : o]),
  jump: o => ['place', { ...o, ring: Math.min(5, o.n || 1) }],
  crown: o => ['home', { ...o, rank: 6 }],
  chess: o => (o.promo ? ['home', { ...o, rank: 6 }] : o.check ? ['home', { ...o, rank: 3 }] : o.castle ? ['stock', o] : ['place', o.taken ? { ...o, ring: o.taken } : o]),
  stone: o => ['place', o.captured ? { ...o, ring: Math.min(5, o.captured) } : o],
  reversi: o => (o.corner ? ['home', { ...o, rank: 6 }] : ['place', o.n >= 5 ? { ...o, ring: Math.min(5, o.n - 4) } : o]),
  match: o => (o.layer ? ['home', { ...o, rank: o.layer * 2 }] : ['place', o.bell ? { ...o, ring: 2 } : o]),
  scurry: o => ['place', o],
  push: o => ['place', o.n >= 3 ? { ...o, ring: Math.min(4, o.n - 2) } : o],
  pen: o => ['home', { ...o, rank: 2 + (o.n || 1) * 2 }],
  target: o => ['place', { ...o, ring: 1 + (o.i || 0) }],
  bank: o => ['home', { ...o, rank: 5 }],
  lane: o => ['place', { ...o, ring: Math.min(3, o.n || 1) }],
  lanes: o => ['home', { ...o, peal: 5 }],
  chime: o => ['place', { ...o, ring: 1 + (o.i || 0) }],
  chimes: o => ['home', { ...o, peal: 4 }],
  hole: o => ['home', { ...o, rank: 3 }],
  holeout: o => ['flip', o],
  moonshot: o => ['place', { ...o, ring: 2 + Math.min(4, o.ph || 1) }],
  fullmoon: o => ['home', { ...o, peal: 6 }],
  climb: o => ['home', { ...o, rank: Math.min(8, 2 + (o.n || 1)) }],
  loop: o => ['home', { ...o, rank: 4 }],
  constellation: o => ['home', { ...o, peal: Math.min(8, 2 + (o.n || 1)) }],
  chart: o => ['home', { ...o, peal: 8 }],
  trick: o => ['place', o.heart ? { ...o, ring: 1 } : o],
  take: o => (o.queen ? ['home', { ...o, rank: 1 }] : ['stock', o]),
};
export const way = (name, o = {}) => (WAYS[name] ? WAYS[name](o) : [ROLE[name], o]);
export const wayFor = (S, name, o = {}) => (S && S.way && S.way(name, o)) || way(name, o);

const step = i => Math.max(0, Math.min(SCALE.length - 1, Math.round(i)));
export const pitch = i => SCALE[step(i)];
const tileStep = k => (k < 27 ? 2 + (k % 9) : k < 31 ? 0 : k < 34 ? 3 : 11);


function makeMemory(rnd = Math.random) {
  const at = {};
  return {
    walk(name, lo, hi) {
      let v = at[name];
      if (v == null) v = lo + Math.floor((hi - lo) / 2);
      else {
        const moves = [-2, -1, 1, 2].filter(m => v + m >= lo && v + m <= hi);
        v += moves[Math.floor(rnd() * moves.length)];
      }
      return (at[name] = v);
    },
    turn(name, list) {
      const i = at[name] = ((at[name] == null ? -1 : at[name]) + 1) % list.length;
      return list[i];
    },
    side: width => (rnd() * 2 - 1) * width,
  };
}

export const SOUNDS = {
  card: (o, m) => [[0, m.walk('card', 3, 7), 0.42, 2.4, m.side(0.15)]],
  home: o => { const r = step((o.rank || 1) - 1); return [[0, r, 0.48, 2.8, -0.3 + r * 0.05]]; },
  draw: (o, m) => (o.who == null ? [[0, m.turn('draw', [0, 1]), 0.26, 2.0, -0.3]] : [[0, o.who ? 0 : 4, 0.2, 1.8, o.who ? -0.4 : 0.2]]),
  flip: () => [[0, 5, 0.24, 1.6, 0.25], [0.07, 7, 0.26, 1.8, 0.25]],
  deal: () => [2, 5, 7, 9].map((i, k) => [k * 0.085, i, 0.34, 2.6, -0.3 + k * 0.2]),
  gather: () => [[0, 5, 0.26, 2.0, 0.2], [0.09, 2, 0.28, 2.2, -0.2]],
  invalid: () => [[0, 1, 0.3, 1.3, 0], [0.15, 0, 0.3, 1.5, 0]],
  undo: o => (o && o.d ? [[0, o.d + 1, 0.2, 1.2, (o.pan || 0) * 0.4], [0.08, o.d, 0.2, 1.6, (o.pan || 0) * 0.4]] : [[0, 4, 0.24, 1.6, 0.2], [0.08, 3, 0.24, 1.8, 0.2]]),
  select: o => (o.kind == null ? [[0, 5, 0.24, 1.4, 0]] : [[0, tileStep(o.kind), 0.2, 1.6, (o.pan || 0) * 0.4]]),
  pair: () => [[0, 5, 0.36, 2.2, -0.15], [0.09, 8, 0.38, 2.4, 0.15]],
  single: () => [[0, 7, 0.42, 2.4, 0]],
  chain: o => [[0, step((o.n || 1) + 1), 0.42, 2.4, 0]],
  win: () => [
    ...[2, 5, 7, 9, 10, 12].map((i, k) => [k * 0.19, i, 0.42, 4.2, -0.3 + k * 0.12]),
    ...[2, 5, 7, 9].map(i => [1.6, i, 0.3, 6, 0]),
  ],
  over: () => [[0, 5, 0.3, 2.6, 0.1], [0.28, 2, 0.3, 3.4, -0.1]],

  dig: (o, m) => (o.num == null ? [[0, m.walk('dig', 1, 4), 0.3, 1.8, m.side(0.15)]] : [[0, Math.min(9, 2 + Math.max(0, o.num - 1) + (o.num >= 4 ? 1 : 0)), 0.3 + 0.015 * o.num, 1.8, (o.pan || 0) * 0.4]]),
  clear: o => { const k = Math.max(4, Math.min(9, 3 + Math.round((o.n || 6) / 8))), p = (o.pan || 0) * 0.4; return Array.from({ length: k }, (_, i) => [i * 0.06, 2 + i, 0.22 + 0.01 * i, 2.2, Math.max(-1, Math.min(1, p - 0.2 + i * 0.05))]); },
  flag: o => [[0, 1, 0.26, 1, (o.pan || 0) * 0.4]],
  unflag: o => [[0, 0, 0.18, 1, (o.pan || 0) * 0.4]],
  boom: () => [[0, 3, 0.36, 3, 0], [0.16, 1, 0.34, 3, 0], [0.32, 0, 0.34, 3.4, 0]],

  slide: (o, m) => [[0, m.turn('slide', [0, 2, 1, 2]), 0.24, 1.6, 0]],
  merge: o => (o.values || []).slice(0, 4).map((n, k) => [k * 0.05, step(Math.log2(n)), 0.36, 2.4, -0.15 + k * 0.1]),

  match: (o, m) => {
    if (o.kind == null) { const a = m.walk('match', 2, 6), up = o.layer ? 5 : 3; return [[0, a, 0.36, 2.2, -0.15], [0.09, step(a + up), 0.38, 2.4, 0.15]]; }
    const s = tileStep(o.kind), p = (o.pan || 0) * 0.4, out = [[0, s, 0.34, 2.4, p], [0.1, s >= 5 ? s - 5 : s + 3, 0.2, 2.2, p]];
    if (o.kind >= 34) out.push([0.2, 12, 0.24, 2.4, p + 0.1]);
    if (o.layer) out.push([0.25, step(s + 3), 0.3, 2.6, p]);
    return out;
  },

  domino: o => {
    const base = o.who ? 0 : 4, pan = (o.who ? -0.4 : 0.2) + (o.pan || 0) * 0.15, a = base + (o.a ?? 3), b = base + (o.b ?? 3), gap = 0.2;
    if (o.double) return [[0, a, 0.34, 2.2, pan], [0.02, a + 5 <= 12 ? a + 5 : a - 5, 0.26, 2.2, pan]];
    const notes = [[0, a, o.first ? 0.3 : 0.2, o.first ? 2 : 1.4, pan], [gap, b, o.first ? 0.3 : 0.36, 2.2, pan]];
    if (o.out) notes.push(...[0, 2, 4, 5].map((i, k) => [0.7 + k * 0.08, step(b + i), 0.22 + 0.01 * k, 2.4, pan - 0.1 + 0.1 * k]));
    return notes;
  },
  pass: o => { const base = o.who ? 0 : 4, pan = o.who ? -0.4 : 0.2; return [[0, base + 3, 0.2, 1.4, pan], [0.35, base + 2, 0.16, 1.8, pan]]; },
  hand: o => (o.blocked ? [[0.5, 3, 0.22, 3, -0.2], [0.62, 6, 0.22, 3, 0], [0.74, 7, 0.22, 3.4, 0.2]]
    : o.won ? [0, 2, 4, 5, 7, 10].map((i, k) => [0.5 + k * 0.08, i, 0.26 + 0.01 * k, 3.2, -0.3 + k * 0.1])
      : [[0.5, 7, 0.2, 2.4, 0.1], [0.6, 5, 0.2, 2.4, 0], [0.7, 4, 0.2, 2.6, -0.1], [0.8, 1, 0.2, 3, -0.2]]),

  lay: (o, m) => [[0, m.walk('lay', 2, 7), 0.34, 2.0, m.side(0.15)]],
  flow: (o, m) => (o.long ? [[0, 7, 0.4, 2.6, -0.1], [0.08, 9, 0.4, 2.8, 0.1]] : o.cross ? [[0, 6, 0.36, 2.4, 0]] : [[0, m.turn('flow', [0, 1]), 0.14, 1.2, 0]]),
  digit: (o, m) => {
    if (!o.d) { const a = m.walk('digit', 2, 6); return o.nine || o.units ? [[0, a, 0.34, 2, -0.1], [0.08, step(a + (o.nine ? 5 : 2 + o.units)), 0.36, 2.4, 0.1]] : [[0, a, 0.32, 1.8, m.side(0.15)]]; }
    const a = o.d + 1, p = (o.pan || 0) * 0.4;
    if (o.clash) return [[0, a, 0.2, 0.3, p]];
    const out = [[0, a, 0.32, 1.8, p]];
    if (o.nine) out.push([0.08, step(a + 3), 0.3, 2.6, -p]);
    const k = (o.kinds || [])[0], g = 0.06;
    if (k === 'row') for (let j = 0; j < 9; j++) out.push([0.14 + j * g, j + 2, 0.18 + 0.008 * j, 1.6, -0.4 + j * 0.1]);
    else if (k === 'col') for (let j = 0; j < 9; j++) out.push([0.14 + j * g, 10 - j, 0.18 + 0.008 * j, 1.6, p]);
    else if (k === 'box') for (let s = 0; s < 3; s++) for (let j = 0; j < 3; j++) out.push([0.14 + s * 0.2 + j * 0.022, 2 + 3 * s + j, 0.17 + 0.02 * s, 1.8, p]);
    return out;
  },
  pencil: o => (o.on === false ? [] : [[0, step((o.d || 5) + 3), 0.12, 1, (o.pan || 0) * 0.4]]),
  stitch: (o, m) => { const a = m.walk('stitch', 2, 7); return [[0, a, 0.3, 1.8, m.side(0.15)], ...Array.from({ length: Math.min(3, o.lines || 0) }, (_, k) => [0.07 * (k + 1), step(a + 2 + 2 * k), 0.3, 2.2, -0.1 + 0.1 * k])]; },
  tack: () => [[0, 8, 0.12, 1, 0]],
  shift: (o, m) => { const a = m.walk('shift', 1, 5); return o.reach || o.red ? [[0, a, 0.34, 1.8, -0.1], [0.08, step(a + (o.reach ? 4 : 2)), 0.34, 2.2, 0.1]] : [[0, a, 0.32, 1.7, m.side(0.15)]]; },

  land: (o, m) => [[0, m.walk('land', 1, 5), 0.3, 1.8, m.side(0.15)]],
  rows: o => [4, 6, 7, 9, 11].slice(0, Math.min(5, (o.n || 1) + 1)).map((i, k) => [k * 0.06, i, 0.36, 2.4, -0.2 + k * 0.1]),
  level: () => [5, 7, 9, 12].map((i, k) => [k * 0.09, i, 0.38, 3, -0.15 + k * 0.1]),
  turn: () => [[0, 8, 0.12, 1, 0]],
  stride: (o, m) => [[0, m.turn('stride', [2, 3, 4, 5, 6, 5, 4, 3]), 0.13, 1.2, (o.pan || 0) * 0.4]],
  key: o => { const k = Math.max(0, Math.min(3, (o.n || 1) - 1)), p = (o.pan || 0) * 0.4; return [[0, 5 + k, 0.3, 2, p], [0.13, 8 + k, 0.32, 2.4, p]]; },
  door: o => [2, 4, 5, 7, 9].map((i, k) => [k * 0.06, i, 0.24 + 0.01 * k, 2.2, (o.pan || 0) * 0.4 - 0.1 + k * 0.05]),
  locked: () => [[0, 1, 0.26, 1.2, 0], [0.16, 0, 0.26, 1.4, 0]],
  lever: o => (o.open ? [3, 4, 5, 6] : [6, 5, 4, 3]).map((i, k) => [k * 0.05, i, 0.22, 1.4, (o.pan || 0) * 0.4]),
  stairs: () => [0, 1, 2, 3, 4, 5, 6, 7].map((i, k) => [k * 0.1, i, 0.24 + 0.012 * k, k === 7 ? 3 : 1.6, -0.2 + k * 0.05]),
  grow: (o, m) => {
    const s = o.secs || [0.8, 0.8], far = Math.max(...s), near = Math.min(...s), a = m.walk('grow', 3, 7), p = (o.pan || 0) * 0.4;
    const len = v => Math.max(1, Math.min(6, v));
    return [[0, a, 0.3, len(far + 0.6), p], ...(far > 0.45 ? [[Math.min(2, Math.max(0.25, Math.min(near, far * 0.55))), step(a + 4), 0.22, len(far * 0.6 + 0.5), p]] : [])];
  },
  set: o => [[0, 9, 0.18, 1.4, (o.pan || 0) * 0.4]],
  fence: o => { const k = (o.n || 1) >= 4 ? Math.max(2, Math.min(7, Math.round(o.n / 4) + 1)) : 1, p = (o.pan || 0) * 0.4; return Array.from({ length: k }, (_, j) => [j * 0.1, step(4 + j), 0.24 + 0.01 * j, j === k - 1 ? 2.6 : 2, p]); },
  crack: o => [[0, 0, 0.22, 2, (o.pan || 0) * 0.4]],
  cleared: () => [4, 6, 7, 9, 11, 12].map((i, k) => [k * 0.12, i, 0.26 + 0.01 * k, k === 5 ? 3 : 2.2, -0.2 + k * 0.08]),
  board: () => [[0, 2, 0.22, 2.4, -0.1], [0.12, 6, 0.2, 2.4, 0.1]],
  roll: (o, m) => [[0, m.walk('roll', 2, 8), 0.3, 1.8, m.side(0.15)]],
  knock: o => [[0, 1, 0.12 + 0.2 * Math.min(1, o.hard || 0.5), 1, 0]],
  drop: () => [[0, 3, 0.32, 2.4, 0], [0.14, 1, 0.3, 2.6, 0]],
  mark: (o, m) => [[0, m.walk('mark', 5, 9), 0.4, 2.2, -0.15]],
  reply: (o, m) => [[0, m.walk('reply', 0, 4), 0.36, 2.4, 0.15]],
  scurry: (o, m) => [[0, m.walk('scurry', 3, 7), 0.3, 1.8, m.side(0.15)]],
  push: (o, m) => { const a = m.walk('scurry', 3, 7); return [[0, a, 0.34, 2.0, -0.1], [0.06, step(a - Math.min(3, o.n || 1)), 0.3, 2.2, 0.1]]; },
  pen: o => { const r = step(5 + (o.n || 1) * 2); return [[0, r - 2 < 0 ? 0 : step(r - 2), 0.36, 2.6, -0.15], [0.1, r, 0.42, 3.0, 0.15]]; },

  shoot: (o, m) => [[0, m.walk('shoot', 2, 6), 0.3, 1.8, m.side(0.15)]],
  stick: () => [[0, 1, 0.18, 1.2, 0]],
  pop: o => [
    ...Array.from({ length: Math.max(3, Math.min(5, o.n || 3)) }, (x, k) => [k * 0.05, step(4 + k), 0.32, 2.0, -0.2 + k * 0.1]),
    ...(o.drop ? [[0.32, step(9 + Math.min(3, o.drop)), 0.34, 2.6, 0]] : []),
  ],
  lower: () => [[0, 2, 0.3, 2.2, 0], [0.14, 0, 0.3, 2.6, 0]],

  chime: o => [[0, step(3 + (o.row || 0)), 0.34, 2.2, -0.3 + (o.row || 0) * 0.1]],
  paddle: () => [[0, 1, 0.12, 1, 0]],
  miss: () => [[0, 2, 0.28, 1.4, 0], [0.13, 0, 0.28, 1.8, 0]],
  encore: o => { const r = (o.rows && o.rows.length ? o.rows : [0, 2, 4, 6]).slice(-10); return r.map((h, k) => [k * 0.11, step(3 + h), 0.3, 2.2, -0.3 + (h || 0) * 0.1]); },
  extra: () => [[0, 5, 0.32, 1.8, -0.1], [0.09, 9, 0.34, 2.2, 0.1]],


  carve: (o, m) => [[0, m.walk('carve', 2, 7), 0.3, 1.9, (o.dir || 0) * 0.3]],
  close: o => [[0, 9, 0.3, 2.2, (o.dir || 0) * 0.4]],
  milepost: () => [[0, 7, 0.38, 2.6, -0.1], [0.09, 10, 0.38, 2.8, 0.1]],

  stud: (o, m) => [[0, m.walk('stud', 2, 7), 0.3, 1.8, m.side(0.15)]],
  ring: o => [[0, step(4 + (o.i || 1)), 0.36, 2.4, -0.1], [0.09, step(6 + (o.i || 1)), 0.38, 2.6, 0.1]],
  bump: o => [[0, o.hard ? 1 : 0, o.hard ? 0.2 : 0.13, 1.0, 0]],

  bumper: (o, m) => [[0, m.walk('bumper', 3, 9), 0.3, 1.8, ((o.i || 0) - 1) * 0.3]],
  sling: () => [[0, 1, 0.14, 1.0, 0]],
  target: o => [[0, step(7 + (o.i || 0)), 0.3, 1.6, 0.3]],
  bank: () => [[0, 7, 0.34, 2.2, 0.2], [0.08, 9, 0.34, 2.4, 0.2], [0.16, 12, 0.36, 2.8, 0.2]],
  lane: o => [[0, [5, 7, 9][Math.min(2, (o.n || 1) - 1)], 0.3, 2.6, ((o.i || 0) - 1) * 0.35]],
  lanes: () => [[0, 5, 0.3, 3.2, -0.35], [0.03, 7, 0.3, 3.2, 0], [0.06, 9, 0.3, 3.2, 0.35], [0.2, 12, 0.34, 3.6, 0]],
  chime: o => [[0, [4, 6, 8][Math.min(2, o.i || 0)], 0.32, 3.4, ((o.i || 0) - 1) * 0.4]],
  chimes: () => [[0, 4, 0.3, 3.6, -0.4], [0.05, 6, 0.3, 3.6, 0], [0.1, 8, 0.3, 3.6, 0.4], [0.3, 11, 0.34, 4, 0]],
  hole: () => [[0, 7, 0.3, 1.2, 0.2], [0.12, 4, 0.3, 1.4, 0.1], [0.26, 0, 0.32, 2.6, 0]],
  holeout: o => [[0, 4, 0.26, 1, o.way === 'left' ? -0.4 : 0.4], [0.08, 9, 0.28, 1.6, o.way === 'left' ? -0.5 : 0.5]],
  moonshot: o => [[0, 7 + Math.min(4, o.ph || 1), 0.3, 2.4, 0.2]],
  fullmoon: () => [[0, 7, 0.28, 2.4, -0.3], [0.07, 9, 0.28, 2.6, 0], [0.14, 10, 0.3, 2.8, 0.3], [0.3, 12, 0.34, 4, 0]],
  climb: o => [[0, step(3 + Math.min(4, o.n || 1)), 0.32, 2.0, -0.2], [0.09, step(6 + Math.min(4, o.n || 1)), 0.34, 2.4, 0.2]],
  loop: () => [[0, 5, 0.3, 1.8, -0.3], [0.1, 9, 0.32, 2.2, 0.3]],
  twinkle: (o, m) => [[0, m.walk('twinkle', 9, 12), 0.12, 1.4, m.side(0.3)]],
  constellation: o => [5, 7, 9, 12].map((i, k) => [k * 0.07, i, 0.32, 2.6, -0.2 + k * 0.13]),
  chart: () => [2, 5, 7, 9, 12].map((i, k) => [k * 0.12, i, 0.36, 3.4, -0.3 + k * 0.15]),
  plunge: o => [[0, 1, 0.2 + 0.12 * (o.p || 0.5), 1.4, 0.4], [0.07, 4, 0.22, 1.6, 0.4]],
  saved: () => [[0, 5, 0.26, 1.6, 0], [0.08, 7, 0.26, 1.8, 0]],
  tilt: () => [[0, 1, 0.3, 1.6, 0], [0.12, 0, 0.3, 2.0, 0]],
  drain: () => [[0, 4, 0.28, 2.0, 0], [0.16, 1, 0.28, 2.6, 0]],

  step: (o, m) => [[0, m.walk('step', 2, 6), 0.34, 2.0, m.side(0.15)]],
  jump: o => [[0, step(3 + (o.n || 1)), 0.36, 2.2, -0.1], [0.08, step(5 + (o.n || 1)), 0.36, 2.4, 0.1]],
  crown: () => [[0, 5, 0.36, 2.6, -0.15], [0.1, 7, 0.36, 2.8, 0], [0.2, 9, 0.38, 3.2, 0.15]],

  chess: (o, m) => {
    const a = m.walk('chess', 2, 6);
    if (o.check || o.promo) return [[0, a, 0.36, 2.2, -0.1], [0.1, step(a + 4), 0.4, 2.6, 0.1]];
    return o.taken ? [[0, a, 0.36, 2.2, -0.15], [0.08, step(a + 1 + Math.min(4, o.taken)), 0.32, 2.2, 0.15]] : [[0, a, 0.34, 2.0, m.side(0.15)]];
  },

  stone: (o, m) => { const a = m.walk('stone', 1, 6); return o.captured ? [[0, a, 0.34, 2.0, -0.12], [0.1, step(a + 4), 0.38, 2.4, 0.12]] : [[0, a, 0.34, 2.0, m.side(0.15)]]; },
  reversi: (o, m) => {
    const a = m.walk('reversi', 2, 6);
    if (o.corner) return [[0, a, 0.36, 2.2, -0.1], [0.1, step(a + 4), 0.4, 2.6, 0.1]];
    return o.n >= 5 ? [[0, a, 0.34, 2.0, -0.12], [0.09, step(a + 2 + Math.min(3, o.n - 5)), 0.3, 2.2, 0.12]] : [[0, a, 0.34, 2.0, m.side(0.15)]];
  },
  move: (o, m) => { const a = m.walk('move', 2, 7); return o.hit ? [[0, a, 0.36, 2.0, m.side(0.15)], [0.08, step(a + 4), 0.4, 2.4, 0]] : [[0, a, 0.34, 2.0, m.side(0.15)]]; },
  bear: o => { const r = step(((o.n || 1) - 1) % 8 + 2); return [[0, r, 0.42, 2.6, -0.2 + r * 0.04]]; },
  dice: () => [[0, 4, 0.14, 1.0, -0.2], [0.06, 6, 0.14, 1.0, 0.2]],

  trick: (o, m) => [[0, m.walk('trick', 3, 7), 0.34, 2.0, m.side(0.15)]],
  take: o => (o.queen ? [[0, 2, 0.3, 2.6, 0], [0.12, 0, 0.32, 3.2, 0]] : [[0, 5, 0.22, 1.6, 0.2], [0.07, 4, 0.2, 1.6, -0.2]]),

  tap: () => [[0, 5, 0.16, 1.0, 0]],
};

export const CATALOG = [
  ['Card placed', 'card'],
  ['Card to a foundation, ace to king', 'home', 'ranks'],
  ['Stock turned', 'draw'],
  ['Card turned over', 'flip'],
  ['New deal', 'deal'],
  ['Stock turned back over', 'gather'],
  ['Move not allowed', 'invalid'],
  ['Undo', 'undo'],
  ['Card picked, or hint shown', 'select'],
  ['Pyramid: pair removed', 'pair'],
  ['Pyramid: king removed', 'single'],
  ['Golf: a run of cards', 'chain', 'run'],
  ['Game won', 'win'],
  ['No moves left', 'over'],
  ['Mines: dig', 'dig'],
  ['Mines: an area opens', 'clear'],
  ['Mines: flag', 'flag'],
  ['Mines: flag removed', 'unflag'],
  ['Mines: hit a mine', 'boom'],
  ['2048: tiles slide', 'slide'],
  ['2048: tiles join', 'merge', 'joins'],
  ['Mahjong: pair removed', 'match'],
  ['Pipes: piece laid', 'lay'],
  ['Dominoes: tile played', 'domino'],
  ['Dominoes: a player passes', 'pass'],
  ['Dominoes: a hand ends', 'hand'],
  ['Pipes: water fills a pipe', 'flow'],
  ['Blocks: shape set down', 'land'],
  ['Blocks: rows cleared', 'rows'],
  ['Blocks: new level', 'level'],
  ['Blocks: shape turned', 'turn'],
  ['Escape: footstep', 'stride'],
  ['Escape: key picked up', 'key'],
  ['Escape: door opens', 'door'],
  ['Escape: door without its key', 'locked'],
  ['Escape: switch', 'lever'],
  ['Escape: the stairs', 'stairs'],
  ['Walls: a wall grows', 'grow'],
  ['Walls: an end reaches the side', 'set'],
  ['Walls: a part fenced off, more for a larger part', 'fence'],
  ['Walls: a ball breaks the wall', 'crack'],
  ['Walls: board cleared', 'cleared'],
  ['Walls: the next board', 'board'],
  ['Labyrinth: farther along the way', 'roll'],
  ['Labyrinth: marble meets a wall', 'knock'],
  ['Labyrinth: marble drops into a hole', 'drop'],
  ['Tic-tac-toe: your mark', 'mark'],
  ['Tic-tac-toe: the other side’s mark', 'reply'],
  ['Cat & Mouse: a step', 'scurry'],
  ['Cat & Mouse: blocks pushed', 'push'],
  ['Cat & Mouse: a cat caught', 'pen'],
  ['Sliding blocks: block slid', 'shift'],
  ['Sudoku: digit placed', 'digit'],
  ['Sudoku: pencil note', 'pencil'],
  ['Nonograms: squares stitched', 'stitch'],
  ['Nonograms: squares crossed off', 'tack'],
  ['Bubbles: shot', 'shoot'],
  ['Bubbles: bubble stays', 'stick'],
  ['Bubbles: group pops', 'pop'],
  ['Bubbles: ceiling comes down', 'lower'],
  ['Chimes: a bar broken, higher for a higher row', 'chime'],
  ['Chimes: ball off the paddle', 'paddle'],
  ['Chimes: ball lost', 'miss'],
  ['Chimes: a wall cleared, your notes played back', 'encore'],
  ['Chimes: an extra caught', 'extra'],
  ['Powder: a new turn', 'carve'],
  ['Powder: close pass', 'close'],
  ['Powder: landmark', 'milepost'],
  ['Marble run: stud', 'stud'],
  ['Marble run: ring reached', 'ring'],
  ['Marble run: bump on a rail', 'bump'],
  ['Checkers: piece moved', 'step'],
  ['Checkers: jump', 'jump'],
  ['Checkers: king made', 'crown'],
  ['Chess: a move', 'chess'],
  ['Go: stone played', 'stone'],
  ['Reversi: disc placed', 'reversi'],
  ['Backgammon: checker moved', 'move'],
  ['Backgammon: checker taken off', 'bear'],
  ['Backgammon: dice', 'dice'],
  ['Hearts: card played', 'trick'],
  ['Hearts: trick taken', 'take'],
  ['Orrery: planet struck', 'bumper'],
  ['Orrery: slingshot', 'sling'],
  ['Orrery: moon target', 'target'],
  ['Orrery: all three moons down', 'bank'],
  ['Orrery: a window lit', 'lane'],
  ['Orrery: all three windows', 'lanes'],
  ['Orrery: a chime post', 'chime'],
  ['Orrery: all three chime posts', 'chimes'],
  ['Orrery: the black hole', 'hole'],
  ['Orrery: out of the black hole', 'holeout'],
  ['Orrery: a moonshot', 'moonshot'],
  ['Orrery: full moon', 'fullmoon'],
  ['Orrery: up the ramp', 'climb'],
  ['Orrery: round the orbit', 'loop'],
  ['Orrery: star lit', 'twinkle'],
  ['Orrery: constellation drawn in', 'constellation'],
  ['Orrery: chart finished', 'chart'],
  ['Orrery: launch', 'plunge'],
  ['Orrery: ball lost', 'drain'],
  ['Orrery: ball saved', 'saved'],
  ['Orrery: tilt', 'tilt'],
  ['Menu button', 'tap'],
];


const LEVELS = { off: 0, quiet: 0.4, on: 1 };
export const LEVEL_NAMES = { on: 'On', quiet: 'Quiet', off: 'Off' };

const MAX_VOICES = 28;
const LONGEST = 4.4;
const BUDGET = 4e6;
export const LIMITER_LIFT = 1.1356;

const samples = new Map();
const halls = new Map();
let held = 0;

function hall(ac, id) {
  const key = id + '/' + ac.sampleRate;
  let buf = halls.get(key);
  if (!buf) {
    const [l, r] = hallImpulse(INSTRUMENTS[id].hall, ac.sampleRate);
    buf = ac.createBuffer(2, l.length, ac.sampleRate);
    buf.getChannelData(0).set(l);
    buf.getChannelData(1).set(r);
    halls.set(key, buf);
  }
  return buf;
}

function sample(ac, id, i, vel, dur) {
  const I = INSTRUMENTS[id], rate = ac.sampleRate;
  let layer = 1, need, key;
  if (I.shaped) {
    need = Math.round(dur * 100) / 100;
    key = `${id}/${rate}/${i}/${need}`;
  } else {
    layer = I.layers.reduce((a, b) => (Math.abs(b - vel) < Math.abs(a - vel) ? b : a));
    need = Math.min(LONGEST, Math.ceil(dur / 0.4 - 1e-6) * 0.4);
    key = `${id}/${rate}/${i}/${layer}`;
  }
  let e = samples.get(key);
  if (e && e.dur >= need - 1e-6) { samples.delete(key); samples.set(key, e); return e; }
  if (e) { held -= e.buf.length; samples.delete(key); }
  const data = I.make(SCALE[i], layer, need, rate);
  const buf = ac.createBuffer(1, data.length, rate);
  buf.getChannelData(0).set(data);
  e = { buf, vel: layer, dur: need };
  samples.set(key, e);
  held += data.length;
  for (const [k, old] of samples) {
    if (held <= BUDGET) break;
    if (k === key) continue;
    samples.delete(k); held -= old.buf.length;
  }
  return e;
}

function stored(ac, id, t, i, vel, dur) {
  const I = INSTRUMENTS[id], e = sample(ac, id, i, vel, dur);
  const len = Math.min(dur, e.dur), k = vel / e.vel;
  const src = ac.createBufferSource();
  src.buffer = e.buf;
  const g = ac.createGain();
  g.gain.value = k;
  if (I.fade) {
    const fade = dur > e.dur ? 0.3 : I.fade;
    g.gain.setValueAtTime(k, t + len - fade);
    g.gain.linearRampToValueAtTime(0, t + len);
  }
  src.connect(g);
  const tail = I.tail || 0;
  src.start(t); src.stop(t + len + tail + 0.05);
  return { node: g, end: t + len + tail };
}

function ring(ac, id, t, i, vel, dur) {
  const env = ac.createGain();
  env.gain.value = 0;
  env.gain.setValueAtTime(0, t);
  for (let k = 1; k <= 6; k++) env.gain.linearRampToValueAtTime(0.5 - 0.5 * Math.cos(Math.PI * k / 6), t + BOWL_ATTACK * k / 6);
  env.gain.setValueAtTime(1, t + dur - BOWL_RELEASE);
  env.gain.linearRampToValueAtTime(0, t + dur);
  let lead = 0;
  INSTRUMENTS[id].parts(SCALE[i], dur).forEach((p, k) => {
    lead = k % 2 ? lead + (Math.random() * 2 - 1) * BOWL_STEP : 1 + Math.random();
    const o = ac.createOscillator();
    o.frequency.value = p.hz;
    const g = ac.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(p.amp * vel, t);
    g.gain.setTargetAtTime(0, t, p.tau);
    o.connect(g); g.connect(env);
    o.start(t + lead / p.hz); o.stop(t + dur + 0.05);
  });
  return { node: env, end: t + dur };
}

function rig(ac, id, volume) {
  const I = INSTRUMENTS[id];
  const input = ac.createGain();
  const out = ac.createGain();
  out.gain.value = I.gain * volume;
  const send = ac.createGain();
  send.channelCount = 1; send.channelCountMode = 'explicit'; send.channelInterpretation = 'speakers';
  send.gain.value = HALL_SEND * 2;
  const room = ac.createConvolver();
  room.normalize = false;
  room.buffer = hall(ac, id);
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -3; limit.knee.value = 3; limit.ratio.value = 12;
  limit.attack.value = 0.003; limit.release.value = 0.25;
  const trim = ac.createGain();
  trim.gain.value = 1 / LIMITER_LIFT;
  input.connect(out);
  input.connect(send); send.connect(room); room.connect(out);
  out.connect(limit); limit.connect(trim); trim.connect(ac.master || ac.fader || ac.destination);
  return { ac, id, input, out, voices: [], recent: new Map() };
}

function strike(r, t, i, vel, dur, pan) {
  const { ac, id } = r, now = ac.currentTime;
  i = step(i);
  const last = r.recent.get(i);
  if (last != null && Math.abs(t - last) < 0.04) return;
  r.recent.set(i, t);
  r.voices = r.voices.filter(v => v.end > now);
  let ringing = r.voices.filter(v => v.t <= t && v.end > t);
  while (ringing.length >= MAX_VOICES) {
    const v = ringing.reduce((a, b) => (b.t < a.t ? b : a));
    v.gate.gain.setTargetAtTime(0, t, 0.12);
    v.end = t;
    ringing = ringing.filter(x => x !== v);
  }
  const tone = INSTRUMENTS[id].parts ? ring(ac, id, t, i, vel, dur) : stored(ac, id, t, i, vel, dur);
  const gate = ac.createGain();
  if (ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan || 0));
    tone.node.connect(p); p.connect(gate);
  } else {
    gate.gain.value = Math.SQRT1_2;
    tone.node.connect(gate);
  }
  gate.connect(r.input);
  const v = { t, end: tone.end, gate };
  r.voices.push(v);
  return v;
}

function playNotes(r, notes, t0) {
  const I = INSTRUMENTS[r.id];
  return notes.map(([at, i, vel, dur, pan]) => strike(r, t0 + at, i, vel * I.vel, dur * I.len, pan)).filter(Boolean);
}
const LETS_GO = { crack: () => 0.05, set: o => (o.both ? 0.25 : 0), fence: o => (o.both ? 0.25 : 0) };
const HOLDERS = { grow: 1 };
let holding = null;
function letGo(t, tau) { if (!holding) return; for (const v of holding) if (v.end > t) { v.gate.gain.setTargetAtTime(0, Math.max(t, v.t), tau); v.end = Math.max(t, v.t) + tau * 5; } holding = null; }

let ctx = null;
let live = null;
let stale = false;
let volume = null;
let instrument = null;
let warming = 0;
let band = null;
let trouble = '';
const note = e => { trouble = String((e && e.message) || e); };
const memory = makeMemory();

export const VOL_DEFAULT = 100;
function readVolume() {
  if (volume == null) {
    let v = Number(store.get('opt:volume', NaN));
    if (!Number.isFinite(v)) { const old = store.get('opt:sound', 'on'); v = old === 'off' ? 0 : old === 'quiet' ? 63 : VOL_DEFAULT; }
    volume = Math.max(0, Math.min(100, Math.round(v)));
  }
  return volume;
}
const volGain = () => Math.pow(readVolume() / 100, 2);
function readLevel() { return readVolume() === 0 ? 'off' : 'on'; }
export const STRIP = ['piano', 'epiano', 'harp', 'guitar', 'flute', 'kalimba', 'handpan', 'bowls'];
export const MOVED = { glass: 'flute', naflute: 'flute', shakuhachi: 'flute', koto: 'harp', dulcimer: 'guitar' };
const offered = v => (STRIP.includes(v) ? v : MOVED[v] || DEFAULT_INSTRUMENT);
function readInstrument() {
  if (instrument == null) {
    const v = store.get('opt:instrument', DEFAULT_INSTRUMENT);
    instrument = offered(v);
    if (instrument !== v) store.set('opt:instrument', instrument);
  }
  return instrument;
}

function liveRig() {
  if (!live && ctx) { try { live = rig(ctx, readInstrument(), 1); warm(); } catch (e) { note(e); live = null; } }
  return live;
}

function warm() {
  const r = live;
  if (!r || !INSTRUMENTS[r.id].make) return;
  const I = INSTRUMENTS[r.id], jobs = [];
  for (const name of ['tap', 'deal', 'flip', 'undo', 'invalid']) jobs.push(...SOUNDS[name]({}));
  for (let i = 0; i <= 7; i++) jobs.push(...SOUNDS[i < 2 ? 'draw' : 'card']({}, { walk: () => i, turn: () => i, side: () => 0 }));
  for (let rank = 1; rank <= 13; rank++) jobs.push(...SOUNDS.home({ rank }));
  const job = ++warming;
  const next = () => {
    if (job !== warming || live !== r || !jobs.length) return;
    const [, i, vel, dur] = jobs.shift();
    try { sample(r.ac, r.id, step(i), vel * I.vel, dur * I.len); } catch (e) { note(e); return; }
    setTimeout(next, 12);
  };
  setTimeout(next, 40);
}

let game = '';
export const playsIn = (id, where) => !!SCORES[id] && (!SCORES[id].game || SCORES[id].game === where) && !hiddenIn(id, where);
function readScore() { return scoreFor(game, (k, f) => store.get(k, f), id => playsIn(id, game)); }
const single = (id, len) => ({ name: INSTRUMENTS[id].name, icon: id, len, loud: LOUD[id], part: { voice: id } });
export const LEADS = {
  piano: single('piano', 2.6), epiano: single('epiano', 3), flute: single('flute', 0.9), harp: single('harp', 3),
  kalimba: single('kalimba', 1.6), guitar: single('guitar', 2.6), glass: single('glass', 1),
  mandolin: { name: 'Mandolin', icon: 'mandolin', len: 1.4, loud: LEAD_LOUD.mandolin, part: { voice: 'mandolin' } },
  hollow: { name: 'Hollow wave', icon: 'hollow', len: 0.7, loud: LEAD_LOUD.hollow, part: { voice: 'chip', opt: { duty: 0.5, vib: 1, tau: 0.8 } } },
  synth: { name: 'Synth', icon: 'synth', loud: LEAD_LOUD.synth, part: { voice: 'synthLead' } },
  concertflute: { name: 'Flute', icon: 'flute', loud: LEAD_LOUD.concertflute, part: wind('flute', 1.6) },
  clarinet: { name: 'Clarinet', icon: 'clarinet', loud: LEAD_LOUD.clarinet, part: wind('clarinet', 1.8) },
  violins: { name: 'Violins', icon: 'violin', loud: LEAD_LOUD.violins, part: rec('violins', { attack: 0.12, release: 0.5, level: 0.9, soften: 2400 }) },
  violin: { name: 'Violin', icon: 'violin', loud: LEAD_LOUD.violin, part: VIOLIN },
  fiddle: { name: 'Fiddle', icon: 'violin', loud: LEAD_LOUD.fiddle, part: FIDDLE },
  whistle: { name: 'Whistle', icon: 'whistle', loud: LEAD_LOUD.whistle, part: rec('recorder', { attack: 0.04, release: 0.25, level: 1.2, soften: 3000 }) },
  trumpet: { name: 'Muted trumpet', icon: 'trumpet', shift: -12, loud: LEAD_LOUD.trumpet, part: rec('harmontrumpet', { attack: 0.04, release: 0.25, level: 1.6, soften: 3200 }) },
  sax: { name: 'Saxophone', icon: 'sax', shift: -12, loud: LEAD_LOUD.sax, part: rec('sax', { attack: 0.05, release: 0.3, level: 2, soften: 2600 }) },
};
const leadsOf = id => (SCORES[id].leads || []).filter(v => LEADS[v]);
function readLead(id) { const v = store.get('opt:lead:' + id, ''); return SCORES[id] && leadsOf(id).includes(v) ? v : ''; }
function dressed(id) { return dress(SCORES[id], readLead(id)); }
export function dress(base, v) {
  if (!v) return base;
  const own = base.parts.lead, L = LEADS[v], S = Object.create(base);
  const part = { pan: own.pan, linger: own.linger, ...L.part, vel: base.loud / L.loud * ((base.leadTrim || {})[v] ?? 1) };
  if (L.len) part.len = L.len;
  if (L.shift) part.shift = L.shift;
  S.parts = { ...base.parts, lead: part };
  return S;
}

let waiting = null;
let retrying = false;
let failed = '';
const watchers = new Set();
const tell = () => { for (const fn of [...watchers]) { try { fn(); } catch (e) { note(e); } } };
function decoder() {
  if (ctx) return ctx;
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return new Off(1, 1, 44100);
}
function fetchFor(id) {
  const need = banksOf(SCORES[id]);
  if (!need.length || ready(need) || (waiting && waiting.id === id)) return;
  let ac;
  try { ac = decoder(); } catch (e) { note(e); return; }
  const w = waiting = { id, done: 0, total: 0 };
  failed = '';
  load(need, ac, (done, total) => { w.done = done; w.total = total; if (waiting === w) tell(); }).then(
    () => { if (waiting !== w) return; waiting = null; if (readScore() === id) strike_up(); tell(); },
    e => { note(e); if (waiting !== w) return; waiting = null; failed = id; tell(); });
  tell();
}

let toy = false;
function strike_up() {
  if (band) band.hush();
  band = null;
  const id = toy ? '' : readScore();
  if (!id) { waiting = null; return; }
  const need = banksOf(SCORES[id]);
  if (need.length && !ready(need)) { fetchFor(id); return; }
  waiting = null;
  if (need.length) keep(need);
  if (!ctx) return;
  try { const S = dressed(id); warmScore(ctx, S); band = scoreRig(ctx, S, youGain(), bandGain() / youGain()); } catch (e) { note(e); band = null; }
}

const REST = { think: 60, cards: 30, fast: 10 };
const KIND = {
  chess: 'think', go: 'think', checkers: 'think', reversi: 'think', backgammon: 'think', freecell: 'think', mines: 'think', mahjong: 'think', dominoes: 'think', blueribbon: 'think', slide: 'think', sudoku: 'think', nonogram: 'think',
  blocks: 'fast', bubbles: 'fast', chimes: 'fast', powder: 'fast', labyrinth: 'fast', marblerun: 'fast', pinball: 'fast',
};
const OWN_REST = { walls: 40 };
export const restFor = id => OWN_REST[id] ?? REST[KIND[id] || 'cards'];
const MENU_IDLE = 180, AHEAD = 0.9, RING_OUT = 8;
let touched = 0, played = 0, ticker = null;

export const BAL_DEFAULT = 50;
let balance = null;
function readBalance() {
  if (balance == null) {
    let v = Number(store.get('opt:balance', NaN));
    if (!Number.isFinite(v)) {
      const a = Number(store.get('opt:ambience', 70)), g = (Number.isFinite(a) ? Math.max(0, Math.min(100, a)) : 70) / 70;
      v = g <= 1 ? g * 50 : 50 + Math.min(1, (g - 1) / 0.4) * 50;
    }
    balance = Math.max(0, Math.min(100, Math.round(v)));
  }
  return balance;
}
const bandGain = () => { const b = readBalance(); return b <= 50 ? b / 50 : 1 + 0.4 * (b - 50) / 50; };
const youGain = () => { const b = readBalance(); return b <= 50 ? 1 : 1 - 0.4 * (b - 50) / 50; };
const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
let dead = false, seenWall = 0, seenClock = 0, askedAt = 0;
const FRESH = false;
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
function watch() {
  if (!ctx || gone()) { seenWall = 0; return; }
  const w = nowS(), t = ctx.currentTime;
  if (ctx.state === 'running') {
    if (seenWall && w - seenWall > 0.9 && t - seenClock < 0.05) dead = true;
    if (t - seenClock >= 0.05 || !seenWall) { seenWall = w; seenClock = t; }
  } else seenWall = 0;
}
function hear(ac) {
  const was = ac.onstatechange;
  ac.onstatechange = () => {
    if (ac !== ctx) return;
    if (ac.state === 'running') askedAt = 0;
    else if (ac.state === 'interrupted') stale = true;
    seenWall = 0;
  };
  return was;
}

function tick() {
  watch();
  if (!ctx || ctx.state !== 'running' || gone()) return;
  if (readLevel() === 'off' || !band) {
    if (nowS() - Math.max(touched, played) > (readLevel() === 'off' ? 1 : RING_OUT)) { try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch {  } }
    return;
  }
  const quiet = nowS() - Math.max(touched, played), idle = game ? Math.max(restFor(game), band.player.S.rest ?? 0) : MENU_IDLE;
  if (quiet > idle + 8) { try { ctx.suspend(); } catch {  } return; }
  if (bandGain() <= 0) return;
  try { band.player.ambient(ctx.currentTime + AHEAD, { rest: quiet > idle }); } catch (e) { note(e); }
}

const canSilence = () => typeof navigator !== 'undefined' && !!navigator.audioSession && navigator.maxTouchPoints > 0;
function readThrough() { return canSilence() && store.get('opt:silenced', false) === true; }
function session() {
  try { if (navigator.audioSession) navigator.audioSession.type = readThrough() ? 'playback' : 'ambient'; } catch {  }
}

const FADE_OUT = 0.6, FADE_IN = 1.5;
let away = false, resumeOnReturn = false, fading = 0, aim = 1;
const gone = () => away || (typeof document !== 'undefined' && document.hidden);
function fadeTo(to, secs, done) {
  if (!ctx || !ctx.fader) { if (done) done(); return; }
  const g = ctx.fader.gain, t = ctx.currentTime, from = g.value;
  clearTimeout(fading);
  aim = to;
  try {
    g.cancelScheduledValues(t);
    g.setValueAtTime(from, t);
    for (let i = 1; i <= 16; i++) { const k = i / 16; g.linearRampToValueAtTime(from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * k)), t + k * secs); }
  } catch { g.value = to; }
  fading = setTimeout(() => { fading = 0; if (done) done(); }, (secs + 0.05) * 1000);
}

function mixer(ac) {
  const g = ac.createGain();
  g.gain.value = volGain();
  const limit = ac.createDynamicsCompressor();
  limit.threshold.value = -2; limit.knee.value = 2; limit.ratio.value = 20;
  limit.attack.value = 0.002; limit.release.value = 0.2;
  const trim = ac.createGain();
  trim.gain.value = 1 / LIMITER_LIFT;
  g.connect(limit); limit.connect(trim); trim.connect(ac.fader || ac.destination);
  return g;
}

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  session();
  try {
    ctx = new AC({ latencyHint: 'interactive' });
    ctx.fader = ctx.createGain();
    ctx.fader.connect(ctx.destination);
    ctx.master = mixer(ctx);
    hear(ctx);
    dead = false; askedAt = 0; seenWall = 0;
    aim = 1;
    live = null;
    strike_up();
    if (!band) liveRig();
    if (!ticker) ticker = setInterval(tick, 250);
  } catch (e) { note(e); ctx = null; live = null; band = null; }
}

export const WATER_DEFAULT = 70;
const WATER_CAP = 6, POND_VOICE = 'kalimba';
const MID = 74, OCTAVES = 3;
const SPAN = [Math.round(MID - 6 * OCTAVES), Math.round(MID + 6 * OCTAVES)];
let water = null, wbus = null, pondRig = null, wNotes = [], wSlots = new Map(), wSwipe = { i: -1, at: 0 }, wSwell = 1;
const SWELL_LOOPS = 4, SWELL_TOP = 1.8;
function readWater() { if (water == null) { const v = Number(store.get('opt:water', WATER_DEFAULT)); water = Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : WATER_DEFAULT; } return water; }
const waterGain = () => readWater() / WATER_DEFAULT;
const wet = () => !!ctx && readLevel() !== 'off' && !gone() && readWater() > 0;
function wBus() {
  if (!wbus || wbus.ac !== ctx) wbus = W.waterBus(ctx, ctx.master || ctx.fader || ctx.destination);
  wbus.gain.gain.value = waterGain() * 0.9;
  return wbus;
}
function wWhen() {
  const now = ctx.currentTime + 0.004;
  if (!band) return now;
  const p = band.player;
  let t = p.snap(now);
  for (let i = 0; i < 4; i++) {
    const k = Math.round((t - p.zero) / p.E), n = wSlots.get(k) || 0;
    if (n < 2) { wSlots.set(k, n + 1); if (wSlots.size > 64) wSlots.delete(wSlots.keys().next().value); return n ? t + p.E / 2 : t; }
    t = p.snap(t + p.E * 0.6);
  }
  return null;
}
function wPcs() {
  if (!band) return [];
  const C = band.player.chord, pcs = new Set();
  for (const v of Object.values(C)) if (Array.isArray(v)) for (const m of v) if (typeof m === 'number') pcs.add(((m % 12) + 12) % 12);
  if (typeof C.root === 'number') pcs.add(((C.root % 12) + 12) % 12);
  return [...pcs];
}
function wTones() {
  if (!band) return SCALE.map((_, i) => i);
  const C = band.player.chord, pcs = new Set();
  for (const v of Object.values(C)) if (Array.isArray(v)) for (const m of v) if (typeof m === 'number') pcs.add(((m % 12) + 12) % 12);
  if (typeof C.root === 'number') pcs.add(((C.root % 12) + 12) % 12);
  const out = [];
  for (let m = SPAN[0]; m <= SPAN[1]; m++) if (pcs.has(m % 12)) out.push(m);
  return out.length ? out : [62, 66, 69, 74, 78, 81, 86];
}
function sides(x) {
  const u = Math.max(0, Math.min(1, (x - 0.3) / 0.4)), s = u * u * (3 - 2 * u);
  return [1 - s, s];
}
function wNote(at, vel, x = 0.5, lower = 0) {
  const t = wWhen();
  if (t == null) return null;
  wNotes = wNotes.filter(a => a > t - 1);
  const over = wNotes.length >= WATER_CAP;
  wNotes.push(t);
  const T = wTones(), i = Math.max(0, Math.min(T.length - 1, Math.round(at * (T.length - 1))));
  const v = vel * waterGain() * (over ? 0.22 : 1), [bv, mv] = sides(x);
  if (v <= 0) return null;
  pondWater.last = { note: band ? T[i] - 12 * lower : SCALE[T[i]], bell: v * bv, music: v * mv };
  try {
    if (band) {
      const m = T[i] + (over ? 12 : 0) - 12 * lower;
      if (bv > 0.04) W.bell(ctx, wBus(), t, 440 * Math.pow(2, (m - 69) / 12), v * bv);
      if (mv > 0.04) {
        const p = band.player, S = p.S, TT = S.touch || {}, part = TT.part || ['orn', 'bells'].find(q => S.parts[q]) || 'touch';
        p.touching = true; p.panNext = 0;
        try { p.add(ctx.currentTime + 0.004, t, part, t, m, (TT.vel ?? (part === 'touch' ? 0.5 : 0.16)) * 1.3 * v * mv, lower ? 2.4 : TT.len ?? (part === 'touch' ? undefined : 0.6)); }
        finally { p.touching = false; p.panNext = undefined; }
      }
    } else {
      const idx = Math.max(0, Math.min(SCALE.length - 1, (over ? SCALE.length - 1 : T[i]) - 5 * lower));
      if (bv > 0.04) W.bell(ctx, wBus(), t, SCALE[idx], v * bv);
      if (mv > 0.04) {
        let r = liveRig();
        if (readInstrument() === 'flute') { if (!pondRig || pondRig.ac !== ctx) pondRig = rig(ctx, POND_VOICE, 1); r = pondRig; }
        playNotes(r, [[0, idx, 0.5 * v * mv, lower ? 2.4 : 1.2, 0]], t);
      }
    }
  } catch (e) { note(e); return null; }
  return Math.max(0, t - ctx.currentTime);
}
function wHow(ms, force) {
  if (typeof force === 'number') return 0.3 + 0.8 * force;
  if (typeof ms !== 'number') return 0.8;
  return Math.max(0.35, Math.min(1.1, 1.25 - ms / 400));
}
const wTouch = () => { played = nowS(); if (band) try { band.player.stir(ctx.currentTime); } catch (e) { note(e); } };
const pondWater = {
  tap(x, y, ms, force) {
    haptics.heard('water');
    if (!wet()) return null;
    wTouch();
    return wNote(1 - y, wHow(ms, force), x);
  },
  swipe(x, y, speed) {
    if (!wet()) return;
    wTouch();
    const T = wTones(), i = Math.round((1 - y) * (T.length - 1)), now = nowS();
    if (speed > 120 && now - wSwipe.at >= 1.2 / WATER_CAP && (i !== wSwipe.i || now - wSwipe.at > 0.25)) { wSwipe = { i, at: now }; wNote(1 - y, Math.min(0.9 * wSwell, (0.2 + speed / 1600) * wSwell), x); }
  },
  swipeEnd() { wSwipe = { i: -1, at: 0 }; wSwell = 1; },
  whirl(loops = 1.5) {
    const u = Math.max(0, Math.min(1, (loops - 1.5) / SWELL_LOOPS));
    wSwell = 1 + (SWELL_TOP - 1) * u * u * (3 - 2 * u);
    if (wet()) wTouch();
    return wSwell;
  },
  whirlEnd() { wSwell = 1; },
  koi(nature, x = 0.5) {
    haptics.heard('water');
    if (!wet()) return null;
    wTouch();
    if (nature === 'shy') return wNote(0.8, 0.35, x);
    if (nature === 'greedy') { const a = wNote(0.1, 0.6, x, 1); setTimeout(() => { if (wet()) wNote(0.25, 0.45, x, 1); }, 160); return a; }
    return wNote(nature === 'curious' ? 0.5 : 0.1, 0.7, x, 1);
  },
  pad(x = 0.5) {
    haptics.heard('water');
    if (!wet()) return null;
    wTouch();
    return wNote(0.5, 0.7, x);
  },
  fly(x = 0.5) {
    if (!wet()) return;
    setTimeout(() => { if (wet()) wNote(1, 0.4, x); }, 600);
  },
  frog(x = 0.5, pitch = 1) {
    haptics.heard('water');
    if (!wet()) return null;
    wTouch();
    const t = wWhen() ?? ctx.currentTime + 0.01, E = band ? band.player.E : 0.2, f0 = 1080 * pitch;
    const hzs = band ? wPcs().length ? (() => { const P = wPcs(), out = []; for (let m = 72; m <= 100; m++) if (P.includes(m % 12)) out.push(440 * Math.pow(2, (m - 69) / 12)); return out; })() : [880, 1175] : SCALE.flatMap(f => [f, f * 2, f * 4]);
    const near = hzs.reduce((b, f) => Math.abs(Math.log(f / f0)) < Math.abs(Math.log(b / f0)) ? f : b, hzs[0]);
    const up = hzs.filter(f => f > near * 1.05).sort((a, b) => a - b)[0] || near * 1.5;
    const pan = (x - 0.5) * 0.6;
    try {
      const bus = wBus();
      W.frog(ctx, bus, t, 0.7, pan, near / 1080);
      W.frog(ctx, bus, t + E, 0.5, pan, up / 1080);
      W.bell(ctx, bus, t + 2 * E, up / 2, 0.45);
    } catch (e) { note(e); }
    return Math.max(0, t - ctx.currentTime);
  },
};

export const sound = {
  get level() { return readLevel(); },
  get instrument() { return readInstrument(); },

  setLevel(v) { this.setVolume(v === 'off' ? 0 : v === 'quiet' ? 63 : readVolume() || VOL_DEFAULT); },
  get volume() { return readVolume(); },
  setVolume(v) {
    volume = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    store.set('opt:volume', volume);
    if (ctx && ctx.master) { try { ctx.master.gain.setTargetAtTime(volGain(), ctx.currentTime, 0.03); } catch { ctx.master.gain.value = volGain(); } }
  },
  get balance() { return readBalance(); },
  setBalance(v) {
    balance = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    store.set('opt:balance', balance);
    if (!band) return;
    const t = band.ac.currentTime;
    try { band.out.gain.setTargetAtTime(band.S.gain * youGain(), t, 0.05); band.amb.gain.setTargetAtTime(bandGain() / youGain(), t, 0.05); }
    catch { band.out.gain.value = band.S.gain * youGain(); band.amb.gain.value = bandGain() / youGain(); }
  },

  restart() {
    if (ctx) { try { ctx.close(); } catch {  } }
    ctx = null; live = null; band = null; dead = false; askedAt = 0; stale = false; away = false;
    touched = nowS();
    if (readLevel() === 'off') return;
    build();
    if (ctx && ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch {  } }
  },

  setInstrument(v) {
    instrument = offered(v);
    store.set('opt:instrument', instrument);
    if (ctx && live && live.id !== instrument) {
      try { live = rig(ctx, instrument, 1); warm(); } catch (e) { note(e);  }
    }
  },

  unlock() {
    touched = nowS();
    if (readLevel() === 'off') return;
    away = false;
    const stuck = ctx && ctx.state !== 'running' && askedAt && nowS() - askedAt > 0.5;
    if (ctx && (dead || ctx.state === 'closed' || ctx.state === 'interrupted' || stuck || (stale && ((IOS && FRESH) || ctx.state !== 'running')))) {
      try { ctx.close(); } catch {  }
      ctx = null; live = null; band = null; dead = false; askedAt = 0;
    }
    stale = false;
    if (ctx && ctx.fader && aim !== 1) fadeTo(1, FADE_IN);
    if (!ctx) build();
    if (ctx && ctx.state !== 'running') {
      if (!askedAt) askedAt = nowS();
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch {  }
    }
  },

  leave(hidden = true) {
    if (hidden && ctx) stale = true;
    if (away) return;
    away = true;
    if (!ctx || ctx.state !== 'running') { resumeOnReturn = false; return; }
    resumeOnReturn = true;
    fadeTo(0, FADE_OUT, () => { if (away && ctx) { try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch {  } } });
  },
  focus() {
    if (!away) return;
    away = false;
    if (IOS && FRESH && stale) return;
    if (!ctx || !resumeOnReturn || readLevel() === 'off') return;
    const p = (() => { try { return ctx.resume(); } catch { return null; } })();
    const after = () => { if (away || !ctx) return; if (ctx.state === 'running') stale = false; fadeTo(1, FADE_IN); };
    if (p && p.then) p.then(after, () => {}); else after();
  },
  background() { this.leave(true); },

  water: pondWater,
  get waterLevel() { return readWater(); },
  setWater(v) {
    water = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    store.set('opt:water', water);
    if (wbus && ctx) wBus();
  },

  get canPlaySilenced() { return canSilence(); },
  get playSilenced() { return readThrough(); },
  setPlaySilenced(on) {
    store.set('opt:silenced', !!on);
    session();
    if (ctx) dead = true;
  },

  get score() { return readScore(); },
  setScore(id) { store.set(keyFor(game), SCORES[id] ? id : ''); if (SCORES[id]) store.set('opt:scored', true); failed = ''; strike_up(); tell(); },
  get game() { return game; },
  setGame(id) {
    const was = readScore();
    game = id || '';
    haptics.setGame(game);
    if (readScore() !== was) { failed = ''; strike_up(); tell(); }
  },
  get toy() { return toy; },
  setToy(on) { if (toy === !!on) return; toy = !!on; strike_up(); tell(); },
  toyOut() {
    if (!ctx || readLevel() === 'off' || gone()) return null;
    played = nowS();
    if (ctx.state === 'suspended' && !stale) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch {  } }
    return { ac: ctx, out: ctx.master || ctx.fader || ctx.destination };
  },
  get suggested() { const id = SUGGESTED[game]; return id && SCORES[id] ? id : ''; },
  get lead() { const id = readScore(); return id ? readLead(id) : ''; },
  get leads() { const id = readScore(); return id ? leadsOf(id) : []; },
  setLead(v) { const id = readScore(); if (!id) return; store.set('opt:lead:' + id, leadsOf(id).includes(v) ? v : ''); strike_up(); },
  get waiting() { return waiting ? { id: waiting.id, done: waiting.done, total: waiting.total } : null; },
  get failed() { return failed; },
  get playing() { return !!band; },
  needsRecordings(id) { return !!SCORES[id] && banksOf(SCORES[id]).length > 0; },
  watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
  prepare() {
    const id = readScore(); if (id) { try { fetchFor(id); } catch (e) { note(e); } }
    if (!retrying && typeof window !== 'undefined') {
      retrying = true;
      window.addEventListener('online', () => { const f = failed; if (f && readScore() === f) { failed = ''; try { fetchFor(f); } catch (e) { note(e); } tell(); } });
    }
  },
  async stockUp() {
    try {
      if (!(store.get('opt:scored', false) || readScore()) || !navigator.onLine || !navigator.serviceWorker || !navigator.serviceWorker.controller) return false;
      if (navigator.connection && navigator.connection.saveData) return false;
      const { pack } = await recordingsList();
      if (store.get('audio:pack', 0) === pack) return true;
      await stockUp();
      store.set('audio:pack', pack);
      return true;
    } catch (e) { note(e); return false; }
  },
  progress(p) { if (band) band.player.progress(p); },
  flow(f) {
    if (!ctx || readLevel() === 'off' || gone() || toy) return;
    played = nowS();
    if (ctx.state === 'suspended' && !stale) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch {  } }
    if (band) { try { band.player.flow(f, ctx.currentTime); } catch (e) { note(e); } }
  },
  get beat() {
    if (!band) return null;
    const p = band.player, E = p.E, since = p.out.now() - p.zero;
    return { eighth: E, since: ((since % E) + E) % E, count: Math.floor(since / E) };
  },
  get band() { return band ? { id: band.S.id, started: band.started, section: band.player.sec, pace: band.player.G } : null; },

  noise(make, gain = 0.5) {
    if (!ctx || readLevel() === 'off' || gone()) return;
    try {
      const data = make(ctx.sampleRate), buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.getChannelData(0).set(data);
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = gain;
      src.connect(g); g.connect(ctx.master || ctx.fader || ctx.destination);
      src.start();
    } catch (e) { note(e); }
  },

  play(name, opts) {
    haptics.heard(name);
    if (!ctx || readLevel() === 'off' || gone() || toy) return;
    if (name !== 'tap' && (ROLE[name] || SOUNDS[name])) {
      played = nowS();
      if (ctx.state === 'suspended' && !stale) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch {  } }
    }
    if (band) {
      try { if (ROLE[name]) { const [kind, o] = wayFor(band.S, name, opts || {}); band.player.event(kind, { ...o, tapped: o.tapped !== false && nowS() - touched < 0.25 && !(o.delay > 0.05) }); } } catch (e) { note(e); }
      return;
    }
    const make = SOUNDS[name];
    if (!make) return;
    try {
      const o = opts || {};
      const r = liveRig();
      if (!r) return;
      const t0 = ctx.currentTime + 0.004 + (o.delay || 0), tau = LETS_GO[name] ? LETS_GO[name](o) : 0;
      if (tau) letGo(t0, tau);
      const struck = playNotes(r, make(o, memory), t0);
      if (HOLDERS[name]) holding = struck;
    } catch (e) { note(e);  }
  },

  demo(name, kind) {
    const say = (what, o) => {
      if (!band) return this.play(what, o);
      if (!ctx || readLevel() === 'off' || !ROLE[what]) return;
      try { band.preview.event(...wayFor(band.S, what, o || {})); } catch (e) { note(e); }
    };
    if (kind === 'ranks') [1, 4, 7, 10, 13].forEach((rank, i) => say('home', { rank, delay: i * (band ? 0.6 : 0.3) }));
    else if (kind === 'run') [1, 2, 3, 4, 5].forEach((n, i) => say('chain', { n, delay: i * (band ? 0.6 : 0.3) }));
    else if (kind === 'joins') [[4], [16], [64, 256], [1024]].forEach((values, i) => say('merge', { values, delay: i * (band ? 0.6 : 0.45) }));
    else say(name);
  },

  get state() { return ctx ? ctx.state : 'not started'; },
  get trouble() { return trouble; },
};

export async function renderNotes(notes, seconds = 6, rate = 44100, id = DEFAULT_INSTRUMENT) {
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  playNotes(rig(ac, id, 1), notes, 0.01);
  const buf = await ac.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

export function render(name, opts = {}, seconds = 6, rate = 44100, id = DEFAULT_INSTRUMENT) {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return renderNotes(SOUNDS[name](opts, makeMemory(rnd)), seconds, rate, id);
}
