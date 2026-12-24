
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export const HELD = 3.4;
const MOVES = new Set(['place', 'home', 'stock']);
const RUSH = 0.42;
const HOLD = 0.4;
const SPAN = 150;
const ENDINGS = 5;
export const NEAR = 0.035;
const LATE = 0.03;
const TIMED = new Set(['place', 'home', 'stock', 'flip', 'deal', 'win', 'over']);
const TOUCHED = new Set(['place', 'home', 'stock', 'flip']);
const SPEAK = 0.1, SLUR = 0.3, PEDAL = 0.9, RING_MOST = 6, DENSE = 0.5;
const HOLDS_REC = new Set(['cellos', 'clarinet', 'fiddle', 'flute', 'harmontrumpet', 'horn', 'organ', 'pedal', 'recorder', 'sax', 'violas', 'violins', 'strings', 'low strings', 'choir', 'choir ah', 'chiaki', 'chiakiwin', 'choiralto', 'choiraltoah', 'choirbass', 'choirbassah', 'choirsop', 'choirsopah', 'choirtenor', 'choirtenorah']);
const HOLDS_CODE = new Set(['synthLead', 'synthPad', 'chipPad', 'accordion', 'naflute', 'shakuhachi', 'flute']);
export const headNote = v => (Array.isArray(v) ? headNote(v[0]) : v);
export const holds = P => (P.ring != null ? !P.ring : P.voice === 'rec' ? HOLDS_REC.has(P.opt && P.opt.bank) : HOLDS_CODE.has(P.voice));
export const BPM = 108;
const TOUCH = { voice: 'touch', vel: 1, len: 0.3 };

const turns = new Map();
function nextEnding(key, rnd) {
  let q = turns.get(key);
  if (!q || !q.list.length) {
    const list = [0, 1, 2, 3, 4];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    if (q && list[list.length - 1] === q.last) list.unshift(list.pop());
    q = { list, last: q ? q.last : -1 };
    turns.set(key, q);
  }
  return (q.last = q.list.pop());
}


export const roll = (x, part, t, list, step, vel, dur) => list.map((m, j) => x.add(part, t + j * step, m, typeof vel === 'function' ? vel(j) : vel, dur));
export const below = (m, members) => { const pcs = new Set(members.map(v => ((v % 12) + 12) % 12)); let v = m - 1; while (!pcs.has(((v % 12) + 12) % 12)) v--; return v; };
export const still = () => ({ notes: [], chord: null, until: 0, at: -9 });
export function pad(x, state, part, list, vel, len = 7) {
  if (state.chord === x.C && x.t < state.until - 2.5) return;
  if (state.notes.length && x.t - state.at < 1.3) return;
  for (const b of state.notes) b.dur = Math.min(b.dur, x.t - b.t + 1.7);
  state.notes = list.map(m => x.add(part, x.t, m, vel, len));
  state.chord = x.C; state.until = x.t + len; state.at = x.t;
}
export const THIRDS = (homes, p) => (p >= 2 / 3 ? 2 : p >= 1 / 3 ? 1 : 0);

export class ScorePlayer {
  constructor(S, out, { endings = null, rnd = Math.random, timed = false } = {}) {
    this.S = S; this.out = out; this.endings = endings; this.rnd = rnd; this.timed = timed; this.smooth = timed && S.smooth !== false && !globalThis.ARCADE_ROUGH;
    this.E = 30 / (S.bpm || BPM);
    this.swing = S.swing || 0.5;
    this.per = 2 * (S.beats || 4);
    this.zero = out.now();
    this.bar = null; this.bars = 0; this.hushUntil = -9;
    this.reset();
  }
  slot(k) { const b = Math.floor(k / 2); return this.zero + b * 2 * this.E + (k - 2 * b ? 2 * this.E * this.swing : 0); }
  around(t) { const b = Math.floor((t - this.zero) / (2 * this.E) + 1e-9); return [this.slot(2 * b), this.slot(2 * b + 1), this.slot(2 * b + 2)]; }
  snap(t) { return Math.max(t, this.around(t).find(g => g >= t - NEAR - 1e-9)); }
  near(t) { return this.around(t).reduce((a, g) => (Math.abs(g - t) < Math.abs(a - t) - 1e-9 ? g : a)); }
  down(t) { const len = this.per * this.E; return this.zero + Math.ceil((t - this.zero) / len - 1e-9) * len; }

  reset() {
    Object.assign(this, { sec: 0, c: 0, k: 0, homes: 0, moves: 0, G: 0.9, last: null, p: null, ended: false, closing: false, rush: false, run: 0, trem: 0, ev: 0,
      lastPulse: -9, lastTurn: -9, pulseEv: -1, skipEv: -1, said: [], mine: [], pending: [], held: [], pedal: [], ringing: [], visits: new Map(), sounding: new Map(), seen: new Map(),
      ambChord: null, ambUntil: -9, ambNotes: [], arpI: 0, ambTurn: null, flowing: 0 });
    this.me = Object.create(this.S);
    if (this.S.state) Object.assign(this.me, this.S.state());
  }

  onBar() { return this.S.onBar != null && this.sec >= this.S.onBar; }
  progress(p) { if (p >= 0 && p <= 1) this.p = p; }
  lastBell(t) { let at = -99; for (const n of this.sounding.get('bells') || []) if (!n.gone && n.t <= t + 0.01 && n.t > at) at = n.t; return at; }
  get far() { return Math.max(this.p == null ? this.homes / 52 : this.p, Math.min(0.8, this.moves / SPAN)); }
  get stage() { return Math.min(5, Math.floor(this.far * 6)); }
  get chord() { return this.S.sections[this.sec][this.c]; }
  phrase() { const all = this.chord.phrases; return all[((this.visits.get(this.chord) || 0) + Math.floor(this.k / all[0].length)) % all.length]; }
  figure(j) { const ph = this.phrase(); return ph[((j % ph.length) + ph.length) % ph.length]; }
  tune(j) { return headNote(this.figure(j)); }
  lift(t) {
    if (!this.smooth || !this.pedal.length) return;
    const C = this.chord, pcs = new Set();
    for (const v of Object.values(C)) if (Array.isArray(v) && typeof v[0] === 'number') for (const m of v) pcs.add(((m % 12) + 12) % 12);
    if (typeof C.root === 'number') pcs.add(((C.root % 12) + 12) % 12);
    const pc = f => ((Math.round(12 * Math.log2(f / 440) + 69) % 12) + 12) % 12;
    this.pedal = this.pedal.filter(n => !n.gone && n.t + n.len > t);
    for (const n of this.pedal) if (n.f && n.t < t && !pcs.has(pc(n.f))) { this.out.release(n, Math.max(t, n.t) + PEDAL, PEDAL); n.lifted = true; }
    this.pedal = this.pedal.filter(n => !n.lifted);
  }
  turn(hold = false) {
    const S = this.S, want = Math.min(S.sections.length - 1, S.sectionAt ? S.sectionAt(this.homes, this.far) : 0), moved = want > this.sec && !hold;
    if (moved) { this.sec = want; this.c = 0; } else this.c = (this.c + 1) % S.sections[this.sec].length;
    this.visits.set(this.chord, (this.visits.get(this.chord) || 0) + 1); this.k = 0;
    this.lift(this.out.now());
    return moved;
  }

  swell(part, P, when) {
    if (this.amb) return 0.85 + 0.25 * (this.ended ? 0 : this.far);
    if (this.touching || part === 'touch') return 1;
    if (this.closing || this.kind === 'deal') { if (!this.seen.has(part)) this.seen.set(part, { n: 3, at: when }); return 1; }
    const lead = part === 'lead', far = this.far;
    let s = this.seen.get(part);
    if (!s) this.seen.set(part, s = { n: 0, at: when }); else if (when - s.at > 0.3) { s.n++; s.at = when; }
    return (lead ? 0.9 + 0.15 * far : 0.7 + 0.42 * far) * (lead ? 1 : [0.62, 0.8, 0.93][s.n] ?? 1);
  }

  add(now, t, part, when, pitch, vel = 0.4, dur) {
    const S = this.S, P = S.parts[part] || (part === 'touch' ? TOUCH : undefined), out = this.out, soft = this.answering && when > t + 0.05;
    if (P.pulse && this.answering && !soft) {
      if (this.pulseEv !== this.ev) { this.pulseEv = this.ev; if (t - this.lastPulse < 0.62 * this.G) this.skipEv = this.ev; else this.lastPulse = t; }
      if (this.skipEv === this.ev) return { part, t: when, len: 0, vel: 0, dur: 0, gone: true, silent: true };
    }
    const beat = soft && !!P.pulse && when >= t + 0.9 * this.G;
    if (soft && this.rush) when += HOLD;
    const drum = typeof pitch === 'object' && pitch.which != null;
    const note = { part, t: when, f: drum ? 0 : typeof pitch === 'object' ? pitch.hz : (S.hz || hz)(pitch + (P.shift || 0)), vel: vel * (P.vel ?? 1) * this.swell(part, P, when), pan: this.panNext ?? P.pan ?? 0, voice: P.voice, opt: P.opt,
      len: dur ?? P.len ?? 2, soft, ev: this.ev, pulse: !!P.pulse, beat };
    if (P.hall != null) note.hall = P.hall;
    if (this.amb) note.amb = true;
    if (drum) note.which = pitch.which;
    if (typeof pitch === 'object' && pitch.glide != null) { note.glide = pitch.glide; note.from = pitch.from || 0; }
    Object.defineProperty(note, 'dur', { get: () => note.len, set: v => { if (v < note.len) { note.len = v; out.release(note, note.t + v); } } });
    const alive = (this.sounding.get(part) || []).filter(n => !n.gone && n.t + n.len > when);
    if (P.solo) for (const n of alive.splice(0)) out.release(n, Math.max(when, n.t) + (P.fade ?? 0.3));
    if (this.leading && this.smooth) {
      const recent = alive.filter(n => n.t > when - DENSE && n.t <= when).length;
      if (recent) note.vel *= Math.max(0.7, 1 / Math.sqrt(1 + 0.35 * recent));
      if (!holds(P)) for (let i = alive.length - 1; i >= 0; i--) { const n = alive[i]; if (n.f && Math.abs(n.f / note.f - 1) < 0.01 && n.t < when) { out.release(n, Math.max(when, n.t) + 0.3, 0.3); alive.splice(i, 1); } }
    }
    const most = this.leading && this.smooth && !holds(P) ? Math.max(RING_MOST, P.most ?? S.most ?? 6) : (P.most ?? S.most ?? 6);
    while (alive.length >= most) { const n = alive.shift(); out.release(n, Math.max(when, n.t) + (this.smooth ? 0.8 : 0.35), this.smooth ? 0.8 : 0.3); }
    alive.push(note); this.sounding.set(part, alive);
    if (P.fade) note.fade = P.fade;
    out.start(note);
    if (when > now + 0.02) this.pending.push(note);
    if (this.leading && note.len >= HELD && (!this.smooth || holds(P))) this.held.push(note);
    if (this.leading && this.smooth && !holds(P)) this.pedal.push(note);
    this.ringing.push(note);
    return note;
  }

  ambient(until, { rest = false } = {}) {
    const now = this.out.now(), len = this.per * this.E;
    if (this.bar == null || this.bar < now) this.bar = this.zero + Math.ceil((now - this.zero) / len) * len;
    if (rest) {
      if (!this.dozing) { this.dozing = true; for (const n of this.ambNotes) if (!n.gone && n.t + n.len > now) { if (n.t > now) { n.gone = true; this.out.cancel(n); } else this.out.release(n, now + 4, 4); } this.ambChord = null; this.ambNotes = []; }
      this.bar = null; return;
    }
    this.dozing = false;
    while (this.bar < until) { const t0 = this.bar; this.bar += len; if (t0 >= this.hushUntil) this.ambBar(now, t0, len); }
  }

  ambBar(now, t0, len) {
    const S = this.S, A = S.amb || {}, E = this.E, n = this.bars++, s = this.ended ? 0 : this.stage;
    const has = p => (p && S.parts[p] ? p : null), pick = (key, list) => (key in A ? has(A[key]) : list.map(has).find(Boolean) || null);
    const played = Math.max(this.last ?? -Infinity, this.stirred ?? -Infinity);
    const since = Math.max(this.lastTurn, this.last ?? -99, this.ambTurn ?? -99), idle = t0 - (played > -Infinity ? played : t0);
    let fresh = false, moved = false;
    if (this.onBar()) {
      const per = (S.barsPer || [])[this.sec] || 1;
      if (this.ambTurn == null) { this.ambTurn = t0; fresh = true; }
      else if (!this.ended && idle < (S.drop ?? 60) && t0 - this.ambTurn >= (per - 0.1) * len && !(this.me.waits?.() && played < this.ambTurn - 0.01)) { const was = this.sec; moved = this.turn(this.c < S.sections[this.sec].length - 1);
        this.ambTurn = t0; fresh = true; if (moved && was === this.sec) moved = false; }
    }
    else if (t0 - since >= 4 * len - 0.01 && t0 - (this.last ?? -99) >= 2 * len) { this.turn(); this.ambTurn = t0; }
    const C = this.chord;
    this.amb = true;
    try {
      const add = (part, when, m, vel, dur) => { const note = this.add(now, t0, part, when, m, vel * (A.level ?? 1), dur); if (!note.silent) this.ambNotes.push(note); return note; };
      this.ambNotes = this.ambNotes.filter(m => !m.gone && m.t + m.len > now);
      const hold = pick('hold', ['bed', 'pad', 'drone']), chord = C[A.notes || 'bed'] || C.bed || C.arp || C.strum;
      if (hold && chord) {
        const own = (this.sounding.get(hold) || []).some(m => !m.gone && !m.amb && m.t <= t0 && m.t + m.len > t0 + 1);
        const mine = this.ambNotes.filter(m => m.part === hold);
        if (own) { for (const m of mine) if (m.t + m.len > t0 + 1.5) this.out.release(m, t0 + 1.5, 1.5); this.ambChord = null; }
        else if (this.ambChord !== C || t0 >= this.ambUntil - 0.5 * len) {
          for (const m of mine) if (m.t + m.len > t0 + 1.2) this.out.release(m, t0 + 1.2, 1.2);
          const many = [2, 2, 3, 3, 4, 4][s], bars = A.bars ?? 4;
          chord.slice(0, many).forEach(m => add(hold, t0, m, (A.holdVel ?? 0.2) * (1 + 0.04 * s), bars * len + 1.5));
          this.ambChord = C; this.ambUntil = t0 + bars * len;
        }
      }
      const low = pick('low', ['low', 'bass']);
      if (low && s >= 1 && (s >= 3 || n % 2 === 0)) add(low, t0, C.root, A.lowVel ?? 0.16, 2 * len);
      const arp = pick('arp', ['comb', 'arp', 'bells']);
      if (arp) {
        const slots = this.per === 6
          ? (hold ? [[], [], [2, 4], [2, 4], [0, 2, 4], [0, 2, 4, 3, 5]][s] : [[0], [0], [0, 2, 4], [0, 2, 4], [0, 2, 4, 3, 5], [0, 2, 4, 3, 5]][s])
          : hold ? [[], [], [2, 6], [2, 6], [0, 2, 4, 6], [0, 2, 4, 6, 3, 7]][s] : [[0, 4], [0, 4], [0, 2, 4, 6], [0, 2, 4, 6], [0, 2, 4, 6, 3, 7], [0, 2, 4, 6, 3, 7]][s];
        const tones = C[A.arpNotes || ''] || C.comb || C.arp || C.high, down = A.arpDown ?? (tones === C.high ? 12 : 0);
        for (const k of slots) add(arp, t0 + (k - k % 2) * E + (k % 2 ? 2 * E * this.swing : 0), tones[this.arpI++ % tones.length] - down, (A.arpVel ?? 0.12) * (k % 2 ? 0.7 : 1));
      }
      if (S.groove) this.me.groove({ add, t0, len, E, s, n, C, c: this.c, sec: this.sec, far: this.far, swing: this.swing, flow: this.flowing || 0, idle, ended: this.ended, fresh, moved });
    } finally { this.amb = false; }
  }

  stir(t = this.out.now()) { this.stirred = t; }
  flow(f, t = this.out.now()) { this.flowing = this.me.flow = clamp(+f || 0, 0, 1); this.stirred = t; }

  event(kind, o = {}) {
    const S = this.S, out = this.out, now = out.now(), move = MOVES.has(kind);
    let t = now + (o.delay || 0);
    const raw = t;
    this.lastAct = raw;
    if (kind === 'deal' || (this.ended && (move || kind === 'undo'))) {
      const ended = this.ended;
      for (const n of this.pending) if (!n.gone && n.t > t + (ended ? 0.5 : 0)) { n.gone = true; out.cancel(n); }
      for (const n of this.ringing) if (!n.gone) out.release(n, Math.max(n.t + 0.4, t + (ended ? 1.9 : 1.5)), 1.1);
      this.ended = false;
      if (ended && kind === 'deal') t += 0.6;
    }
    if (this.timed && TIMED.has(kind)) t = this.snap(t);
    if (kind === 'deal') this.reset();
    this.ringing = this.ringing.filter(n => n.t + n.len > t);
    this.kind = kind; this.ev++;
    if (move) {
      const gap = this.last == null ? 9 : raw - this.last;
      this.rush = gap < RUSH;
      if (!this.rush) this.run = 0;
      for (const n of this.pending) if (n.soft && !n.gone && n.t > raw - 0.01) {
        const under = n.t - raw < 0.2 && this.ringing.some(m => m !== n && m.ev === n.ev && m.part === n.part && m.soft && !m.gone && m.t <= raw && raw - m.t < 0.2);
        if (!under) { n.gone = true; out.cancel(n); }
      }
      for (const n of this.ringing) if (n.beat && !n.gone && n.t <= t - 0.01 && n.t > this.lastPulse) this.lastPulse = n.t;
      if (gap > 0.3 && gap < 1.7) this.G = 0.6 * this.G + 0.4 * clamp(gap, 0.6, 1.1);
      this.last = raw; this.moves++;
    }
    if (kind === 'place') for (const n of this.pending) if (n.tune && !n.gone && n.t > raw + 0.005) { n.gone = true; out.cancel(n); }
    this.pending = this.pending.filter(n => n.t > raw && !n.gone);
    if (kind === 'place' || kind === 'undo' || kind === 'win' || kind === 'over') {
      if (this.smooth) for (const n of this.held) { const from = Math.max(t + SPEAK, n.t), end = from + SLUR + (S.parts[n.part].linger || 0); out.release(n, end, end - from, true); }
      else for (const n of this.held) out.release(n, Math.max(t + 0.15 + (S.parts[n.part].linger || 0), n.t + 0.6), 0.3);
      this.held = [];
    }
    const self = this, me = this.me;
    const x = { t, o, G: this.G, moves: this.moves, homes: this.homes, p: this.far, stage: this.stage, crest: this.far >= 0.85, rush: this.rush, wrapped: false,
      add: (part, when, pitch, vel, dur) => self.add(now, t, part, when, pitch, vel, dur), room: () => true,
      hush: (parts, from = t) => { for (const n of self.ambNotes) if (!n.gone && n.t > from && parts.includes(n.part)) { n.gone = true; self.out.cancel(n); } },
      duck: (depth, hold, at = t) => self.out.duck?.(at, depth, hold),
      grid: self.timed ? w => Math.max(t + self.E, self.near(w)) : null,
      down: self.timed ? () => self.down(t + 0.5 * self.E) : null, E: self.E, per: self.per,
      get C() { return self.chord; }, get c() { return self.c; }, get sec() { return self.sec; } };
    this.panNext = typeof o.pan === 'number' && S.spread ? Math.max(-1, Math.min(1, o.pan)) * S.spread : undefined;
    const answer = (...a) => { if (S.answer) { this.answering = true; try { me.answer(x, ...a); } finally { this.answering = false; } } };
    const arrive = moved => { if (!moved) return; if (S.arrive) me.arrive(x); else if (S.parts.bells && x.C.high) { const h = x.C.high; [h[0] - 12, h[1] - 12, h[2] - 12, h[0]].forEach((m, j) => x.add('bells', t + 0.05 + j * 0.08, m, 0.2 + j * 0.02)); } };
    const penned = !!o.pencil && !!S.pencil;
    if (this.timed && TOUCHED.has(kind) && o.tapped !== false && !penned && t - raw > LATE && !this.ended && !(this.smooth && raw - (this.lastTouch ?? -9) < 0.9 * this.E)) {
      this.lastTouch = raw;
      const C = this.chord, top = (C.high || [C.root + 24])[0];
      let m = top; while (m < 79) m += 12; while (m > 91) m -= 12;
      const T = S.touch || {}, part = T.part || ['orn', 'bells'].find(p => S.parts[p]) || 'touch';
      this.touching = true;
      try { const n = this.add(now, raw, part, raw, m, T.vel ?? (part === 'touch' ? 0.5 : 0.16), T.len ?? (part === 'touch' ? undefined : 0.4)); n.touch = true; } finally { this.touching = false; }
    }
    if (kind === 'deal') { this.kind = 'deal'; this.hushUntil = t + 8 * this.E; me.intro(x); }
    else if (kind === 'place') {
      const mark = this.ringing.length;
      if (this.k >= this.chord.phrases[0].length && this.onBar()) this.k = 0;
      if (this.k >= this.chord.phrases[0].length) { const moved = this.turn(); this.lastTurn = t; me.change?.(x, 'phrase'); arrive(moved); }
      const fig = this.figure(this.k), note = this.tune(this.k++);
      this.said.push(note); if (this.said.length > 4) this.said.shift();
      this.leading = true;
      let sung = note;
      try { if (S.lead) { const r = me.lead(x, note, HELD, Array.isArray(fig) ? fig : [fig]); if (typeof r === 'number') sung = r; } else x.add('lead', t, note, 0.42); } finally { this.leading = false; }
      if (x.crest && S.crown) { const c = S.crown, m = sung + 12 > (c.top ?? 96) ? sung : sung + 12; x.add(c.part, t + 0.03, m, c.vel ?? 0.16, c.len); }
      if (o.ring != null && S.parts.bells && t - this.lastBell(t) >= (S.parts.bells.rest || 0)) {
        const h = x.C.high, i = Math.max(0, Math.round(o.ring));
        let m = h[i % h.length] - 12 + 12 * Math.floor(i / h.length);
        while (m > 96) m -= 12;
        x.add('bells', t + 0.05, m, Math.min(0.32, 0.16 + 0.02 * i));
        if (o.keep) this.mine.push(m);
      } else if (o.keep) this.mine.push(note);
      for (const n of this.ringing.slice(mark)) n.tune = true;
      answer('place', note);
    } else if (kind === 'stock') {
      if (t - this.lastTurn < 0.62 * this.G || this.onBar()) {
        x.add('bass', t, x.C.root + [7, 12, 7, 0][this.trem++ % 4], 0.2, Math.min(S.parts.bass.len ?? 2, 0.9));
      } else {
        this.trem = 0;
        const moved = this.turn(); this.lastTurn = t; x.wrapped = this.c === 0;
        me.change?.(x, 'stock'); arrive(moved);
        x.add('bass', t, x.C.root, 0.36);
        me.stock?.(x);
        answer('stock');
      }
    } else if (kind === 'home') {
      this.homes++; x.homes = this.homes;
      const high = x.C.high, rank = o.rank || this.homes;
      if (o.replay && this.mine.length && (S.parts.bells || S.parts.lead)) {
        const part = S.parts.bells ? 'bells' : 'lead', notes = this.mine.slice(-24), at = x.grid ? x.grid(t) : t + 0.1, gap = Math.max(0.09, (this.E || 0.3) / 2);
        notes.forEach((m, i) => { let p = m; while (p > 96) p -= 12; while (p < 60) p += 12; x.add(part, at + i * gap, p, Math.min(0.3, 0.18 + 0.004 * i)); });
        this.mine = [];
      } else if (o.peal > 1 && S.peal) {
        me.peal(x, Math.min(8, Math.round(o.peal)));
      } else if (o.peal > 1 && S.parts.bells) {
        const slow = !!S.parts.bells.rest;
        for (let i = 0, n = Math.min(8, Math.round(o.peal)), k = slow ? Math.max(2, Math.ceil(n / 2)) : n; i < k; i++) {
          const m = high[i % high.length];
          x.add('bells', t + i * (slow ? 0.18 : 0.08), Math.floor(i / high.length) % 2 && m + 12 <= 96 ? m + 12 : m, Math.min(0.32, 0.2 + 0.015 * i));
        }
      } else if (this.rush && S.parts.bells) {
        const i = this.run++, m = high[i % high.length];
        if (!(S.parts.bells.rest && i % 2)) x.add('bells', t, Math.floor(i / high.length) % 2 && m + 12 <= 96 ? m + 12 : m, 0.3);
      } else {
        const tone = high[((rank - 1) % high.length + high.length) % high.length];
        me.home(x, tone, rank);
        answer('home', tone);
      }
    } else if (kind === 'flip') { if (!o.pencil || penned) me.flip(x, x.C.high[0]); }
    else if (kind === 'invalid') me.invalid(x);
    else if (kind === 'undo') {
      this.k = Math.max(0, this.k - 1); this.said.pop();
      if (S.undo) me.undo(x); else { x.add('lead', t, this.tune(this.k + 1), 0.15, 0.5); x.add('lead', t + 0.09, this.tune(this.k), 0.24); }
    }
    else if (kind === 'win' || kind === 'over') {
      const which = o.ending ?? nextEnding(S.id + kind, this.rnd), shared = which > 0 && this.endings && S.cast ? this.endings[kind][which - 1] : null;
      this.closing = true; x.ending = shared ? which : 0; x.said = this.said.slice();
      try {
        if (kind === 'over' || shared) {
          for (const n of this.ringing) if (!n.gone && (kind === 'over' || n.len >= 2.5)) out.release(n, Math.max(t + 1.4, n.t + 0.3), 0.9);
          for (const n of this.pending) if (!n.gone && n.t > t) { n.gone = true; out.cancel(n); }
        }
        if (shared) {
          const level = (S.cast.level || [1, 1])[kind === 'win' ? 0 : 1], add = x.add;
          x.add = (part, when, pitch, vel, dur) => add(part, when, pitch, vel * level, dur);
          shared(x, S.cast, kind === 'win' ? S.sections.length - 1 : this.sec);
        }
        else if (kind === 'win') me.win(x);
        else if (S.over) me.over(x); else x.add('bass', t, x.C.root, 0.3);
      } finally { this.closing = false; }
      this.ended = true; this.hushUntil = t + 7;
    }
    this.panNext = undefined;
  }
}
