
const T = ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7'];
const C = ['c0', 'c1', 'c2', 'c3'];
const F = ['f0', 'f1', 'f2', 'f3'];

const rank = c => (c >> 2) + 1;
const red = c => { const s = c & 3; return s === 1 || s === 2; };
const stacks = (onto, c) => red(c) !== red(onto) && rank(c) === rank(onto) - 1;

export function solveFreecell(S, { nodes = 200000 } = {}) {
  const P = S.piles;
  const tab = T.map(t => P[t].map(v => v >> 1));
  const cell = C.map(c => (P[c].length ? P[c][0] >> 1 : -1));
  const fnd = [0, 0, 0, 0], slot = [-1, -1, -1, -1], owner = [-1, -1, -1, -1];
  F.forEach((f, i) => {
    const p = P[f];
    if (!p.length) return;
    const s = (p[0] >> 1) & 3;
    fnd[s] = p.length; slot[s] = i; owner[i] = s;
  });

  const log = [];

  function home(card) {
    const s = card & 3;
    if (fnd[s] === 0) { const i = owner.indexOf(-1); slot[s] = i; owner[i] = s; }
    fnd[s]++;
  }
  function unhome(card) {
    const s = card & 3;
    fnd[s]--;
    if (fnd[s] === 0) { owner[slot[s]] = -1; slot[s] = -1; }
  }

  function move(src, n, dst) {
    let moved;
    if (src < 8) moved = tab[src].splice(tab[src].length - n, n);
    else { moved = [cell[src - 8]]; cell[src - 8] = -1; }
    if (dst < 8) for (const c of moved) tab[dst].push(c);
    else if (dst < 12) cell[dst - 8] = moved[0];
    else home(moved[0]);
    log.push(src, n, dst, moved);
    return 1 + auto();
  }
  function unmove() {
    const moved = log.pop(), dst = log.pop(), n = log.pop(), src = log.pop();
    if (dst < 8) tab[dst].length -= n;
    else if (dst < 12) cell[dst - 8] = -1;
    else unhome(moved[0]);
    if (src < 8) for (const c of moved) tab[src].push(c);
    else cell[src - 8] = moved[0];
  }

  function safe(c) {
    const s = c & 3, r = rank(c);
    if (fnd[s] !== r - 1) return false;
    if (r <= 2) return true;
    return red(c) ? fnd[0] >= r - 1 && fnd[3] >= r - 1 : fnd[1] >= r - 1 && fnd[2] >= r - 1;
  }
  function auto() {
    let made = 0;
    for (;;) {
      let src = -1;
      for (let k = 0; k < 4 && src < 0; k++) if (cell[k] >= 0 && safe(cell[k])) src = 8 + k;
      for (let t = 0; t < 8 && src < 0; t++) { const col = tab[t]; if (col.length && safe(col[col.length - 1])) src = t; }
      if (src < 0) return made;
      let moved;
      if (src < 8) moved = [tab[src].pop()]; else { moved = [cell[src - 8]]; cell[src - 8] = -1; }
      home(moved[0]);
      log.push(src, 1, 12, moved);
      made++;
    }
  }
  const undo = k => { while (k--) unmove(); };

  const left = () => 52 - fnd[0] - fnd[1] - fnd[2] - fnd[3];

  function key() {
    const cols = [];
    for (let t = 0; t < 8; t++) cols.push(String.fromCharCode(...tab[t].map(c => c + 48)));
    cols.sort();
    const cs = cell.filter(c => c >= 0).sort((a, b) => a - b);
    return String.fromCharCode(...cs.map(c => c + 48)) + '|' + cols.join('|');
  }

  function score() {
    let sc = left() * 4;
    for (let s = 0; s < 4; s++) {
      if (fnd[s] === 13) continue;
      const want = fnd[s] * 4 + s;
      for (let t = 0; t < 8; t++) {
        const col = tab[t], i = col.indexOf(want);
        if (i >= 0) { sc += (col.length - 1 - i) * 3; break; }
      }
    }
    for (let k = 0; k < 4; k++) if (cell[k] >= 0) sc += 2;
    for (let t = 0; t < 8; t++) {
      const col = tab[t];
      if (!col.length) { sc -= 4; continue; }
      let low = 99;
      for (const c of col) { const r = rank(c); if (r <= low) low = r; else sc += 1; }
    }
    return sc;
  }

  const freeCells = () => { let n = 0; for (let k = 0; k < 4; k++) if (cell[k] < 0) n++; return n; };
  const emptyCols = () => { let n = 0; for (let t = 0; t < 8; t++) if (!tab[t].length) n++; return n; };

  function generate() {
    const out = [];
    const fc = freeCells(), ec = emptyCols();
    let empty = -1, freeCell = -1;
    for (let t = 0; t < 8; t++) if (!tab[t].length) { empty = t; break; }
    for (let k = 0; k < 4; k++) if (cell[k] < 0) { freeCell = 8 + k; break; }
    const most = (fc + 1) * 2 ** ec;
    const mostEmpty = (fc + 1) * 2 ** (ec - 1);

    for (let k = 0; k < 4; k++) { const c = cell[k]; if (c >= 0 && fnd[c & 3] === rank(c) - 1) out.push([8 + k, 1, 12]); }
    for (let t = 0; t < 8; t++) {
      const col = tab[t];
      if (col.length) { const c = col[col.length - 1]; if (fnd[c & 3] === rank(c) - 1) out.push([t, 1, 12]); }
    }
    for (let k = 0; k < 4; k++) {
      const c = cell[k];
      if (c < 0) continue;
      for (let t = 0; t < 8; t++) if (tab[t].length && stacks(tab[t][tab[t].length - 1], c)) out.push([8 + k, 1, t]);
      if (empty >= 0) out.push([8 + k, 1, empty]);
    }
    for (let s = 0; s < 8; s++) {
      const col = tab[s], len = col.length;
      if (!len) continue;
      let run = 1;
      while (run < len && stacks(col[len - run - 1], col[len - run])) run++;
      for (let t = 0; t < 8; t++) {
        if (t === s || !tab[t].length) continue;
        const onto = tab[t][tab[t].length - 1];
        const n = rank(onto) - rank(col[len - 1]);
        if (n >= 1 && n <= run && n <= most && stacks(onto, col[len - n])) out.push([s, n, t]);
      }
      if (empty >= 0) {
        for (let n = Math.min(run, mostEmpty, len === run ? run - 1 : run); n >= 1; n--) out.push([s, n, empty]);
      }
      if (freeCell >= 0) out.push([s, 1, freeCell]);
    }
    return out;
  }

  function save() {
    const b = new Uint8Array(68);
    let j = 0;
    for (let t = 0; t < 8; t++) { b[j++] = tab[t].length; for (const c of tab[t]) b[j++] = c; }
    for (let k = 0; k < 4; k++) b[j++] = cell[k] + 1;
    for (let k = 0; k < 4; k++) b[j++] = owner[k] + 1;
    return b.subarray(0, j);
  }
  function load(b) {
    let j = 0;
    for (let t = 0; t < 8; t++) { const n = b[j++]; tab[t] = Array.from(b.subarray(j, j + n)); j += n; }
    for (let k = 0; k < 4; k++) cell[k] = b[j++] - 1;
    fnd.fill(0); slot.fill(-1);
    for (let k = 0; k < 4; k++) { owner[k] = b[j++] - 1; if (owner[k] >= 0) slot[owner[k]] = k; }
    const on = new Uint8Array(52);
    for (let t = 0; t < 8; t++) for (const c of tab[t]) on[c] = 1;
    for (let k = 0; k < 4; k++) if (cell[k] >= 0) on[cell[k]] = 1;
    for (let c = 0; c < 52; c++) if (!on[c]) fnd[c & 3]++;
    log.length = 0;
  }

  const heap = [];
  let order = 0;
  const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  function push(pri, node) {
    const e = [pri, order++, node];
    let i = heap.length;
    heap.push(e);
    while (i > 0) { const up = (i - 1) >> 1; if (!less(e, heap[up])) break; heap[i] = heap[up]; i = up; }
    heap[i] = e;
  }
  function pop() {
    const best = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && less(heap[k + 1], heap[k])) k++;
        if (!less(heap[k], last)) break;
        heap[i] = heap[k]; i = k;
      }
      heap[i] = last;
    }
    return best[2];
  }

  const name = (src, n, dst, suit) => ({
    from: src < 8 ? T[src] : C[src - 8],
    i: src < 8 ? tab[src].length - n : 0,
    to: dst < 8 ? T[dst] : dst < 12 ? C[dst - 8] : F[suit],
  });

  const seen = new Set();
  let count = 0, gaveUp = false, found = null;
  auto();
  seen.add(key());
  if (left() === 0) return { moves: [], nodes: 0 };
  push(0, { snap: save(), parent: null, step: null, depth: 0 });

  while (heap.length) {
    if (++count > nodes) { gaveUp = true; break; }
    const node = pop();
    load(node.snap);
    for (const m of generate()) {
      const [src, n, dst] = m;
      const suit = (src < 8 ? tab[src][tab[src].length - 1] : cell[src - 8]) & 3;
      const step = name(src, n, dst, slot[suit] >= 0 ? slot[suit] : owner.indexOf(-1));
      const made = move(src, n, dst);
      const k = key();
      if (!seen.has(k)) {
        seen.add(k);
        const child = { snap: null, parent: node, step, depth: node.depth + 1 };
        if (left() === 0) { found = child; undo(made); break; }
        child.snap = save();
        push(score() + child.depth * DEPTH, child);
      }
      undo(made);
    }
    if (found) break;
    node.snap = null;
  }
  if (!found) return { moves: null, gaveUp, nodes: count };
  const moves = [];
  for (let x = found; x.parent; x = x.parent) moves.push(x.step);
  return { moves: moves.reverse(), nodes: count };
}

const DEPTH = 1;
