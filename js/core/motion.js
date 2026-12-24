
const RAD = Math.PI / 180;
export function downOf({ side, front }) {
  const b = front * RAD, g = side * RAD;
  return [Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
}

export function lean(now, level = { side: 0, front: 0 }, { fullAt = 20, dead = 1, turned = 0 } = {}) {
  const g = downOf(now), n = downOf(level);
  let ex = [1, 0, 0];
  if (Math.abs(n[0]) > 0.95) ex = [0, 1, 0];
  const d = ex[0] * n[0] + ex[1] * n[1] + ex[2] * n[2];
  let rx = [ex[0] - d * n[0], ex[1] - d * n[1], ex[2] - d * n[2]];
  const rl = Math.hypot(...rx);
  rx = rx.map(v => v / rl);
  const ry = [n[1] * rx[2] - n[2] * rx[1], n[2] * rx[0] - n[0] * rx[2], n[0] * rx[1] - n[1] * rx[0]];
  let x = g[0] * rx[0] + g[1] * rx[1] + g[2] * rx[2];
  let y = g[0] * ry[0] + g[1] * ry[1] + g[2] * ry[2];
  if (turned) {
    const a = turned * RAD, c = Math.cos(a), s = Math.sin(a);
    [x, y] = [x * c + y * s, -x * s + y * c];
  }
  const full = Math.sin(fullAt * RAD), low = Math.sin(dead * RAD);
  const m = Math.hypot(x, y);
  if (m <= low) return { x: 0, y: 0 };
  const k = Math.min(1, (m - low) / (full - low)) / m;
  return { x: x * k, y: y * k };
}

const screenTurn = () => {
  if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
  return typeof window !== 'undefined' && typeof window.orientation === 'number' ? window.orientation : 0;
};

const KEYS = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };

export function steer({ target = null, fullAt = 20, dead = 1, reach = 70, smooth = 0.05 } = {}) {
  let mode = 'touch', want = 'tilt', last = null, level = { side: 0, front: 0 }, unwatch = null;
  let drag = null, pull = { x: 0, y: 0 };
  const held = new Set(), out = { x: 0, y: 0 };
  let firstReading = null;

  const down = e => {
    if (mode === 'tilt' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pull = { x: 0, y: 0 };
  };
  const move = e => {
    if (!drag || e.pointerId !== drag.id) return;
    let x = (e.clientX - drag.x) / reach, y = (e.clientY - drag.y) / reach;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    pull = { x, y };
  };
  const up = e => { if (drag && e.pointerId === drag.id) { drag = null; pull = { x: 0, y: 0 }; } };
  const keydown = e => { const k = e.key.toLowerCase(); if (KEYS[k]) { held.add(k); if (k.startsWith('arrow')) e.preventDefault(); } };
  const keyup = e => held.delete(e.key.toLowerCase());
  const blur = () => { held.clear(); drag = null; pull = { x: 0, y: 0 }; };
  if (target) {
    target.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);
  }

  const self = {
    get mode() { return mode; },
    get reading() { return last; },
    get level() { return level; },
    set level(v) { if (v && typeof v.side === 'number' && typeof v.front === 'number') level = { side: v.side, front: v.front }; },
    fullAt,
    async ask(wait = 700) {
      const answer = await askMotion();
      if (answer !== 'granted' && answer !== 'not needed') { mode = 'touch'; return mode; }
      if (!unwatch) {
        unwatch = watchTilt(t => {
          last = t;
          if (want === 'tilt') mode = 'tilt';
          if (firstReading) { firstReading(); firstReading = null; }
        });
      }
      if (!last) await new Promise(done => { firstReading = done; setTimeout(done, wait); });
      mode = last && want === 'tilt' ? 'tilt' : 'touch';
      return mode;
    },
    use(which) {
      want = which === 'touch' ? 'touch' : 'tilt';
      mode = want === 'tilt' && last ? 'tilt' : 'touch';
      return mode;
    },
    setLevel() {
      if (!last) return false;
      level = { side: last.side, front: last.front };
      return true;
    },
    read(dt = 1 / 60) {
      let x = 0, y = 0;
      if (mode === 'tilt' && last) ({ x, y } = lean(last, level, { fullAt: self.fullAt, dead, turned: screenTurn() }));
      else ({ x, y } = pull);
      for (const k of held) { x += KEYS[k][0]; y += KEYS[k][1]; }
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      const k = smooth > 0 ? 1 - Math.exp(-dt / smooth) : 1;
      out.x += (x - out.x) * k; out.y += (y - out.y) * k;
      return out;
    },
    rest() { out.x = 0; out.y = 0; held.clear(); drag = null; pull = { x: 0, y: 0 }; },
    stop() {
      if (unwatch) unwatch();
      unwatch = null;
      if (target) {
        target.removeEventListener('pointerdown', down);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', keydown);
        window.removeEventListener('keyup', keyup);
        window.removeEventListener('blur', blur);
      }
    },
  };
  return self;
}

export async function askMotion() {
  const E = typeof window !== 'undefined' ? window.DeviceOrientationEvent : null;
  if (!E) return 'unsupported';
  if (typeof E.requestPermission !== 'function') return 'not needed';
  try { return await E.requestPermission(); } catch (e) { return 'refused (' + ((e && e.name) || e) + ')'; }
}

export function watchTilt(cb) {
  const on = e => { if (e.gamma != null && e.beta != null) cb({ side: e.gamma, front: e.beta }); };
  window.addEventListener('deviceorientation', on);
  return () => window.removeEventListener('deviceorientation', on);
}

export async function keepAwake() {
  if (typeof navigator === 'undefined' || !navigator.wakeLock) return { ok: false, why: 'unsupported' };
  try {
    const lock = await navigator.wakeLock.request('screen');
    return { ok: true, release: () => lock.release().catch(() => {}) };
  } catch (e) { return { ok: false, why: (e && e.name) || String(e) }; }
}

export async function tryRotationLock() {
  const o = typeof screen !== 'undefined' ? screen.orientation : null;
  if (!o || typeof o.lock !== 'function') return 'not offered';
  try { await o.lock(o.type || 'portrait-primary'); try { o.unlock(); } catch {  } return 'works'; }
  catch (e) { return 'refused (' + ((e && e.name) || e) + ')'; }
}
