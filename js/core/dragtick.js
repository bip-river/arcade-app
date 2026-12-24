
const WIDE = 4000;
const SIDE = [WIDE / 4, WIDE * 3 / 4];
const HOLD = 250;
const REST = 'appearance:none;-webkit-appearance:none;position:absolute;left:0;top:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;pointer-events:auto';
const now = () => performance.now();

export function dragSurface(el, { wait = 0.15 } = {}) {
  const host = document.createElement('div');
  host.className = 'hx-drag';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;inset:0;z-index:50;touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overflow:hidden';
  const sw = document.createElement('input');
  sw.type = 'checkbox';
  sw.setAttribute('switch', '');
  sw.tabIndex = -1;
  sw.style.cssText = REST;
  host.append(sw);
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.append(host);

  let drag = null, restore = 0, count = 0;
  const place = () => {
    const box = host.getBoundingClientRect();
    sw.style.cssText = `appearance:none;-webkit-appearance:none;position:absolute;top:0;left:${drag.x - box.left - SIDE[drag.side]}px;width:${WIDE}px;height:8px;margin:0;padding:0;border:0;opacity:0;pointer-events:none`;
    void sw.offsetWidth;
  };
  const find = (list, id) => { for (const t of list) if (t.identifier === id) return t; return null; };
  const start = e => {
    if (drag || e.targetTouches.length !== 1) return;
    const t = e.changedTouches[0];
    drag = { id: t.identifier, x: t.clientX, at: now(), side: 0, owed: -1 };
    place();
  };
  const move = e => {
    const t = drag && find(e.changedTouches, drag.id);
    if (!t) return;
    drag.x = t.clientX;
    const late = drag.owed >= 0 && now() - drag.owed > wait * 1000;
    if (drag.owed >= 0 && !late && now() - drag.at >= HOLD) { drag.side = 1 - drag.side; count++; }
    if (drag.owed >= 0 && (late || now() - drag.at >= HOLD)) drag.owed = -1;
    place();
  };
  const end = e => {
    if (!drag || find(e.touches, drag.id)) return;
    const at = drag.at;
    drag = null;
    sw.style.display = 'none';
    void sw.offsetWidth;
    clearTimeout(restore);
    restore = setTimeout(() => { sw.style.cssText = REST; }, Math.max(0, at + HOLD + 50 - now()));
  };
  const opt = { passive: true };
  host.addEventListener('touchstart', start, opt);
  host.addEventListener('touchmove', move, opt);
  host.addEventListener('touchend', end, opt);
  host.addEventListener('touchcancel', end, opt);
  sw.addEventListener('click', e => e.preventDefault());

  return {
    tick() { if (!drag || now() - drag.at < HOLD - wait * 1000) return false; drag.owed = now(); return true; },
    show(on) { host.style.display = on ? 'block' : 'none'; if (!on) drag = null; },
    set wait(s) { wait = s; },
    get count() { return count; },
    remove() { clearTimeout(restore); host.remove(); },
  };
}
