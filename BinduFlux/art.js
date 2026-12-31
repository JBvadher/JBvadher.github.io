"use strict";
// The living pictures. Each one draws numbers that the engine sent, and its moving parts carry a meaning that the page explains beside it.
// Teal is Long and orange is Short, as everywhere. Gold is only the bindu: price now, the decision, the trade.
const TINT = {long: "long", short: "short"};
const tint = (side) => Ink[TINT[side] || "muted"];

// A name that has to stay within a width, cut with an ellipsis. The whole one stands in the lists beside the picture.
function fit(c, text, wide) { c.font = '500 14px "Mona Sans", system-ui, sans-serif'; if (c.measureText(text).width <= wide) return text; while (text.length > 4 && c.measureText(text + "\u2026").width > wide) text = text.slice(0, -1); return text.trimEnd() + "\u2026"; }
// A smooth line that goes exactly through every point and never swings past one (Fritsch and Carlson).
function smooth(points) {
  const n = points.length, d = [], m = [];
  for (let k = 0; k < n - 1; k++) d.push((points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0] || 1));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k]);
  const path = new Path2D(); path.moveTo(...points[0]);
  for (let k = 0; k < n - 1; k++) { const [x0, y0] = points[k], [x1, y1] = points[k + 1], h = (x1 - x0) / 3; path.bezierCurveTo(x0 + h, y0 + m[k] * h, x1 - h, y1 - m[k + 1] * h, x1, y1); }
  return path;
}

// ------------------------------------------------------------------ elephants: the price of every minute of the day, and each minute with elephant trades as one dot on the line
const elephants = () => {
  const PLAY = 6, MINUTES = [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360].map((m) => m * 60);   // seconds in which the day is told; steps of the time axis
  let d = null, w = 0, h = 0, herd = [], line = [], among = [], known = new Set(), start = null, told = false, heart = null, beat = 0, box = {}, zoom = 1, end = null, look = null, chosen = null, drag = null, grip = null, coast = 0, tapped = [0, 0], said = null, drawn = "", version = 0;
  const sheet = document.createElement("canvas"), ink = sheet.getContext("2d");   // what stands still is drawn once
  const X = (t) => box.x0 + (box.x1 - box.x0) * (t - look.a) / (look.b - look.a), Y = (p) => box.B - (box.B - box.T) * (p - look.low) / (look.top - look.low), T = (x) => look.a + (look.b - look.a) * (x - box.x0) / (box.x1 - box.x0);
  const id = (q) => q ? q.t : null, side = (q) => q.way > 0 ? "buy" : "sell";
  // the part of the day in sight, with its lowest and highest price
  let level = () => null;
  const goal = () => {
    const all = d.to - d.from, wide = all / zoom, b = end === null ? d.to : clamp(end, d.from + wide, d.to), a = b - wide, seen = line.filter(([t, p]) => p !== null && t >= a && t <= b).map((p) => p[1]);
    const low = seen.length ? Math.min(...seen) : 0, top = seen.length ? Math.max(...seen) : 1, room = (top - low) * 0.09 || top * 0.001 || 1;
    return {a, b, low: low - room, top: top + room};
  };
  const plan = () => {
    if (!d) return;
    version++; line = d.price.map((p, k) => [d.start + k * 60, p]);
    const last = line.findLast((p) => p[1] !== null), first = line.find((p) => p[1] !== null);
    level = (t) => { const k = Math.round((t - d.start) / 60); for (let far = 0; far < line.length; far++) for (const n of [k - far, k + far]) if (line[n] && line[n][1] !== null) return line[n][1]; return null; };
    const most = Math.max(...d.minutes.map((m) => m[1] + m[2]), d.least * 5), full = (w < 620 ? 15 : 24) * (d.minutes.length > 100 ? 0.68 : 1);   // a crowded day gets smaller dots
    herd = d.minutes.map(([t, bought, sold, count, price, ...after]) => ({t, bought, sold, worth: bought + sold, way: bought >= sold ? 1 : -1, count, price, after, at: price ?? level(t), r: Math.max(2.6, full * Math.sqrt((bought + sold) / most)), each: (d.orders || []).filter((o) => o[0] >= t && o[0] < t + 60)})).filter((q) => q.at !== null);
    herd.sort((a, b) => b.r - a.r);   // small dots lie on top of large ones
    heart = first ? last : null;
    if (!herd.some((q) => id(q) === chosen)) chosen = id(herd[0]) || null;
    if (w) { const tight = w < 620, strip = tight ? 24 : 28, room = d.pressure ? tight ? 46 : 110 : 0; box = {tight, strip, room, x0: 6, edge: w - (tight ? 13 : 2), x1: w - (tight ? 66 : 78) - (room ? room + 14 : 0), T: 30, B: h - (tight ? 82 : 100) - strip - 10, lane: tight ? 24 : 32}; }
  };
  // What someone's hand does. The part in sight follows the hand at once; only the price scale glides after it.
  const all = () => d.to - d.from, sight = () => all() / zoom, along = (t) => box.x0 + (box.x1 - box.x0) * (t - d.from) / all();   // the last one: a place on the strip of the whole day
  const settle = (e) => { told = true; end = zoom <= 1.001 || e >= d.to - 30 ? null : Math.max(e, d.from + sight()); if (look) { const g = goal(); look.a = g.a; look.b = g.b; } };
  const around = (x, k) => { if (!look) return; const t = T(x), part = clamp((x - box.x0) / (box.x1 - box.x0)); zoom = clamp(zoom * k, 1, Math.max(1, all() / 900)); settle(t + (1 - part) * sight()); };
  const near = (x, y) => { let best = null, far = 1e9; for (const q of herd) { const a = Math.hypot(X(q.t) - x, Y(q.at) - y); if (a < far && a < q.r + 12) { far = a; best = q; } } return best; };
  // every dot that touches this one on the screen, in the order of time: under a crowd of dots none may be lost
  const crowd = (q) => q && look ? herd.filter((o) => o === q || Math.hypot(X(o.t) - X(q.t), Y(o.at) - Y(q.at)) < o.r + q.r).sort((a, b) => a.t - b.t) : [];
  const tell = (q) => { among = crowd(q); const now = `${id(q)} ${among.map(id)}`; if (now !== said) { said = now; d.tell(q, among); } };
  // The quiet layer behind the line: blocks, gaps, the day's volume, levels and forced closings, each only while its button is on.
  let layers = new Set(), marked = null, marks = [], retell = false;
  const lie = (z) => z.low !== undefined ? [Y(z.high), Y(z.low)] : [Y(z.price), Y(z.price)];
  const behind = (c, until) => {
    const z = d.zones, {x0, x1, T: top, B, tight} = box, high = top - 12, low = B + 8, on = (name) => layers.has(name);
    marks = [];
    const mark = (what, l, r, a, b) => { if (b >= high && a <= low && r > l) marks.push({what, l, r, a, b}); }, lit = (what) => marked === what.id;
    if (on("sessions") && d.sessions) for (const [from, to, who] of d.sessions.bands) {   // a name tag above the chart and a breath of light below it; the overlap is the bright one
      const l = Math.max(x0, X(from)), r = Math.min(x1, X(Math.min(to, until))), what = {id: `session ${from}`, kind: "session", who, from, to}, both = who === "both", k = lit(what) ? 1.6 : 1;
      if (r - l < 2) continue;
      const light = c.createLinearGradient(0, 18, 0, h - box.strip - 24); light.addColorStop(0, Ink.ice + (both ? "2B" : "0D")); light.addColorStop(1, Ink.ice + (both ? "0B" : "03"));
      c.fillStyle = light; c.fillRect(l, 18, r - l, h - box.strip - 42);
      if (both) for (const [x, inside] of [[X(from), X(from) >= x0], [X(to), X(to) <= x1 && to <= until]]) if (inside) stroke(c, [[x, 18], [x, h - box.strip - 24]], Ink.ice, 1, 0.3);
      c.globalAlpha = Math.min(1, (both ? 0.34 : 0.09) * k); c.fillStyle = Ink.ice; c.beginPath(); c.roundRect(l + 1, 2, r - l - 2, 15, 4); c.fill(); c.globalAlpha = 1;
      c.font = `650 11px "Mona Sans", system-ui, sans-serif`;
      const name = {both: ["London + New York", "LDN + NY", "Both"], london: ["London", "LDN"], new_york: ["New York", "NY"]}[who].find((n) => c.measureText(n).width < r - l - 8);
      if (name) words(c, name, (l + r) / 2, 10, {align: "center", size: 11, bold: 650, colour: Ink.ice, alpha: both ? 1 : 0.62});
      mark(what, l, r, 0, 19);
    }
    if (!z) return;
    const v = z.volume;
    if (on("volume") && v) {   // a soft hill of money at the left: long where much was traded
      const most = Math.max(...v.bins), far = (x1 - x0) * (tight ? 0.2 : 0.17), at = v.bins.map((b, k) => [x0 + far * b / most, Y(v.low + (k + 0.5) * v.step)]);
      const shade = c.createLinearGradient(x0, 0, x0 + far, 0); shade.addColorStop(0, Ink.ice + "26"); shade.addColorStop(1, Ink.ice + "0A");
      c.save(); c.beginPath(); c.rect(x0, high, far + 40, low - high); c.clip();
      const edge = () => { c.lineTo(...at[0]); for (let k = 1; k < at.length; k++) { const [x, y] = at[k - 1], [p, q] = at[k]; c.quadraticCurveTo(x, y, (x + p) / 2, (y + q) / 2); } c.lineTo(...at.at(-1)); };
      c.beginPath(); c.moveTo(x0, at[0][1]); edge(); c.lineTo(x0, at.at(-1)[1]); c.closePath(); c.fillStyle = shade; c.fill();
      c.beginPath(); c.moveTo(...at[0]); edge(); c.strokeStyle = Ink.ice; c.globalAlpha = 0.28; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1; c.restore();
      for (const [name, list] of [["busy", v.busy], ["thin", v.thin]]) for (const [price, away] of list) {
        const y = Y(price), what = {id: `${name} ${price}`, kind: name, price, away}, long = far * (v.bins[Math.floor((price - v.low) / v.step)] || 0) / most;
        if (y < high || y > low) continue;
        stroke(c, [[x0, y], [x0 + long, y]], Ink.ice, lit(what) ? 3 : 1.5, lit(what) ? 0.9 : name === "busy" ? 0.55 : 0.3);
        if (lit(what)) { c.setLineDash([2, 7]); stroke(c, [[x0 + long, y], [x1, y]], Ink.ice, 1, 0.5); c.setLineDash([]); }
        mark(what, x0, x0 + Math.max(long, 40), y - 9, y + 9);
      }
    }
    for (const q of z.zones) {
      if (!on(q.kind === "gap" ? "gaps" : "blocks")) continue;
      const l = Math.max(x0, X(q.from)), [a, b] = lie(q), colour = Ink[q.side === "buy" ? "long" : "short"], what = {...q, id: `${q.kind} ${q.side} ${q.from}`}, t = Math.max(a, high), u = Math.min(b, low), k = lit(what) ? 2 : 1;
      if (u <= t || l >= x1 || q.from > until) continue;
      const deep = Math.max(2, u - t), shade = c.createLinearGradient(l, 0, x1, 0), [weak, firm] = q.kind === "gap" ? [0.03, 0.1] : [0.06, 0.2];
      shade.addColorStop(0, colour + Math.round(255 * weak * k).toString(16).padStart(2, "0")); shade.addColorStop(1, colour + Math.round(255 * firm * k).toString(16).padStart(2, "0"));
      c.fillStyle = shade; c.fillRect(l, t, x1 - l, deep);
      if (q.kind === "order") { if (l > x0) stroke(c, [[l, t], [l, t + deep]], colour, 2.5, 0.8); }
      else { c.setLineDash(q.kind === "gap" ? [1, 5] : [7, 5]); for (const [y, inside] of [[a, a >= high], [b, b <= low]]) if (inside) stroke(c, [[l, y], [x1, y]], colour, 1, 0.55); c.setLineDash([]); }
      mark(what, l, x1, t - 2, t + deep + 2);
    }
    if (on("levels")) for (const q of z.levels) {
      const y = Y(q.price), what = {...q, kind: "level", id: `level ${q.id}`, name: q.id};
      if (y < high || y > low) continue;
      c.setLineDash([1, 6]); stroke(c, [[Math.max(x0, X(q.from)), y], [x1, y]], Ink.ice, lit(what) ? 2.5 : 1.4, lit(what) ? 0.95 : 0.5); c.setLineDash([]);
      mark(what, x0, x1, y - 6, y + 6);
    }
    if (on("forced")) for (const [t, longs, shorts] of d.forced || []) {
      const p = level(t), x = X(t), y = Y(p), r = clamp(3 + 5 * Math.sqrt((longs + shorts) / (d.least * 2)), 4, 10), what = {id: `forced ${t}`, kind: "forced", t, longs, shorts};
      if (t > until || p === null || x < x0 - 9 || x > x1 + 9) continue;
      const dy = longs >= shorts ? 1 : -1, m = y + dy * (r + 12);   // longs closed by force: below the line; shorts: above
      stroke(c, [[x, m - r], [x + r, m], [x, m + r], [x - r, m], [x, m - r]], Ink.ice, lit(what) ? 2.5 : 1.4, 0.9); stroke(c, [[x, y + dy * 3], [x, m - dy * r]], Ink.ice, 1, 0.4);
      mark(what, x - r - 4, x + r + 4, m - r - 4, m + r + 4);
    }
  };
  // Their names, small, where nothing else is written. What has no room stays unnamed until it is touched.
  const names = (c) => {
    const {x0, x1, T: top, B, tight} = box, size = 11.5, taken = [];
    if (heart) taken.push([X(heart[0]) - 26, Y(heart[1]) - 14, 60, 28]);
    for (const [a, b] of d.missed) { const l = Math.max(x0, X(a)), r = Math.min(x1, X(b)); if (r - l > 64) taken.push([(l + r) / 2 - 32, top - 8, 64, 16]); }   // "not heard" stands there
    const put = (text, x, y, right) => {
      if (layers.has("sessions") && d.sessions && y > 4) y = Math.max(y, 27);   // the top belongs to the name tags of the cities
      c.font = `650 ${size}px "Mona Sans", system-ui, sans-serif`;
      const wide = c.measureText(text).width, l = right ? x - wide : x;
      if (l < x0 || l + wide > x1 || y < top - 14 || y > B + 8 || taken.some(([a, b, w, h]) => l < a + w + 6 && a < l + wide + 6 && y - 8 < b + h && b < y + 8)) return;
      taken.push([l, y - 8, wide, 16]);
      words(c, text, l, y, {size, bold: 650, colour: Ink.ice, alpha: 0.8, halo: true});
    };
    for (const {what: q, l, r, a, b} of [...marks].sort((p, q) => (marked === q.what.id) - (marked === p.what.id))) {
      if (q.kind === "forced" || q.kind === "session" || (tight && q.kind === "gap" && marked !== q.id)) continue;
      const text = d.name(q, tight);
      if (q.side) put(text, l + 8, b - a > 20 ? a + 12 : a - 7); else if (q.kind === "level") put(text, x1 - 6, a - 2, true); else put(text, r + 6, (a + b) / 2);
    }
    // the nearest block outside of what is in sight: one line at the edge says where it waits
    if (layers.has("blocks") && d.zones) for (const over of [true, false]) {
      const out = d.zones.zones.filter((q) => q.kind !== "gap" && (over ? Y(q.low) < top - 12 : Y(q.high) > B + 8)).sort((p, q) => Math.abs(p.away) - Math.abs(q.away))[0];
      if (out) put(`${over ? "\u2191" : "\u2193"} ${d.name(out, tight)} ${d.show(over ? out.low : out.high)}`, x0 + (x1 - x0) * 0.2 + 6, over ? top - 6 : B + 2);
    }
  };
  const under = (x, y) => box && y < box.B + 10 ? marks.filter((m) => x >= m.l && x <= m.r && y >= m.a && y <= m.b).sort((p, q) => (p.b - p.a) * (p.r - p.l) - (q.b - q.a) * (q.r - q.l))[0]?.what : undefined;
  const step = (range, want) => { const raw = range / want, ten = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((n) => n * ten).find((n) => n >= raw); };
  return {
    set(next) {
      if (!d || d.key !== next.key) { marked = null; d?.tellZone?.(null); known = new Set(); start = look = end = chosen = null; told = false; zoom = 1; }
      d = next; plan(); said = null; retell = marked !== null; tell(herd.find((q) => id(q) === chosen) || null);
    },
    size(a, b) { [w, h] = [a, b]; plan(); },
    get heart() { return heart && look && w ? [clamp(X(heart[0]), 0, w), Y(heart[1])] : null; },
    get herd() { return herd.map((q) => ({t: q.t, bought: q.bought, sold: q.sold, worth: q.worth, r: q.r, x: X(q.t), y: Y(q.at)})); },
    get spots() { return line.filter((p) => p[1] !== null).map(([t, p]) => [t, X(t), Y(p)]); },   // the line itself, for the tests
    again() { start = end = null; told = false; zoom = 1; known = new Set(); },
    get part() { return {from: goal().a, to: goal().b, zoom}; },
    around,
    span(seconds) { zoom = clamp(all() / seconds, 1, Math.max(1, all() / 900)); if (zoom <= 1.001) end = null; told = true; coast = 0; },
    pinch([ax, ay], [bx, by]) {
      const far = Math.max(20, Math.hypot(ax - bx, ay - by)), x = (ax + bx) / 2;
      if (!look) return;
      grip ??= {far, zoom, t: T(x)}; coast = 0;
      zoom = clamp(grip.zoom * far / grip.far, 1, Math.max(1, all() / 900));
      settle(grip.t + (1 - (x - box.x0) / (box.x1 - box.x0)) * sight());
    },
    wheel(x, dx, dy, zooming) { coast = 0; if (zooming) { around(x, Math.exp(-dy * 0.01)); return true; } if (Math.abs(dx) <= Math.abs(dy)) return false; if (zoom > 1) settle((end ?? d.to) + dx * sight() / (box.x1 - box.x0)); return true; },
    key(name) {
      const move = {ArrowLeft: -0.25, ArrowRight: 0.25}[name];
      if (move && zoom > 1) { settle((end ?? d.to) + move * sight()); return true; }
      if (name === "+" || name === "=" || name === "-") { this.closer(name === "-" ? 0.5 : 2); return true; }
      if (name === "0") { this.span(all()); return true; }
      return false;
    },
    closer(k) { const g = goal(), q = herd.find((o) => id(o) === chosen), most = (d.to - d.from) / 900, middle = zoom === 1 && k > 1 && q ? q.t : (g.a + g.b) / 2; zoom = clamp(zoom * k, 1, Math.max(1, most)); end = zoom === 1 ? null : middle + (d.to - d.from) / zoom / 2; told = true; },
    press(x, y) { grip = null; coast = 0; if (zoom > 1 && look) drag = {x, end: look.b, strip: y > h - box.strip - 8, last: x, at: performance.now(), pace: 0}; if (drag?.strip) this.move(x); },
    release(stop) { if (drag && !stop && !drag.strip && performance.now() - drag.at < 80 && Math.abs(drag.pace) > 0.08) coast = drag.pace; drag = grip = null; },
    move(x) {
      if (!drag) return;
      const now = performance.now(), px = (box.x1 - box.x0);
      if (drag.strip) return settle(d.from + all() * (x - box.x0) / px + sight() / 2);
      drag.pace = mix(drag.pace, (x - drag.last) / Math.max(1, now - drag.at), 0.5); drag.last = x; drag.at = now;
      settle(drag.end - (x - drag.x) * sight() / px);
    },
    choose(t) { const q = herd.find((o) => o.t === t); if (q) { chosen = t; told = true; tell(q); } },
    leave() { tell(herd.find((q) => id(q) === chosen) || null); },
    tap(x, y) { const now = performance.now(), twice = now - tapped[0] < 320 && Math.abs(x - tapped[1]) < 30; tapped = [twice ? 0 : now, x]; if (twice) return around(x, 2.2); const q = near(x, y), z = under(x, y); if (q && (z?.kind !== "forced" || Math.hypot(X(q.t) - x, Y(q.at) - y) < q.r)) { chosen = id(q); marked = null; d.tellZone(null); tell(q); return; } marked = z && z.id !== marked ? z.id : null; d.tellZone(marked ? z : null); },
    layers(names) { if ([...layers].join() === names.join()) return; layers = new Set(names); retell = marked !== null; },
    get marks() { return marks; },
    frame(s) {
      if (!d || !w) return;
      const {x0, x1, B, lane, tight, strip, room} = box, foot = h - strip - 10;
      if (coast) { settle((end ?? d.to) - coast * s.dt * 1000 * sight() / (x1 - x0)); coast *= Math.exp(-4 * s.dt); if (s.still || Math.abs(coast) < 0.015 || end === null || end <= d.from + sight() + 1) coast = 0; }
      const want = goal();
      look = look && !s.still ? {a: toward(look.a, want.a, 9, s), b: toward(look.b, want.b, 9, s), low: toward(look.low, want.low, 9, s), top: toward(look.top, want.top, 9, s)} : want;
      start ??= s.t; beat *= 0.95;
      const run = s.still || told ? 1 : clamp((s.t - start) / PLAY), until = mix(d.from, d.to, run); if (run >= 1) told = true;
      const over = s.p.on && !drag ? near(s.p.x, s.p.y) : null, pick = over || herd.find((q) => id(q) === chosen), base = B + 14 + lane;
      if (s.p.on) tell(pick || null);
      for (const q of herd) if (q.t <= until && !known.has(id(q))) { known.add(id(q)); if (!s.still) { q.born = s.t; beat = 1; } }
      const age = (q) => q.born === undefined || s.still ? 1 : clamp((s.t - q.born) / 0.6), quiet = run >= 1 && Math.abs(look.a - want.a) + Math.abs(look.b - want.b) < 1 && Math.abs(look.low - want.low) + Math.abs(look.top - want.top) < (want.top - want.low) * 0.002 && herd.every((q) => age(q) >= 1);
      const newest = heart ? Y(heart[1]) : -99, state = [look.a, look.b, look.low, look.top, id(pick), [...layers].join(), marked, version, w, h, sharp, Boolean(document.fonts?.check('14px "Mona Sans"'))].join();
      const paint = (c) => {
      // prices at the right, times below
      const gap = step(look.top - look.low, tight ? 4 : 5);
      for (let p = Math.ceil(look.low / gap) * gap; p < look.top; p += gap) { stroke(c, [[x0, Y(p)], [x1, Y(p)]], Ink.muted, 1, 0.13); if (Math.abs(Y(p) - newest) > 17) words(c, d.show(p), box.edge, Y(p), {align: "right", size: 12}); }
      const wide = MINUTES.find((n) => (look.b - look.a) / n <= (tight ? 4.6 : 10)) || 21600;
      for (let t = Math.ceil((look.a + 19800) / wide) * wide - 19800; t <= look.b; t += wide) { const x = X(t); stroke(c, [[x, box.T - 10], [x, base + lane]], Ink.muted, 1, 0.13); if (x > 26 && x < x1 - 14) words(c, d.time(t, wide < 3600), x, foot - 7, {align: "center", size: 12}); }
      c.save(); c.beginPath(); c.rect(0, 0, x1 + 8, h); c.clip();
      for (const [a, b] of d.missed) { const l = Math.max(x0, X(a)), r = Math.min(x1, Math.max(l + 1, X(b))); if (r <= l) continue; c.globalAlpha = 0.6; c.fillStyle = Ink.panel; c.fillRect(l, box.T - 10, r - l, base + lane - box.T + 10); c.globalAlpha = 1; if (r - l > 64) words(c, "not heard", (l + r) / 2, box.T, {align: "center", size: 12}); }
      behind(c, until);
      if (retell) { retell = false; const m = marks.find((o) => o.what.id === marked); if (!m) marked = null; d.tellZone(m ? m.what : null); }   // new numbers came: the open explanation goes on with them
      // the price of every minute; a minute without a price stays a gap
      const path = (wide, alpha) => { let part = []; for (const q of [...inside, [0, null]]) { if (q[1] !== null) part.push([X(q[0]), Y(q[1])]); else { if (part.length > 1) stroke(c, part, Ink.ice, wide, alpha); part = []; } } };
      const thin = run < 1 && line.length > 600 ? 5 : 1, inside = line.filter(([t, p], k) => (k % thin === 0 || p === null) && t >= look.a - 120 && t <= Math.min(look.b + 120, until));   // while the day is told, every fifth minute is enough
      path(tight ? 1.6 : 2, 0.92);
      // what price did in the hour after the chosen trade
      if (pick && pick.price !== null && run >= 1) {
        const tail = line.filter(([t, p]) => p !== null && t >= pick.t && t <= pick.t + 3600).map(([t, p]) => [X(t), Y(p)]), x = X(pick.t);
        if (tail.length > 1) { stroke(c, tail, Ink.gold, 7, 0.22); stroke(c, tail, Ink.gold, 2.6); }
        c.setLineDash([3, 5]); stroke(c, [[x, Y(pick.at)], [x, base + lane]], Ink.ice, 1, 0.7); stroke(c, [[x, Y(pick.at)], [Math.min(x1, X(pick.t + 3600)), Y(pick.at)]], Ink.ice, 1, 0.6); c.setLineDash([]);
      }
      // the same trades as money, each at its minute
      const most = Math.max(...herd.flatMap((q) => [q.bought, q.sold]), 1);
      stroke(c, [[x0, base], [x1, base]], Ink.muted, 1, 0.4);
      const tall = (worth) => 2 + (lane - 4) * worth / most;
      for (const q of herd) { const x = X(q.t), thick = clamp(zoom, 2, 5); if (q.t > until || x < x0 - 2 || x > x1 + 2) continue; c.globalAlpha = q === pick ? 1 : 0.8; if (q.bought) { c.fillStyle = Ink.buy; c.fillRect(x - thick / 2, base - tall(q.bought), thick, tall(q.bought)); } if (q.sold) { c.fillStyle = Ink.sell; c.fillRect(x - thick / 2, base, thick, tall(q.sold)); } c.globalAlpha = 1; }
      for (const q of herd) {
        if (q.t > until) continue;
        const x = X(q.t), y = Y(q.at), k = age(q), r = q.r * land(k), colour = Ink[side(q)];
        if (x < x0 - 30 || x > x1 + 30) continue;
        if (k < 1) ring(c, x, y, q.r * (1 + k * 1.8), colour, 2, 1 - k);
        if (q.bought && q.sold) {   // green for the part that was bought, red for the part that was sold
          const cut = Math.PI * q.sold / q.worth, down = Math.PI / 2;
          for (const [ink, a, b] of [[Ink.sell, down - cut, down + cut], [Ink.buy, down + cut, down - cut + TAU]]) { c.globalAlpha = 0.6; c.fillStyle = ink; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, b); c.fill(); c.globalAlpha = 1; ring(c, x, y, r, ink, 1.5, 1, a, b); }
        } else { disc(c, x, y, r, colour, 0.5); if (run >= 1 || q.r > 5) ring(c, x, y, r, colour, 1.5); }
        if (q.count > 1 && q.r > 7) words(c, q.count, x, y + 0.5, {align: "center", size: Math.min(15, q.r * 1.3), bold: 750, colour: Ink.ice, alpha: k});
        else if (q.r > 8) { const a = q.r * 0.38, up = q.way; c.fillStyle = Ink.ice; c.globalAlpha = k; c.beginPath(); c.moveTo(x, y - a * up); c.lineTo(x + a, y + a * 0.75 * up); c.lineTo(x - a, y + a * 0.75 * up); c.fill(); c.globalAlpha = 1; }
      }
      if (run >= 1) path(1, 0.7);   // once more, thin, so that a crowd of dots can't hide the line
      if (run >= 1) names(c);
      c.restore();
      // beside the line: the money of the whole day at the price where it was traded. Bright: trades that price has gone against since
      if (d.pressure && run >= 1) {
        const {step: tall, levels, price} = d.pressure, most = Math.max(...levels.map((l) => l[1] + l[2]), 1), from = x1 + 14;
        c.save(); c.beginPath(); c.rect(from, box.T - 12, room + 2, B - box.T + 20); c.clip();
        for (const [low, bought, sold] of levels) {
          const top = Y(low + tall) + 1, deep = Math.max(2, Y(low) - top - 1);
          let x = from;
          for (const [worth, ink, behind] of [[bought, Ink.buy, low + tall / 2 > price], [sold, Ink.sell, low + tall / 2 < price]]) { const long = room * worth / most; c.globalAlpha = behind ? 0.85 : 0.3; c.fillStyle = ink; c.fillRect(x, top, Math.max(0, long - 1), deep); x += long; }
        }
        c.restore(); c.globalAlpha = 1;
        c.setLineDash([2, 6]); stroke(c, [[x0, Y(price)], [from + room, Y(price)]], Ink.gold, 1.5, 0.75); c.setLineDash([]);
      }
      if (pick && pick.t <= until && X(pick.t) >= x0 && X(pick.t) <= x1) {
        const x = X(pick.t), y = Y(pick.at), name = `${pick.count > 1 ? `${pick.count} trades` : d.money(pick.worth)}  ${d.time(pick.t, true)}`, up = y - pick.r - 18 > 10;
        ring(c, x, y, pick.r + 4, Ink.ice, 2); words(c, name, clamp(x, 62, x1 - 56), up ? y - pick.r - 16 : y + pick.r + 18, {align: "center", size: 13, bold: 700, colour: Ink.ice, halo: true});
      }
      if (heart && run >= 1) words(c, d.show(heart[1]), box.edge, newest, {align: "right", size: tight ? 12 : 14, bold: 700, colour: Ink.gold, halo: true});
      // the whole day once more, small: the frame is the part in sight and can be pushed along
      const ys = line.filter((p) => p[1] !== null).map((p) => p[1]), low = Math.min(...ys), high = Math.max(...ys), t0 = h - strip - 2, flat = (p) => t0 + strip - 4 - (strip - 8) * (p - low) / (high - low || 1);
      c.globalAlpha = 0.55; c.fillStyle = Ink.panel; c.beginPath(); c.roundRect(x0, t0, x1 - x0, strip, 7); c.fill(); c.globalAlpha = 1;
      for (const q of herd) { const x = along(q.t); c.globalAlpha = 0.5; c.fillStyle = Ink[side(q)]; c.fillRect(x - 0.75, t0 + 3, 1.5, strip - 6); } c.globalAlpha = 1;
      let part = []; for (const [t, p] of [...line.filter((_, k) => k % 6 === 0), [0, null]]) { if (p !== null) part.push([along(t), flat(p)]); else { if (part.length > 1) stroke(c, part, Ink.ice, 1.2, 0.75); part = []; } }
      const l = along(look.a), r = Math.max(l + 10, along(look.b));
      if (zoom > 1.001) { c.globalAlpha = 0.6; c.fillStyle = Ink.slate; c.fillRect(x0, t0, Math.max(0, l - x0), strip); c.fillRect(r, t0, Math.max(0, x1 - r), strip); c.globalAlpha = 1; }
      c.strokeStyle = Ink.ice; c.lineWidth = 2; c.globalAlpha = zoom > 1.001 ? 1 : 0.35; c.beginPath(); c.roundRect(clamp(l, x0, x1 - 10), t0, Math.min(r, x1) - clamp(l, x0, x1 - 10), strip, 7); c.stroke(); c.globalAlpha = 1;
      };
      const c = s.c;
      if (!quiet) { drawn = ""; paint(c); }
      else {
        if (drawn !== state) { drawn = state; sheet.width = s.canvas.width; sheet.height = s.canvas.height; ink.setTransform(sharp, 0, 0, sharp, 0, 0); ink.lineCap = ink.lineJoin = "round"; paint(ink); }
        c.drawImage(sheet, 0, 0, w, h);
      }
      if (!s.still) for (const q of herd) if (d.to - q.t < 900 && q.t <= until && X(q.t) <= x1 + 1) { const wave = (s.t * 0.5 + q.t % 7 / 7) % 1; ring(c, X(q.t), Y(q.at), q.r * (1 + wave), Ink[side(q)], 1.5, 0.7 * (1 - wave)); }   // the newest quarter of an hour still rings
      if (heart && run >= 1 && heart[0] <= look.b + 60) bindu(c, X(heart[0]), newest, 4.5, s, beat);
      if (s.p.on && !drag && !over && s.p.x < x1 && s.p.y < B + 10) { const p = line.reduce((a, b) => b[1] !== null && (!a || Math.abs(X(b[0]) - s.p.x) < Math.abs(X(a[0]) - s.p.x)) ? b : a, null); if (p) disc(c, X(p[0]), Y(p[1]), 4, Ink.ice); }
      if (quiet) { look = want; if (!s.p.on) tell(herd.find((q) => id(q) === chosen) || null); }   // after a zoom fewer dots touch
    },
  };
};

// ------------------------------------------------------------------ currents: one lane for each chart, streaming the way that chart points
const currents = () => {
  let d = [], lanes = [];
  return {
    set(next) { d = next; const roll = dice(5); lanes = d.map((_, k) => lanes[k] || Array.from({length: 16}, () => ({x: roll(), u: roll(), v: 0.6 + roll() * 0.8}))); },
    get heart() { return null; },
    frame(s) {
      const c = s.c, w = s.w / d.length;
      d.forEach((t, k) => {
        const way = t.now === "Up" ? -1 : t.now === "Down" ? 1 : 0, colour = way < 0 ? Ink.long : way > 0 ? Ink.short : Ink.muted, x0 = k * w, pace = 0.5 / (1 + k * 0.55);   // the longer the chart, the slower its current
        if (!t.now) { c.setLineDash([3, 6]); stroke(c, [[x0 + 14, s.h / 2], [x0 + w - 14, s.h / 2]], Ink.muted, 1.5, 0.5); c.setLineDash([]); return; }
        for (const q of w < 110 ? lanes[k].slice(0, 7) : lanes[k]) {
          if (!s.still) q.u = (q.u + s.dt * pace * q.v) % 1;
          const show = Math.sin(Math.PI * q.u), long = (way ? 0.42 : 0.16) * (0.7 + q.v * 0.4);
          c.strokeStyle = colour; c.lineWidth = 2; c.globalAlpha = show * 0.85; c.beginPath();
          if (way) { const x = x0 + 10 + q.x * (w - 20), y = way < 0 ? mix(s.h * 1.05, -s.h * 0.05, q.u) : mix(-s.h * 0.05, s.h * 1.05, q.u), tail = y - way * s.h * long;
            c.moveTo(x, tail); c.lineTo(x, y); c.moveTo(x - 4, y - way * 5); c.lineTo(x, y); c.lineTo(x + 4, y - way * 5); }
          else { const x = mix(x0 + 8, x0 + w - 8, q.u), y = s.h * (0.12 + q.x * 0.76), wave = (a) => y + Math.sin(a * 0.12 + q.x * 9) * 3; c.moveTo(x - w * long, wave(x - w * long)); c.quadraticCurveTo(x - w * long / 2, wave(x - w * long / 2), x, wave(x)); }
          c.stroke();
        }
        c.globalAlpha = 1;
      });
    },
  };
};

// ------------------------------------------------------------------ galaxies: every check is a star. Those that say Long make one galaxy, those that say Short the other
// Only the checks that count hold the golden point on a thread, and it stands where the engine's score puts it. Stars that say neither drift between.
const galaxies = () => {
  const SIZE = {counts: 1, proven: 0.74, early: 0.46}, SPEED = 0.055;
  let d = null, key = "", w = 0, h = 0, stars = new Map(), born = null, at = 0, chosen = null, over = null, said, turn = 0, push = 0, held = null, lean = [0, 0], grown = [0, 0];
  const roll = dice(11), sky = Array.from({length: 90}, () => [roll(), roll(), 0.4 + roll() * 0.9, roll() * TAU]);
  // each galaxy is painted once, thousands of grains in two arms, and then only turned
  const painted = [0, 1].map(() => null);
  const paint = (n) => {
    const size = 640, half = size / 2, sheet = document.createElement("canvas"), c = sheet.getContext("2d"), name = n ? "short" : "long", grain = dice(21 + n), way = n ? -1 : 1;
    sheet.width = sheet.height = size; c.translate(half, half); c.globalCompositeOperation = "lighter";
    const arm = (far, k) => (k * Math.PI + Math.log(far * 9 + 1) * 2.7) * way, spot = (far, a) => [Math.cos(a) * far * half * 0.96, Math.sin(a) * far * half * 0.96];
    glow(c, name, 0, 0, half * 0.8, 0.5); glow(c, "ice", 0, 0, half * 0.2, 0.55);
    for (let k = 0; k < 150; k++) { const far = 0.05 + 0.85 * grain(), [x, y] = spot(far, arm(far, k % 2) + bell(grain) * 0.16); glow(c, name, x, y, half * (0.07 + 0.1 * grain()), 0.17 * (1.15 - far)); }
    for (let k = 0; k < 5200; k++) { const far = 0.03 + 0.95 * Math.pow(grain(), 0.7), loose = grain() < 0.22, a = loose ? grain() * TAU : arm(far, k % 2) + bell(grain) * (0.12 + 0.16 * far), [x, y] = spot(far, a), big = grain();
      c.globalAlpha = (loose ? 0.3 : 0.75) * (0.3 + 0.7 * grain()) * (1.1 - far * 0.7); c.fillStyle = big > 0.86 ? Ink.ice : Ink[name]; const wide = big > 0.985 ? 3.2 : big > 0.8 ? 1.9 : 1.2; c.fillRect(x, y, wide, wide); }
    return sheet;
  };
  const place = () => {
    const tall = w < 620, one = tall ? [[w * 0.33, h * 0.27], [w * 0.67, h * 0.73]] : [[w * 0.255, h * 0.5], [w * 0.745, h * 0.5]], R = tall ? Math.min(w * 0.36, h * 0.27) : Math.min(w * 0.235, h * 0.62);
    return {tall, one, R, mid: [w / 2, h / 2], flat: tall ? 0.5 : 0.56, tip: [-0.42, -0.42], u: clamp(Math.min(w, h * 1.6) * 0.021, 8.5, 14)};
  };
  const seat = (g, n, far, a, R) => { const [cx, cy] = g.one[n], spin = turn * (n ? -1 : 1), x = Math.cos(a * (n ? -1 : 1) + spin) * far * R, y = Math.sin(a * (n ? -1 : 1) + spin) * far * R * g.flat, k = g.tip[n]; return [cx + x * Math.cos(k) - y * Math.sin(k), cy + x * Math.sin(k) + y * Math.cos(k), Math.sin(a * (n ? -1 : 1) + spin)]; };
  const belt = (g, k, n, time) => { const a = k / Math.max(1, n) * TAU + time * 0.05, [ax, ay] = g.one[0], [bx, by] = g.one[1], long = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / long, uy = (by - ay) / long, major = g.tall ? w * 0.43 : h * 0.43, minor = g.tall ? 26 : w * 0.055; const p = Math.cos(a) * major, q = Math.sin(a) * minor; return [g.mid[0] - uy * p + ux * q, g.mid[1] + ux * p + uy * q, Math.sin(a) * 0.4]; };
  const tell = (id) => { if (id !== said) { said = id; d.tell(id); } };
  const near = (x, y) => { let best = null, far = 26; for (const [id, q] of stars) if (q.x !== undefined) { const a = Math.hypot(q.x - x, q.y - y) - q.r * 0.5; if (a < far) { far = a; best = id; } } return best; };
  return {
    set(next) {
      d = next; said = undefined;
      if (next.key !== key) { key = next.key; stars = new Map(); born = null; chosen = null; }
      const now = new Map();
      for (const [side, list] of [[0, d.long], [1, d.short], [2, d.idle]]) list.forEach((p, k) => { const old = stars.get(p.id); now.set(p.id, {...old, id: p.id, tier: p.tier, gone: p.gone, side, k, n: list.length, move: old && old.side !== side ? null : old ? old.move : undefined, from: old && old.side !== side ? [old.x, old.y] : old && old.from}); });
      stars = now; if (!stars.has(chosen)) chosen = null; tell(chosen);
    },
    size(a, b) { [w, h] = [a, b]; },
    get heart() { return w ? this.point() : null; },
    get spots() { return [...stars.values()].map((q) => ({id: q.id, side: ["long", "short", "idle"][q.side], tier: q.tier, x: q.x, y: q.y, r: q.r})); },
    point() { const g = place(), [a, b] = g.one, k = 0.5 - at * 0.5 * 0.62; return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; },
    press(x) { held = x; }, release() { held = null; },
    move(x) { if (held !== null) { push = (x - held) * 0.004; turn += push; held = x; } },
    leave() { over = null; tell(chosen); },
    tap(x, y) { const id = near(x, y); chosen = id === chosen ? null : id; tell(chosen); },
    frame(s) {
      if (!d || !w) return;
      const c = s.c, g = place(), all = stars.size || 1, count = [d.long.length, d.short.length]; born ??= s.t;
      const age = s.still ? 99 : s.t - born, open = land((age - 0.35) / 1.5);
      if (!s.still && held === null) { turn += s.dt * SPEED + push; push *= 0.94; }
      at = toward(at, age > 1.6 && d.score !== null ? d.score : 0, 2.2, s);
      over = s.p.on && held === null ? near(s.p.x, s.p.y) : null; if (s.p.on) tell(over || chosen);
      lean = [toward(lean[0], s.p.on && !g.tall ? (s.p.x / w - 0.5) * 14 : 0, 3, s), toward(lean[1], s.p.on && !g.tall ? (s.p.y / h - 0.5) * 10 : 0, 3, s)];
      const [bx, by] = this.point();
      // far stars, for depth only
      c.fillStyle = Ink.muted; for (const [x, y, size, p] of sky) { c.globalAlpha = 0.22 + (s.still ? 0 : 0.14 * Math.sin(s.t * 0.9 + p)); c.fillRect(x * w - lean[0] * size * 0.6, y * h - lean[1] * size * 0.6, size, size); }
      c.globalAlpha = 1;
      // the two galaxies: the more stars, the larger and the denser
      for (const n of [0, 1]) {
        grown[n] = toward(grown[n], count[n] / all, 3, s);
        const name = n ? "short" : "long", R = g.R * (0.62 + 0.32 * Math.sqrt(grown[n])) * open, [cx, cy] = g.one[n], lit = 0.55 + 0.45 * clamp(grown[n] * 2.2), wide = R * 1.22;
        painted[n] ||= paint(n);
        c.save(); c.translate(cx, cy); c.rotate(g.tip[n]); c.scale(1, g.flat); glow(c, name, 0, 0, R * 1.15, 0.2 + 0.3 * grown[n]); c.rotate(turn * (n ? -1 : 1)); c.globalAlpha = clamp(lit * open); c.drawImage(painted[n], -wide, -wide, wide * 2, wide * 2); c.restore();
        c.globalAlpha = 1;
      }
      // where the golden point may stand
      const [a, b] = g.one, ux = b[0] - a[0], uy = b[1] - a[1], spot = (k) => [a[0] + ux * k, a[1] + uy * k];
      c.setLineDash([2, 7]); stroke(c, [spot(0.19), spot(0.81)], Ink.ice, 1.5, 0.4 * open); c.setLineDash([]);
      const long = Math.hypot(ux, uy), tick = [-uy / long * 7, ux / long * 7], m = spot(0.5); stroke(c, [[m[0] - tick[0], m[1] - tick[1]], [m[0] + tick[0], m[1] + tick[1]]], Ink.ice, 1.5, 0.6 * open);
      // the stars, those behind first
      const list = [...stars.values()];
      list.forEach((q, i) => {
        const R = g.R * (0.62 + 0.32 * Math.sqrt(grown[q.side] || 0)), far = 0.3 + 0.68 * Math.sqrt((q.k + 0.5) / q.n), [x, y, deep] = q.side === 2 ? belt(g, q.k, q.n, turn / SPEED) : seat(g, q.side, far, q.k * 2.39996 + 0.6, R);
        if (q.move === null) q.move = s.t;
        const go = s.still ? 1 : q.move !== undefined ? glide((s.t - q.move) / 1.8) : land((age - 0.35 - i * 0.035) / 1.1), from = q.move !== undefined && q.from ? q.from : g.mid, bend = Math.sin(Math.PI * go) * (q.move !== undefined ? -h * 0.2 : 0);
        q.x = mix(from[0], x, go); q.y = mix(from[1], y, go) + bend; q.deep = deep; q.r = g.u * SIZE[q.tier] * (1 + deep * 0.14) * (q.side === 2 ? 0.8 : 1); q.go = go;
      });
      // threads: what counts pulls
      list.filter((q) => q.tier === "counts" && q.side < 2 && !q.gone).forEach((q, i) => {
        const k = clamp((age - 1.5 - i * 0.08) / 0.7); if (!k) return;
        const mx = (q.x + bx) / 2 + (by - q.y) * 0.16, my = (q.y + by) / 2 - (q.x - bx) * 0.10, ink = q.side ? Ink.short : Ink.long;
        c.globalAlpha = 0.6 * k; c.strokeStyle = ink; c.lineWidth = q.id === (over || chosen) ? 3 : 1.6; c.beginPath(); c.moveTo(q.x, q.y); c.quadraticCurveTo(mx, my, mix(q.x, bx, k), mix(q.y, by, k)); c.stroke();
        if (!s.still) for (const o of [0, 0.5]) { const u = (s.t * 0.22 + i * 0.29 + o) % 1, v = 1 - u; disc(c, v * v * bx + 2 * v * u * mx + u * u * q.x, v * v * by + 2 * v * u * my + u * u * q.y, 2.1, Ink.ice, Math.sin(Math.PI * u) * k); }
      });
      for (const q of list.sort((o, p) => o.deep - p.deep)) {
        const name = ["long", "short", "muted"][q.side], show = clamp(q.go * 3), picked = q.id === (over || chosen);
        if (q.gone) { c.setLineDash([2, 3]); ring(c, q.x, q.y, q.r, Ink.muted, 1.5, show * 0.7); c.setLineDash([]); }
        else if (q.side === 2) { disc(c, q.x, q.y, q.r, Ink.slate, show); ring(c, q.x, q.y, q.r, Ink.muted, q.tier === "early" ? 1.2 : 2, show); }
        else {
          if (q.tier !== "early") glow(c, name, q.x, q.y, q.r * 2.9, 0.6 * show);
          disc(c, q.x, q.y, q.r, Ink[name], show); disc(c, q.x - q.r * 0.3, q.y - q.r * 0.32, q.r * 0.26, Ink.ice, 0.75 * show);
          if (q.tier === "counts") ring(c, q.x, q.y, q.r + 2.5, Ink.ice, 1.8, show);
        }
        if (picked) ring(c, q.x, q.y, q.r + 7, Ink.ice, 2);
      }
      const bang = age < 1.6 ? Math.sin(Math.PI * clamp(age / 1.6)) : 0;
      if (bang) for (const k of [0, 0.25]) { const u = clamp((age - 0.25 - k) / 1.2); if (u > 0 && u < 1) ring(c, g.mid[0], g.mid[1], land(u) * long * 0.62, Ink.gold, 2.5 * (1 - u), 1 - u); }
      bindu(c, bx, by, g.tall ? 8 : 10, s, bang);
      if (d.lean && age > 1.8) words(c, d.lean, clamp(bx, 60, w - 60), by + (g.tall ? 30 : 36), {align: "center", size: g.tall ? 14 : 16, bold: 700, colour: Ink.ice, halo: true, alpha: clamp(age - 1.8)});
    },
  };
};

// ------------------------------------------------------------------ colony: the wild card's living ideas. One dot stands for `each` of them; the bright ones speak now
// Large cells are the ideas it names. One round tells the last week: as many dots are born in the middle and fade at the rim as really were.
const colony = () => {
  const ROUND = 28;   // seconds for the week
  let d = null, w = 0, h = 0, chosen = null, big = [];
  const roll = dice(31), shake = Array.from({length: 420}, () => roll() * TAU);
  return {
    set(next) { d = next; big = next.named.map((q, k) => ({...q, k})); if (!big.some((q) => q.id === chosen)) chosen = null; d.tell(chosen); },
    size(a, b) { [w, h] = [a, b]; },
    get heart() { return w ? [w / 2, h / 2] : null; },
    get spots() { return big.map((q) => ({id: q.id, x: q.x, y: q.y, r: q.r})); },
    get many() { return Math.round(d.alive / d.each); },
    tap(x, y) { const q = big.find((o) => Math.hypot(o.x - x, o.y - y) < o.r + 10); chosen = q && q.id !== chosen ? q.id : null; d.tell(chosen); },
    frame(s) {
      if (!d || !w) return;
      const c = s.c, cx = w / 2, cy = h / 2, n = this.many, X = w * 0.45, Y = h * 0.44, open = s.still ? 1 : land(s.t / 1.6), bright = Math.round(d.speaking / d.each), turn = s.still ? 0 : s.t * 0.015;
      const seat = (k, of) => { const far = Math.sqrt((k + 0.5) / of) * open, a = k * 2.39996 + turn, sway = s.still ? 0 : Math.sin(s.t * 0.8 + shake[k % 420]) * 2.2; return [cx + Math.cos(a) * far * X + sway, cy + Math.sin(a) * far * Y + sway * 0.6]; };
      glow(c, "muted", cx, cy, Math.min(X, Y) * 1.3, 0.16);
      for (let k = 0; k < n; k++) { const [x, y] = seat(k, n), lit = bright && Math.floor(k * bright / n) !== Math.floor((k + 1) * bright / n); if (lit) glow(c, "ice", x, y, 9, 0.5); disc(c, x, y, lit ? 3.1 : 2, lit ? Ink.ice : Ink.muted, lit ? 1 : 0.5); }
      if (!s.still) {
        const born = Math.round(d.born / d.each), died = Math.round(d.died / d.each), at = s.t % ROUND / ROUND;
        for (let k = 0; k < born; k++) { const u = (at - k / born + 1) % 1 * ROUND / 3; if (u < 1) { const a = k * 2.39996 + turn, far = land(u) * 0.55; disc(c, cx + Math.cos(a) * far * X, cy + Math.sin(a) * far * Y, 3.4 * (1 - u * 0.4), Ink.ice, 1 - u); if (u < 0.4) ring(c, cx, cy, 6 + u * 60, Ink.ice, 1.2, 0.5 - u); } }
        for (let k = 0; k < died; k++) { const u = (at - (k + 0.5) / died + 1) % 1 * ROUND / 3; if (u < 1) { const a = k * 1.713 + 1, far = 0.98 + u * 0.08; ring(c, cx + Math.cos(a) * far * X, cy + Math.sin(a) * far * Y, 2 + u * 5, Ink.muted, 1.2, (1 - u) * 0.8); } }
      }
      // loud: price goes farther than expected, rings run outward. Quiet: less far, a small core stays inside its ring
      big.forEach((q, k) => {
        const a = k / big.length * TAU - 0.5, x = cx + Math.cos(a) * X * 0.56 * open, y = cy + Math.sin(a) * Y * 0.6 * open + (s.still ? 0 : Math.sin(s.t * 0.9 + k * 2) * 4), r = w < 620 ? 14 : 18; [q.x, q.y, q.r] = [x, y, r];
        if (q.side > 0) {
          glow(c, "ice", x, y, r * 2.4, 0.4 * open); disc(c, x, y, r * 0.5, Ink.ice, open);
          for (const o of [0, 0.5]) { const u = s.still ? 0.35 + o : (s.t * 0.16 + o + k * 0.13) % 1; ring(c, x, y, r * (0.55 + 1.15 * u), Ink.ice, 2, (1 - u) * open); }
        } else { disc(c, x, y, r, Ink.slate, open); ring(c, x, y, r, Ink.muted, 2, open); disc(c, x, y, r * 0.24, Ink.muted, open); }
        if (q.id === chosen) ring(c, x, y, r + 6, Ink.ice, 2.2);
        words(c, COIN[q.coin] || q.coin, x, y + r + 14, {align: "center", size: 13, bold: 650, colour: Ink.ice, halo: true, alpha: open});
      });
    },
  };
};

// ------------------------------------------------------------------ the mind: every angle it watches is one point of light, in families around the decision
// Colours are the side of each family. The figure of each step shows what that step is about. A new round of thinking sends one wave through it.
const mind = () => {
  let d = null, points = [], hubs = [], yaw = 0.4, pitch = -0.25, held = null, spin = 0, step = -1, since = 0, w = 0, h = 0, wave = null, now = 0, lean = 0, focus = [], cloud = null;
  const build = () => {
    const roll = dice(7), n = d.families.length;
    hubs = d.families.map((f, k) => { const y = 1 - 2 * (k + 0.5) / n, a = k * 2.39996, r = Math.sqrt(1 - y * y); return {f, v: [Math.cos(a) * r, y, Math.sin(a) * r]}; });
    points = hubs.flatMap((hub, k) => Array.from({length: hub.f.all}, (_, i) => { const say = hub.f.says[i], spread = 0.13 + Math.sqrt(hub.f.all) * 0.034, a = i * 2.39996, m = Math.sqrt((i + 0.5) / hub.f.all) * spread;
      const [x, y, z] = hub.v, flat = Math.hypot(x, z) || 1, e = [z / flat, 0, -x / flat], g = [y * e[2], z * e[0] - x * e[2], -y * e[0]], out = 0.94 + roll() * 0.16;
      return {k, live: i < hub.f.live, on: Boolean(say && say[3].length), v: [0, 1, 2].map((q) => (hub.v[q] + e[q] * Math.cos(a) * m + g[q] * Math.sin(a) * m) * out), p: roll()}; }));
    cloud = Array.from({length: 60}, () => { const a = roll() * TAU, q = roll(); return {a, q, bend: roll() * 1.4 - 0.7}; });
  };
  const seat = ([x, y, z], R, cx, cy) => { const a = x * Math.cos(yaw) + z * Math.sin(yaw), b = -x * Math.sin(yaw) + z * Math.cos(yaw), v = y * Math.cos(pitch) - b * Math.sin(pitch), u = y * Math.sin(pitch) + b * Math.cos(pitch), k = 1 / (1 - u * 0.24); return [cx + a * R * k, cy + v * R * k, u]; };
  const about = [null, ["Trend", "Money flow", "Price struggle", "Order flow and elephants"], null, null, ["Unusual moves", "Small against large traders"], ["Options", "Key levels", "Size of swings"], ["The trade itself", "Calendar"], ["The trade itself"], null, null];
  return {
    set(next) { const old = d; d = next; if (!old || old.key !== d.key || old.families.length !== d.families.length) { build(); wave = null; } else d.families.forEach((f, k) => { hubs[k].f = f; }), build(); if (old && old.at !== d.at) wave = now; if (step !== d.step) { step = d.step; since = now; } },
    size(a, b) { [w, h] = [a, b]; },
    get heart() { return [w / 2, h / 2]; },
    replay() { wave = now; since = now; },
    press(x, y) { held = [x, y]; },
    release() { held = null; },
    move(x, y, e) { if (!held) return; yaw += (x - held[0]) * 0.008; if (e.pointerType === "mouse") pitch = clamp(pitch + (y - held[1]) * 0.006, -1, 1); spin = (x - held[0]) * 0.008; held = [x, y]; },
    tap(x, y) { const best = hubs.filter((q) => q.at && q.at[2] > -0.45).sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) - Math.hypot(b.at[0] - x, b.at[1] - y))[0]; if (best && Math.hypot(best.at[0] - x, best.at[1] - y) < 60) d.pick(best.f.name); },
    frame(s) {
      if (!d) return;
      now = s.t; wave ??= s.t; since ||= s.t;
      const c = s.c, small = d.small, cx = w / 2, cy = h / 2, R = Math.min(w * (small ? 0.38 : w < 620 ? 0.37 : 0.38), h * 0.42), core = R * 0.085 + 4;
      if (!s.still && !held) { yaw += s.dt * 0.07 + spin; spin *= 0.94; }
      const age = s.still ? 99 : s.t - wave, inStep = s.still ? 99 : s.t - since, chosen = step >= 0 ? about[step] : null;
      hubs.forEach((q, k) => { q.at = seat(q.v, R, cx, cy); const want = d.chosen ? d.chosen === q.f.name : chosen ? chosen.includes(q.f.name) : step === 2 ? Boolean(q.f.side) : step === 3 ? q.f.says.some((x) => x[3].length) : true; focus[k] = toward(focus[k] ?? 1, want ? 1 : 0.22, 5, s); });
      // roads from each family to the decision, and once per round of thinking its word travelling in
      hubs.forEach((q, k) => { const [x, y, z] = q.at, front = 0.35 + 0.65 * (z + 1) / 2, mx = mix(cx, x, 0.5) + (y - cy) * 0.18, my = mix(cy, y, 0.5) - (x - cx) * 0.18;
        c.strokeStyle = tint(q.f.side); c.lineWidth = q.f.side ? 1.6 : 1; c.globalAlpha = front * focus[k] * (q.f.side ? 0.5 : 0.22); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, cx, cy); c.stroke();
        const runs = [clamp((age - 0.5 - k * 0.09) / 1.3), step === 2 ? clamp(((inStep - k * 0.12) % 3.4) / 1.3) : 0];
        for (const u of runs) if (u > 0 && u < 1 && (q.f.side || u === runs[0])) { const e = glide(u), a = (1 - e) ** 2, b = 2 * e * (1 - e), g = e * e, X = a * x + b * mx + g * cx, Y = a * y + b * my + g * cy; glow(c, TINT[q.f.side] || "muted", X, Y, 13, focus[k]); disc(c, X, Y, 2.6, Ink.ice, focus[k]); } });
      c.globalAlpha = 1;
      hubs.forEach((q, k) => { if (q.f.side) glow(c, TINT[q.f.side], q.at[0], q.at[1], R * (0.2 + 0.035 * Math.sqrt(q.f.all)), 0.3 * focus[k] * (0.5 + 0.5 * q.at[2])); });
      for (const p of points) {
        const [x, y, z] = seat(p.v, R, cx, cy), hub = hubs[p.k].at; stroke(c, [[hub[0], hub[1]], [x, y]], tint(hubs[p.k].f.side), 0.8, (0.16 + 0.16 * z) * focus[p.k]);
        const front = 0.25 + 0.75 * (z + 1) / 2, side = hubs[p.k].f.side, lit = clamp(1.4 - Math.abs(age * 0.9 - (p.v[1] + 1)) * 2.2), sweep = step === 0 && !s.still ? clamp(1 - Math.abs(((inStep * 0.7) % 3) - (p.v[1] + 1)) * 3) : 0, size = (small ? 2.1 : 3.4) * (0.7 + front * 0.6);
        if (!p.live) { ring(c, x, y, size * 0.9, Ink.muted, 0.9, front * 0.45 * focus[p.k]); continue; }
        disc(c, x, y, size * (1 + lit * 0.8 + sweep), tint(side), front * focus[p.k] * (side ? 1 : 0.75));
        if (lit > 0.05 || sweep > 0.05) disc(c, x, y, size, Ink.ice, Math.max(lit, sweep) * focus[p.k]);
        if (p.on && (step === 3 || step < 0)) ring(c, x, y, size + 3.5 + (step === 3 && !s.still ? Math.sin(s.t * 3 + p.p * 6) * 1.6 : 0), Ink.ice, 1.3, front * (step === 3 ? 1 : 0.4));
      }
      this.figure(s, c, cx, cy, R, core, inStep);
      const beat = age > 1.6 && age < 3 ? 1 - Math.abs(age - 2.2) / 0.8 : 0;
      lean = toward(lean, step === 2 || small ? (d.side === "short" ? 1 : d.side === "long" ? -1 : 0) : 0, 3, s);
      bindu(c, cx, cy, core, s, beat);
      if (Math.abs(lean) > 0.02) ring(c, cx, cy, core * 2.1, lean > 0 ? Ink.short : Ink.long, core * 0.42, Math.abs(lean));   // the side it leans to
      if (small) return;
      const names = hubs.map((q, k) => ({q, k})).filter(({q, k}) => q.at[2] > (w < 620 ? 0.25 : -0.1) && focus[k] > 0.5 || d.chosen === q.f.name).sort((a, b) => b.q.at[2] - a.q.at[2]), taken = [];
      for (const {q} of names) { const [x, y, z] = q.at, left = x < cx, size = w < 620 ? 12 : 13; c.font = `600 ${size}px "Mona Sans", system-ui, sans-serif`; const long = c.measureText(q.f.name).width, gap = R * 0.15 + 6, X = clamp(left ? x - gap : x + gap, left ? long + 6 : 6, left ? w - 6 : w - long - 6), box = [left ? X - long : X, y - 9, long, 18];
        if (taken.some((o) => box[0] < o[0] + o[2] + 6 && o[0] < box[0] + box[2] + 6 && Math.abs(o[1] - box[1]) < 19)) continue; taken.push(box);
        words(c, q.f.name, X, y, {align: left ? "right" : "left", size, bold: 600, colour: d.chosen === q.f.name ? Ink.gold : Ink.ice, alpha: clamp(0.35 + z), halo: true}); }
    },
    // what the step on show is about, drawn around the decision
    figure(s, c, cx, cy, R, core, age) {
      const f = d.figure || {}, k = land(age / 1.2), turn = s.still ? 0 : s.t;
      if (step === 1) for (let i = 0; i < 26; i++) { const u = s.still ? (i % 13) / 13 : (turn * 0.35 + i * 0.137) % 1, side = i % 2 ? 1 : -1, x = cx + side * mix(R * 0.95, core * 1.7, u), y = cy + Math.sin(i * 2.4) * R * 0.16 * (1 - u); disc(c, x, y, 2.6, side < 0 ? Ink.long : Ink.short, Math.sin(Math.PI * u) * k); }
      if (step === 4) { if (f.strong) for (let i = 0; i < 3; i++) { const u = s.still ? (i + 1) / 4 : (turn * 0.4 + i / 3) % 1; ring(c, cx, cy, core + u * R * 0.8, Ink.gold, 2.5, (1 - u) * k); } else { c.setLineDash([4, 8]); ring(c, cx, cy, core * 3.2, Ink.muted, 1.5, 0.8 * k); c.setLineDash([]); } }
      if (step === 5 && f.win !== undefined) cloud.forEach((q, i) => { const go = land((age - i * 0.03) / 1.4); if (go <= 0) return; const good = i < Math.round(f.win * cloud.length), a = q.a, far = R * (0.45 + q.q * 0.5) * go, x = cx + Math.cos(a) * far, y = cy + Math.sin(a) * far; c.strokeStyle = good ? Ink.ice : Ink.muted; c.lineWidth = good ? 1.4 : 1; c.globalAlpha = good ? 0.75 : 0.3; c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx + Math.cos(a + q.bend) * far * 0.5, cy + Math.sin(a + q.bend) * far * 0.5, x, y); c.stroke(); good ? disc(c, x, y, 2.6, Ink.ice) : ring(c, x, y, 2.4, Ink.muted, 1); });
      if (step === 6) { const open = f.open ? 0.75 * k : 0.05, r = core * 3; for (const side of [0, Math.PI]) ring(c, cx, cy, r, Ink.ice, 5, 0.95, side + open - Math.PI / 2, side + Math.PI - open - Math.PI / 2); if (!f.open && !s.still) ring(c, cx, cy, r + 9, Ink.muted, 2, 0.8, -Math.PI / 2, -Math.PI / 2 + (turn * 0.35 % 1) * TAU); }
      if (step === 7) for (let i = 0; i < 3; i++) ring(c, cx, cy, mix(R * 0.95, core * (2 + i * 0.9), land((age - i * 0.25) / 1.3)), Ink.ice, 2.4 - i * 0.5, clamp(age * 2) * (0.95 - i * 0.22));
      if (step === 8) { const n = Math.max(1, f.watch || 0); for (let i = 0; i < n; i++) { const a = i / n * TAU + turn * 0.35, x = cx + Math.cos(a) * core * 4.4 * k, y = cy + Math.sin(a) * core * 4.4 * k; stroke(c, [[cx, cy], [x, y]], Ink.muted, 1, 0.5); disc(c, x, y, 8, Ink.slate); ring(c, x, y, 8, Ink.ice, 2.5); disc(c, x, y, 2.5, Ink.ice); } ring(c, cx, cy, core * 4.4 * k, Ink.muted, 1, 0.35); }
      if (step === 9) { ring(c, cx, cy, core * 3.4, Ink.muted, 5, 0.3); if (f.enough) ring(c, cx, cy, core * 3.4, Ink.ice, 5, 1, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(f.finished / f.enough) * k); }
    },
  };
};

// ------------------------------------------------------------------ trades
// What a trade earns or loses at each final price. The marker rolls over the engine's own line; teal is profit, orange is loss.
const terrain = () => {
  let d = null, w = 0, h = 0, grow = 0, key = "", at = null;
  return {
    set(next) { d = next; if (next.key !== key) { key = next.key; grow = 0; at = null; } },
    size(a, b) { [w, h] = [a, b]; },
    get heart() { return [w / 2, h / 2]; },
    frame(s) {
      const c = s.c, line = d.curve, xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), hi = Math.max(...ys, 0), lo = Math.min(...ys, 0), L = 14, T = 34, B = h - 34;
      grow = s.still ? 1 : Math.min(1, grow + s.dt / 1.1);
      const x = (p) => L + (w - 2 * L) * (p - a) / (b - a), y = (v) => { const zero = T + (B - T) * hi / (hi - lo || 1); return zero + (T + (B - T) * (hi - v) / (hi - lo || 1) - zero) * land(grow); }, zero = y(0), value = (p) => { let k = 1; while (k < line.length - 1 && line[k][0] < p) k++; const [p0, v0] = line[k - 1], [p1, v1] = line[k]; return mix(v0, v1, clamp((p - p0) / (p1 - p0 || 1))); };
      for (const [up, colour] of [[true, Ink.long], [false, Ink.short]]) {
        c.save(); c.beginPath(); up ? c.rect(0, 0, w, zero) : c.rect(0, zero, w, h - zero); c.clip();
        c.beginPath(); c.moveTo(x(a), zero); for (const [p, v] of line) c.lineTo(x(p), y(v)); c.lineTo(x(b), zero); c.closePath();
        const f = c.createLinearGradient(0, zero, 0, up ? T : B); f.addColorStop(0, colour + "22"); f.addColorStop(1, colour + "bb"); c.fillStyle = f; c.fill();
        c.strokeStyle = colour; c.lineWidth = 3; c.beginPath(); line.forEach(([p, v], k) => k ? c.lineTo(x(p), y(v)) : c.moveTo(x(p), y(v))); c.stroke(); c.restore();
      }
      stroke(c, [[L, zero], [w - L, zero]], Ink.muted, 1, 0.6);
      const swing = (d.high - d.low) / 2 || (b - a) / 5, want = s.p.on ? clamp(a + (b - a) * (s.p.x - L) / (w - 2 * L), a, b) : s.still ? d.spot : clamp(d.spot + Math.sin(s.t * 0.55) * swing, a, b);
      at = at === null ? d.spot : toward(at, want, 6, s);
      const X = x(at), Y = y(value(at)), good = value(at) >= 0;
      stroke(c, [[x(d.spot), T - 14], [x(d.spot), B]], Ink.muted, 1, 0.5); words(c, d.now, clamp(x(d.spot), 52, w - 52), 12, {align: "center", size: 13, colour: Ink.ice, bold: 600});
      let last = -1e9; for (const e of d.even) { const q = x(e.at); if (q > 0 && q < w) { disc(c, q, zero, 4, Ink.slate); ring(c, q, zero, 4, Ink.ice, 2); const n = clamp(q, 34, w - 34); if (n - last > 66) { words(c, e.words, n, h - 11, {align: "center", size: 13}); last = n; } } }
      bindu(c, X, Y - 7, 6, s);
      words(c, good ? "earns here" : "loses here", clamp(X, 40, w - 40), good ? Math.max(28, Y - 27) : Math.min(B + 6, Y + 16), {align: "center", size: 13, bold: 600, colour: Ink.ice, halo: true});
    },
  };
};

// The legs of a mix as wings on a price line. Each opens at its strike, upward when bought and downward when sold. The bright shape is
// their sum at the end, without the money paid or received at the start, so the picture carries no amounts.
const wings = () => {
  let d = null, w = 0, h = 0, open = 0, key = "";
  return {
    set(next) { d = next; if (next.key !== key) { key = next.key; open = 0; } },
    size(a, b) { [w, h] = [a, b]; },
    get heart() { return null; },
    frame(s) {
      const c = s.c, marks = [...d.legs.map((l) => l.at), ...(d.spot === null ? [] : [d.spot])], lo = Math.min(...marks), hi = Math.max(...marks), room = Math.max(hi - lo, hi * 0.02) * 0.6, a = lo - room, b = hi + room, L = 10, T = 40, B = h - 34;
      open = s.still ? 1 : Math.min(1, open + s.dt / 1.6);
      const worth = (l, p) => l.sign * l.many * Math.max(0, (p - l.at) * l.way), sum = (p) => d.legs.reduce((t, l) => t + worth(l, p), 0), stops = [a, ...d.legs.map((l) => l.at), b].sort((p, q) => p - q);
      const tops = [a, b].flatMap((p) => d.legs.map((l) => worth(l, p))).concat(stops.map(sum), 0), most = Math.max(...tops), least = Math.min(...tops), beat = s.still ? 1 : 1 + 0.02 * Math.sin(s.t * 0.9);
      const x = (p) => L + (w - 2 * L) * (p - a) / (b - a), zero = T + (B - T) * most / (most - least || 1), y = (v) => zero - (B - T) * v / (most - least || 1) * land(open) * beat;
      for (const l of d.legs) {
        const far = l.way > 0 ? b : a, end = worth(l, far);
        for (let n = 1; n <= 9; n++) {
          const u = n / 9; c.globalAlpha = 0.06 + 0.3 * u * u; c.strokeStyle = l.sign > 0 ? Ink.ice : Ink.muted; c.lineWidth = n === 9 ? 1.8 : 1; c.setLineDash(l.sign > 0 ? [] : [5, 6]);
          c.beginPath(); c.moveTo(x(l.at), zero); c.quadraticCurveTo(mix(x(l.at), x(far), 0.5), mix(zero, y(end * u), n === 9 ? 0.5 : 0.36), x(far), y(end * u)); c.stroke();
        }
        c.setLineDash([]); c.globalAlpha = 1;
      }
      const f = c.createLinearGradient(0, T, 0, zero); f.addColorStop(0, Ink.ice + "66"); f.addColorStop(1, Ink.ice + "08");
      c.fillStyle = f; c.beginPath(); c.moveTo(x(a), zero); for (const p of stops) c.lineTo(x(p), y(sum(p))); c.lineTo(x(b), zero); c.closePath(); c.fill();
      stroke(c, stops.map((p) => [x(p), y(sum(p))]), Ink.ice, 3, 0.95);
      stroke(c, [[L, zero], [w - L, zero]], Ink.muted, 1, 0.7);
      let last = -1e9;
      for (const l of [...d.legs].sort((p, q) => p.at - q.at)) { const q = x(l.at), n = clamp(q, 30, w - 30); disc(c, q, zero, 5, l.sign > 0 ? Ink.ice : Ink.slate); ring(c, q, zero, 5, l.sign > 0 ? Ink.ice : Ink.muted, 2); if (n - last > 62) { words(c, l.words, n, h - 11, {align: "center", size: 13, colour: Ink.ice}); last = n; } }
      if (d.spot !== null) { stroke(c, [[x(d.spot), 24], [x(d.spot), zero]], Ink.muted, 1, 0.5); words(c, d.now, clamp(x(d.spot), 52, w - 52), 12, {align: "center", size: 13, colour: Ink.ice, bold: 600}); bindu(c, x(d.spot), zero, 6, s); }
    },
  };
};

// A hundred marbles, one for each of a hundred such trades, falling into what became of them. Those between two views of the engine are hollow.
const marbles = () => {
  let d = null, w = 0, h = 0, born = null, key = "", seats = [];
  const plan = () => { if (!d || !w) return; const bins = d.bins, gap = 12, wide = (w - gap * (bins.length - 1)) / bins.length, r = clamp(Math.min(wide / 22, (h - 40) / 24), 2.4, 6.5), across = Math.max(1, Math.floor((wide - 8) / (r * 2.15))); let n = 0;
    seats = []; bins.forEach((b, k) => { for (let i = 0; i < b.n; i++) seats.push({k, x: k * (wide + gap) + 4 + r * 1.075 + (i % across) * r * 2.15, y: h - 27 - r - Math.floor(i / across) * r * 2.15, r}); });
    const roll = dice(3); seats.map((q) => [roll(), q]).sort((a, b) => a[0] - b[0]).forEach(([, q]) => { q.order = n++; q.kick = roll() - 0.5; }); seats.wide = wide; seats.gap = gap; };
  return {
    set(next) { d = next; if (next.key !== key) { key = next.key; born = null; } plan(); },
    size(a, b) { [w, h] = [a, b]; plan(); },
    tap() { born = null; },
    get heart() { return null; },
    frame(s) {
      const c = s.c; born ??= s.t; const age = s.still ? 99 : s.t - born;
      d.bins.forEach((b, k) => { const x = k * (seats.wide + seats.gap); c.globalAlpha = 0.5; c.strokeStyle = Ink.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, h * 0.3); c.lineTo(x, h - 24); c.lineTo(x + seats.wide, h - 24); c.lineTo(x + seats.wide, h * 0.3); c.stroke(); c.globalAlpha = 1; words(c, b.name, x + seats.wide / 2, h - 10, {align: "center", size: 13, colour: Ink.ice}); });
      for (const q of seats) { const u = clamp((age - q.order * 0.022) / 0.85); if (!u) continue; const y = mix(-8, q.y, s.still ? 1 : bounce(u)), x = mix(w / 2 + q.kick * 24, q.x, glide(u * 1.5)), kind = d.bins[q.k].kind;
        if (kind === "maybe") ring(c, x, y, q.r - 1, Ink.ice, 1.5, 0.8); else disc(c, x, y, q.r, kind === "good" ? Ink.long : kind === "bad" ? Ink.short : Ink.muted); }
    },
  };
};

// Every priced trade as a comet: its head is the worst of the engine's views, its tail runs to the best. Its ring shows the rules it passes.
const planets = () => {
  let d = null, w = 0, h = 0, homes = [], scale = null;
  const plan = () => { if (!d || !w) return; const L = 24, R = w - 30, T = 34, B = h - 44, low = Math.min(-0.02, ...d.list.map((i) => i.average[0])), top = Math.max(0.04, ...d.list.map((i) => i.average[1])), root = (v) => Math.sign(v) * Math.sqrt(Math.abs(v)), x = (p) => mix(L, R, p), y = (v) => mix(B, T, (root(v) - root(low)) / (root(top) - root(low)));
    scale = {L, R, T, B, x, y}; const old = homes; homes = d.list.map((i, k) => ({i, x: x(i.chance[0]), y: y(i.average[0]), tx: x(i.chance[1]), ty: y(i.average[1]), X: old[k]?.X ?? w / 2, Y: old[k]?.Y ?? h / 2, r: 11}));
    for (let turn = 0; turn < 60; turn++) for (const a of homes) for (const b of homes) if (a !== b) { const dx = a.x - b.x, dy = a.y - b.y, far = Math.hypot(dx, dy) || 0.1, push = 31 - far; if (push > 0) { a.x += dx / far * push / 4; a.y += dy / far * push / 4 + (dy ? 0 : 0.1); } } };
  return {
    set(next) { d = next; plan(); },
    size(a, b) { [w, h] = [a, b]; plan(); },
    get heart() { const q = homes.find((o) => o.i.key === d.chosen); return q ? [q.X, q.Y] : null; },
    tap(x, y) { const near = [...homes].sort((a, b) => Math.hypot(a.X - x, a.Y - y) - Math.hypot(b.X - x, b.Y - y))[0]; if (near && Math.hypot(near.X - x, near.Y - y) < 40) d.pick(near.i.key); },
    frame(s) {
      const c = s.c, {L, R, T, B, y} = scale;
      stroke(c, [[L, y(0)], [R, y(0)]], Ink.ice, 1.2, 0.5); words(c, "earns on average", L, y(0) - 12, {size: 13}); words(c, "loses on average", L, y(0) + 13, {size: 13});
      words(c, "Rarely wins", L, h - 14, {size: 13}); words(c, "Often wins", R, h - 14, {size: 13, align: "right"}); stroke(c, [[L + 84, h - 14], [R - 82, h - 14]], Ink.muted, 1, 0.4);
      for (const q of homes) { const on = q.i.key === d.chosen, over = s.p.on && Math.hypot(q.X - s.p.x, q.Y - s.p.y) < 18; q.X = toward(q.X, q.x, 3, s); q.Y = toward(q.Y, q.y, 3, s); const drift = s.still ? 0 : Math.sin(s.t * 0.8 + q.x) * 2.5, X = q.X, Y = q.Y + drift, r = q.r + (on ? 5 : 0);
        const f = c.createLinearGradient(X, Y, q.tx, q.ty); f.addColorStop(0, Ink.muted + (on || over ? "cc" : "55")); f.addColorStop(1, Ink.muted + "00"); c.strokeStyle = f; c.lineWidth = on ? 6 : 4; c.beginPath(); c.moveTo(X, Y); c.lineTo(q.tx, q.ty); c.stroke();
        disc(c, X, Y, r + 5, Ink.slate); disc(c, X, Y, r - 3, q.i.direction === "long" ? Ink.long : q.i.direction === "short" ? Ink.short : Ink.muted);
        q.i.rules.forEach((ok, k) => { const n = q.i.rules.length, a = -Math.PI / 2 + k / n * TAU + 0.09, b = a + TAU / n - 0.18; ring(c, X, Y, r + 1, ok ? Ink.ice : Ink.muted, ok ? 2.6 : 1.4, ok ? 1 : 0.45, a, b); });
        if (on) bindu(c, X, Y, 4.5, s);
        if (over && !on) words(c, q.i.name, clamp(X, 80, w - 80), Y - r - 13, {align: "center", colour: Ink.ice, bold: 600, halo: true}); }
      const on = homes.find((q) => q.i.key === d.chosen); if (on) words(c, on.i.name, clamp(on.X, 80, w - 80), on.Y - 32, {align: "center", size: 14, colour: Ink.ice, bold: 700, halo: true});
    },
  };
};

// An open practice trade on its rope: the middle is even, the left end is everything it can still lose.
const rope = () => {
  let d = null, x = null;
  return {
    set(next) { d = next; },
    get heart() { return null; },
    frame(s) {
      const c = s.c, L = 16, R = s.w - 16, y = s.h * 0.46, mid = s.w / 2, k = d.result === null ? 0 : clamp(d.result / (d.risk || 1), -1, 1), goal = mid + k * (R - mid - 8); x = toward(x ?? mid, goal, 2.5, s);
      const sag = 13, at = (q) => y + sag * (1 - ((q - x) / (q < x ? x - L : R - x || 1)) ** 2) * 0.8 - 6;
      c.lineWidth = 2; c.strokeStyle = Ink.muted; c.beginPath(); c.moveTo(L, y - 6); c.lineTo(x, y + 4); c.lineTo(R, y - 6); c.stroke(); void at;
      const side = k < 0 ? "short" : "long"; if (Math.abs(x - mid) > 2) stroke(c, [[mid, y + 14], [x, y + 14]], tint(side), 5);
      stroke(c, [[mid, y - 16], [mid, y + 20]], Ink.muted, 1.5, 0.7); disc(c, L, y - 6, 4, Ink.short); disc(c, R, y - 6, 4, Ink.long);
      words(c, d.left, L - 4, s.h - 11); words(c, "even", mid, s.h - 11, {align: "center"});
      if (d.result === null) ring(c, x, y - 5, 8, Ink.muted, 2); else bindu(c, x, y - 5, 7, s);
    },
  };
};

// ------------------------------------------------------------------ the crowd: how the small accounts and the large ones are split between long and short
const crowd = () => {
  let d = null, people = [];
  const build = () => { const roll = dice(21); people = d.flatMap((g, row) => Array.from({length: g.many}, (_, k) => ({row, k, side: k < Math.round(g.many * g.ratio / (1 + g.ratio)) ? -1 : 1, a: roll() * TAU, u: Math.sqrt(roll()), v: 0.5 + roll(), x: 0, y: 0, r: g.size * (0.8 + roll() * 0.4)}))); };
  return {
    set(next) { d = next; build(); },
    get heart() { return null; },
    frame(s) {
      const c = s.c, rowH = s.h / d.length;
      d.forEach((g, row) => { const share = g.ratio / (1 + g.ratio), y = rowH * (row + 0.5) + 8, x = s.w * clamp(share, 0.08, 0.92); g.x = toward(g.x ?? s.w / 2, x, 2, s); stroke(c, [[g.x, y - rowH * 0.32], [g.x, y + rowH * 0.32]], Ink.ice, 2, 0.8); words(c, g.name, 4, rowH * row + 13, {colour: Ink.ice, bold: 600, size: 14}); });
      for (const p of people) { const g = d[p.row], y0 = rowH * (p.row + 0.5) + 8, left = p.side < 0, a = left ? 8 : g.x + 10, b = left ? g.x - 10 : s.w - 8, t = s.still ? 0 : s.t * 0.4 * p.v;
        const x = clamp(mix(a, b, 0.5 + Math.cos(p.a) * p.u * 0.48) + Math.sin(t + p.a) * 6, a + p.r, Math.max(a + p.r, b - p.r)), y = y0 + Math.sin(p.a) * p.u * rowH * 0.27 + Math.cos(t * 1.3 + p.a) * 3; disc(c, x, y, p.r, left ? Ink.long : Ink.short, 0.88); }
    },
  };
};

// Two waves: how much options expect price to swing, and how much it really swung.
const waves = () => {
  let d = null, a = 0, b = 0;
  return {
    set(next) { d = next; }, get heart() { return null; },
    frame(s) {
      const c = s.c, most = Math.max(d.expected, d.happened || 0), room = s.h / 2 - 12, m = s.h / 2, t = s.still ? 0 : s.t; a = toward(a, d.expected / most * room, 3, s); b = toward(b, (d.happened || 0) / most * room, 3, s);
      stroke(c, [[0, m], [s.w, m]], Ink.muted, 1, 0.3);
      const wave = (high, pace, long, colour, wide, alpha, dash) => { c.setLineDash(dash); c.strokeStyle = colour; c.lineWidth = wide; c.globalAlpha = alpha; c.beginPath(); for (let x = 0; x <= s.w; x += 5) { const y = m + Math.sin(x / long - t * pace) * high; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]); c.globalAlpha = 1; };
      for (let k = 5; k > 0; k--) wave(b * k / 5, 1.1, 52, Ink.muted, 1, 0.14, []);
      wave(a, 1.1, 52, Ink.ice, 2, 0.9, [2, 9]); if (d.happened !== null) wave(b, 1.1, 52, Ink.ice, 3, 1, []);
    },
  };
};

// The day as a ring: each petal is one hour in India, as long as moves in that hour usually are.
const dial = () => {
  let d = null, grow = 0;
  return {
    set(next) { d = next; }, get heart() { return null; },
    frame(s) {
      const c = s.c, cx = s.w / 2, cy = s.h / 2, R = Math.min(s.w, s.h) / 2 - 24, most = Math.max(...d.hours), now = (Date.now() / 1000 / 3600 + 5.5) % 24; grow = s.still ? 1 : Math.min(1, grow + s.dt / 1.6);
      ring(c, cx, cy, R * 0.42, Ink.muted, 1, 0.4);
      d.hours.forEach((v, utc) => { const ist = utc + 5.5, a = ist / 24 * TAU - Math.PI / 2 + TAU / 48, here = utc === d.hour, k = land(grow * 2 - utc / 24), long = R * (0.45 + 0.53 * v / most * k), beat = here && !s.still ? Math.sin(s.t * 2) * 2 : 0; stroke(c, [[cx + Math.cos(a) * R * 0.47, cy + Math.sin(a) * R * 0.47], [cx + Math.cos(a) * (long + beat), cy + Math.sin(a) * (long + beat)]], here ? Ink.gold : Ink.ice, R * 0.075, here ? 1 : 0.22 + 0.5 * v / most); });
      for (const [q, text] of [[0, "12 am"], [6, "6 am"], [12, "noon"], [18, "6 pm"]]) { const a = q / 24 * TAU - Math.PI / 2; words(c, text, cx + Math.cos(a) * (R + 13) - (q === 6 ? 14 : q === 18 ? -14 : 0), cy + Math.sin(a) * (R + 13) - (q === 6 || q === 18 ? 0 : 0), {size: 12, align: "center", halo: true}); }
      const a = now / 24 * TAU - Math.PI / 2; bindu(c, cx + Math.cos(a) * R * 0.42, cy + Math.sin(a) * R * 0.42, 5, s); words(c, d.day, cx, cy - 8, {align: "center", size: 17, bold: 700, colour: Ink.ice}); words(c, "in India", cx, cy + 12, {align: "center", size: 12});
    },
  };
};

// The shaft: prices worth knowing at their true distance, with the bindu between them.
const shaft = () => {
  let d = null, w = 0, h = 0, marks = [], y0 = 0, y = null;
  const plan = () => { if (!d || !w) return; const all = d.levels.map((l) => l.price).concat(d.price), top = Math.log(Math.max(...all)), low = Math.log(Math.min(...all)), T = 16, B = h - 16, place = (p) => T + (B - T) * (top - Math.log(p)) / (top - low || 1); y0 = place(d.price);
    marks = d.levels.map((l) => ({...l, y: place(l.price)})).sort((a, b) => a.y - b.y); const gap = Math.min(25, (B - T) / (marks.length + 1.5)); let seats = [...marks.map((m) => ({m, y: m.y})), {m: null, y: y0}].sort((a, b) => a.y - b.y);
    for (let k = 0; k < 200; k++) { for (let i = 1; i < seats.length; i++) { const short = gap + (seats[i].m && seats[i - 1].m ? 0 : 7) - (seats[i].y - seats[i - 1].y); if (short > 0) { seats[i].y += short / 2; seats[i - 1].y -= short / 2; } } for (const q of seats) q.y = clamp(q.y, T, B); }
    for (const q of seats) if (q.m) q.m.seat = q.y; else marks.now = q.y; };
  return {
    set(next) { d = next; plan(); }, size(a, b) { [w, h] = [a, b]; plan(); }, get heart() { return [w * 0.4, y0]; },
    frame(s) {
      const c = s.c, X = w < 460 ? 26 : w * 0.16, text = X + (w < 460 ? 34 : 60); y = toward(y ?? h / 2, y0, 2.5, s);
      const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, Ink.muted + "10"); f.addColorStop(clamp(y0 / h), Ink.muted + "aa"); f.addColorStop(1, Ink.muted + "10"); c.fillStyle = f; c.fillRect(X - 1.5, 6, 3, h - 12);
      for (const m of marks) { const near = 1 - clamp(Math.abs(m.y - y0) / h * 1.4); stroke(c, [[X - 9, m.y], [X + 9, m.y], [text - 9, m.seat]], Ink.ice, 1.3, 0.3 + near * 0.6); words(c, fit(c, m.name, w - text - 74), text, m.seat, {size: 14, colour: Ink.ice, alpha: 0.55 + near * 0.45}); words(c, m.words, w - 4, m.seat, {size: 14, align: "right", bold: 600, colour: Ink.ice, alpha: 0.55 + near * 0.45}); }
      const bob = s.still ? 0 : Math.sin(s.t * 1.3) * 2; stroke(c, [[X, y + bob], [text - 9, marks.now]], Ink.gold, 1.5, 0.8); bindu(c, X, y + bob, 8, s); words(c, "Price now", text, marks.now, {size: 15, bold: 700, colour: Ink.gold}); words(c, d.now, w - 4, marks.now, {size: 15, bold: 700, align: "right", colour: Ink.gold});
    },
  };
};

// The sky ahead: every event on the calendar as a body coming in, nearer when it is sooner. Large ones are the major reports.
const sky = () => {
  let d = null, w = 0, h = 0, seats = [];
  return {
    set(next) { d = next; }, size(a, b) { [w, h] = [a, b]; }, get heart() { return [w < 620 ? w / 2 : w * 0.12, w < 620 ? h - 40 : h / 2]; },
    tap(x, y) { const near = [...seats].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (near && Math.hypot(near.x - x, near.y - y) < 44) d.pick(near.k); },
    frame(s) {
      const c = s.c, tall = w < 620, [cx, cy] = this.heart, far = tall ? h - 84 : w * 0.8, now = Date.now() / 1000 - d.lag, reach = (at) => far * clamp(Math.log(1 + Math.max(0, at - now) / 14400) / Math.log(1 + 22 * 86400 / 14400), 0.07, 1), base = tall ? -Math.PI / 2 : 0, wide = tall ? 0.62 : Math.min(0.5, Math.atan(h * 0.42 / far));
      for (const [days, text] of [[1, "a day"], [7, "a week"], [21, "three weeks"]]) { const r = reach(now + days * 86400); ring(c, cx, cy, r, Ink.muted, 1, 0.35, base - wide * 1.6, base + wide * 1.6); tall ? words(c, text, cx, cy - r - 9, {align: "center", size: 12, halo: true}) : words(c, text, cx + r, 12, {align: "center", size: 12, halo: true}); }
      seats = d.list.map((e, k) => { const a = base + wide * [0, -0.85, 0.75, -0.4, 0.4, 0.95, -0.65, 0.15][k % 8], r = reach(e.at), hum = s.still ? 0 : Math.sin(s.t * 0.7 + k * 2) * 2.5; return {k, e, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r + hum}; });
      for (const q of seats) { const size = q.e.major ? 13 : 5.5, on = d.chosen === q.k, back = Math.atan2(q.y - cy, q.x - cx); stroke(c, [[q.x + Math.cos(back) * size, q.y + Math.sin(back) * size], [q.x + Math.cos(back) * (size + 34), q.y + Math.sin(back) * (size + 34)]], Ink.muted, 2, 0.35);
        if (!s.still) { const u = (s.t * 0.25 + q.k * 0.21) % 1; disc(c, mix(q.x, cx, u), mix(q.y, cy, u), 1.3, Ink.ice, Math.sin(Math.PI * u) * 0.5); }
        if (q.e.major) glow(c, "ice", q.x, q.y, 46, 0.35);
        disc(c, q.x, q.y, size, q.e.major ? Ink.ice : Ink.muted); if (on) ring(c, q.x, q.y, size + 5, Ink.gold, 2.5); }
      const boxes = []; for (const q of [...seats].sort((a, b) => (d.chosen === b.k) - (d.chosen === a.k) || b.e.major - a.e.major)) { const on = d.chosen === q.k; if (!on && !q.e.major && w < 900) continue; c.font = '600 13px "Mona Sans", system-ui, sans-serif'; const text = q.e.name.length > 34 ? q.e.name.slice(0, 32) + "\u2026" : q.e.name, long = c.measureText(text).width, x = clamp(q.x, long / 2 + 6, w - long / 2 - 6), y = q.y + (q.e.major ? 27 : 20); if (boxes.some((b) => Math.abs(b[0] - x) < (b[1] + long) / 2 + 8 && Math.abs(b[2] - y) < 18)) continue; boxes.push([x, long, y]); words(c, text, x, y, {align: "center", bold: 600, colour: on || q.e.major ? Ink.ice : Ink.muted, halo: true}); }
      bindu(c, cx, cy, 9, s); words(c, "now", cx, cy + 25, {align: "center", size: 13, bold: 600, colour: Ink.gold});
    },
  };
};

// The feeds of the collector as pipes: they flow while messages arrive, and stand still when they do not.
const pipes = () => {
  let d = [];
  return { set(next) { d = next; }, get heart() { return null; },
    frame(s) { const c = s.c, gap = s.h / d.length, X = s.w - 26; d.forEach((f, k) => { const y = gap * (k + 0.5), line = (u) => [mix(6, X, u), mix(y, s.h / 2, glide(u * 1.25 - 0.25))]; stroke(c, Array.from({length: 30}, (_, i) => line(i / 29)), f.working ? Ink.teal : Ink.loss, 3, 0.45); words(c, f.name, 8, y - 14, {colour: Ink.ice, bold: 600}); if (f.working) for (let i = 0; i < 12; i++) { const u = ((s.still ? 0 : s.t * 0.22) + i / 12 + k * 0.03) % 1; disc(c, ...line(u), 2.4, Ink.ice, Math.sin(Math.PI * u)); } }); bindu(c, X, s.h / 2, 9, s); } };
};

// The mark of BinduFlux. Two currents gather from far outside, draw the mark by streaming along it, and light the golden point they end at.
// The path is the one of scripts/draw_logo.py; the finished shapes are the mark's own, from the page.
const emblem = () => {
  const START = -143 * Math.PI / 180, TURN = 258 * Math.PI / 180, roll = dice(11), LIT = 1.05;
  const dust = Array.from({length: 300}, () => ({arm: roll() < 0.5 ? 0 : 1, u: roll(), v: 0.75 + roll() * 0.5, off: (roll() - 0.5) * 2, r: 0.5 + roll() * 0.9}));
  const place = (u) => {   // before the mark begins a current comes from outside, after its end it falls into the point
    const fall = clamp((u - 0.34) / 0.66), r = u < 0 ? 47 * (1 - u * 1.9) : u > 1 ? 20.5 * (1 - (u - 1) / 0.25) : 47 - 26.5 * fall * fall * (3 - 2 * fall), a = START + TURN * u;
    return [r * Math.cos(a), r * Math.sin(a), u > 0 && u < 1 ? 14 * Math.sin(Math.PI * u ** 0.78) ** 0.85 : 0];
  };
  let shapes = null;
  return {
    set() {}, get heart() { return null; },
    frame(s) {
      const c = s.c, k = Math.min(s.w, s.h) / 150, grown = s.still ? 1 : glide(s.t / 1.1), lit = s.still ? 1 : land((s.t - LIT + 0.25) / 0.5);
      shapes ??= [...document.querySelectorAll("#mark path")].map((p) => new Path2D(p.getAttribute("d")));
      c.save(); c.translate(s.w / 2, s.h / 2); c.scale(k, k);
      if (s.p.on && !s.still) c.transform(1, s.p.x / s.w * 0.16 - 0.08, 0.08 - s.p.y / s.h * 0.16, 1, 0, 0);   // it leans towards the pointer
      c.rotate(s.still ? 0 : (1 - land(s.t / 1.5)) * -1.6);
      for (const arm of [0, 1]) {
        const colour = arm ? Ink.ice : Ink.teal;
        c.save(); if (arm) c.rotate(Math.PI);
        if (grown < 1) for (let n = 0; n < 60 * grown; n++) { const [x, y, wide] = place(n / 60), [p, q] = place((n + 1) / 60); c.strokeStyle = colour; c.lineWidth = Math.max(0.6, wide); c.beginPath(); c.moveTo(x, y); c.lineTo(p, q); c.stroke(); }
        c.restore();
        if (grown >= 1) { c.fillStyle = colour; c.save(); c.translate(-60, -60); c.fill(shapes[arm]); c.restore(); }
      }
      if (!s.still) for (const q of dust) {
        q.u = (q.u + s.dt * 0.13 * q.v * (s.t < 1.4 ? 3 : 1)) % 1;
        const u = q.u * 1.95 - 0.7, [x, y, wide] = place(u), side = u < 0 ? 1 - u * 14 : wide * 0.32, turn = q.arm ? -1 : 1, a = START + TURN * u, X = turn * (x + Math.cos(a) * q.off * side), Y = turn * (y + Math.sin(a) * q.off * side);
        const on = u > 0 && u < 1, alpha = (u < 0 ? (0.7 + u) / 0.7 : u > 1 ? 1 : q.arm ? 0.28 : 0.45) * (on && wide < 2 ? 0.2 : 1);
        disc(c, X, Y, q.r * (u < 0 ? 0.9 : 0.75), u > 1 ? Ink.gold : on ? (q.arm ? Ink.teal : Ink.ice) : (q.arm ? Ink.ice : Ink.teal), alpha * 0.9);
      }
      for (const late of [0, 0.35]) { const age = (s.t - LIT - late) / 1.3; if (!s.still && age > 0 && age < 1) ring(c, 0, 0, 10 + age * 66, Ink.gold, 1.4 * (1 - age) + 0.2, (1 - age) * 0.7); }
      if (lit > 0) { const beat = s.still ? 0 : Math.max(0, Math.sin(s.t * 1.5)) ** 8 * 0.5; glow(c, "gold", 0, 0, 34 * lit + beat * 14, 0.5 * lit); disc(c, 0, 0, 10.5 * lit * (1 + beat * 0.12), Ink.gold); disc(c, -3, -3.2, 3.2 * lit, Ink.ice, 0.85); }
      c.restore();
    },
  };
};
