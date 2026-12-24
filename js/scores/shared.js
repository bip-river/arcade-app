export { roll, below, pad, still, THIRDS } from '../core/score.js';

export const at = (x, f, fn) => fn(x.grid ? x.grid(x.t + f * x.G) : x.t + f * x.G);
export const voices = (x, bed) => { const v = bed.slice(0, [2, 3, 3, 4, 4, 4][x.stage]); if (x.stage === 5 && bed.length >= 3) v.push(bed[1] + 12); return v; };
export const fills = x => [1, 1, 2, 3, 3, 3][x.stage];
export const rec = (bank, opt = {}) => ({ voice: 'rec', opt: { bank, ...opt } });
export const hit = (bank, opt = {}) => ({ voice: 'hit', opt: { bank, ...opt } });

export const wind = (bank, level) => rec(bank, { attack: 0.04, release: 0.3, level });
export const HARP = rec('harp', { release: 0.4, level: 1.5 });
export const UPRIGHT = rec('bass', { release: 0.12, level: 1.6 });
export const CPIZZ = rec('cellopizz', { release: 0.15, level: 1.2 });
export const SECTION = rec('strings', { attack: 0.7, release: 1.6, level: 0.5, soften: 3000 });
export const SINGING = rec('strings', { attack: 0.12, release: 0.5, level: 0.9, soften: 2400 });
export const HORN = rec('horn', { attack: 0.15, release: 0.7, level: 1 });
export const FIDDLE = rec('fiddle', { attack: 0.05, release: 0.25, level: 1.1, soften: 2600 });
export const VIOLIN = rec('fiddle', { attack: 0.07, release: 0.4, level: 1.1, soften: 2400 });
export const organ = (opt = {}) => rec('organ', { attack: 0.06, release: 0.5, level: 0.5, ...opt });
export const K = (root, bed, high, a, b) => ({ root, bed, high, phrases: [a, b] });

export function fall(x, part, notes, { from = 0.25, gap = 0.5, slow = 1.3, vel = 0.3, len } = {}) {
  let when = x.t + from, g = gap, last = when;
  notes.forEach((m, j) => { last = when; x.add(part, when, m, vel * (1 - 0.08 * j), len); when += g; g *= slow; });
  return last;
}
