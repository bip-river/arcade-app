import { choose, hint } from './checkers.js';

self.onmessage = e => {
  const { id, what, S, level } = e.data;
  const out = what === 'hint' ? hint(S) : choose(S, level);
  self.postMessage({ id, out });
};
