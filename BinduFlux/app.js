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

const screens = {
  overview() {
    const r = data.roadmap, t = data.tasks, proven = r.error ? 0 : r.gate.filter((g) => g.status === "VERIFIED").length;
    return [make("h1", {}, health()[1]), make("p", {className: "lead"}, r.error ? "" : `Phase 1 of ${r.phases.length}: trustworthy market data. ${proven} of ${r.gate.length} checks for this phase are proven.`),
      quotes(), make("h2", {}, "Price history we hold"), chart(),
      ...(t.error ? [missing(t)] : [make("div", {className: "two"},
        make("section", {}, make("h2", {}, "Waiting for you"), t.yours.length ? rows(t.yours.map((x) => opener(x.ask, null, "", x.details.Why ? explained(x.details, ["Why", "What to do", "How", "Then"]) : [make("p", {}, "No further details written yet. Ask in the chat.")]))) : make("p", {className: "soft"}, "Nothing right now.")),
        make("section", {}, make("h2", {}, "What Claude does next"), rows(t.mine.map((m) => row(m.task, "", status(m.status))))))])];
  },
  live() {
    const c = data.collector, g = data.gaps, s = data.stored;
    if (c.error) return [make("h1", {}, "Live data"), missing(c)];
    return [make("h1", {}, health()[1]), make("p", {className: "lead"}, "We record every message from Delta Exchange India as it arrives. Option quotes can't be downloaded later, so any we miss are gone for good. Recording runs on our AWS server, and finished files are copied to separate storage every five minutes."),
      make("h2", {}, "Feeds"), rows(c.streams.map((x) => row(STREAMS[x.name]?.[0] || x.name, `${STREAMS[x.name]?.[1] || ""}. ${count(x.received)} messages, ${x.reconnects} ${x.reconnects === 1 ? "reconnection" : "reconnections"}`, c.age > 60 ? tag("bad", "Stopped") : x.working ? tag("good", "Recording") : tag("bad", "Not receiving")))),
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
      make("h2", {}, "Phase 1 checks"), rows(r.gate.map((g) => row(g.name, "", status(g.status)))),
      make("h2", {}, "All phases"), rows(r.phases.map((p) => row(`${p.phase}. ${p.outcome}`, "", p.phase === "1" ? tag("doing", "We are here") : tag("", "Later"))))];
  },
  activity() {
    const a = data.activity;
    if (a.error) return [make("h1", {}, "Activity"), missing(a)];
    return [make("h1", {}, "Activity"), make("p", {className: "lead"}, "Everything Claude has done, newest first. Tap an entry for what was done, why, how, and the result. The same history is kept in the project as ACTIVITY.md, so any later session can pick it up."),
      make("p", {}, "\u00a0"), rows(a.map((e) => opener(e.title, `${e.id} · ${clock(Date.parse(e.at.replace(" ", "T") + ":00Z") / 1000)}`, "", [make("p", {className: "lead"}, e.Summary || ""), ...explained(e, ["What", "Why", "How", "Result", "Files"])])))];
  },
  account() {
    const form = $("#first").cloneNode(true);
    form.removeAttribute("id"); form.hidden = false; $("p", form).remove(); $("button", form).textContent = "Change password";
    form.onsubmit = (e) => savePassword(e, () => { form.reset(); note(form, "Password changed. Any other device has been signed out.", true); });
    return [make("h1", {}, "Account"), make("h2", {}, "Change password"), form, make("h2", {}, "This device"),
      make("button", {type: "button", className: "plain", onclick: async () => { await call("/api/logout", {}); sessionStorage.removeItem(TOKEN); data = null; gate("login"); }}, "Sign out")];
  },
};

Object.assign(screens, marketScreens);
const PROJECT = ["overview", "live", "history", "roadmap", "account"];
let shown = "";

function render() {
  if (!data) return;
  const name = screens[location.hash.slice(1)] ? location.hash.slice(1) : "market", root = $("#screen"), inner = PROJECT.includes(name);
  const mark = (a, on) => on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  for (const a of document.querySelectorAll("header nav a")) mark(a, a.hash === "#" + name || (a.hash === "#overview" && inner));
  for (const a of document.querySelectorAll("#inner a, footer a")) mark(a, a.hash === "#" + name);
  // a refresh must not close what someone has open, nor take the keyboard away from where they are
  const same = shown === name, stops = () => [...root.querySelectorAll("a, button, input, summary")];
  const open = new Set(same ? [...root.querySelectorAll("details[open]")].map((d) => d.dataset.key) : []), at = same ? stops().indexOf(document.activeElement) : -1;
  root.replaceChildren(...screens[name]());
  for (const d of root.querySelectorAll("details")) if (open.has(d.dataset.key)) d.open = true;
  if (at >= 0) stops()[at]?.focus({preventScroll: true});
  shown = name;
  $("#inner").hidden = !inner; $("#gate").hidden = true; $("#app").hidden = false;
}

function note(form, words, ok = false) { const p = $(".problem", form); p.textContent = words; p.classList.toggle("ok", ok); }
function gate(which) { $("#app").hidden = true; $("#gate").hidden = false; $("#login").hidden = which !== "login"; $("#first").hidden = which !== "first"; $(`#${which} input:not([hidden])`).focus(); }

async function refresh(first = false) {
  if (!sessionStorage.getItem(TOKEN)) return gate("login");
  try {
    const reply = await call("/api/snapshot");
    if (reply.status === 401) return gate("login");
    if (reply.status === 503 && !data) { gate("login"); return note($("#login"), "Signed in, but no data has arrived yet. Try again in a minute."); }
    if (reply.must_change) return gate("first");
    if (reply.status !== 200) throw new Error();
    data = reply; asked = Date.now(); failed = false;
    if (first || !$("#screen").contains(document.activeElement) || document.activeElement.tagName !== "INPUT") render();  // never wipe something half typed
  } catch { failed = true; if (!data) { gate("login"); note($("#login"), "BinduFlux can't be reached. Check your connection and try again."); } }
  const late = data && (failed || Date.now() / 1000 - data.at > 120);
  $("#stale").hidden = !late;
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
addEventListener("hashchange", () => { render(); scrollTo(0, 0); $("#screen").focus({preventScroll: true}); });
setInterval(() => { if (data && !document.hidden) refresh(); }, 30000);
document.addEventListener("visibilitychange", () => { if (data && !document.hidden) refresh(); });
refresh(true);
