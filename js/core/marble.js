
export const FEEL = { pull: 900, drag: 0.9, grip: 14, bounce: 0.38, rim: 500, catch: 0.92 };

export const marble = (x, y, r = 8) => ({ x, y, r, vx: 0, vy: 0, rx: 0, ry: 0, fell: null });

export function place(ball, x, y) {
  ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0; ball.fell = null;
  return ball;
}

export const wall = (x1, y1, x2, y2, t = 4) => ({ x1, y1, x2, y2, t });

export function box(x, y, w, h, t = 4) {
  const o = t / 2;
  return [
    wall(x - o, y - o, x + w + o, y - o, t), wall(x + w + o, y - o, x + w + o, y + h + o, t),
    wall(x + w + o, y + h + o, x - o, y + h + o, t), wall(x - o, y + h + o, x - o, y - o, t),
  ];
}

export function rect(x, y, w, h, round = 2) {
  const t = Math.min(round * 2, w, h), o = t / 2;
  const a = x + o, b = y + o, c = x + w - o, d = y + h - o;
  const m = Math.min(w, h) / 2;
  const fill = w >= h ? wall(x + m, y + h / 2, x + w - m, y + h / 2, h - 0.01) : wall(x + w / 2, y + m, x + w / 2, y + h - m, w - 0.01);
  return [wall(a, b, c, b, t), wall(c, b, c, d, t), wall(c, d, a, d, t), wall(a, d, a, b, t), fill];
}

function nearest(s, x, y) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, len = dx * dx + dy * dy;
  const k = len ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / len)) : 0;
  return [s.x1 + dx * k, s.y1 + dy * k];
}

const HIT_MIN = 12;

export function stepMarble(ball, world, ax, ay, dt) {
  const out = [];
  if (ball.fell || !(dt > 0)) return out;
  const F = FEEL;
  const pull = world.pull ?? F.pull, drag = world.drag ?? F.drag, grip = world.grip ?? F.grip;
  const bounce = world.bounce ?? F.bounce, rim = world.rim ?? F.rim, katch = world.catch ?? F.catch;
  const walls = world.walls || [], holes = world.holes || [];
  const m = Math.hypot(ax, ay);
  if (m > 1) { ax /= m; ay /= m; }

  const speed = Math.hypot(ball.vx, ball.vy) + pull * dt;
  const n = Math.max(1, Math.min(24, Math.ceil(speed * dt / (ball.r / 3))));
  const h = dt / n;
  const reported = new Set();
  for (let k = 0; k < n; k++) {
    let fx = ax * pull, fy = ay * pull;
    for (const o of holes) {
      const dx = o.x - ball.x, dy = o.y - ball.y, d = Math.hypot(dx, dy);
      if (d < o.r + ball.r * 0.5 && d > 1e-6) {
        const over = Math.min(1, (o.r + ball.r * 0.5 - d) / ball.r);
        fx += dx / d * rim * over; fy += dy / d * rim * over;
      }
    }
    ball.vx += fx * h; ball.vy += fy * h;
    const v = Math.hypot(ball.vx, ball.vy);
    if (v > 0) {
      const push = Math.hypot(fx, fy);
      let nv = v * Math.exp(-drag * h);
      if (push < grip * 2) nv = Math.max(0, nv - grip * h);
      ball.vx *= nv / v; ball.vy *= nv / v;
    }
    const mx = ball.vx * h, my = ball.vy * h;
    ball.x += mx; ball.y += my;
    ball.rx += my / ball.r; ball.ry += mx / ball.r;

    for (let pass = 0; pass < 3; pass++) {
      let touched = false;
      for (let i = 0; i < walls.length; i++) {
        const s = walls[i], reach = ball.r + (s.t || 0) / 2;
        const [px, py] = nearest(s, ball.x, ball.y);
        let dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
        if (d >= reach) continue;
        if (d < 1e-6) {
          const back = Math.hypot(mx, my) || 1;
          dx = -mx / back; dy = -my / back; d = 0;
          if (!mx && !my) { dx = 0; dy = -1; }
        } else { dx /= d; dy /= d; }
        ball.x += dx * (reach - d); ball.y += dy * (reach - d);
        const into = ball.vx * dx + ball.vy * dy;
        if (into < 0) {
          const rest = Math.hypot(fx, fy) * dt;
          const back = -into > HIT_MIN * 3 + rest ? bounce : 0;
          ball.vx -= (1 + back) * into * dx; ball.vy -= (1 + back) * into * dy;
          if (-into >= HIT_MIN + rest && !reported.has(i)) {
            reported.add(i);
            out.push({ type: 'hit', speed: -into, x: px, y: py, nx: dx, ny: dy, wall: s });
          }
        }
        touched = true;
      }
      if (!touched) break;
    }

    for (const o of holes) {
      if (Math.hypot(o.x - ball.x, o.y - ball.y) < o.r * katch) {
        ball.fell = o; ball.vx = 0; ball.vy = 0;
        out.push({ type: 'hole', hole: o });
        return out;
      }
    }
  }
  return out;
}

export function clear(world, x, y, r) {
  for (const s of world.walls || []) {
    const [px, py] = nearest(s, x, y);
    if (Math.hypot(x - px, y - py) < r + (s.t || 0) / 2) return false;
  }
  for (const o of world.holes || []) if (Math.hypot(o.x - x, o.y - y) < o.r + r) return false;
  return true;
}
