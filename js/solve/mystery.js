
import { mulberry32, shuffle } from '../core/util.js';

export const YES = 1, NO = -1, UNKNOWN = 0;
export const FACTS = -1;
export const EASY_HEED = 0.3;

export function layout(sizes) {
  const cats = [], catOf = [];
  let n = 0;
  for (let c = 0; c < sizes.length; c++) {
    cats.push(Array.from({ length: sizes[c] }, (_, i) => n + i));
    for (let i = 0; i < sizes[c]; i++) catOf.push(c);
    n += sizes[c];
  }
  return { cats, catOf, count: n };
}

export function deal(seed, { players = 3, sizes = [6, 6, 6] } = {}) {
  const rnd = mulberry32(seed);
  const { cats, catOf, count } = layout(sizes);
  const answer = cats.map(c => c[Math.floor(rnd() * c.length)]);
  const rest = shuffle(Array.from({ length: count }, (_, i) => i).filter(c => !answer.includes(c)), rnd);
  const each = Math.floor(rest.length / players);
  const hands = Array.from({ length: players }, (_, p) => rest.slice(p * each, (p + 1) * each).sort((a, b) => a - b));
  const spare = rest.slice(players * each).sort((a, b) => a - b);
  return { seed, sizes, cats, catOf, count, players, answer, hands, spare, turn: 0, out: new Array(players).fill(false), winner: -1, over: false, log: [] };
}

export const holds = (G, p, card) => G.hands[p].includes(card);

export function answerers(G, asker, trio) {
  const passed = [];
  for (let k = 1; k < G.players; k++) {
    const p = (asker + k) % G.players;
    const can = trio.filter(c => holds(G, p, c));
    if (can.length) return { passed, shower: p, can };
    passed.push(p);
  }
  return { passed, shower: -1, can: [] };
}

export function ask(G, asker, trio, card = null) {
  const a = answerers(G, asker, trio);
  if (a.shower >= 0 && !a.can.includes(card)) throw new Error('that card cannot be shown');
  const ev = { type: 'ask', asker, trio: trio.slice(), passed: a.passed, shower: a.shower, card: a.shower >= 0 ? card : null };
  G.log.push(ev);
  return ev;
}

export function solve(G, player, trio) {
  const right = trio.every((c, i) => c === G.answer[i]);
  const ev = { type: 'solve', player, trio: trio.slice(), right };
  G.log.push(ev);
  if (right) { G.winner = player; G.over = true; } else {
    G.out[player] = true;
    const left = G.out.map((o, p) => (o ? -1 : p)).filter(p => p >= 0);
    if (left.length === 0) G.over = true;
  }
  return ev;
}

export function nextTurn(G) {
  if (G.over) return -1;
  for (let k = 1; k <= G.players; k++) {
    const p = (G.turn + k) % G.players;
    if (!G.out[p]) return (G.turn = p);
  }
  return -1;
}


export const WHERE = 1, STEPS = 2;
export const MAP = {
  places: 9, start: 7,
  links: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 7], [5, 8], [6, 7], [7, 8]],
};
export const MAP_SIZES = [6, MAP.places, 6];
const NEAR = Array.from({ length: MAP.places }, (_, a) => MAP.links.filter(l => l.includes(a)).map(l => (l[0] === a ? l[1] : l[0])));
export const DIST = Array.from({ length: MAP.places }, (_, a) => {
  const d = new Array(MAP.places).fill(-1); d[a] = 0;
  for (const q = [a]; q.length;) { const x = q.shift(); for (const y of NEAR[x]) if (d[y] < 0) { d[y] = d[x] + 1; q.push(y); } }
  return d;
});
export const neighbors = place => NEAR[place];
export const reach = (from, steps = STEPS) => DIST[from].map((d, i) => (d <= steps ? i : -1)).filter(i => i >= 0);

export function onMap(G) { G.map = true; G.at = new Array(G.players).fill(MAP.start); return G; }
export const placeCard = (G, place) => G.cats[WHERE][place];
export function walk(G, player, to) {
  if (DIST[G.at[player]][to] > STEPS) throw new Error('too far to walk in one turn');
  const ev = { type: 'walk', player, from: G.at[player], to };
  G.at[player] = to; G.log.push(ev);
  return ev;
}

export function chooseWalk(sheet, G, rnd = Math.random) {
  const me = sheet.me, here = G.at[me], near = reach(here);
  const card = pl => sheet.cats[WHERE][pl];
  if (sheet.level === 0) {
    const open = near.filter(pl => sheet.get(card(pl), sheet.ANSWER) !== NO);
    return pick(open.length ? open : near, rnd);
  }
  const blank = c => { let n = 0; for (let p = 0; p < sheet.players; p++) if (sheet.get(c, p) === UNKNOWN) n++; return n; };
  const solved = sheet.known(WHERE) >= 0;
  const worth = pl => {
    const c = card(pl);
    if (solved) return sheet.get(c, me) === YES ? 3 : sheet.get(c, sheet.ANSWER) === YES ? 2 : 0;
    if (sheet.get(c, sheet.ANSWER) === NO) return sheet.get(c, me) === YES ? 0.4 : 0;
    return 2 + blank(c) + (sheet.level >= 2 && sheet.maybe(c, (me + 1) % sheet.players) ? 0.5 : 0);
  };
  let best = here, bestScore = -1;
  for (let pl = 0; pl < MAP.places; pl++) {
    const w = worth(pl);
    if (w <= 0) continue;
    const turns = Math.max(1, Math.ceil(DIST[here][pl] / STEPS));
    const score = w / turns + rnd() * 0.3;
    if (score > bestScore) { bestScore = score; best = pl; }
  }
  if (DIST[here][best] <= STEPS) return best;
  return near.slice().sort((a, b) => DIST[a][best] - DIST[b][best] || rnd() - 0.5)[0];
}


export class Sheet {
  constructor(G, me, level = 2, heed = level >= 1 ? 1 : EASY_HEED) {
    this.me = me; this.level = level; this.heed = heed;
    this.rnd = mulberry32((G.seed ^ (me + 1) * 0x9e3779b1) >>> 0);
    this.players = G.players; this.cats = G.cats; this.catOf = G.catOf; this.count = G.count;
    this.ANSWER = G.players; this.TABLE = G.players + 1; this.owners = G.players + 2;
    this.size = [...G.hands.map(h => h.length), G.cats.length, G.spare.length];
    this.k = new Int8Array(this.count * this.owners);
    this.why = new Array(this.count * this.owners).fill(null);
    this.clauses = [];
    this.shownTo = [];
    this.fresh = [];
    this.facts = [];
    for (let c = 0; c < this.count; c++) {
      if (G.spare.includes(c)) this.set(c, this.TABLE, YES, { rule: 'table' });
      else this.set(c, this.TABLE, NO, { rule: 'table' });
      this.set(c, me, G.hands[me].includes(c) ? YES : NO, { rule: 'hand' });
    }
    this.think();
  }
  get(card, owner) { return this.k[card * this.owners + owner]; }
  set(card, owner, v, why) {
    const i = card * this.owners + owner;
    if (this.k[i] === v) return false;
    if (this.k[i] !== UNKNOWN) throw new Error(`notebook contradiction: card ${card}, owner ${owner}`);
    this.k[i] = v; this.why[i] = why;
    const f = { card, owner, v, why }; this.fresh.push(f); this.facts.push(f);
    return true;
  }
  reason(card, owner) { return this.why[card * this.owners + owner]; }
  take() { const f = this.fresh; this.fresh = []; return f; }

  see(ev) {
    if (ev.type === 'solve') {
      if (!ev.right && this.level >= 2) this.wrong = (this.wrong || []).concat([ev.trio]);
      return this.think();
    }
    const mine = ev.asker === this.me;
    if (mine || this.heed >= 1 || this.rnd() < this.heed) for (const p of ev.passed) for (const c of ev.trio) this.set(c, p, NO, { rule: 'passed', ev });
    if (ev.shower >= 0) {
      if (mine) this.set(ev.card, ev.shower, YES, { rule: 'shown', ev });
      else if (ev.shower === this.me) this.shownTo.push([ev.asker, ev.card]);
      else if (this.level >= 2 || this.level < 0) this.clauses.push({ p: ev.shower, cards: ev.trio.slice(), ev });
    }
    return this.think();
  }

  think() {
    const { owners, count, ANSWER } = this;
    for (let changed = true; changed;) {
      changed = false;
      const put = (c, o, v, why) => { if (this.set(c, o, v, why)) changed = true; };
      for (let c = 0; c < count; c++) {
        let yes = -1, unknown = [];
        for (let o = 0; o < owners; o++) { const v = this.get(c, o); if (v === YES) yes = o; else if (v === UNKNOWN) unknown.push(o); }
        if (yes >= 0) for (const o of unknown) put(c, o, NO, { rule: 'owned', by: yes });
        else if (unknown.length === 1 && this.level >= 0) put(c, unknown[0], YES, { rule: 'nowhere-else' });
      }
      for (let o = 0; o < owners && this.level >= 0; o++) {
        const groups = o === ANSWER ? this.cats : this.level >= 2 || o === this.me ? [this.all()] : [];
        const want = o === ANSWER ? 1 : this.size[o];
        for (const g of groups) {
          const yes = g.filter(c => this.get(c, o) === YES), unknown = g.filter(c => this.get(c, o) === UNKNOWN);
          if (!unknown.length) continue;
          if (yes.length === want && (o !== ANSWER || this.level >= 1)) for (const c of unknown) put(c, o, NO, { rule: 'full', owner: o });
          else if (yes.length + unknown.length === want) for (const c of unknown) put(c, o, YES, { rule: 'last-left', owner: o });
        }
      }
      if (this.level >= 2) {
        this.clauses = this.clauses.filter(cl => {
          if (cl.cards.some(c => this.get(c, cl.p) === YES)) return false;
          const open = cl.cards.filter(c => this.get(c, cl.p) === UNKNOWN);
          if (open.length === 1) { put(open[0], cl.p, YES, { rule: 'one-of', ev: cl.ev }); return false; }
          cl.open = open;
          return true;
        });
      } else if (this.level < 0) {
        this.clauses = this.clauses.filter(cl => {
          if (cl.cards.some(c => this.get(c, cl.p) === YES)) return false;
          cl.open = cl.cards.filter(c => this.get(c, cl.p) === UNKNOWN);
          return true;
        });
      }
      if (this.level >= 2) {
        for (const t of this.wrong || []) {
          const right = t.filter(c => this.get(c, ANSWER) === YES), open = t.filter(c => this.get(c, ANSWER) === UNKNOWN);
          if (right.length === t.length - 1 && open.length === 1) put(open[0], ANSWER, NO, { rule: 'wrong-answer' });
        }
      }
    }
    return this;
  }
  all() { return this._all || (this._all = Array.from({ length: this.count }, (_, i) => i)); }

  open(cat) { return this.cats[cat].filter(c => this.get(c, this.ANSWER) !== NO); }
  known(cat) { return this.cats[cat].find(c => this.get(c, this.ANSWER) === YES) ?? -1; }
  solved() { return this.cats.every((_, i) => this.known(i) >= 0); }
  solution() { return this.cats.map((_, i) => this.known(i)); }
  blanks() { let n = 0; for (const v of this.k) if (v === UNKNOWN) n++; return n; }
  maybe(card, owner) { return this.clauses.some(cl => cl.p === owner && cl.open && cl.open.includes(card)); }
}


const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

export function chooseAsk(sheet, rnd = Math.random, where = -1) {
  const { cats, me, ANSWER } = sheet;
  const fix = trio => { if (where >= 0) trio[WHERE] = where; return trio; };
  if (sheet.level === 0) return fix(cats.map((_, i) => pick(sheet.open(i), rnd)));
  const mine = cat => cats[cat].filter(c => sheet.get(c, me) === YES);
  const blank = c => { let n = 0; for (let p = 0; p < sheet.players; p++) if (sheet.get(c, p) === UNKNOWN) n++; return n; };
  const choices = cats.map((_, i) => {
    const open = sheet.open(i);
    if (open.length === 1) { const own = mine(i); return own.length ? own : open; }
    return open;
  });
  if (where >= 0) choices[WHERE] = [where];
  if (sheet.level === 1) return choices.map(ch => pick(ch, rnd));
  const unsolved = cats.map((_, i) => sheet.open(i).length > 1);
  let best = null, bestScore = -1;
  for (let tries = 0; tries < 60; tries++) {
    const trio = fix(choices.map((ch, i) => (unsolved[i] && rnd() < 0.18 && mine(i).length ? pick(mine(i), rnd) : pick(ch, rnd))));
    let score = rnd() * 0.5;
    trio.forEach((c, i) => {
      if (!unsolved[i]) return;
      score += sheet.get(c, me) === YES ? 0.6 : blank(c) + (sheet.get(c, ANSWER) === UNKNOWN ? 1.5 : 0) + (sheet.maybe(c, (me + 1) % sheet.players) ? 0.8 : 0);
    });
    if (score > bestScore) { bestScore = score; best = trio; }
  }
  return best;
}

export function chooseShow(sheet, asker, can, rnd = Math.random) {
  if (can.length === 1 || sheet.level === 0) return pick(can, rnd);
  const seen = can.filter(c => sheet.shownTo.some(([a, s]) => a === asker && s === c));
  if (seen.length) return seen[0];
  if (sheet.level >= 2) {
    const count = c => sheet.shownTo.filter(([, s]) => s === c).length;
    return can.slice().sort((a, b) => count(b) - count(a))[0];
  }
  return pick(can, rnd);
}

export function playOut(seed, levels, opts = {}) {
  const { map = false, ...rest } = opts;
  const G = deal(seed, { players: levels.length, ...(map ? { sizes: MAP_SIZES } : {}), ...rest });
  if (map) onMap(G);
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  const sheets = levels.map((lv, p) => new Sheet(G, p, lv));
  G.turn = Math.floor(rnd() * G.players);
  for (let turns = 1; turns < 400; turns++) {
    const p = G.turn, s = sheets[p];
    if (s.solved()) { solve(G, p, s.solution()); return { G, turns, winner: G.winner, sheets }; }
    if (map) walk(G, p, chooseWalk(s, G, rnd));
    const trio = chooseAsk(s, rnd, map ? placeCard(G, G.at[p]) : -1);
    const a = answerers(G, p, trio);
    const card = a.shower >= 0 ? chooseShow(sheets[a.shower], p, a.can, rnd) : null;
    const ev = ask(G, p, trio, card);
    for (const sh of sheets) sh.see(ev);
    nextTurn(G);
  }
  return { G, turns: 400, winner: -1, sheets };
}
