
export const STEP = 1 / 60;
export const MAX_FRAME = 0.1;

export class Clock {
  constructor({ step = STEP, bpm = 0, time = 0 } = {}) {
    this.step = step;
    this.bpm = bpm;
    this.time = time;
    this.ticks = 0;
    this.beats = 0;
    this.left = 0;
    this.beatAt = time;
  }

  get tempo() { const b = typeof this.bpm === 'function' ? this.bpm() : this.bpm; return b > 0 ? b : 0; }
  get phase() {
    const b = this.tempo;
    if (!b) return 0;
    const len = 60 / b;
    return Math.min(1, Math.max(0, 1 - (this.beatAt - this.time) / len));
  }
  get alpha() { return this.left / this.step; }

  advance(real, onTick, onBeat) {
    this.left += Math.min(MAX_FRAME, Math.max(0, real));
    let n = 0;
    while (this.left >= this.step - 1e-9) {
      this.left = Math.max(0, this.left - this.step);
      const b = this.tempo;
      if (b && this.time >= this.beatAt - 1e-9) {
        if (onBeat) onBeat(this.beats, this.time);
        this.beats++;
        this.beatAt += 60 / b;
      }
      this.time += this.step;
      this.ticks++;
      n++;
      if (onTick) onTick(this.step, this.time);
    }
    return n;
  }
}

const covered = () => typeof document !== 'undefined' && !!document.querySelector('.scrim');

export function realtime(opts = {}) {
  const clock = new Clock({ step: opts.step || STEP, bpm: opts.bpm || 0, time: opts.time || 0 });
  let raf = 0, last = 0, held = true, dead = false;

  const frame = t => {
    raf = 0;
    if (dead || held) return;
    if (covered()) { loop.hold('menu'); return; }
    const real = last ? (t - last) / 1000 : 0;
    last = t;
    clock.advance(real, opts.tick, opts.beat);
    if (dead || held) return;
    if (opts.draw) opts.draw(clock.alpha, clock.time);
    raf = requestAnimationFrame(frame);
  };
  const away = () => { if (typeof document === 'undefined' || document.hidden) loop.hold('away'); };
  const gone = () => loop.hold('away');

  const loop = {
    clock,
    get held() { return held; },
    get time() { return clock.time; },
    get phase() { return clock.phase; },
    go() {
      if (dead || !held) return;
      held = false;
      last = 0;
      clock.left = 0;
      if (opts.onGo) opts.onGo();
      if (!held && !raf) raf = requestAnimationFrame(frame);
    },
    hold(why = 'asked') {
      if (dead || held) return;
      held = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (opts.onHold) opts.onHold(why);
    },
    stop() {
      if (dead) return;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      held = true;
      dead = true;
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('pagehide', gone);
    },
  };
  document.addEventListener('visibilitychange', away);
  window.addEventListener('pagehide', gone);
  return loop;
}

export function tapToGo(parent, onGo) {
  const node = document.createElement('div');
  node.className = 'rt-banner';
  node.hidden = true;
  node.setAttribute('role', 'button');
  const title = document.createElement('b'), line = document.createElement('span'), tap = document.createElement('i');
  const more = document.createElement('div');
  more.className = 'rt-more'; more.hidden = true;
  tap.textContent = 'Tap to go';
  node.append(title, line, more, tap);
  node.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); onGo(); });
  parent.append(node);
  return {
    node,
    get shown() { return !node.hidden; },
    show(head, text = '', extra = null) { title.textContent = head; line.textContent = text; line.hidden = !text; more.replaceChildren(...(extra ? [extra] : [])); more.hidden = !extra; node.hidden = false; },
    hide() { node.hidden = true; },
  };
}
