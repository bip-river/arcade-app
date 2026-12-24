
import { randomSeed } from './util.js';

export function dealSeed({ deal, hopeless, avoid = 0, limitMs = 150, rnd = randomSeed }) {
  const started = Date.now();
  for (let tries = 0; tries < 500; tries++) {
    const seed = rnd();
    if (seed === avoid) continue;
    if (Date.now() - started > limitMs || !hopeless(deal(seed))) return seed;
  }
  return rnd();
}
