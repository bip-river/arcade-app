
import { LEG, LEGS, legInfo, isDaily, partAt, partsAt, partNew } from './pinballsky.js';

export const OPEN = 7 / 15;
export const MACHINE = 'orrery';
export const chartId = n => `${MACHINE}:${n}`;
export const machineOf = n => Math.floor((Math.max(1, n | 0) - 1) / LEG);
export const LEG_CHARTS = LEG;
export const chartsOf = m => Array.from({ length: LEG_CHARTS }, (_, i) => m * LEG_CHARTS + i + 1);
export const needToOpen = m => Math.ceil(chartsOf(m).length * 3 * OPEN);
export const machineName = m => legInfo(m * LEG + 1).name;

const NEEDS = { bank: 'moons' };
export function partsFor(frontier, n) {
  const have = partsAt(Math.max(1, frontier | 0));
  for (const m of LEGS[legInfo(n).index % LEGS.length].planets) if (NEEDS[m.kind] && !have.includes(NEEDS[m.kind])) have.push(NEEDS[m.kind]);
  return have;
}
export const partOf = n => (isDaily(n) ? null : partNew(n));

export const FEATS = {
  first: { text: f => `Draw ${f.fig.replace(/^The /, 'the ')} first`, met: (f, r) => r.firstFig === f.fig },
  balls: { text: f => f.max === 1 ? 'Finish it on one ball' : `Finish it within ${f.max} balls`, met: (f, r) => r.drains < f.max },
  missions: { text: f => f.n === 1 ? 'Finish a mission on it' : `Finish ${f.n} missions on it`, met: (f, r) => r.missions >= f.n },
  chain: { text: f => `Light a chain of ${f.n} stars`, met: (f, r) => r.chain >= f.n },
  quick: { text: f => `Finish it within ${fmtSecs(f.secs)}`, met: (f, r) => r.secs <= f.secs },
};
const fmtSecs = s => s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} minute${s === 60 ? '' : 's'}`;
export const featText = f => FEATS[f.kind].text(f);
function pick(n, salt) { let t = (n * 2654435761 + salt * 40503) >>> 0; t ^= t >>> 15; t = Math.imul(t, 2246822519) >>> 0; t = (t ^ (t >>> 13)) >>> 0; return t / 4294967296; }
export function featsOf(C) {
  const n = C.n, figs = (C.sections || []).filter(s => !s.real && !s.hidden).map(s => s.name);
  const stars = (C.goalStars || C.panes || []).length;
  const chains = isDaily(n) || n >= partAt('chain');
  const two = [
    figs.length ? { kind: 'first', fig: figs[Math.floor(pick(n, 1) * figs.length)] } : { kind: 'balls', max: 2 },
    { kind: 'balls', max: 2 },
    { kind: 'missions', n: 1 },
    chains ? { kind: 'chain', n: 10 } : { kind: 'balls', max: 2 },
  ];
  const three = [
    { kind: 'balls', max: 1 },
    { kind: 'quick', secs: Math.round(Math.max(60, stars * 2.4) / 15) * 15 },
    chains ? { kind: 'chain', n: 15 } : { kind: 'missions', n: 2 },
  ];
  const a = two[Math.floor(pick(n, 2) * two.length)];
  let b = three[Math.floor(pick(n, 3) * three.length)];
  if (b.kind === a.kind) b = three[(three.indexOf(b) + 1) % three.length];
  return [a, b];
}

export const newRun = (S, fresh) => ({ n: S.win, fresh, t0: S.t, score0: S.score, drains: 0, firstFig: null, missions: 0, chain: 0, comets: 0 });
export function track(run, events, S) {
  if (!run) return;
  for (const e of events) {
    if (e.type === 'drain') run.drains++;
    else if (e.type === 'constellation' && !run.firstFig) run.firstFig = e.name;
    else if (e.type === 'mdone') run.missions++;
    else if (e.type === 'comet') run.comets++;
  }
  if (S && S.chain && S.t - S.chain.t <= 1) run.chain = Math.max(run.chain, S.chain.n || 0);
}
export function chartResult(S, C, run) {
  const r = run && run.fresh && run.n === C.n ? { ...run, secs: Math.round(S.t - run.t0), points: S.score - run.score0 } : null;
  return { id: chartId(C.n), n: C.n, goal: true, run: r, help: !!(S.help && (S.help.save || S.help.reach > 1)) };
}

export const emptyRecord = () => ({ v: 1, seals: {}, bests: {}, firsts: [] });
export const sealsOf = (rec, n) => (rec.seals[chartId(n)] || [false, false, false]);
export const sealCount = rec => Object.values(rec.seals).reduce((a, s) => a + s.filter(Boolean).length, 0);
export const machineSeals = (rec, m) => chartsOf(m).reduce((a, n) => a + sealsOf(rec, n).filter(Boolean).length, 0);
export const isOpen = (rec, m) => m <= 0 || machineSeals(rec, m - 1) >= needToOpen(m - 1);
export function earn(rec, res, C) {
  if (isDaily(res.n)) return { seals: [], best: false, three: false };
  const id = res.id, had = [...(rec.seals[id] || [false, false, false])], now = [...had];
  now[0] = true;
  const feats = featsOf(C);
  if (res.run) feats.forEach((f, i) => { if (FEATS[f.kind].met(f, res.run)) now[i + 1] = true; });
  rec.seals[id] = now;
  let best = false;
  if (res.run) {
    const b = rec.bests[id] || {}, r = res.run;
    const nb = { points: Math.max(b.points || 0, r.points), balls: Math.min(b.balls || 99, r.drains + 1), secs: Math.min(b.secs || 1e9, r.secs) };
    best = !!rec.bests[id] && (nb.points > b.points || nb.balls < b.balls || nb.secs < b.secs);
    rec.bests[id] = nb;
  }
  const seals = now.map((s, i) => s && !had[i] ? i : -1).filter(i => i >= 0);
  return { seals, best, three: now.every(Boolean) && !had.every(Boolean), feats };
}
export function first(rec, key) {
  if (rec.firsts.includes(key)) return false;
  rec.firsts.push(key);
  return true;
}

export const RANKS = [
  { name: 'Deckhand', at: 0 },
  { name: 'Lamplighter', at: 5 },
  { name: 'Navigator', at: 15 },
  { name: 'Cartographer', at: 30 },
  { name: 'Astronomer', at: 45 },
  { name: 'Master of the Orrery', at: 60 },
];
export function rankOf(rec) {
  const s = sealCount(rec);
  let i = 0;
  while (i + 1 < RANKS.length && s >= RANKS[i + 1].at) i++;
  const next = RANKS[i + 1];
  return { ...RANKS[i], index: i, seals: s, next: next ? { ...next, need: next.at - s } : null };
}

export function nextChart(rec, n, frontier) {
  const to = n + 1, m = machineOf(to);
  if (machineOf(n) === m || isOpen(rec, m)) return { n: to, chase: to <= frontier && to !== frontier ? true : false };
  const here = chartsOf(machineOf(n));
  let best = here[0], left = -1;
  for (const c of here) { const l = sealsOf(rec, c).filter(x => !x).length; if (l > left) { left = l; best = c; } }
  return { n: best, chase: true, closed: m, need: needToOpen(machineOf(n)) - machineSeals(rec, machineOf(n)) };
}

export function nearMiss(rec, C, lit, need) {
  const short = need - lit;
  if (short <= 0) return '';
  const s = sealsOf(rec, C.n);
  return short <= 8 ? `${short} star${short === 1 ? '' : 's'} from finishing ${C.title}.` : s[0] ? '' : `${lit} of ${need} stars lit. They stay lit for next time.`;
}
