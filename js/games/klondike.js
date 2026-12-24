
import { CardGame, columns } from '../core/cardgame.js';
import { mk, isUp, rankOf, suitOf, isRed, faceUp, faceDown, freshDeck, cardWords, SUIT_PATHS } from '../core/cards.js';
import { shuffle, mulberry32, sleep, fmtTime, fmtNum, randomSeed } from '../core/util.js';
import { store, stats } from '../core/store.js';
import { sound } from '../core/sound.js';
import { dealSeed } from '../core/deals.js';
import { solveKlondike } from '../solve/klondike.js';
import { Pond } from './pond.js';
import { Depth } from './klondikedepth.js';
import { HintMark, HINT_LOOK } from './pondhint.js';

export const T = [0, 1, 2, 3, 4, 5, 6].map(i => 't' + i);
export const F = [0, 1, 2, 3].map(i => 'f' + i);

export function dealKlondike(seed, draw) {
  const deck = shuffle(freshDeck(), mulberry32(seed));
  const piles = { stock: [], waste: [] };
  for (const f of F) piles[f] = [];
  for (const t of T) piles[t] = [];
  for (let row = 0; row < 7; row++)
    for (let c = row; c < 7; c++) piles[T[c]].push(mk(deck.pop(), c === row));
  while (deck.length) piles.stock.push(mk(deck.pop(), false));
  return { piles, draw, seed, score: 0, moves: 0, time: 0, passes: 0, won: false, counted: false };
}

export const winnable = draw => ({
  deal: seed => dealKlondike(seed, draw),
  solve: S => solveKlondike(S, { nodes: 30000 }),
  replay,
});

export function hopeless(S) {
  if (solveKlondike(S, { nodes: 12000 }).moves) return false;
  const r = solveKlondike(S, { nodes: 20000, all: true });
  return !r.moves && !r.gaveUp;
}

export function winnableSeed(draw, { avoid = 0, limitMs = 1500, rnd = randomSeed } = {}) {
  const started = Date.now();
  let seed = rnd();
  for (let tries = 0; tries < 400; tries++) {
    if (seed !== avoid && solveKlondike(dealKlondike(seed, draw), { nodes: 30000 }).moves) return { seed, proven: true };
    if (Date.now() - started > limitMs) break;
    seed = rnd();
  }
  return { seed, proven: false };
}

export function toFoundation(piles, v, f) {
  const p = piles[f];
  if (!p.length) return rankOf(v) === 1;
  const top = p[p.length - 1];
  return suitOf(top) === suitOf(v) && rankOf(v) === rankOf(top) + 1;
}

export function toTableau(piles, v, t) {
  const p = piles[t];
  if (!p.length) return rankOf(v) === 13;
  const top = p[p.length - 1];
  return isUp(top) && isRed(top) !== isRed(v) && rankOf(v) === rankOf(top) - 1;
}

export function moveCards(S, from, i, to) {
  const P = S.piles;
  const moved = P[from].splice(i);
  P[to].push(...moved);
  if (from === 'waste' && to[0] === 't') S.score += 5;
  else if (from === 'waste' && to[0] === 'f') S.score += 10;
  else if (from[0] === 't' && to[0] === 'f') S.score += 10;
  else if (from[0] === 'f' && to[0] === 't') S.score -= 15;
  if (from[0] === 't') {
    const p = P[from];
    if (p.length && !isUp(p[p.length - 1])) { p[p.length - 1] = faceUp(p[p.length - 1]); S.score += 5; }
  }
  if (S.score < 0) S.score = 0;
}

export function drawFromStock(S, free = false) {
  const P = S.piles;
  if (P.stock.length) {
    const n = Math.min(S.draw, P.stock.length);
    for (let k = 0; k < n; k++) P.waste.push(faceUp(P.stock.pop()));
    return true;
  }
  if (!P.waste.length) return false;
  while (P.waste.length) P.stock.push(faceDown(P.waste.pop()));
  S.passes++;
  if (free) return true;
  if (S.draw === 1) S.score -= 100;
  else if (S.passes >= 3) S.score -= 20;
  if (S.score < 0) S.score = 0;
  return true;
}

export const allFaceUp = S => T.every(t => S.piles[t].every(isUp));
export const isWon = S => F.every(f => S.piles[f].length === 13);

export function nextToFoundation(S) {
  const P = S.piles;
  for (const from of ['waste', ...T]) {
    const p = P[from];
    if (!p.length) continue;
    const v = p[p.length - 1];
    if (!isUp(v)) continue;
    for (const f of F) if (toFoundation(P, v, f)) return [from, f];
  }
  return null;
}

export function finishStep(S) {
  const m = nextToFoundation(S);
  if (m) { moveCards(S, m[0], S.piles[m[0]].length - 1, m[1]); S.moves++; return 'move'; }
  return drawFromStock(S, true) ? 'draw' : null;
}

export function replay(S, moves) {
  const P = S.piles;
  const place = (from, i, to) => {
    const v = P[from][i];
    let dest = to;
    if (to === 'f') {
      dest = F.find(f => toFoundation(P, v, f));
      if (!dest || i !== P[from].length - 1) return false;
    } else if (!toTableau(P, v, to)) return false;
    moveCards(S, from, i, dest);
    return true;
  };
  for (const m of moves) {
    if (m.turn) {
      if (!drawFromStock(S, true)) return false;
    } else if (m.back != null) {
      const f = F.find(x => P[x].length && P[x][P[x].length - 1] >> 1 === m.back);
      if (!f || !place(f, P[f].length - 1, m.to)) return false;
    } else if (m.talon != null) {
      let turns = 60;
      while (turns-- > 0 && !(P.waste.length && P.waste[P.waste.length - 1] >> 1 === m.talon)) if (!drawFromStock(S, true)) return false;
      if (turns <= 0 || !place('waste', P.waste.length - 1, m.to)) return false;
    } else {
      const p = P[m.from];
      if (!p || !(m.count > 0)) return false;
      const i = p.length - m.count;
      if (i < 0 || !isUp(p[i]) || !place(m.from, i, m.to)) return false;
    }
  }
  if (!(allFaceUp(S) && (S.draw === 1 || (!P.stock.length && !P.waste.length)))) return isWon(S);
  let steps = 2000;
  while (!isWon(S) && steps-- > 0) if (!finishStep(S)) return false;
  return isWon(S);
}

export function anyMove(S) {
  const P = S.piles;
  const home = nextToFoundation(S);
  if (home) return home[0] === 'waste' ? { talon: P.waste[P.waste.length - 1] >> 1, to: 'f' } : { from: home[0], count: 1, to: 'f' };
  for (const t of T) {
    const p = P[t], i = p.findIndex(isUp);
    if (i < 0 || (i === 0 && rankOf(p[0]) === 13)) continue;
    for (const to of T) if (to !== t && toTableau(P, p[i], to)) return { from: t, count: p.length - i, to };
  }
  if (P.waste.length) {
    const v = P.waste[P.waste.length - 1];
    for (const to of T) if (toTableau(P, v, to)) return { talon: v >> 1, to };
  }
  return P.stock.length || P.waste.length ? { turn: true } : null;
}

const stillWins = (S, plan, replay) => {
  for (const line of [plan, plan && plan.slice(1)]) {
    if (line && line.length && replay(JSON.parse(JSON.stringify(S)), line)) return line;
  }
  return null;
};

export function hintFor(S, plan = null) {
  const P = S.piles;
  if (isWon(S)) return { kind: 'none' };
  if (allFaceUp(S) && (S.draw === 1 || (!P.stock.length && !P.waste.length))) return { kind: 'finish' };
  const kept = stillWins(S, plan, replay);
  if (kept) return { kind: 'win', move: kept[0], line: kept };
  let r = solveKlondike(S, { nodes: 40000 });
  if (!r.moves) r = solveKlondike(S, { nodes: 40000, all: true });
  if (r.moves && r.moves.length) return { kind: 'win', move: r.moves[0], line: r.moves };
  const best = r.best && r.best.length ? r.best[0] : null;
  if (!r.moves && !r.gaveUp) return { kind: 'lost', move: best };
  return { kind: 'any', move: anyMove(S) || best };
}

export const deadEnd = S => {
  const r = solveKlondike(S, { nodes: 3000, all: true });
  return !r.moves && !r.gaveUp;
};

const RECYCLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 0 1 12-4.9M19 12a7 7 0 0 1-12 4.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M17.6 3.2v4.4h-4.4M6.4 20.8v-4.4h4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ACE = '<svg class="four" viewBox="0 0 100 100" aria-hidden="true">' +
  [[3, 4, 4], [2, 54, 4], [0, 4, 54], [1, 54, 54]].map(([s, x, y]) => `<path class="su su${s}" transform="translate(${x} ${y}) scale(.42)" d="${SUIT_PATHS[s]}"/>`).join('') + '</svg>';

export default class Klondike extends CardGame {
  constructor(ctx) {
    super(ctx);
    this.draw = store.get('opt:klondike:draw', 1) === 3 ? 3 : 1;
    this.winnable = store.get('opt:klondike:winnable', false) === true;
  }

  get theme() { return 'pond'; }

  start() {
    this.pond = new Pond(this.table, this);
    this.depth = new Depth(this);
    super.start();
    this.hintMark = new HintMark(this);
  }

  hintDrawn(h) { if (this.hintMark) this.hintMark.drawn(h); }

  rendered() {
    if (this.depth) this.depth.rendered();
    if (this.hintMark && this.table.hinted) this.hintMark.drawn(this.table.hinted);
  }

  lifted(c) { if (this.pond) this.pond.lifted(c); }
  openPress(e) { if (this.pond) this.pond.press(e); }
  dragging(c, dx, dy) { if (this.pond) this.pond.carried(c, dx, dy); if (this.depth) this.depth.carried(dx, dy); }
  dropped() { if (this.pond) this.pond.carried(null); if (this.depth) this.depth.dropped(); }
  gameOver(...a) { super.gameOver(...a); if (this.pond) this.pond.lose(); }
  newGame(o) { const before = this.state; super.newGame(o); if (this.pond && this.state !== before) this.pond.dealt(); }
  showHint() {
    const S = this.state;
    if (S && S.over && !S.won && !this.table.busy) {
      this.shell.toast(this.undoStack.length ? 'No winning moves left. Tap Undo to go back, or New for another deal.' : 'No winning moves left. Tap New for another deal.');
      return;
    }
    super.showHint();
    if (this.pond && this.table.hinted && HINT_LOOK.koi !== false) this.pond.hint(this.table.hinted);
  }
  streak() { return stats.get(this.statsKey()).streak; }
  celebrate(order) { return (this.pond && this.pond.celebrate(order)) || super.celebrate(order); }

  destroy() {
    if (this.hintMark) this.hintMark.destroy();
    if (this.depth) this.depth.destroy();
    if (this.pond) this.pond.destroy();
    super.destroy();
  }

  get rules() {
    return 'Goal: Move every card to the four foundations, ace to king, one suit each.\nTable: Build down in alternating colors. Only a king can go in an empty column.\nPlay: Tap the stock to turn cards. Tap a card to send it to its best spot, or drag it.\nScoring: 10 points for each card moved to a foundation. 5 for each card moved from the waste to the table or turned face up. Bonus points for finishing fast.\n\nDeals are random, so some can’t be won. Choose Winnable in the menu to play only deals that can be won. Hint can see every card, even face-down ones.';
  }

  statsKey() {
    const S = this.state;
    return 'klondike-' + (S ? S.draw : this.draw) + ((S ? S.winnable : this.winnable) ? 'w' : '');
  }

  deal(opts) {
    const avoid = this.state ? this.state.seed : 0;
    if (opts.seed) {
      const same = this.state && this.state.seed === opts.seed;
      const S = dealKlondike(opts.seed, same ? this.state.draw : this.draw);
      if (same && this.state.winnable) S.winnable = true;
      return S;
    }
    if (this.winnable) {
      const { seed, proven } = winnableSeed(this.draw, { avoid });
      const S = dealKlondike(seed, this.draw);
      if (proven) S.winnable = true;
      return S;
    }
    return dealKlondike(dealSeed({ deal: s => dealKlondike(s, this.draw), hopeless, avoid }), this.draw);
  }

  layout(W, H) {
    const g = columns(W, H, 7);
    const y0 = g.pad + 2, y1 = y0 + g.ch + Math.max(8, Math.round(g.ch * 0.16));
    const piles = {
      stock: { x: g.col(0), y: y0, fan: 'none', slot: RECYCLE },
      waste: { x: g.col(1), y: y0, fan: 'right', dx: Math.round(g.cw * 0.36), show: this.state.draw === 3 ? 3 : 1 },
    };
    F.forEach((f, i) => { piles[f] = { x: g.col(3 + i), y: y0, fan: 'none', slot: ACE }; });
    T.forEach((t, i) => {
      piles[t] = { x: g.col(i), y: y1, fan: 'down', dyUp: Math.round(g.cw * 0.5), dyDown: Math.round(g.cw * 0.2), maxH: H - y1 - g.pad, slot: true };
    });
    return { cw: g.cw, ch: g.ch, piles };
  }

  grab(pile, i) {
    const p = this.state.piles[pile];
    if (pile === 'stock' || !isUp(p[i])) return 0;
    if (pile === 'waste' || pile[0] === 'f') return i === p.length - 1 ? 1 : 0;
    return p.length - i;
  }

  canDrop(from, i, to) {
    if (to === from) return false;
    const P = this.state.piles, p = P[from], v = p[i];
    if (to[0] === 'f') return i === p.length - 1 && toFoundation(P, v, to);
    if (to[0] === 't') return toTableau(P, v, to);
    return false;
  }

  drop(from, i, to) {
    this.begin();
    const p = this.state.piles[from], v = p[i];
    const turnsOne = from[0] === 't' && i > 0 && !isUp(p[i - 1]);
    moveCards(this.state, from, i, to);
    if (to[0] === 'f') sound.play('home', { rank: rankOf(v) }); else sound.play('card');
    if (this.pond) this.pond.moved(v >> 1, to);
    if (turnsOne) sound.play('flip', { delay: 0.14 });
    this.commit();
  }

  tap(pile, i) {
    if (pile === 'stock') {
      const P = this.state.piles;
      if (!P.stock.length && !P.waste.length) return;
      this.begin();
      const gather = !P.stock.length;
      drawFromStock(this.state);
      sound.play(gather ? 'gather' : 'draw');
      if (this.pond) this.pond.moved(null, 'stock');
      this.commit();
      return;
    }
    if (i < 0 || !this.grab(pile, i)) return;
    const to = this.bestTarget(pile, i);
    if (to) this.drop(pile, i, to);
    else this.table.shake(pile, i);
  }

  bestTarget(from, i) {
    const P = this.state.piles, p = P[from], v = p[i];
    if (i === p.length - 1 && from[0] !== 'f')
      for (const f of F) if (toFoundation(P, v, f)) return f;
    let empty = null;
    for (const t of T) {
      if (t === from || !toTableau(P, v, t)) continue;
      if (P[t].length) return t;
      if (!empty) empty = t;
    }
    if (empty && !(from[0] === 't' && i === 0)) return empty;
    return null;
  }

  isWon() { return isWon(this.state); }

  hint() {
    const h = this.suggest();
    if (h && this.hintMark) h.ms = this.hintMark.holdMs();
    return h;
  }

  suggest() {
    const S = this.state, P = S.piles, h = hintFor(S, this.plan);
    this.plan = h.line || null;
    if (h.kind === 'finish') return { say: 'Every card is face up. Tap Finish to win!' };
    let say = h.kind === 'any' ? 'No sure win found, but this move is open.' : '';
    if (h.kind === 'lost') {
      const never = this.lostFromStart(() => hintFor(dealKlondike(S.seed, S.draw)).kind === 'lost');
      if (!h.move) return { say: never ? 'This deal can’t be won. Tap New for another.' : 'This deal can’t be won from here. Undo to try another way.' };
      say = never ? 'This deal can’t be won. Tap New for another, or play on.' : 'This deal can’t be won from here. Undo to try another way, or play on.';
    }
    const lead = h.kind === 'lost' ? say + ' ' : '';
    const m = h.move;
    if (!m) return { say: 'No useful moves left. Tap New for another deal.' };
    if (m.turn) return { aim: ['stock'], say };
    const home = v => F.find(f => toFoundation(P, v, f));
    if (m.talon != null) {
      const w = P.waste, v = w[w.length - 1];
      if (w.length && v >> 1 === m.talon) return { lift: [['waste', w.length - 1]], aim: [m.to === 'f' ? home(v) : m.to], say };
      return { aim: ['stock'], say: `${lead}Turn the stock until the ${cardWords(mk(m.talon))} shows.` };
    }
    if (m.back != null) {
      const f = F.find(x => P[x].length && P[x][P[x].length - 1] >> 1 === m.back);
      return { lift: [[f, P[f].length - 1]], aim: [m.to], say };
    }
    const i = P[m.from].length - m.count;
    return { lift: [[m.from, i]], aim: [m.to === 'f' ? home(P[m.from][i]) : m.to], say };
  }

  async afterMove() {
    const S = this.state;
    if (isWon(S) || this.canFinish() || !deadEnd(S)) return;
    setTimeout(() => {
      if (this.dead || this.state !== S || S.over) return;
      this.gameOver('No winning moves left', [['Score', fmtNum(S.score)], ['Time', fmtTime(S.time)]]);
    }, 500);
  }

  progress() {
    const P = this.state.piles;
    let down = 0, home = 0;
    for (const t of T) for (const v of P[t]) if (!isUp(v)) down++;
    for (const f of ['f0', 'f1', 'f2', 'f3']) home += P[f].length;
    return 0.55 * (1 - down / 21) + 0.45 * home / 52;
  }

  canFinish() {
    const S = this.state, P = S.piles;
    if (S.won || !allFaceUp(S)) return false;
    return S.draw === 1 || (!P.stock.length && !P.waste.length);
  }

  async finish() {
    if (this.table.busy || !this.canFinish()) return;
    const S = this.state;
    this.begin();
    this.table.busy = true;
    let guard = 2000, heard = 0;
    while (!isWon(S) && guard-- > 0 && !this.dead && this.state === S) {
      const m = nextToFoundation(S);
      const rank = m ? rankOf(S.piles[m[0]][S.piles[m[0]].length - 1]) : 0;
      const step = finishStep(S);
      if (!step) break;
      if (step === 'move' && rank !== heard) { heard = rank; sound.play('home', { rank }); }
      this.table.render();
      this.refreshStatus();
      await sleep(step === 'move' ? 75 : 40);
    }
    this.table.busy = false;
    if (this.dead || this.state !== S) return;
    this.commit({ count: false });
  }

  onTick() {
    const S = this.state;
    if (S.time % 10 === 0 && S.score > 0) S.score = Math.max(0, S.score - 2);
  }

  finalScore() { return this.state.score; }

  winRows() {
    const S = this.state;
    const bonus = S.time >= 30 ? Math.floor(700000 / S.time) : 0;
    S.score += bonus;
    return [['Time bonus', fmtNum(bonus)], ['Score', fmtNum(S.score)]];
  }

  winOrder() {
    const P = this.state.piles, order = [];
    for (let r = 12; r >= 0; r--) for (const f of F) if (P[f][r] != null) order.push(P[f][r] >> 1);
    return order;
  }

  statusItems() {
    const S = this.state;
    return [['Score', fmtNum(S.score)], ['Moves', fmtNum(S.moves)], ['Time', fmtTime(S.time)]];
  }

  extraTools() { return [{ id: 'finish', label: 'Finish', primary: true, hidden: true, onTap: () => this.finish() }]; }

  refreshTools() {
    this.shell.tool('finish', { hidden: !this.canFinish() });
    if (this.state && this.state.over && !this.state.won) this.shell.tool('hint', { disabled: false });
  }

  setDraw(n) {
    if (n === this.draw) return;
    const apply = () => { this.draw = n; store.set('opt:klondike:draw', n); };
    if (this.state && this.state.draw === n) { apply(); return; }
    const name = n === 3 ? 'Draw three' : 'Draw one';
    this.shell.change({
      title: name + '?', noun: 'deal', underway: this.underway(),
      now: () => { apply(); this.newGame(); this.shell.toast(n === 3 ? 'New deal, drawing three at a time' : 'New deal, drawing one at a time'); },
      later: () => { apply(); this.shell.toast(name + ' starts with your next deal'); },
    });
  }

  setWinnable(on) {
    if (on === this.winnable) return;
    const apply = () => { this.winnable = on; store.set('opt:klondike:winnable', on); };
    this.shell.change({
      title: on ? 'Winnable deals?' : 'Any deal?', noun: 'deal', underway: this.underway(),
      now: () => { apply(); this.newGame(); this.shell.toast(on ? 'New deal. Every deal can be won.' : 'New deal. Any deal, as it comes.'); },
      later: () => { apply(); this.shell.toast(on ? 'Winnable deals start with your next deal' : 'Any deal starts with your next deal'); },
    });
  }

  nextOnly(n) { return this.draw === n && !!this.state && this.state.draw !== n; }

  extraMenu() {
    return [
      { label: 'Draw', seg: [
        { label: 'One', checked: () => this.draw === 1, onTap: () => this.setDraw(1) },
        { label: 'Three', checked: () => this.draw === 3, onTap: () => this.setDraw(3) },
      ], note: () => (this.nextOnly(this.draw) ? `${this.draw === 3 ? 'Three' : 'One'} starts with your next deal.` : 'One is easier. Three is classic.') },
      { label: 'Deals', seg: [
        { label: 'Any deal', checked: () => !this.winnable, onTap: () => this.setWinnable(false) },
        { label: 'Winnable', checked: () => this.winnable, onTap: () => this.setWinnable(true) },
      ] },
      { label: 'Pond moves with the phone', hint: 'Tilt to look into the water', checked: () => !!(this.depth && this.depth.tiltOn), onTap: () => this.depth && this.depth.setTilt(!this.depth.tiltOn) },
    ];
  }

  scoreOrder() { return { moves: this.state.moves }; }

  showStats() {
    const groups = [
      { name: 'Draw one', rows: this.statRows('klondike-1') },
      { name: 'Draw three', rows: this.statRows('klondike-3') },
    ];
    for (const [key, name] of [['klondike-1w', 'Draw one, winnable deals'], ['klondike-3w', 'Draw three, winnable deals']])
      if (stats.get(key).played || this.statsKey() === key) groups.push({ name, rows: this.statRows(key) });
    this.shell.dialog({ title: 'Statistics', groups, actions: [{ label: 'Close', primary: true }] });
  }

  statRows(key) {
    const rows = super.statRows(key), s = stats.get(key);
    rows.splice(rows.length - 1, 1, ['Fastest win', s.bestTime == null ? '–' : fmtTime(s.bestTime)]);
    rows.push(['Fewest moves', s.bestMoves == null ? '–' : fmtNum(s.bestMoves)]);
    rows.push(['Best score', s.bestScore == null ? '–' : fmtNum(s.bestScore)]);
    return rows;
  }
}
