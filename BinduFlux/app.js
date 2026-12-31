"use strict";
const $ = (s, root = document) => root.querySelector(s);
const make = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null));  // text is always inserted as text, never as HTML
  return node;
};
const svg = (tag, attrs, text) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
};
const count = (n) => Number(n).toLocaleString("en-IN");
const money = (n) => "$" + Number(n).toLocaleString("en-IN", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const size = (b) => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : (b / 1e6).toFixed(b < 1e7 ? 1 : 0) + " MB";
const ist = (s, options) => new Date(s * 1000).toLocaleString("en-IN", {timeZone: "Asia/Kolkata", ...options});
const clock = (s) => ist(s, {day: "numeric", month: "short", hour: "numeric", minute: "2-digit"}) + " IST";
const day = (s) => new Date(s * 1000).toLocaleDateString("en-IN", {timeZone: "UTC", day: "numeric", month: "short", year: "numeric"});
const span = (s) => s < 90 ? `${s < 10 ? s.toFixed(1) : Math.round(s)} seconds` : s < 5400 ? `${Math.round(s / 60)} minutes` : s < 172800 ? `${(s / 3600).toFixed(1)} hours` : `${Math.round(s / 86400)} days`;

let data = null, asset = "BTCUSD", asked = 0, failed = false;

const API = window.BF_API || "";
const TOKEN = "bf-token";

async function call(path, body) {
  const headers = {};
  const token = sessionStorage.getItem(TOKEN);
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  const reply = await fetch(API + path, body ? {method: "POST", headers, body: JSON.stringify(body)} : {headers});
  const out = {status: reply.status, ...(await reply.json())};
  if (out.token) sessionStorage.setItem(TOKEN, out.token);
  if (out.status === 401) sessionStorage.removeItem(TOKEN);
  return out;
}

// The activity log changes only with an install, so it is fetched when Activity is opened, and again only when its mark in the view is new.
// The mark that counts is the view's at the moment of asking: right after an install the log can be a minute newer than the view.
let log = null, logMark = null, logTried = 0, logBusy = false;
async function readLog() {
  const mark = data.activity_mark, at = asked;
  if (logBusy || logMark === mark || logTried === at) return;   // after a failure it tries again with the next refresh, not before
  logBusy = true; logTried = at;
  try {
    const reply = await call("/api/activity");
    if (reply.status === 401) return gate("login");
    if (reply.must_change) return gate("first");
    if (reply.status !== 200) throw new Error();
    log = reply.activity; logMark = mark;
  } catch { log ??= {error: "no answer"}; } finally { logBusy = false; }
  if (data && shown === "activity") render();
}

const tag = (kind, words) => make("span", {className: "tag " + kind}, words);
const rows = (items) => make("ul", {className: "rows"}, ...items);
const row = (title, note, side) => make("li", {}, make("div", {}, title, note ? make("small", {}, note) : null), side || "");
const missing = (part) => make("p", {className: "problem"}, `This part could not be read just now (${part.error}).`);
// Project text in, page elements out: numbered or bulleted lines become a list, the rest paragraphs.
function prose(text) {
  const out = [];
  let list = null;
  for (const line of String(text || "").split("\n")) {
    const item = line.match(/^(?:\d+\.|-)\s+(.*)$/);
    if (item) {
      if (!list) out.push(list = make(/^\d/.test(line) ? "ol" : "ul"));
      list.append(make("li", {}, item[1]));
    } else { list = null; if (line.trim()) out.push(make("p", {}, line)); }
  }
  return out;
}
const explained = (entry, labels) => labels.filter((l) => entry[l]).map((l) => make("section", {}, make("h3", {}, l), ...prose(entry[l])));
const opener = (title, note, side, body) => {
  const box = make("details", {className: "open-row"}, make("summary", {}, make("div", {}, title, note ? make("small", {}, note) : null), side || ""), make("div", {className: "more"}, ...body));
  box.dataset.key = title;
  return make("li", {}, box);
};
const STATUS = {VERIFIED: ["good", "Proven"], IMPLEMENTED: ["doing", "Built, not yet proven"], "IN PROGRESS": ["doing", "In progress"], BLOCKED: ["bad", "Blocked"], "NOT STARTED": ["", "Not started"]};
const status = (s) => tag(...(STATUS[s] || ["", s]));
const STREAMS = {perps: ["BTC and ETH futures", "Trades, best prices and order book"], options: ["BTC and ETH options", "Trades, and quotes with Greeks for every contract"], settlement: ["Settlement prices", "The 30-minute average used at expiry. Quiet most of the day"]};

function health() {
  const c = data.collector;
  if (c.error) return ["bad", "The collector's status can't be read"];
  if (c.age > 60) return ["bad", `Recording has stopped. Last sign of life ${span(c.age)} ago`];
  const bad = c.streams.filter((s) => !s.working).length;
  return bad ? ["bad", `${bad} of ${c.streams.length} live feeds not working`] : ["good", "Recording live market data"];
}

function quotes() {
  const q = data.quotes;
  if (q.error) return missing(q);
  return make("div", {className: "quotes num"}, ...["BTCUSD", "ETHUSD"].map((s) => {
    const now = q[s];
    if (!now) return make("div", {}, make("span", {className: "soft"}, s.slice(0, 3) + " futures"), make("b", {}, "No quote"));
    return make("div", {}, make("span", {className: "soft"}, s.slice(0, 3) + " futures, buyers offer"), make("b", {}, money(now.bid)),
      make("span", {className: "soft"}, now.stale ? `Old: ${span(now.age)} ago` : `Sellers ask ${money(now.ask)}`));
  }));
}

function chart() {
  const box = make("div", {className: "chart"});
  if (data.prices.error) return missing(data.prices);
  const points = data.prices[asset], W = innerWidth < 720 ? 420 : 960, H = innerWidth < 720 ? 260 : 300, L = 72, B = 26, T = 10;
  const out = make("output", {className: "num soft"});
  const buttons = ["BTCUSD", "ETHUSD"].map((s) => {
    const b = make("button", {type: "button", onclick: () => { asset = s; render(); }}, s.slice(0, 3));
    b.setAttribute("aria-pressed", s === asset);
    return b;
  });
  box.append(make("div", {className: "pick"}, ...buttons, out));
  if (!points.length) return box;
  const top = Math.max(...points.map((p) => p[1])), low = Math.min(...points.map((p) => p[1]));
  const raw = (top - low) / 4, unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find((m) => m * unit >= raw) * unit;
  const y0 = Math.floor(low / step) * step, y1 = Math.ceil(top / step) * step, t0 = points[0][0], t1 = points.at(-1)[0];
  const x = (t) => L + (W - L - 8) * (t - t0) / (t1 - t0), y = (v) => T + (H - T - B) * (y1 - v) / (y1 - y0);
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${asset.slice(0, 3)} daily closing price, ${day(t0)} to ${day(t1)}`});
  for (let v = y0; v <= y1; v += step) picture.append(svg("line", {x1: L, x2: W - 8, y1: y(v), y2: y(v), stroke: "var(--bf-slate)"}), svg("text", {x: L - 8, y: y(v) + 4, "text-anchor": "end"}, "$" + count(v)));
  for (let year = 2024; year <= new Date(t1 * 1000).getUTCFullYear(); year++) picture.append(svg("text", {x: x(Date.UTC(year, 0, 1) / 1000), y: H - 6}, year));
  let path = "", last = 0;
  for (const [t, v] of points) { path += `${t - last > 86400 ? "M" : "L"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`; last = t; }  // days without data stay blank
  const dot = svg("circle", {r: 4, fill: "var(--bf-ice)"});
  picture.append(svg("path", {d: path, fill: "none", stroke: "var(--bf-teal)", "stroke-width": 2}), dot);
  const show = ([t, v]) => { out.textContent = `${day(t)}: ${money(v)}`; dot.setAttribute("cx", x(t)); dot.setAttribute("cy", y(v)); };
  picture.addEventListener("pointermove", (e) => {
    const box = picture.getBoundingClientRect(), t = t0 + ((e.clientX - box.left) / box.width * W - L) / (W - L - 8) * (t1 - t0);
    show(points.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
  });
  show(points.at(-1));
  box.append(picture);
  return box;
}

const feedPipes = () => stage("pipes", pipes, data.collector.streams.map((x) => ({name: STREAMS[x.name]?.[0] || x.name, working: x.working && data.collector.age <= 60})), health()[1], "pipes");
const screens = {
  overview() {
    const r = data.roadmap, t = data.tasks, proven = r.error ? 0 : r.gate.filter((g) => g.status === "VERIFIED").length;
    return [make("h1", {}, health()[1]), make("p", {className: "lead"}, r.error ? "" : `Phase 1 of ${r.phases.length}: trustworthy market data. ${proven} of ${r.gate.length} checks for this phase are proven.`),
      quotes(), data.collector.error ? missing(data.collector) : feedPipes(), make("h2", {}, "Price history we hold"), chart(),
      ...(t.error ? [missing(t)] : [make("div", {className: "two"},
        make("section", {}, make("h2", {}, "Waiting for you"), t.yours.length ? rows(t.yours.map((x) => opener(x.ask, null, "", x.details.Why ? explained(x.details, ["Why", "What to do", "How", "Then"]) : [make("p", {}, "No further details written yet. Ask in the chat.")]))) : make("p", {className: "soft"}, "Nothing right now.")),
        make("section", {}, make("h2", {}, "What Claude does next"), rows(t.mine.map((m) => row(m.task, "", status(m.status))))))])];
  },
  live() {
    const c = data.collector, g = data.gaps, s = data.stored;
    if (c.error) return [make("h1", {}, "Live data"), missing(c)];
    return [make("h1", {}, health()[1]), make("p", {className: "lead"}, "We record every message from Delta Exchange India as it arrives. Option quotes can't be downloaded later, so any we miss are gone for good. Recording runs on our AWS server, and finished files are copied to separate storage every five minutes."),
      feedPipes(), make("h2", {}, "Feeds"), rows(c.streams.map((x) => row(STREAMS[x.name]?.[0] || x.name, `${STREAMS[x.name]?.[1] || ""}. ${count(x.received)} messages, ${x.reconnects} ${x.reconnects === 1 ? "reconnection" : "reconnections"}`, c.age > 60 ? tag("bad", "Stopped") : x.working ? tag("good", "Recording") : tag("bad", "Not receiving")))),
      make("h2", {}, "Interruptions"), ...(g.error ? [missing(g)] : [make("p", {className: "lead"}, `${g.count} interruptions, ${span(g.seconds)} in total across all feeds. Recording last started ${clock(g.started)}.`), make("p", {}, " "),
        g.latest.length ? rows(g.latest.map((x) => row(STREAMS[x.stream]?.[0] || x.stream, clock(x.at), make("span", {className: "num soft"}, span(x.seconds))))) : ""]),
      make("h2", {}, "Storage"), s.error ? missing(s) : rows([row("Live recording so far", "Compressed, on the AWS server", make("span", {className: "num"}, size(s.live_bytes))), row("Downloaded history", "", make("span", {className: "num"}, size(s.history_bytes))), row("Free space left", "Recording stops safely below 2 GB", make("span", {className: "num"}, `${Math.round(c.free_gb)} GB`))])];
  },
  history() {
    const h = data.history, s = data.settled, names = ["Series", "From", "Bars held", "Missing", "No movement"];
    const cells = (r) => [`${r.asset} ${r.series.toLowerCase()}`, day(r.from), count(r.bars), count(r.missing), count(r.flat)];
    return [make("h1", {}, "History we can test on"), make("p", {className: "lead"}, "Missing bars are left empty, never filled in. “No movement” counts bars where the price stood still with no trades: Delta repeats the last price, so a strategy must not trade on them."),
      make("h2", {}, "BTC and ETH"), h.error ? missing(h) : make("table", {className: "num"}, make("thead", {}, make("tr", {}, ...names.map((n) => make("th", {scope: "col"}, n)))),
        make("tbody", {}, ...h.map((r) => make("tr", {}, ...cells(r).map((v, i) => { const td = make("td", {}, v); td.dataset.name = names[i]; return td; }))))),
      make("p", {className: "lead"}, "Prices and open interest are one bar a minute. Funding is one bar an hour."),
      make("h2", {}, "Expired options"), s.error ? missing(s) : rows(Object.entries(s).map(([a, x]) => row(`${a} options`, `${count(x.days)} expiry days, up to ${x.last}`, make("span", {className: "num"}, `${count(x.contracts)} contracts`)))),
      make("p", {className: "lead"}, "Most expired options hardly traded, so tests on them will be estimates. Real buying and selling prices start with our own recording.")];
  },
  roadmap() {
    const r = data.roadmap;
    if (r.error) return [make("h1", {}, "Roadmap"), missing(r)];
    return [make("h1", {}, "Roadmap"), make("p", {className: "lead"}, "We move to the next phase only when every check below is proven and you approve it."),
      make("ol", {className: "journey"}, ...r.phases.map((p) => make("li", {className: p.phase === "1" ? "here" : ""}, make("b", {className: "num"}, p.phase), make("span", {}, p.outcome)))), make("p", {className: "gate-dots", role: "img", ariaLabel: `${r.gate.filter((g) => g.status === "VERIFIED").length} of ${r.gate.length} checks proven`}, ...r.gate.map((g) => make("i", {className: g.status === "VERIFIED" ? "yes" : g.status === "IMPLEMENTED" || g.status === "IN PROGRESS" ? "half" : ""}))),
      make("h2", {}, "Phase 1 checks"), rows(r.gate.map((g) => row(g.name, "", status(g.status)))),
      make("h2", {}, "All phases"), rows(r.phases.map((p) => row(`${p.phase}. ${p.outcome}`, "", p.phase === "1" ? tag("doing", "We are here") : tag("", "Later"))))];
  },
  activity() {
    readLog();
    const a = log;
    if (!a) return [make("h1", {}, "Activity"), make("p", {className: "soft loading", role: "status"}, "Loading the log.")];
    if (a.error) return [make("h1", {}, "Activity"), missing(a)];
    return [make("h1", {}, "Activity"), make("p", {className: "lead"}, "Everything Claude has done, newest first. Tap an entry for what was done, why, how, and the result. The same history is kept in the project as ACTIVITY.md, so any later session can pick it up."),
      make("p", {}, "\u00a0"), rows(a.map((e) => opener(e.title, `${e.id} · ${clock(Date.parse(e.at.replace(" ", "T") + ":00Z") / 1000)}`, "", [make("p", {className: "lead"}, e.Summary || ""), ...explained(e, ["What", "Why", "How", "Result", "Good to know", "Files"])])))];
  },
  account() {
    const form = $("#first").cloneNode(true);
    form.removeAttribute("id"); form.hidden = false; $("p", form).remove(); $("button", form).textContent = "Change password";
    form.onsubmit = (e) => savePassword(e, () => { form.reset(); note(form, "Password changed. Any other device has been signed out.", true); });
    return [make("h1", {}, "Account"), make("h2", {}, "Change password"), form, make("h2", {}, "This device"),
      make("button", {type: "button", className: "plain", onclick: async () => { await call("/api/logout", {}); sessionStorage.removeItem(TOKEN); data = log = logMark = null; gate("login"); }}, "Sign out")];
  },
};

Object.assign(screens, marketScreens, {trading, trades: () => [make("p", {className: "tr-open"}, make("a", {href: "#trading"}, "Live trading: switch, limits and log")), ...marketScreens.trades()]});
const PROJECT = ["overview", "live", "history", "roadmap", "activity", "sources", "account"];
const NAMES = {market: "Market", checklist: "Checklist", thinking: "BinduFlux AI", trades: "Trades", trading: "Live trading", news: "News", overview: "Project overview", live: "Live data", history: "History", roadmap: "Roadmap", activity: "Activity", sources: "Data sources", account: "Account"};
let shown = "", sheetKey = null;

// The two coins, always at hand. Only the digits that changed move, so the price on show is always a real one.
function coinSwitch() {
  const m = data.market, box = $("#coins");
  if (!m || m.error) { box.replaceChildren(); return; }
  for (const c of Object.keys(COIN)) {
    let b = $(`[data-coin=${c}]`, box);
    if (!b) { b = make("button", {type: "button", onclick: () => { coin = c; picked = choice = null; render(); }}, make("span", {}, make("em", {}, COIN[c]), make("abbr", {title: COIN[c]}, c)), make("b", {className: "num"}), make("small", {className: "num"})); b.dataset.coin = c; box.append(b); }
    const v = m.coins[c], price = v.error ? "no data" : usd(v.now ? v.now.price : v.price), digits = $("b", b);
    if (digits.textContent !== price) { const old = digits.textContent; digits.replaceChildren(...[...price].map((d, k) => make("i", {className: old && old.at(k - price.length) !== d ? "turn" : ""}, d))); }
    $("small", b).textContent = v.now ? change(v.now.change) + " in a day" : "";
    b.setAttribute("aria-pressed", c === coin);
  }
}

// The golden point travels from the old screen to the new one.
function heartOf(root) {
  for (const box of root.querySelectorAll(".stage")) { const s = stages.get(box.dataset.stage), h = s && s.w && s.art.heart, b = box.getBoundingClientRect(); if (h && b.top + h[1] > 0 && b.top + h[1] < innerHeight) return [b.left + h[0], b.top + h[1]]; }
  return null;
}
function fly(from) {
  if (Motion.still || !from) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const to = heartOf($("#screen")), dot = $("#bindu");
    if (!to) return;
    dot.hidden = false;
    const mid = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 60], put = ([x, y], k) => ({transform: `translate(${x}px, ${y}px) scale(${k})`});
    dot.animate([put(from, 1), {...put(mid, 1.7), offset: 0.5}, put(to, 1)], {duration: 620, easing: "cubic-bezier(.5,0,.2,1)"}).onfinish = () => { dot.hidden = true; };
  }));
}

function render() {
  if (!data) return;
  const name = screens[location.hash.slice(1)] ? location.hash.slice(1) : "market", root = $("#screen"), inner = PROJECT.includes(name), same = shown === name;
  const mark = (a, on) => on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  for (const a of document.querySelectorAll("#dock a")) mark(a, a.hash === "#" + name || (a.hash === "#trades" && name === "trading" && matchMedia("(max-width: 859px)").matches) || (a.hash === "#overview" && inner));
  for (const a of document.querySelectorAll("#inner a")) mark(a, a.hash === "#" + name);
  // a refresh must not close what someone has open, move what they scrolled, nor take the keyboard away from where they are
  const stops = () => [...root.querySelectorAll("a, button, input, summary, [tabindex]")], kept = new Map(same ? [...root.querySelectorAll("[data-keep]")].map((e) => [e.dataset.keep, e.scrollLeft]) : []);
  const open = new Set(same ? [...root.querySelectorAll("details[open]")].map((d) => d.dataset.key) : []), at = same ? stops().indexOf(document.activeElement) : -1, top = scrollY;
  drawers.clear();
  $("#gate").hidden = true; $("#app").hidden = false; $("#inner").hidden = !inner;
  document.documentElement.dataset.screen = name;
  root.replaceChildren(...screens[name]());
  root.classList.toggle("enter", !same);
  for (const d of root.querySelectorAll("details")) if (open.has(d.dataset.key)) d.open = true;
  for (const e of root.querySelectorAll("[data-keep]")) if (kept.has(e.dataset.keep)) e.scrollLeft = kept.get(e.dataset.keep);
  if (same && scrollY !== top) scrollTo({top, behavior: "instant"});
  if (at >= 0) stops()[at]?.focus({preventScroll: true});
  shown = name;
  if (inner && !same) $("#inner [aria-current]").scrollIntoView({block: "nearest", inline: "center", behavior: "instant"});
  for (const [key, s] of stages) if (key.includes(" ") && !s.box.isConnected) { seen.unobserve(s.box); sized.unobserve(s.box); stages.delete(key); }   // pictures of single trades go with their trade
  coinSwitch(); partMarks();
  if ($("#sheet").open) drawers.has(sheetKey) ? fillSheet() : keepSheet();
}

// The parts of a long screen as a row of points at the edge. The one in view is lit.
let watcher = null;
function partMarks() {
  const parts = [...document.querySelectorAll("#screen > .scene[data-name]")], box = $("#marks"), now = $("[aria-current]", box)?.dataset.to;
  watcher?.disconnect();
  box.hidden = parts.length < 2;
  box.replaceChildren(...parts.map((p) => { const b = make("button", {type: "button", onclick: () => p.scrollIntoView({behavior: Motion.still ? "instant" : "smooth", block: "start"})}, make("span", {}, p.dataset.name)); b.dataset.to = p.id; if (p.id === now) b.setAttribute("aria-current", "true"); return b; }));
  watcher = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) for (const b of box.children) b.dataset.to === e.target.id ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"); }, {rootMargin: "-45% 0px -50% 0px"});
  parts.forEach((p) => watcher.observe(p));
}

// ------------------------------------------------------------------ the drawer
function fillSheet() {
  const body = $("#sheet-body"), [title, make] = drawers.get(sheetKey), open = new Set([...body.querySelectorAll("details[open]")].map((d) => d.dataset.key));
  if (body.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;   // never wipe something half typed
  $("#sheet-title").textContent = title;
  body.replaceChildren(...make());
  for (const d of body.querySelectorAll("details")) if (open.has(d.dataset.key)) d.open = true;
}
const keepSheet = () => {};   // its subject is gone from the new numbers: what was opened stays readable until it is closed
function openSheet(key) {
  const box = $("#sheet");
  sheetKey = key; $("#sheet-body").replaceChildren(); fillSheet();
  if (!box.open) box.showModal();
  box.scrollTop = 0;
}
function closing(box) {
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  let from = null;
  box.addEventListener("touchstart", (e) => { from = box.scrollTop <= 0 ? e.touches[0].clientY : null; }, {passive: true});
  box.addEventListener("touchend", (e) => { if (from !== null && e.changedTouches[0].clientY - from > 90 && box.scrollTop <= 0) box.close(); });
}
closing($("#sheet")); closing($("#jump"));
$("#close-sheet").onclick = () => $("#sheet").close();
$("#sheet").addEventListener("close", () => { if (sheetKey === "family") { choice = null; render(); } sheetKey = null; });

// ------------------------------------------------------------------ jump to anything
function places() {
  const go = (hash, act) => () => { act?.(); location.hash === "#" + hash ? render() : location.hash = hash; }, out = Object.entries(NAMES).map(([k, words]) => [words, "Screen", go(k)]), m = data && data.market;
  out.push([Motion.still ? "Turn movement on" : "Turn movement off", "Setting", () => $("#motion").click()]);
  if (!m || m.error) return out;
  for (const c of Object.keys(COIN)) out.push([COIN[c], "Coin", () => { coin = c; picked = choice = null; render(); }]);
  for (const p of document.querySelectorAll("#screen > .scene[data-name]")) out.push([p.dataset.name, "On this screen", () => p.scrollIntoView({block: "start"})]);
  if (shown !== "market") for (const [id, words] of [["pressure", "Pressure from the elephants"], ["scales", "The pull"], ["crowd", "The crowd"], ["options", "Options"], ["day", "Today"], ["levels", "Prices worth knowing"], ["suited", "What suited"]]) out.push([words, "Market", go("market", () => setTimeout(() => $("#s-" + id)?.scrollIntoView({block: "start"}), 80))]);
  for (const [id, words] of AFTER) out.push([words, "BinduFlux AI", go("thinking", () => { part = id; })]);
  const v = view();
  if (!v.error) for (const i of v.trades.ideas) out.push([`${i.name}${i.expiry ? ", " + ist(i.expiry, {day: "numeric", month: "short"}) : ""}`, "Trade", go("trades", () => { picked = keyOf(i); setTimeout(() => document.querySelector(`[data-idea="${CSS.escape(keyOf(i))}"]`)?.scrollIntoView({inline: "center", block: "nearest"}), 80); })]);
  m.events.forEach((e, k) => out.push([e.name, "Event", go("news", () => { date = k; })]));
  return out;
}
function listPlaces() {
  const want = $("#jump-to").value.trim().toLowerCase().split(/\s+/), found = places().filter(([words, kind]) => want.every((w) => (words + " " + kind).toLowerCase().includes(w))).slice(0, 12);
  $("#jump-list").replaceChildren(...(found.length ? found.map(([words, kind, act]) => make("li", {}, make("button", {type: "button", onclick: () => { $("#jump").close(); act(); }}, words, make("small", {}, kind)))) : [make("li", {className: "soft"}, "Nothing by that name.")]));
}
function openJump() { if (!data || $("#jump").open) return; $("#jump-to").value = ""; listPlaces(); $("#jump").showModal(); }
$("#open-jump").onclick = openJump;
$("#jump-to").oninput = listPlaces;
$("#jump").addEventListener("keydown", (e) => {
  const list = [...document.querySelectorAll("#jump-list button")], at = list.indexOf(document.activeElement);
  if (e.key === "Enter" && at < 0) { e.preventDefault(); list[0]?.click(); }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); (list[at + (e.key === "ArrowDown" ? 1 : -1)] || $("#jump-to")).focus(); }
});
addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); return openJump(); }
  if (!data || e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input, dialog[open]") || $("#app").hidden) return;
  if (e.key === "/") { e.preventDefault(); return openJump(); }
  const screen = ["market", "checklist", "thinking", "trades", "trading", "news", "overview"][Number(e.key) - 1];
  if (screen) location.hash = screen;
  if (e.key === "c") { coin = coin === "BTC" ? "ETH" : "BTC"; picked = choice = null; render(); }
  if (shown === "thinking" && !e.target.closest(".deck") && (e.key === "ArrowRight" || e.key === "ArrowLeft") && $(".thought")) goThought(thought + (e.key === "ArrowRight" ? 1 : -1));
});
function motionButton() { const b = $("#motion"); $("span", b).textContent = Motion.still ? "Movement off" : "Movement on"; b.setAttribute("aria-label", Motion.still ? "Turn movement on" : "Turn movement off"); }
$("#motion").onclick = () => { Motion.flip(); motionButton(); };
Motion.mark(); motionButton();

function note(form, words, ok = false) { const p = $(".problem", form); p.textContent = words; p.classList.toggle("ok", ok); }
function gate(which) { closeIntro(true); for (const d of document.querySelectorAll("dialog[open]")) d.close(); if (!$("#emblem").firstChild) $("#emblem").append(stage("emblem", emblem, null, "BinduFlux", "emblem")); $("#app").hidden = true; $("#gate").hidden = false; $("#login").hidden = which !== "login"; $("#first").hidden = which !== "first"; $(`#${which} input:not([hidden])`).focus(); }

// The mark opens the app while the numbers come in, then flies to its place in the corner. It never holds up a screen that is ready for longer than a blink.
let opened = 0;
function intro() { if (Motion.still) return; const box = $("#intro"); opened = performance.now(); box.replaceChildren(stage("intro", emblem, null, "BinduFlux", "emblem")); box.hidden = false; }
function closeIntro(fast) {
  const box = $("#intro"), end = () => { box.hidden = true; box.replaceChildren(); stages.delete("intro"); };
  if (!opened) return;
  const wait = fast ? 0 : Math.max(0, 1250 - (performance.now() - opened)); opened = 0;
  setTimeout(() => {
    const from = box.firstChild?.getBoundingClientRect(), to = $("#mark").getBoundingClientRect();
    if (fast || !from || !to.width) return end();
    box.animate([{backgroundColor: getComputedStyle(box).backgroundColor}, {backgroundColor: "transparent"}], {duration: 520, fill: "forwards"});
    box.firstChild.animate([{transform: "none", opacity: 1}, {transform: `translate(${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(${to.width / from.height})`, opacity: 0.9}], {duration: 520, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards"}).onfinish = end;
  }, wait);
}
// One turn of the mark for each new set of numbers. When they stop coming, it stands still and fades.
let turnedFor = null;
function turnMark() {
  if (data.at === turnedFor) return;
  const first = turnedFor === null; turnedFor = data.at;
  if (first || Motion.still) return;
  $("#mark g").animate([{transform: "rotate(0deg)"}, {transform: "rotate(360deg)"}], {duration: 1700, easing: "cubic-bezier(.45,0,.15,1)"});
  $("#mark .point").animate([{transform: "scale(1)"}, {transform: "scale(.6)", offset: 0.35}, {transform: "scale(1.45)", offset: 0.75}, {transform: "scale(1)"}], {duration: 1700, easing: "ease-in-out"});
}

async function refresh(first = false) {
  if (!sessionStorage.getItem(TOKEN)) return gate("login");
  try {
    const reply = await call("/api/view");
    if (reply.status === 401) return gate("login");
    if (reply.status === 503 && !data) { gate("login"); return note($("#login"), "Signed in, but no data has arrived yet. Try again in a minute."); }
    if (reply.must_change) return gate("first");
    if (reply.status !== 200) throw new Error();
    data = reply; asked = Date.now(); failed = false; turnMark();
    if (first || !$("#screen").contains(document.activeElement) || document.activeElement.tagName !== "INPUT") render();  // never wipe something half typed
  } catch { failed = true; if (!data) { gate("login"); note($("#login"), "BinduFlux can't be reached. Check your connection and try again."); } }
  const late = data && (failed || Date.now() / 1000 - data.at > 120);
  $("#stale").hidden = !late; $("#mark").classList.toggle("late", Boolean(late)); if (data) closeIntro();
  if (late) $("#stale").textContent = `Not up to date. You are looking at ${clock(data.at)}.`;
}

async function busy(form, work) {
  const button = $("button", form); button.disabled = true; note(form, "");
  try { await work(); } catch { note(form, "BinduFlux can't be reached. Check your connection and try again."); } finally { button.disabled = false; }
}

function savePassword(event, done) {
  event.preventDefault();
  const form = event.target, f = Object.fromEntries(new FormData(form));
  if (f.new !== f.again) return note(form, "The two new passwords don't match.");
  return busy(form, async () => { const r = await call("/api/password", {current: f.current, new: f.new}); r.ok ? done() : note(form, r.error); });
}

$("#login").onsubmit = (e) => { e.preventDefault(); busy(e.target, async () => { const r = await call("/api/login", Object.fromEntries(new FormData(e.target))); if (!r.ok) return note(e.target, r.error); e.target.reset(); await refresh(true); }); };
$("#first").onsubmit = (e) => savePassword(e, () => { e.target.reset(); return refresh(true); });
addEventListener("hashchange", () => { const from = heartOf($("#screen")); stopThoughts(); for (const d of document.querySelectorAll("dialog[open]")) d.close(); render(); scrollTo({top: 0, behavior: "instant"}); $("#screen").focus({preventScroll: true}); fly(from); });
matchMedia("(max-width: 859px)").addEventListener("change", render);
setInterval(() => { if (data && !document.hidden) refresh(); }, 30000);
document.addEventListener("visibilitychange", () => { if (data && !document.hidden) refresh(); });
if (sessionStorage.getItem(TOKEN)) intro();
refresh(true);
