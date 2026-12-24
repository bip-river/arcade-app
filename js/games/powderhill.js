
import { clamp } from '../core/util.js';

export const RIDES = {
  skis: { name: 'Skis', edge: 7, grip: 0.62, scrub: 0.5, r: 0.35 },
  board: { name: 'Board', edge: 3.4, grip: 0.54, scrub: 0.14, r: 0.45 },
};

export const HILLS = {
  endless: { name: 'Endless mountain', length: 0, falls: 3 },
  meadow: { name: 'Meadow', grade: 'Green', length: 700, seed: 7, pitch: 3.1, trees: 1.6, clear: 5.5, half: 24 },
  glades: { name: 'Glades', grade: 'Blue', length: 1000, seed: 23, pitch: 4.4, trees: 3.2, clear: 4.4, half: 22 },
  chute: { name: 'Chute', grade: 'Black', length: 1300, seed: 41, pitch: 5.8, trees: 4.4, clear: 3.6, half: 17 },
};
export const HILL_IDS = Object.keys(HILLS), RIDE_IDS = Object.keys(RIDES);

export const CHUNK = 8;
export const START = 36;
export const DRAG = 0.012;
export const DOWN = 1.1, SAFE = 1.6;
export const MARK = 250;

export function at(hill, z) {
  const h = HILLS[hill] || HILLS.endless;
  if (h.length) return h;
  const k = clamp(z / 4000, 0, 1);
  return { pitch: 3 + 3.4 * k, trees: 1.2 + 3.6 * k, clear: 5.5 - 2.1 * k, half: 24 - 5 * k };
}

const hash = (a, b, c) => {
  let t = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA6B) ^ Math.imul(c | 0, 0xC2B2AE35)) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const seedOf = (hill, seed) => (HILLS[hill] && HILLS[hill].length ? HILLS[hill].seed : seed) | 0;

export function lineAt(hill, seed, z) {
  const s = seedOf(hill, seed), A = at(hill, z);
  const room = Math.max(0, A.half - A.clear - 3);
  const p1 = hash(s, 1, 0) * 6.283, p2 = hash(s, 2, 0) * 6.283;
  const w = Math.sin(z / 52 + p1) * 0.7 + Math.sin(z / 21 + p2) * 0.3;
  return w * Math.min(room, 11) * clamp(z / 80, 0, 1);
}
export function halfAt(hill, seed, z) {
  const s = seedOf(hill, seed);
  return at(hill, z).half + 2.5 * Math.sin(z / 57 + hash(s, 3, 0) * 6.283);
}

export function chunk(hill, seed, k) {
  const s = seedOf(hill, seed), out = [], z0 = k * CHUNK, h = HILLS[hill] || HILLS.endless;
  const A = at(hill, z0), half = halfAt(hill, s, z0);
  const past = h.length && z0 >= h.length - CHUNK;
  if (z0 >= START && !past) {
    const want = A.trees, n = Math.floor(want) + (hash(s, k, 9) < want % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const z = z0 + hash(s, k, 10 + i * 4) * CHUNK;
      const x = (hash(s, k, 11 + i * 4) * 2 - 1) * (half - 1);
      const rock = hash(s, k, 12 + i * 4) < 0.22;
      const size = 0.8 + hash(s, k, 13 + i * 4) * 0.5;
      const r = rock ? 0.75 * size : 0.8;
      if (Math.abs(x - lineAt(hill, s, z)) < A.clear + r) continue;
      out.push({ x, z, r, kind: rock ? 'rock' : 'tree', s: size });
    }
  }
  for (let side = -1; side <= 1; side += 2) {
    for (let j = 0; j < 6; j++) {
      const row = j % 3, i = 100 + j * 3 + (side > 0 ? 50 : 0);
      const z = z0 + (j < 3 ? 0 : CHUNK / 2) + hash(s, k, i) * 3;
      const edge = halfAt(hill, s, z);
      const x = side * (edge + 0.6 + row * 3.4 + hash(s, k, i + 1) * 1.6);
      out.push({ x, z, r: row ? 1 : 1.5, kind: 'tree', s: 0.9 + hash(s, k, i + 2) * 0.6, edge: true });
    }
  }
  return out.sort((a, b) => a.z - b.z);
}

export function newRun(hill = 'endless', ride = 'skis', seed = 1) {
  return {
    hill: HILLS[hill] ? hill : 'endless', ride: RIDES[ride] ? ride : 'skis', seed: seed | 0,
    x: 0, z: 0, v: 0, lean: 0, t: 0,
    falls: 0, down: 0, safe: 0, side: 0, close: 0, top: 0, over: false, done: false,
  };
}

export const valid = S => !!S && !!HILLS[S.hill] && !!RIDES[S.ride] &&
  ['x', 'z', 'v', 'lean', 't', 'falls', 'down', 'safe'].every(k => Number.isFinite(S[k]));

export function step(S, steer, dt, near) {
  const out = [];
  if (S.over || S.done) return out;
  const R = RIDES[S.ride], H = HILLS[S.hill], A = at(S.hill, S.z);
  const get = near || (k => chunk(S.hill, S.seed, k));
  S.t += dt;
  if (S.down > 0) {
    S.down = Math.max(0, S.down - dt);
    S.lean += (0 - S.lean) * Math.min(1, dt * 6);
    return out;
  }
  if (S.safe > 0) S.safe = Math.max(0, S.safe - dt);
  steer = clamp(steer || 0, -1, 1);
  S.lean += (steer - S.lean) * (1 - Math.exp(-R.edge * dt));
  S.v = Math.max(0, S.v + (A.pitch - DRAG * S.v * S.v - R.scrub * S.lean * S.lean * S.v) * dt);
  if (S.v > S.top) S.top = S.v;
  const z0 = S.z;
  S.x += S.lean * R.grip * S.v * dt;
  S.z += S.v * dt;

  const side = S.lean > 0.33 ? 1 : S.lean < -0.33 ? -1 : 0;
  if (side && side !== S.side) { S.side = side; if (S.v > 3) out.push({ carve: side }); }

  if (S.safe <= 0) {
    for (let k = Math.floor((z0 - 2) / CHUNK); k <= Math.floor((S.z + 2) / CHUNK); k++) {
      if (k < 0) continue;
      for (const o of get(k)) {
        const dx = S.x - o.x, reach = o.r + R.r;
        if (Math.abs(dx) < reach && o.z > z0 - 0.3 && o.z <= S.z + 0.3) {
          S.falls++; S.v = 0; S.down = DOWN; S.safe = SAFE; S.side = 0;
          S.x += (dx >= 0 ? 1 : -1) * (reach - Math.abs(dx) + 0.2);
          out.push({ fall: o.kind });
          if (!H.length && S.falls >= H.falls) { S.over = true; out.push({ over: true }); }
          return out;
        }
        if (!o.edge && o.z > z0 && o.z <= S.z && Math.abs(dx) < reach + 1.1 && S.v > 8) {
          S.close++;
          out.push({ close: dx > 0 ? -1 : 1 });
        }
      }
    }
  }
  const m0 = Math.floor(z0 / MARK), m1 = Math.floor(S.z / MARK);
  if (m1 > m0 && !(H.length && S.z >= H.length)) out.push({ mark: m1 });
  if (H.length && S.z >= H.length) { S.done = true; out.push({ finish: true }); }
  return out;
}

export function lineSteer(S) {
  const ahead = lineAt(S.hill, S.seed, S.z + 4 + S.v * 0.55);
  return clamp((ahead - S.x) / 3, -1, 1);
}

export function progress(S) {
  const H = HILLS[S.hill];
  return clamp(S.z / (H.length || 3000), 0, 1);
}

export const mph = v => Math.round(v * 2.237);
export function fmtRun(t) {
  const tenths = Math.floor((t || 0) * 10 + 1e-6), m = Math.floor(tenths / 600), s = Math.floor(tenths / 10) % 60;
  return `${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}
