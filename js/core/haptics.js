import { store } from './store.js';
import { FEEL, tapped, feelOf } from './feel.js';
import { dragSurface } from './dragtick.js';

const KEY = 'opt:haptics';

export const FELT = Object.fromEntries(Object.keys(FEEL).map(g => [g, tapped(g)]).filter(([, l]) => l.length));

export const COVERED = {
  tictactoe: '.ttt-cell',
  dominoes: '.dm-h, .dm-yard',
  backgammon: '.bg-tray',
  liarsdice: '.ld-act',
  hearts: '.ht-c, .ht-act',
};

const SOON = 90;
const LINGER = 1500;
const EDGE = 20;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

let kind = null;
let root = null;
let game = '';
let touchedAt = -1e9;
let armedAt = -1e9;
let down = false;
let watcher = null;
let count = 0;
let surface = null;

function detect() {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return '';
  const forced = store.get('dev:haptics');
  if (forced === 'switch' || forced === 'buzz' || forced === 'none') return forced === 'none' ? '' : forced;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPod/.test(ua) && typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype) return 'switch';
  if (typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0) return 'buzz';
  return '';
}
const mode = () => (kind == null ? (kind = detect()) : kind);

const isOn = () => store.get(KEY, true) !== false;
const live = () => mode() !== '' && isOn();

function makeSwitch() {
  const s = document.createElement('input');
  s.type = 'checkbox';
  s.setAttribute('switch', '');
  s.setAttribute('aria-hidden', 'true');
  s.className = 'hx-switch';
  s.addEventListener('click', e => { e.stopPropagation(); count++; });
  return s;
}

const BUZZ = { select: 6, light: 9, soft: 12, rigid: 12, medium: 16, heavy: 28, success: [12, 60, 12, 60, 22], warning: [16, 50, 16], error: [30, 70, 30] };

function arm() {
  if (!live()) return;
  if (mode() === 'buzz') { try { navigator.vibrate(10); } catch {  } count++; return; }
  armedAt = now();
}

function forwards(t) {
  if (!(t instanceof Element)) return false;
  const stop = t.closest('button, a[href], input, select, textarea, summary, label');
  return !!stop && (stop === root || stop.classList.contains('hx-cover'));
}

function onClick(e) {
  if (e.target instanceof Element && e.target.classList.contains('hx-switch')) return;
  const owed = live() && now() - armedAt < LINGER;
  armedAt = -1e9;
  if (!owed && forwards(e.target)) e.preventDefault();
}

function cover(b) {
  if (b.querySelector(':scope > .hx-cover')) return;
  const l = document.createElement('label');
  l.className = 'hx-cover';
  l.append(makeSwitch());
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.append(l);
}
function coverAll() {
  const sel = COVERED[game];
  if (sel && root) root.querySelectorAll(sel).forEach(cover);
}
function watch() {
  if (watcher) { watcher.disconnect(); watcher = null; }
  if (!root || !COVERED[game] || !isOn()) return;
  watcher = new MutationObserver(coverAll);
  watcher.observe(root, { childList: true, subtree: true });
  coverAll();
}

export const haptics = {
  get available() { return mode() !== ''; },
  get on() { return isOn(); },
  setOn(v) {
    store.set(KEY, !!v);
    if (root) { root.classList.toggle('hx-live', live()); watch(); }
  },

  start(stage) {
    if (root || mode() === '' || !stage) return;
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      window.addEventListener(type, e => {
        touchedAt = now();
        if (type === 'pointerdown') { down = true; armedAt = -1e9; } else if (type !== 'click') down = false;
      }, { capture: true, passive: true });
    }
    if (mode() !== 'switch') return;
    root = document.createElement('label');
    root.className = 'hx-root';
    stage.before(root);
    root.append(makeSwitch(), stage);
    root.addEventListener('click', onClick);
    root.classList.toggle('hx-live', live());
  },

  setGame(id) { game = id || ''; watch(); },

  heard(name) {
    if (!live()) return;
    const list = FELT[game];
    if (list && list.includes(name) && now() - touchedAt < SOON) arm();
  },

  tick() { if (down || now() - touchedAt < SOON) arm(); },

  hold(e) {
    if (mode() === 'switch' && isOn()) {
      const t = e.touches && e.touches[0];
      if (t && t.clientX > EDGE && t.clientX < window.innerWidth - EDGE) return;
    }
    e.preventDefault();
  },

  cover(b) { if (mode() === 'switch') { cover(b); b.addEventListener('click', onClick); } },

  drag(el, opt) {
    if (mode() !== 'switch' || !el) return null;
    if (surface) surface.remove();
    surface = dragSurface(el, opt);
    return surface;
  },
  dragging(on) { if (surface) surface.show(on && isOn()); },
  run(feel = 'light') {
    if (!live()) return false;
    if (mode() === 'buzz') { try { navigator.vibrate(BUZZ[feel] ?? 10); } catch {  } count++; return true; }
    return surface ? surface.tick() : false;
  },
  get dragCount() { return surface ? surface.count : 0; },

  feel(name) { return feelOf(game, name); },

  get count() { return count; },
};
