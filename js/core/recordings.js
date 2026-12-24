
const part = (b, t, a, s) => f => (f < 165 ? b : f < 262 ? t : f < 392 ? a : s);
const FAMILY = {
  strings: f => (f < 150 ? 'cellos' : f < 300 ? 'violas' : 'violins'),
  'low strings': f => (f < 150 ? 'cellos' : 'violas'),
  choir: part('choirbass', 'choirtenor', 'choiralto', 'choirsop'),
  'choir ah': part('choirbassah', 'choirtenorah', 'choiraltoah', 'choirsopah'),
};
const MEMBERS = { strings: ['cellos', 'violas', 'violins'], 'low strings': ['cellos', 'violas'],
  choir: ['choirbass', 'choirtenor', 'choiralto', 'choirsop'], 'choir ah': ['choirbassah', 'choirtenorah', 'choiraltoah', 'choirsopah'] };
export const bankAt = (name, f) => (FAMILY[name] ? FAMILY[name](f) : name);
export const RECORDED = new Set(['rec', 'hit']);

export function banksOf(S) {
  const names = new Set();
  for (const P of Object.values(S.parts)) if (RECORDED.has(P.voice)) for (const b of MEMBERS[P.opt.bank] || [P.opt.bank]) names.add(b);
  return [...names];
}

const where = file => new URL('../../audio/' + file, import.meta.url).href;
const banks = new Map();
const asked = new Map();
let list = null, listing = null;

export function index() {
  if (list) return Promise.resolve(list);
  if (!listing) {
    listing = fetch(where('manifest.json'))
      .then(r => { if (!r.ok) throw new Error('recordings list: ' + r.status); return r.json(); })
      .then(m => (list = m), e => { listing = null; throw e; });
  }
  return listing;
}

const decode = (ac, data) => new Promise((yes, no) => { try { const p = ac.decodeAudioData(data, yes, no); if (p && p.then) p.then(yes, no); } catch (e) { no(e); } });

function begins(buf) {
  const x = buf.getChannelData(0), n = Math.min(x.length, buf.sampleRate * 2);
  let peak = 0;
  for (let i = 0; i < n; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > peak) peak = a; }
  let first = 0;
  while (first < n && Math.abs(x[first]) < peak * 0.02) first++;
  return Math.max(0, first - 64) / buf.sampleRate;
}

const STEADY = new Set(['organ', 'pedal']);
const HOP = 0.02;
const SOFT = 4;
const LIFT = 9, TRIM = 5;

export function steadyCurve(x, rate) {
  const hop = Math.round(rate * HOP), n = Math.floor(x.length / hop);
  if (n < 30) return null;
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const a = Math.max(0, (i - 1) * hop), b = Math.min(x.length, (i + 2) * hop); for (let j = a; j < b; j++) s += x[j] * x[j]; env[i] = Math.sqrt(s / (b - a)); }
  const body = Math.max(10, n - Math.round(0.5 / HOP)), mid = Array.from(env.subarray(5, Math.min(body, 175))).sort((p, q) => p - q), usual = mid[mid.length >> 1];
  if (!(usual > 1e-5)) return null;
  let from = 0; while (from < body && env[from] < usual * 0.7) from++;
  from += 3;
  const want = new Float32Array(n), ease = Math.round(1 / HOP);
  for (let i = from; i < body; i++) {
    const db = 20 * Math.log10(usual / Math.max(env[i], 1e-6));
    want[i] = Math.max(-TRIM, Math.min(LIFT, db)) * Math.min(1, (body - i) / ease);
  }
  const w = []; for (let k = -SOFT; k <= SOFT; k++) w.push(Math.exp(-0.5 * (k / (SOFT / 2)) ** 2));
  const tot = w.reduce((a, b) => a + b, 0), db = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = -SOFT; k <= SOFT; k++) { const j = i + k; if (j >= 0 && j < n) s += want[j] * w[k + SOFT]; } db[i] = s / tot; }
  return { hop, db };
}

export function steady(x, rate) {
  const c = steadyCurve(x, rate);
  if (!c) return 0;
  const { hop, db } = c, n = db.length;
  let most = 0;
  for (const v of db) if (v > most) most = v;
  for (let i = 0; i < x.length; i++) {
    const at = i / hop - 0.5, k = Math.max(0, Math.min(n - 1, Math.floor(at))), k2 = Math.min(n - 1, k + 1), f = Math.max(0, Math.min(1, at - k));
    x[i] *= Math.pow(10, (db[k] + (db[k2] - db[k]) * f) / 20);
  }
  return most;
}

async function fetchBank(name, ac, tick) {
  const notes = (await index()).banks[name];
  if (!notes) throw new Error(`no recordings called "${name}"`);
  const out = await Promise.all(notes.map(async n => {
    const res = await fetch(where(n.file));
    if (!res.ok) throw new Error(`${n.file}: ${res.status}`);
    const buf = await decode(ac, await res.arrayBuffer());
    if (STEADY.has(name)) for (let c = 0; c < buf.numberOfChannels; c++) steady(buf.getChannelData(c), buf.sampleRate);
    tick();
    return { hz: n.hz, gain: n.gain, buf, start: begins(buf) };
  }));
  banks.set(name, out);
}

export const ready = names => names.every(n => banks.has(n));

export async function load(names, ac, progress = () => {}) {
  const m = await index();
  const todo = names.filter(n => !banks.has(n)), total = todo.reduce((a, n) => a + (m.banks[n] ? m.banks[n].length : 0), 0);
  let done = 0;
  const tick = () => progress(++done, total);
  await Promise.all(todo.map(n => {
    if (!asked.has(n)) asked.set(n, fetchBank(n, ac, tick).finally(() => asked.delete(n)));
    return asked.get(n);
  }));
}

export function keep(names) { for (const k of [...banks.keys()]) if (!names.includes(k)) banks.delete(k); }

export function nearest(bank, f) {
  const notes = banks.get(bankAt(bank, f));
  if (!notes || !notes.length) return null;
  let best = notes[0], d = Infinity;
  for (const n of notes) { const e = Math.abs(Math.log(n.hz / f)); if (e < d) { d = e; best = n; } }
  return best;
}
export function numbered(bank, which) { const notes = banks.get(bank); return notes && notes.length ? notes[Math.round(which) % notes.length] : null; }

export async function stockUp(progress = () => {}) {
  const m = await index(), files = Object.values(m.banks).flat().map(n => n.file);
  let done = 0;
  for (const f of files) { const r = await fetch(where(f)); if (!r.ok) throw new Error(f + ': ' + r.status); await r.arrayBuffer(); progress(++done, files.length); }
  return m.pack;
}

export const held = () => [...banks.values()].flat().reduce((a, n) => a + n.buf.duration, 0);
