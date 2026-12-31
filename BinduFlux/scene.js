"use strict";
// The stage for every living picture: one clock, one loop, and only what is on the screen gets drawn.
// A picture is an object with set(data), frame(s) and, if it can be touched, tap(x, y) and move(x, y). One that can be zoomed has
// pinch(a, b) for two fingers, wheel(x, dx, dy, zooming) for a mouse or trackpad, and key(name). It shows what the engine sent and judges nothing.
const TAU = Math.PI * 2;
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const mix = (a, b, k) => a + (b - a) * k;
const glide = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const land = (k) => 1 - (1 - clamp(k)) ** 3;
const bounce = (k) => { k = clamp(k); return k < 0.6 ? (k / 0.6) ** 2 : 1 - 0.16 * Math.sin(Math.PI * (k - 0.6) / 0.4) * (1 - (k - 0.6) / 0.8); };
const toward = (now, goal, rate, s) => s.still ? goal : now + (goal - now) * (1 - Math.exp(-rate * s.dt));
// The same seed gives the same picture again: a refresh must not reshuffle what someone is looking at.
const dice = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const bell = (roll) => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(TAU * roll());

const Motion = {
  asked: matchMedia("(prefers-reduced-motion: reduce)"),
  get choice() { try { return localStorage.getItem("bf-motion"); } catch { return null; } },
  get still() { return this.choice ? this.choice === "still" : this.asked.matches; },
  flip() { const next = this.still ? "moving" : "still"; try { localStorage.setItem("bf-motion", next); } catch { /* private window: it lasts until the page closes */ } this.mark(); },
  mark() { document.documentElement.classList.toggle("still", this.still); for (const s of stages.values()) s.due = true; },
};

// Colours come from brand/tokens.css, the only place that defines them.
const Ink = new Proxy({}, {get(known, name) { return known[name] ||= getComputedStyle(document.documentElement).getPropertyValue("--bf-" + name).trim(); }});
const glows = {};
function glow(c, name, x, y, r, alpha = 1) {
  const spot = glows[name] ||= (() => { const n = document.createElement("canvas"); n.width = n.height = 64; const g = n.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, Ink[name]); f.addColorStop(0.25, Ink[name] + "88"); f.addColorStop(1, Ink[name] + "00"); g.fillStyle = f; g.fillRect(0, 0, 64, 64); return n; })();
  c.globalAlpha = clamp(alpha); c.drawImage(spot, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
}
function disc(c, x, y, r, colour, alpha = 1) { c.globalAlpha = clamp(alpha); c.fillStyle = colour; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); c.globalAlpha = 1; }
function ring(c, x, y, r, colour, wide = 1, alpha = 1, from = 0, to = TAU) { c.globalAlpha = clamp(alpha); c.strokeStyle = colour; c.lineWidth = wide; c.beginPath(); c.arc(x, y, Math.max(0, r), from, to); c.stroke(); c.globalAlpha = 1; }
function stroke(c, points, colour, wide = 1, alpha = 1) { c.globalAlpha = clamp(alpha); c.strokeStyle = colour; c.lineWidth = wide; c.beginPath(); points.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.globalAlpha = 1; }
function words(c, text, x, y, {size = 13, bold = 500, colour = Ink.muted, align = "left", alpha = 1, halo = false} = {}) {
  c.font = `${bold} ${size}px "Mona Sans", system-ui, sans-serif`; c.textAlign = align; c.textBaseline = "middle"; c.globalAlpha = clamp(alpha);
  if (halo) { c.strokeStyle = Ink.slate; c.lineWidth = 5; c.lineJoin = "round"; c.strokeText(text, x, y); }
  c.fillStyle = colour; c.fillText(text, x, y); c.globalAlpha = 1;
}
// The bindu: the golden point that stands for now, for the decision and for the trade.
function bindu(c, x, y, r, s, beat = 0) {
  const breath = s.still ? 0 : Math.sin(s.t * 1.6) * 0.08;
  glow(c, "gold", x, y, r * (5 + breath * 6 + beat * 4), 0.55 + beat * 0.4);
  disc(c, x, y, r * (1 + breath + beat * 0.25), Ink.gold);
  disc(c, x - r * 0.28, y - r * 0.3, r * 0.34, Ink.ice, 0.85);
}

// Two fingers, a wheel, a trackpad and the keyboard, for a picture that can be zoomed. Up and down stay with the page.
function handle(s, at) {
  const c = s.canvas, live = () => { s.due = true; };
  s.fingers = new Map(); c.tabIndex = 0;
  for (const touch of ["touchstart", "touchmove"]) c.addEventListener(touch, (e) => { if (e.touches.length > 1) e.preventDefault(); }, {passive: false});   // or the browser would zoom the whole page
  c.addEventListener("wheel", (e) => { const k = e.deltaMode ? 16 : 1; if (s.art.wheel(at(e)[0], (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k, (e.shiftKey ? 0 : e.deltaY) * k, e.ctrlKey || e.metaKey)) { e.preventDefault(); live(); } }, {passive: false});
  let last = 1;   // Safari tells of a pinch on the trackpad in its own way
  c.addEventListener("gesturestart", (e) => { e.preventDefault(); last = 1; });
  c.addEventListener("gesturechange", (e) => { e.preventDefault(); if (!s.fingers.size) { s.art.around(at(e)[0], e.scale / last); last = e.scale; live(); } });
  c.addEventListener("keydown", (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && s.art.key(e.key)) { e.preventDefault(); e.stopPropagation(); live(); } });
}
// A finger leaves. While another one stays, or after two were down, it is no tap; the one that stays goes on sliding.
function lift(s, e) {
  if (!s.fingers) return false;
  s.fingers.delete(e.pointerId);
  if (!s.pinched) return false;
  const left = [...s.fingers.values()][0];
  if (left) s.art.press?.(...left); else { s.pinched = s.p.on = false; s.art.release?.(); }
  s.due = true;
  return true;
}

const stages = new Map();
const seen = new IntersectionObserver((list) => { for (const e of list) { const s = stages.get(e.target.dataset.stage); if (s) { s.seen = e.isIntersecting; s.due = true; } } }, {rootMargin: "80px"});
const sized = new ResizeObserver((list) => { for (const e of list) { const s = stages.get(e.target.dataset.stage); if (s) s.due = s.resized = true; } });
let sharp = Math.min(devicePixelRatio || 1, 2), pace = 1 / 60, lastFrame = 0;

// The picture named `key`, drawn by `art`. It is kept between refreshes, so new numbers move the picture on instead of starting it again.
function stage(key, art, sent, label, kind = "") {
  let s = stages.get(key);
  if (!s) {
    const box = make("div", {className: "stage " + kind}), canvas = make("canvas");
    s = {key, box, canvas, c: canvas.getContext("2d"), art: art(), t: 0, dt: 0, w: 0, h: 0, due: true, resized: true, seen: false, p: {x: 0, y: 0, on: false}};
    canvas.setAttribute("role", "img"); box.dataset.stage = key; box.append(canvas);
    const at = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    if (s.art.pinch) handle(s, at);
    canvas.addEventListener("pointermove", (e) => { if (s.fingers?.has(e.pointerId)) s.fingers.set(e.pointerId, at(e)); if (s.fingers?.size > 1) { s.art.pinch(...s.fingers.values()); s.due = true; return; } [s.p.x, s.p.y] = at(e); s.p.on = true; s.due = true; s.art.move?.(s.p.x, s.p.y, e, s); });
    canvas.addEventListener("pointerdown", (e) => { [s.p.x, s.p.y] = at(e); if (s.fingers) { s.fingers.set(e.pointerId, at(e)); try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } if (s.fingers.size > 1) { s.down = null; s.p.on = false; s.pinched = true; s.art.release?.(true); s.art.pinch(...s.fingers.values()); return; } s.pinched = false; } s.down = [s.p.x, s.p.y]; s.p.on = true; s.due = true; s.art.press?.(s.p.x, s.p.y, e); });
    canvas.addEventListener("pointerup", (e) => { const [x, y] = at(e); if (lift(s, e)) return; if (s.down && Math.hypot(x - s.down[0], y - s.down[1]) < 8) s.art.tap?.(x, y); s.down = null; s.art.release?.(); if (e.pointerType !== "mouse") s.p.on = false; });
    for (const quit of ["pointerleave", "pointercancel"]) canvas.addEventListener(quit, (e) => { if (lift(s, e)) return; s.p.on = false; s.down = null; s.due = true; s.art.release?.(); s.art.leave?.(); });
    stages.set(key, s); seen.observe(box); sized.observe(box);
  }
  s.canvas.setAttribute("aria-label", label);
  s.art.set(sent); s.due = true;
  return s.box;
}

function drawStage(s) {
  if (s.resized) {
    s.w = s.box.clientWidth; s.h = s.box.clientHeight;
    if (!s.w || !s.h) return;
    s.canvas.width = Math.round(s.w * sharp); s.canvas.height = Math.round(s.h * sharp);
    s.resized = false; s.art.size?.(s.w, s.h);
  }
  const c = s.c;
  c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, s.w, s.h); c.lineCap = c.lineJoin = "round"; c.globalAlpha = 1; c.setLineDash([]);
  s.art.frame(s); s.due = false;
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastFrame) / 1000), still = Motion.still, gap = (now - lastFrame) / 1000;
  let drawn = 0;
  lastFrame = now;
  if (document.hidden) return;
  for (const s of stages.values()) {
    if (!s.seen || !s.box.isConnected || (still && !s.due)) continue;
    s.still = still; s.dt = dt; s.t += dt;
    drawStage(s); drawn++;
  }
  // A slow device gets softer pictures instead of jerky ones. The first seconds don't count: every page stutters while it loads.
  if (drawn && gap < 0.1 && now > 5000) pace = pace * 0.98 + gap * 0.02;
  if (pace > 1 / 38 && sharp > 1) { sharp = Math.max(1, sharp * 0.7); pace = 1 / 60; for (const s of stages.values()) s.resized = s.due = true; }
}
requestAnimationFrame(loop);
Motion.asked.addEventListener("change", () => Motion.mark());
document.fonts?.ready.then(() => { for (const s of stages.values()) s.due = true; });
