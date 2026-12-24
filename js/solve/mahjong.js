
export function isFree(geo, gone, i) {
  if (gone[i]) return false;
  for (const j of geo.above[i]) if (!gone[j]) return false;
  let l = true, r = true;
  for (const j of geo.left[i]) if (!gone[j]) { l = false; break; }
  if (l) return true;
  for (const j of geo.right[i]) if (!gone[j]) { r = false; break; }
  return r;
}

export function solveMahjong(geo, kind, gone0, { nodes: limit = 50000 } = {}) {
  const n = kind.length, gone = Uint8Array.from(gone0);
  const kinds = Math.max(-1, ...kind) + 1;
  const rem = new Int8Array(kinds);
  let left = 0;
  for (let i = 0; i < n; i++) if (!gone[i]) { rem[kind[i]]++; left++; }
  const line = [], dead = new Set();
  let nodes = 0, gaveUp = false, cap = 0, noise = 0, seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const key = () => {
    let s = '', w = 0;
    for (let i = 0; i < n; i++) { w = w * 2 + gone[i]; if (i % 30 === 29) { s += w.toString(36) + '.'; w = 0; } }
    return s + w.toString(36);
  };
  const take = (a, b) => { gone[a] = 1; gone[b] = 1; rem[kind[a]] -= 2; left -= 2; line.push([a, b]); };
  const back = () => { const [a, b] = line.pop(); gone[a] = 0; gone[b] = 0; rem[kind[a]] += 2; left += 2; };
  const freeBy = () => {
    const by = new Map();
    for (let i = 0; i < n; i++) if (isFree(geo, gone, i)) { const k = kind[i]; if (by.has(k)) by.get(k).push(i); else by.set(k, [i]); }
    return by;
  };
  const opens = (a, b) => {
    let c = 0;
    gone[a] = 1; gone[b] = 1;
    for (const i of geo.near[a]) if (i !== b && isFree(geo, gone, i)) c++;
    for (const i of geo.near[b]) if (i !== a && !geo.near[a].includes(i) && isFree(geo, gone, i)) c++;
    gone[a] = 0; gone[b] = 0;
    let was = 0;
    for (const i of geo.near[a]) if (i !== b && isFree(geo, gone, i)) was++;
    for (const i of geo.near[b]) if (i !== a && !geo.near[a].includes(i) && isFree(geo, gone, i)) was++;
    return c - was;
  };

  const search = () => {
    const mark = line.length;
    let by;
    for (;;) {
      if (left === 0) return true;
      by = freeBy();
      let took = false;
      for (const [k, list] of by) if (list.length >= 2 && list.length === rem[k]) { take(list[0], list[1]); took = true; break; }
      if (!took) break;
    }
    const undo = () => { while (line.length > mark) back(); };
    const choices = [];
    for (const list of by.values()) {
      if (list.length < 2) continue;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) choices.push([list[i], list[j], 0]);
    }
    if (!choices.length) { undo(); return false; }
    const k = key();
    if (dead.has(k)) { undo(); return false; }
    if (++nodes > cap) { gaveUp = true; undo(); return false; }
    for (const c of choices) c[2] = opens(c[0], c[1]) + (noise ? rnd() * noise : 0);
    choices.sort((x, y) => y[2] - x[2]);
    for (const [a, b] of choices) {
      take(a, b);
      if (search()) return true;
      back();
      if (gaveUp) { undo(); return false; }
    }
    dead.add(k);
    undo();
    return false;
  };

  let ok = false;
  for (let room = 600; ; room *= 2, noise = 3) {
    cap = Math.min(limit, nodes + room);
    gaveUp = false;
    ok = search();
    if (ok || !gaveUp || nodes >= limit) break;
  }
  return { moves: ok ? line.slice() : null, gaveUp: !ok && gaveUp, nodes };
}
