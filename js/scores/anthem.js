import { roll, still, pad, THIRDS, hz } from '../core/score.js';
import { at, voices, rec, hit, SECTION, fall } from './shared.js';

const night = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
const KIT = new Set(['kick', 'taiko', 'tom', 'snare', 'clap', 'hat', 'shaker', 'tamb', 'cymbal']);

function sing(x, part, fig, vel, held, { shift = 0, top = 99 } = {}) {
  fig.forEach((c, j) => {
    const [m0, off, len] = Array.isArray(c) ? c : [c, j, null];
    let m = m0 + shift; while (m > top) m -= 12;
    x.add(part, x.t + off * x.E, m, vel * (j ? 0.9 : 1), j === fig.length - 1 ? held : (len ?? 1.6) * x.E);
  });
}
const T = (...figs) => figs;
const C = (root, bed, high, a, b) => ({ root, bed, high, phrases: [a, b] });
const RESTING = new Set(['hat', 'clap', 'tamb']);
const STUCK = new Set(['hat', 'clap', 'tamb', 'snare', 'shaker', 'drive', 'tom', 'cymbal', 'taiko']);
const AIR = new Set(['bed', 'bass', 'pad', 'cymbal', 'counter']);
const drum = (bank, level) => hit(bank, { level, release: 0.25 });


const MEL = {"V1":[[66,1],[69,1],[71,2],[74,3],[73,1],[71,2],[69,2],[66,4]],"V2":[[67,3],[69,1],[71,2],[74,4],[73,1],[71,1],[69,1],[71,3]],"V3":[[69,2],[69,1],[71,1],[74,4],[76,1],[74,3],[73,1],[69,3]],"V4":[[69,2],[71,1],[73,1],[76,2],[74,2],[73,1],[71,2],[69,1],[69,4]],"V5":[[66,1],[69,1],[71,2],[74,3],[73,1],[71,2],[69,2],[66,4]],"V6":[[67,2],[69,1],[71,1],[74,4],[73,1],[71,2],[69,1],[71,4]],"V7":[[69,2],[69,1],[71,1],[74,3],[76,1],[74,2],[73,2],[69,4]],"V8":[[69,2],[71,1],[73,1],[76,3],[74,1],[73,2],[71,2],[69,4]],"P1":[[71,1],[71,1],[74,2],[71,1],[69,1],[67,2]],"P2":[[69,1],[69,1],[74,2],[73,1],[69,3]],"P3":[[71,1],[74,1],[76,2],[74,1],[71,1],[67,2]],"P4":[[73,2],[76,2],[73,1],[71,1],[69,2]],"P5":[[71,1],[71,1],[74,2],[71,1],[69,1],[67,2]],"P6":[[69,1],[69,1],[74,2],[73,1],[69,3]],"P7":[[71,1],[74,1],[76,2],[74,1],[71,1],[67,2]],"P8":[[73,2],[76,2],[74,1],[73,3]],"C1":[[69,2],[74,1],[73,1],[74,2],[78,2]],"C2":[[76,1],[76,1],[73,1],[76,2],[73,3]],"C3":[[78,2],[76,1],[74,1],[74,1],[71,1],[69,2]],"C4":[[71,1],[74,1],[74,1],[76,2],[74,1],[74,2]],"C6":[[76,1],[76,1],[73,1],[76,2],[73,3]],"C7":[[78,2],[76,1],[74,1],[74,1],[71,1],[71,1],[69,1]],"C8":[[71,1],[74,1],[76,2],[74,4]],"B1":[[71,2],[74,1],[76,1],[76,4]],"B2":[[69,2],[74,1],[78,1],[74,4]],"B3":[[71,1],[74,1],[76,2],[74,1],[74,3]],"B4":[[73,2],[76,2],[76,4]],"T":[[69,2],[74,1],[73,1],[74,2],[76,2],[78,8]]};
const SCALE = [1, 2, 4, 6, 7, 9, 11];
const third = m => { let v = m - 1, steps = 0; while (steps < 2) { if (SCALE.includes(((v % 12) + 12) % 12)) steps++; if (steps < 2) v--; } return v; };

const D = (a, b) => C(50, [57, 62, 66, 69], [78, 81, 86], a, b), A = (a, b) => C(45, [57, 61, 64, 69], [76, 81, 85], a, b);
const Bm = (a, b) => C(47, [59, 62, 66, 71], [78, 83, 86], a, b), G = (a, b) => C(43, [55, 62, 67, 71], [79, 83, 86], a, b);
const Em = (a, b) => C(40, [52, 59, 64, 67], [79, 83, 88], a, b), DF = (a, b) => C(42, [54, 62, 66, 69], [78, 81, 86], a, b);
const SECTIONS = [
  [Bm(T(66, [69, 71], 69, [66, 64]), T(66, [69, 71], 74, [73, 71])), G(T(67, [71, 74], 71, [69, 67]), T(71, [74, 76], 74, 71)),
    D(T(69, [74, 73], 74, [76, 74]), T(74, [76, 78], 76, [74, 73])), A(T(73, [71, 69], 71, [73, 76]), T(76, [73, 71], 69, [71, 73]))],
  [G(T(71, [74, 76], 78, [76, 74]), T(74, [76, 78], 79, [78, 76])), DF(T(74, [76, 78], 81, [78, 76]), T(78, [81, 83], 81, [78, 74])),
    Em(T(76, [78, 79], 83, [81, 79]), T(79, [81, 83], 86, [83, 81])), A(T(81, [79, 78], 76, [78, 81]), T(81, [83, 85], 88, [85, 81]))],
  [D(T([66, 74], 78, [69, 78], 74), T([74, 81], 78, [66, 78], 74)), A(T([69, 76], [73, 81], 76, 73), T([64, 76], 81, [73, 69], 76)),
    Bm(T([66, 78], 74, [71, 83], 78), T([62, 74], [78, 71], 74, 78)), G(T([67, 79], [74, 71], 79, 74), T([62, 74], [79, 83], 79, 74)),
    D(T([74, 81], 78, [66, 78], 74), T([66, 74], 78, [69, 78], 74)), A(T([64, 76], 81, [73, 69], 76), T([69, 76], [73, 81], 76, 73)),
    Bm(T([62, 74], [78, 71], 74, 78), T([66, 78], 74, [71, 83], 78)), G(T([62, 74], [79, 83], 79, 74), T([67, 79], [74, 71], 79, 74)),
    Em(T(71, [74, 76], 76, 74), T(71, 74, 76, 79)), DF(T(69, [74, 78], 74, 78), T(78, 76, 74, 73)),
    G(T(71, [74, 76], 74, 74), T(79, [76, 74], 74, 71)), A(T(73, [76, 76], 76, 73), T(73, 76, [79, 78], 76))],
];
const CHORUS_A = ['C1', 'C2', 'C3', 'C4'], CHORUS_B = ['C1', 'C6', 'C7', 'C8'], BRIDGE = ['B1', 'B2', 'B3', 'B4'];
function plan(sec, r, c) {
  if (sec === 0) {
    const k = r % 6;
    return k === 1 ? { line: 'V' + (c + 1) } : k === 4 ? { line: 'V' + (c + 5) } : k === 3 ? { line: null, choir: 'oo' } : null;
  }
  if (sec === 1) { const k = r % 6; return k === 0 ? { line: 'P' + (c + 1), choir: 'oo' } : k === 3 ? { line: 'P' + (c + 5), choir: 'oo' } : { line: null, choir: k === 2 || k === 5 ? 'ah' : null }; }
  const part = c < 4 ? 'A' : c < 8 ? 'B' : 'bridge', id = (part === 'A' ? CHORUS_A : part === 'B' ? CHORUS_B : BRIDGE)[c % 4], k = r % 3;
  const sing = k === 0 ? part === 'A' : k === 1 ? part !== 'A' : false;
  return sing ? { line: id, harm: r >= 1, choir: r >= 1 ? 'ah' : null } : { line: null, choir: part === 'bridge' ? 'oo' : k === 2 ? 'ah' : null };
}

export const CONTROL = { voice: true, room: true, steer: true, wait: true, call: true };
export const LEAD = { tune: 1, dip: 0.38, band: 1, stuck: 15 };

export const Anthem = {
  id: 'anthem', game: 'klondike', bpm: 76, name: 'Golden Koi', collection: 'Klondike', players: 'piano, strings, band', leadName: 'Grand piano', leadIcon: 'piano', leads: ['violins', 'epiano'],
  touch: { part: 'keys', vel: 0.1, len: 0.5 }, amb: { level: 1, hold: 'pad', notes: 'bed', arp: null, low: null, holdVel: 0.18 },
  crown: { part: 'bells', vel: 0.12, top: 93 },
  cast: { keys: [50, 50, 50], chord: [['pad'], ['bed', 0.8]], bass: [['bass', -12]], sing: [['lead']], ring: [['bells']], hold: [['bed', 0, 0.9], ['violins', 7, 0.6]], top: 93 },
  rest: 180, drop: 60, onBar: 0, barsPer: [2, 1, 1],
  loud: 0.15, gain: 0.69, sectionAt: THIRDS, hall: { room: 0.82, damp: 0.45, wet: 0.2 }, most: 14,
  parts: {
    lead: { ...rec('grand', { release: 0.4, level: 1.1, soften: 4200 }), len: 2.4, pan: -0.05, most: 8 },
    keys: { ...rec('grand', { release: 0.3, level: 0.9, soften: 3000 }), len: 0.6, pan: -0.2, most: 14 },
    stab: { ...rec('grand', { release: 0.5, level: 1, soften: 3800 }), len: 1.4, pan: 0.1, most: 8 },
    bass: { voice: 'synthSub', vel: 0.9, len: 2.6, most: 3 },
    pad: { voice: 'synthPad', vel: 0.6, len: 8, most: 10, pan: 0 },
    bed: { ...SECTION, vel: 1.4, len: 8, most: 10 },
    violins: { ...rec('violins', { attack: 0.08, release: 0.35, level: 0.9, soften: 3400 }), len: 2.4, pan: 0.15, most: 6 },
    drive: { ...rec('low strings', { attack: 0.01, release: 0.1, level: 1.1, soften: 2600 }), len: 0.28, pan: -0.15, most: 8 },
    glock: { ...rec('glock', { release: 0.3, level: 0.3, soften: 4000 }), len: 2, pan: 0.3, most: 6 },
    flute: { ...rec('flute', { attack: 0.05, release: 0.35, level: 1.3 }), len: 1.4, pan: 0.2, most: 3 },
    spark: { ...rec('glock', { release: 0.3, level: 1.3, soften: 4000 }), len: 2, pan: 0.25, most: 4 },
    counter: { ...rec('violins', { attack: 0.25, release: 0.6, level: 1.5, soften: 3200 }), len: 4, pan: 0.2, most: 2 },
    bells: { ...rec('glock', { release: 0.3, level: 0.3, soften: 4000 }), len: 2, pan: 0.25, most: 12 },
    kick: { ...drum('kick', 1.3), len: 1.4, most: 6 }, taiko: { ...drum('taiko', 1.2), len: 1.4, most: 6, pan: -0.05 },
    tom: { ...drum('tom', 1), len: 1.2, most: 8, pan: 0.15 }, snare: { ...drum('snare', 0.8), len: 1, most: 4, pan: 0.05 },
    clap: { ...drum('clap', 0.7), len: 0.6, most: 4, pan: -0.05 }, hat: { ...drum('hat', 0.45), len: 0.5, most: 8, pan: 0.25 },
    shaker: { ...drum('shaker', 0.6), len: 0.3, most: 6, pan: -0.25 }, tamb: { ...drum('tamb', 0.4), len: 0.8, most: 4, pan: 0.3 },
    cymbal: { ...hit('cymbal', { level: 0.5, release: 1.5 }), len: 7, most: 2, pan: 0.2 },
  },
  sections: SECTIONS,
  state: () => ({ under: still(), n: 0, koi: 0, rounds: [-1, -1, -1], now: null, played: [], homed: -9 }),
  waits() { return CONTROL.wait; },
  pads(x) { if (x.sec >= 1) pad(x, this.under, 'bed', voices(x, x.C.bed), 0.1 + 0.04 * x.sec, 8); },
  groove({ add: add0, t0, len, E, s, n, C, c, sec, idle, ended, fresh, moved }) {
    if (ended) return;
    const dark = night();
    this.played = this.played.filter(w => w > t0 - 2 * len);
    const steer = CONTROL.steer && sec >= 1, last = this.played.length ? this.played[this.played.length - 1] : -9;
    const busy = steer && this.played.length >= 4, stuck = steer && t0 - Math.max(last, this.lastMove ?? -9) >= LEAD.stuck;
    const resting = steer && !stuck && t0 - Math.max(last, this.lastMove ?? -9) >= 2 * len;
    const off = stuck ? STUCK : resting ? RESTING : null;
    const add1 = !dark ? add0 : (p, t, m, v, l) => {
      if (p === 'glock' || (p === 'shaker' && s < 4)) return;
      if (p === 'keys' && s < 3 && Math.round((t - t0) / E) % 2) return;
      add0(p, t, m, v * (KIT.has(p) ? 0.72 : p === 'keys' ? 0.85 : 1), l);
    };
    const breath = sec === 2 && (c === 4 || c === 5) && !busy;
    const add = (p, t, m, v, l) => { if (breath && !AIR.has(p)) return; if (!off || !off.has(p)) add1(p, t, m, v * LEAD.band * (stuck && p === 'kick' ? 0.7 : 1), l); };
    if (steer && !stuck && this.homed > t0 - len) { add('cymbal', t0 - 1.2, { which: 0 }, 0.16, 3); add('taiko', t0, { which: 0 }, 0.22); }
    const beat = k => t0 + k * 2 * E, low = C.root - 12 < 33 ? C.root : C.root - 12, per = this.barsPer[sec];
    const heart = v => { add('kick', beat(0), { which: 0 }, v); add('kick', beat(0) + 0.3, { which: 0 }, v * 0.6); };
    if (idle >= this.drop) { heart(0.16); return; }
    if (fresh && c === 0) this.rounds[sec]++;
    const r = Math.max(0, this.rounds[sec]), bridge = sec === 2 && c >= 8;
    if (moved) { add('cymbal', t0, { which: 1 }, 0.3, 6); add('kick', t0, { which: 2 }, 0.4); add('taiko', t0, { which: 0 }, 0.34); }
    if (fresh) {
      const p = plan(sec, r, c);
      this.now = p;
      if (p && p.line) {
      }
      if (p && p.choir) C.bed.forEach((m, j) => add('bed', t0 + j * 0.05, m < 46 ? m + 12 : m, p.choir === 'ah' ? 0.2 : 0.15, per * len + 1.5));
      if (sec === 2 && c % 4 === 0 && r >= 1) add('cymbal', t0, { which: 1 }, 0.22, 5);
    }
    if (sec === 0) {
      heart(0.16 + 0.03 * s);
      const keys = [C.bed[1], C.bed[2], C.bed[3], C.bed[2]];
      for (let k = 0; k < 8; k++) if (s >= 1 || k % 2 === 0) add('keys', t0 + k * E, keys[k % 4], (k % 2 ? 0.06 : 0.09) * (1 + 0.1 * s));
      add('bass', t0, low, 0.2 + 0.03 * s, len);
      if (s >= 1) for (let k = 1; k < 8; k += 2) add('shaker', t0 + k * E, { which: k % 4 === 1 ? 0 : 1 }, 0.1);
      return;
    }
    const keys = [C.bed[1], C.bed[2], C.bed[3], C.bed[2]];
    if (CONTROL.room) [0, 4].forEach(k => [C.bed[0], C.bed[1]].forEach((m, j) => add('keys', t0 + k * E + j * 0.02, m, (k ? 0.06 : 0.08) * (1 + 0.06 * s), 3 * E)));
    else for (let k = 0; k < 8; k++) add('keys', t0 + k * E, keys[k % 4] + (sec === 2 ? 12 : 0), (k % 2 ? 0.07 : 0.1) * (1 + 0.06 * s));
    for (let k = 0; k < 4; k++) if (!bridge || k % 2 === 0) add('kick', beat(k), { which: 0 }, 0.24 + 0.04 * (s - 2) + (k === 0 ? 0.06 : 0));
    if (sec === 2) add('bass', t0, low, (0.19 + 0.02 * s) * 1.15, len);
    else for (let k = 0; k < 8; k++) add('bass', t0 + k * E, low, (k % 2 ? 0.15 : 0.19) + 0.02 * s, 0.9 * E);
    for (let k = 1; k < 8; k += 2) add('shaker', t0 + k * E, { which: k % 4 === 1 ? 0 : 1 }, 0.1 + 0.02 * s);
    if (sec === 1) {
      if (s >= 3 || r % 2 === 1) for (let k = 0; k < 8; k++) add('drive', t0 + k * E, k % 4 === 0 ? C.root : C.bed[0], 0.16 + 0.03 * s);
      if (c === 3) { add('cymbal', t0 + len - 2.0, { which: 0 }, 0.2 + 0.03 * s, 4); for (let k = 4; k < 8; k++) add('tom', t0 + k * E, { which: k >= 6 ? 2 : 0 }, 0.12 + 0.04 * (k - 4)); }
      return;
    }
    C.bed.forEach((m, j) => add('bed', t0 + j * 0.03, m, 0.13, len + 0.6));
    if (!bridge) add('counter', t0, [78, 76, 74, 71][c % 4] - (dark ? 12 : 0), 0.2, len + 0.3);
    if (bridge) {
      for (let k = 0; k < 8; k++) if (c === 11 || k % 2 === 0) add('tom', t0 + k * E, { which: k % 2 ? 1 : 2 }, 0.12 + 0.015 * k + (c - 8) * 0.03);
      if (c === 11) add('cymbal', t0 + len - 2.0, { which: 0 }, 0.34, 4);
      return;
    }
    for (const k of [1, 3]) { add('snare', beat(k), { which: s >= 5 ? 1 : 0 }, 0.3); add('tamb', beat(k), { which: 0 }, 0.16); if (s >= 5 || r >= 1 || busy) add('clap', beat(k), { which: k === 1 ? 0 : 1 }, 0.14); }
    if (busy && s < 5) for (const k of [0, 2]) add('tamb', beat(k), { which: 0 }, 0.1);
    const hats = (s >= 5 || busy) && !dark ? 16 : 8;
    for (let k = 0; k < hats; k++) add('hat', t0 + k * len / hats, { which: k % 2 }, k % 2 ? 0.08 : 0.13);
    if (c === 7) for (let k = 4; k < 8; k++) add('tom', t0 + k * E, { which: k % 2 ? 1 : 2 }, 0.2 + 0.04 * (k - 4));
  },
  vocalise(add, t0, E, id, part, vel, under = false) {
    let t = t0, prev = null;
    const line = MEL[id];
    line.forEach(([m0, d], j) => {
      const m = under ? third(m0) : m0, last = j === line.length - 1, len = d * E + (last ? 0.6 : 0.1 + 0.35);
      if (prev == null) add(part, t, m, vel * 1.05, len);
      else add(part, t, { hz: hz(m), glide: Math.max(-5, Math.min(5, prev - m)), from: 0.35 }, vel, len);
      prev = m; t += d * E;
    });
  },
  intro(x) {
    x.add('pad', x.t, 59, 0.2, 8); x.add('pad', x.t, 66, 0.18, 8);
    roll(x, 'lead', x.t + 0.4, [59, 62, 66, 71], 0.2, j => 0.2 + j * 0.02, 2);
  },
  lead(x, note, held, fig) {
    const n = this.n++;
    const dark = night();
    this.played.push(x.t); this.lastMove = x.t;
    if (x.sec === 2 && fig.length > 1) fig = fig.slice(0, 1);
    const up = CONTROL.voice ? 0.1 : 0.04;
    sing(x, 'lead', fig, Math.min(1, ([0.46, 0.4, 0.43, 0.4][n % 4] + up * x.sec) * (dark ? 0.85 : 1) * LEAD.tune), held, { shift: dark ? -12 : 0 });
    if (x.sec >= 1) sing(x, 'violins', fig, 0.22 + 0.05 * x.sec, held, { shift: x.sec === 2 ? 0 : -12 });
    if (x.sec === 2) sing(x, 'flute', fig.slice(0, 1), 0.3, 1.3, { shift: dark ? -12 : 0, top: 84 });
    if (CONTROL.voice && x.sec >= 1) {
      x.duck(1 - LEAD.dip, 0.35 + x.E * Math.max(...fig.map((f, j) => (Array.isArray(f) ? f[1] : j))));
      if (x.sec === 2 && !x.crest && !dark) sing(x, 'spark', fig.slice(0, 1), 0.29, 1.2, { shift: 12, top: 96 });
    }
  },
  change(x) { this.pads(x); },
  stock(x) { if (x.sec >= 1) [0, 1].forEach(j => x.add('tom', x.t + j * x.E, { which: 1 + j }, 0.14)); else if (CONTROL.call) x.add('tom', x.t, { which: 1 }, 0.08); },
  answer(x, kind) {
    this.pads(x);
    if (kind !== 'stock' && x.sec === 0 && x.moves % 3 === 2 && !night()) at(x, 0.5, w => x.add('glock', w, x.C.high[x.moves % 3], 0.1));
  },
  home(x, tone) {
    const k = this.koi++, h = x.C.high;
    this.homed = x.t; this.lastMove = x.t;
    x.add('kick', x.t, { which: 1 }, 0.16 + 0.04 * x.sec);
    if (x.sec === 0) { if (!night()) x.add('glock', x.t + 0.02, tone, 0.14); x.add('lead', x.t + 0.02, tone - 12, 0.2, 1.4); }
    else [h[0] - 12, h[1] - 12, h[2] - 12].forEach((m, j) => x.add('violins', x.t + j * 0.05, m, 0.16 + 0.03 * x.sec, 1.2));
    if (k % 3 === 2) x.add('cymbal', x.t, { which: 1 }, 0.12, 4);
    if (CONTROL.call) x.C.bed.forEach((m, j) => x.add('bed', x.t + 0.1 + j * 0.04, m < 52 ? m + 12 : m, 0.12 + 0.03 * x.sec, 8 * x.E * 2));
  },
  flip(x, tone) {
    x.add('keys', x.t, tone, 0.12, 0.8);
    if (CONTROL.call) { const h = x.C.high, w = x.grid ? x.grid(x.t + x.E) : x.t + x.E; x.add('keys', w, h[1] - 12, 0.1, 0.8); x.add('keys', w + x.E, h[0] - 12, 0.09, 1.2); }
  },
  invalid(x) { x.add('bass', x.t, x.C.root - 12, 0.18, 0.4); },
  win(x) {
    const t = x.t, beat = 2 * x.E, bar = 4 * beat;
    let land = x.down ? x.down(t + 1) : t + 1.2; while (land < t + 1) land += beat;
    for (const b of this.under.notes) b.dur = Math.min(b.dur, land - b.t + 1);
    x.add('cymbal', Math.max(t, land - 1.6), { which: 0 }, 0.4, 6);
    for (let k = 0; k < 6; k++) { const w = land - 1.5 + k * 0.25; if (w >= t) x.add('tom', w, { which: k % 2 ? 1 : 2 }, 0.2 + 0.04 * k); }
    x.add('kick', land, { which: 2 }, 0.5); x.add('taiko', land, { which: 0 }, 0.45); x.add('cymbal', land, { which: 1 }, 0.4, 6);
    this.vocalise(x.add, land, x.E, 'T', 'violins', 0.4);
    [50, 57, 62, 66, 69].forEach((m, j) => x.add('bed', land + j * 0.05, m, 0.3 - j * 0.02, 7.5));
    [62, 66, 69, 74].forEach(m => x.add('pad', land, m, 0.22, 7.5));
    for (let k = 0; k < 4; k++) x.add('kick', land + k * beat, { which: 0 }, 0.34);
    for (const k of [1, 3]) { x.add('snare', land + k * beat, { which: 1 }, 0.3); x.add('clap', land + k * beat, { which: 0 }, 0.16); }
    for (let k = 0; k < 8; k++) { x.add('bass', land + k * x.E, 38, 0.24, 0.9 * x.E); x.add('keys', land + k * x.E, [74, 78, 81, 78][k % 4], 0.1); }
    const end = land + bar - 0.05;
    x.add('kick', end, { which: 2 }, 0.4); x.add('cymbal', end, { which: 1 }, 0.3, 6);
    [38, 50].forEach(m => x.add('bass', end, m, 0.3, 5));
    roll(x, 'bells', end + 0.2, [86, 90, 93], 0.15, 0.14, 2);
  },
  over(x) {
    this.under = still();
    [55, 62, 67, 71].forEach(m => x.add('pad', x.t + 0.2, m, 0.2, 8));
    const end = fall(x, 'lead', [74, 71, 69, 67], { vel: 0.34, gap: 0.62, len: 4 });
    [55, 59, 62].forEach((m, j) => x.add('bed', end + j * 0.05, m, 0.18, 5)); x.add('bass', end, 43, 0.22, 5);
  },
};
