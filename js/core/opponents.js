
import { el, fmtNum } from './util.js';
import { store, stats } from './store.js';

export const LEVELS = ['easy', 'medium', 'hard'];
export const LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
export const MODES = ['computer', 'friend'];
export const MODE_NAMES = { computer: 'Computer', friend: 'A friend' };


const setupKey = id => `opt:${id}:setup`;

export function loadSetup(id, own = {}) {
  const saved = store.get(setupKey(id), null);
  const s = { mode: 'computer', level: 'medium', ...own, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (!MODES.includes(s.mode)) s.mode = 'computer';
  if (!LEVELS.includes(s.level)) s.level = 'medium';
  return s;
}
export function saveSetup(id, setup) { store.set(setupKey(id), setup); }
export const isNew = id => store.get(setupKey(id), null) == null;
export const setupLabel = setup => (setup.mode === 'computer' ? `Computer, ${LEVEL_NAMES[setup.level]}` : MODE_NAMES.friend);

export function askSetup({ id, setup, options = [], modes = MODES, title = 'New game', start = 'Start', onStart }) {
  const s = { ...setup };
  if (!modes.includes(s.mode)) s.mode = modes[0];
  const scrim = el('div', { class: 'scrim' });
  const box = el('div', { class: 'sheet opp-setup', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const close = () => { if (scrim.parentNode) scrim.remove(); };
  scrim.addEventListener('click', e => { if (e.target === scrim) close(); });
  box.append(el('h2', { class: 'sheet-title', text: title }));

  const rows = [];
  const row = (key, label, choices, when) => {
    const group = el('div', { class: 'sheet-seg opp-seg', role: 'group', 'aria-label': label });
    for (const [value, text] of choices) {
      const b = el('button', { type: 'button', text });
      b.dataset.value = value;
      b.addEventListener('click', () => { s[key] = value; redraw(); });
      group.append(b);
    }
    const wrap = el('div', { class: 'opp-row' }, el('p', { class: 'opp-label', text: label }), group);
    rows.push({ key, wrap, group, when, choices });
    box.append(wrap);
  };
  const redraw = () => {
    for (const r of rows) {
      r.wrap.hidden = !!(r.when && !r.when(s));
      if (!r.choices.some(([v]) => v === s[r.key])) s[r.key] = r.choices[0][0];
      for (const b of r.group.children) b.setAttribute('aria-pressed', String(b.dataset.value === String(s[r.key])));
    }
  };
  if (modes.length > 1) row('mode', 'Play against', modes.map(m => [m, MODE_NAMES[m]]));
  if (modes.includes('computer')) row('level', 'Level', LEVELS.map(l => [l, LEVEL_NAMES[l]]), x => x.mode === 'computer');
  for (const o of options) row(o.key, o.label, o.choices, o.when);
  redraw();

  const go = el('button', { class: 'btn primary opp-start', type: 'button', text: start });
  go.addEventListener('click', () => {
    close();
    if (id) saveSetup(id, s);
    if (onStart) onStart({ ...s });
  });
  box.append(go);
  scrim.append(box);
  scrim.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } };
  document.getElementById('overlay').append(scrim);
  return close;
}


export function makeSeats(setup, { count = 2, human = 0, names = null } = {}) {
  const out = [];
  const rivals = count - 1;
  let n = 0;
  for (let i = 0; i < count; i++) {
    if (setup.mode === 'computer') {
      if (i === human) out.push({ index: i, kind: 'human', name: 'You', level: null });
      else { n++; out.push({ index: i, kind: 'computer', name: rivals > 1 ? `Computer ${n}` : 'Computer', level: setup.level }); }
    } else out.push({ index: i, kind: 'human', name: names && names[i] ? names[i] : `Player ${i + 1}`, level: null });
  }
  return out;
}

export const turnText = seat => (seat.name === 'You' ? 'Your turn' : `${seat.name}’s turn`);

export class Turns {
  constructor(seats, { first = 0, onTurn = null } = {}) {
    this.seats = seats;
    this.index = first;
    this.onTurn = onTurn;
    this.thinking = false;
    this.token = 0;
  }
  get seat() { return this.seats[this.index]; }
  get isHuman() { return this.seat.kind === 'human'; }
  get isComputer() { return this.seat.kind === 'computer'; }

  set(i) {
    this.token++;
    this.thinking = false;
    this.index = ((i % this.seats.length) + this.seats.length) % this.seats.length;
    if (this.onTurn) this.onTurn(this.seat);
    return this.seat;
  }
  next() { return this.set(this.index + 1); }

  async think(choose, play, { pause = 650 } = {}) {
    const token = ++this.token;
    this.thinking = true;
    const began = Date.now();
    let move;
    try { move = await choose(this.seat); } catch (err) {
      if (token === this.token) this.thinking = false;
      throw err;
    }
    const wait = pause - (Date.now() - began);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (token !== this.token) return false;
    this.thinking = false;
    play(move, this.seat);
    return true;
  }

  stop() { this.token++; this.thinking = false; }
}


export function handOff({ to, text = '', button = 'Ready' } = {}) {
  return new Promise(resolve => {
    const overlay = document.getElementById('overlay');
    const title = `Pass the phone to ${to}`;
    const cover = el('div', { class: 'scrim center opp-cover', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    const go = el('button', { class: 'btn primary', type: 'button', text: button });
    cover.append(el('div', { class: 'opp-pass' },
      el('h2', { text: `Pass the phone to ${String(to).replace(/ /g, '\u00a0')}` }),
      text ? el('p', { text }) : null,
      go));
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      watch.disconnect();
      if (cover.parentNode) cover.remove();
      resolve();
    };
    const watch = new MutationObserver(() => { if (!cover.isConnected) finish(); });
    watch.observe(overlay, { childList: true });
    go.addEventListener('click', finish);
    cover.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); finish(); } };
    overlay.append(cover);
  });
}


export const statsKey = (id, setup) => (setup.mode === 'computer' ? `${id}-${setup.level}` : `${id}-friend`);

export function outcome(seats, winner) {
  if (winner == null) return { result: 'tied', title: 'Tie game' };
  const w = seats[winner];
  const me = seats.find(s => s.kind === 'human' && s.name === 'You');
  if (me) return me.index === winner ? { result: 'won', title: 'You won!' } : { result: 'lost', title: `${w.name} won` };
  return { result: winner === 0 ? 'won' : 'lost', title: `${w.name} won!` };
}

export function record(id, setup, result) {
  const key = statsKey(id, setup);
  const s = { lost: 0, tied: 0, ...stats.get(key) };
  s.played++;
  let newBestStreak = false;
  if (result === 'won') {
    s.won++; s.streak++;
    if (s.streak > s.bestStreak) { s.bestStreak = s.streak; newBestStreak = s.streak > 1; }
  } else {
    if (result === 'lost') s.lost++; else s.tied++;
    s.streak = 0;
  }
  stats.put(key, s);
  return { stats: s, newBestStreak };
}

export const vsStats = key => ({ lost: 0, tied: 0, ...stats.get(key) });

export const winsVsComputer = id => LEVELS.reduce((n, l) => n + stats.get(`${id}-${l}`).won, 0);

export function statsGroups(id, { names = ['Player 1', 'Player 2'], ties = true, modes = MODES } = {}) {
  const groups = [];
  if (modes.includes('computer')) {
    for (const l of LEVELS) {
      const s = vsStats(`${id}-${l}`);
      groups.push({ name: `Computer, ${LEVEL_NAMES[l]}`, rows: [
        ['Won', fmtNum(s.won)], ['Lost', fmtNum(s.lost)],
        ...(ties ? [['Tied', fmtNum(s.tied)]] : []),
        ['Best streak', fmtNum(s.bestStreak)],
      ] });
    }
  }
  if (modes.includes('friend')) {
    const s = vsStats(`${id}-friend`);
    groups.push({ name: 'With a friend', rows: [
      [`${names[0]} won`, fmtNum(s.won)], [`${names[1]} won`, fmtNum(s.lost)],
      ...(ties ? [['Tied', fmtNum(s.tied)]] : []),
    ] });
  }
  return groups;
}

export function showStats(shell, id, opts = {}) {
  return shell.dialog({ title: 'Statistics', groups: statsGroups(id, opts), actions: [{ label: 'Close', primary: true }] });
}
