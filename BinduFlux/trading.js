"use strict";
// The Live screen: BinduFlux AI trading at Delta, with play money (a rehearsal) or real money, each with a switch of its own.
// It only shows what the trader reports and leaves requests for it. The trader checks every request itself, also the code from the phone.
const DESK = {demo: "Play money", real: "Real money"};
const MARKET_NAMES = {BTC: "Bitcoin", ETH: "Ether", future: "Futures", option: "Options"};
const LIMITS = [["trade", "Most one trade may lose, in % of the amount", "at most 1"], ["day", "Stop for the day after losing, in %", "at most 3"], ["total", "Switch off after losing in all, in %", "at most 20"]];
let deals = null, desk = null, drafts = {}, sure = null, sentAsk = null, dealsBusy = false, dealsWrong = "";

const paisa = (n) => (Number(n) < 0 ? "\u2212" : "") + "\u20b9" + Math.abs(Number(n)).toLocaleString("en-IN", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const rupees = (n) => "\u20b9" + Number(n).toLocaleString("en-IN");
const plusMinus = (n) => n === null || n === undefined ? "not known now" : (Number(n) > 0 ? "+" : "") + paisa(n);
const typing = () => document.activeElement?.tagName === "INPUT" && document.activeElement.type === "text" && $("#screen").contains(document.activeElement);

async function readDeals() {
  if (dealsBusy) return;
  dealsBusy = true;
  try {
    const got = await call("/api/live");
    if (got.status === 401) return gate("login");
    if (got.must_change) return gate("first");
    if (got.status === 404) dealsWrong = "Live trading works on the website only, not on this computer's own page.";
    else if (got.status !== 200) throw new Error();
    else { deals = got; dealsWrong = ""; }
  } catch { dealsWrong = "The Live page can't be reached now. If you need to stop at once, use Delta's own app: close the positions there and delete the key."; } finally { dealsBusy = false; }
  if (data && shown === "trading" && !typing()) render();
}
setInterval(() => { if (data && shown === "trading" && !document.hidden) readDeals(); }, 5000);

async function order(what, more = {}) {
  sure = null;
  sentAsk = {desk, what, id: null, at: Date.now(), wrong: ""};
  try {
    const got = await call("/api/live", {desk, do: what, ...more});
    if (got.status === 401) return gate("login");
    if (got.ok) sentAsk.id = got.id; else sentAsk.wrong = got.error || "It was not accepted.";
  } catch { sentAsk.wrong = "It did NOT arrive. Check your connection and press again."; }
  if (drafts[desk]) drafts[desk].code = "";
  render(); readDeals();
}

// What became of the last thing that was pressed.
function outcome(d) {
  const mine = sentAsk && sentAsk.desk === desk ? sentAsk : null, answer = mine?.id && d.answers.find((a) => a.id === mine.id);
  if (!mine) return null;
  const words = mine.wrong || (answer ? answer.text : Date.now() - mine.at > 60000 ? "The trader has not answered for a minute. Your request waits for it. To stop at once, use Delta's own app" : "Sent. The trader answers within about ten seconds");
  return make("p", {className: "tr-answer " + (mine.wrong || (answer && !answer.ok) ? "bad" : answer ? "good" : ""), role: "status"}, words + (words.endsWith(".") ? "" : "."));
}

// A button that acts at the second press, so that nothing happens by accident.
function careful(key, words, again, kind, act) {
  const b = make("button", {type: "button", className: kind, onclick: () => { if (sure === key) return act(); sure = key; render(); setTimeout(() => { if (sure === key) { sure = null; if (shown === "trading" && !typing()) render(); } }, 6000); }}, sure === key ? again : words);
  return b;
}

function draft(d) {
  return drafts[desk] ??= {amount: Number(d.amount) ? String(Number(d.amount)) : desk === "demo" ? "100000" : "50000", ...Object.fromEntries(LIMITS.map(([k]) => [k, String(Number(d.limits[k]))])), ...d.markets, tiny: d.tiny, code: ""};
}
function field(f, key, label, hint, more = {}) {
  const box = make("input", {type: "text", inputMode: "decimal", autocomplete: "off", value: f[key], oninput: () => { f[key] = box.value; }, ...more});
  return make("label", {}, label, hint ? make("small", {}, hint) : null, box);
}
function tick(f, key, label, hint) {
  const box = make("input", {type: "checkbox", checked: f[key], onchange: () => { f[key] = box.checked; }});
  return make("label", {className: "tr-tick"}, box, make("span", {}, label, hint ? make("small", {}, hint) : null));
}
const plain = (v) => String(v).replace(/[\s,\u20b9%]/g, "");
function wishes(f) {
  const yes = (v) => v ? "yes" : "no";
  return {amount: plain(f.amount), ...Object.fromEntries(LIMITS.map(([k]) => [k, plain(f[k])])), ...Object.fromEntries(Object.keys(MARKET_NAMES).map((k) => [k, yes(f[k])])), tiny: yes(f.tiny), code: plain(f.code)};
}
const codeField = (f) => field(f, "code", "6-digit code from your authenticator app", null, {inputMode: "numeric", maxLength: 7, className: "tr-code"});

function settings(d, words, what, kind) {
  const f = draft(d), extra = make("details", {className: "tr-extra"}, make("summary", {}, "Limits and markets"),
    ...LIMITS.map(([k, label, hint]) => field(f, k, label, hint)), make("div", {className: "tr-ticks"}, ...Object.entries(MARKET_NAMES).map(([k, n]) => tick(f, k, n))));
  extra.dataset.key = "limits";
  return make("form", {className: "tr-form", onsubmit: (e) => { e.preventDefault(); order(what, wishes(f)); }},
    field(f, "amount", "Amount to trade with, in rupees", "from \u20b910,000 to \u20b920,00,000. It must be in the Delta account"),
    tick(f, "tiny", "Smallest size only", "One contract at a time, whatever the amount. Good for the first days"),
    extra, codeField(f), make("button", {className: kind}, words));
}

function setUp(d) {
  const steps = [[d.ready, desk === "demo" ? "A key of Delta's practice site" : "A key of your real Delta account"], [d.phone, "Your authenticator app"]];
  return make("section", {}, make("h2", {}, "Two things are needed first"), rows(steps.map(([ok, words]) => row(words, "", ok ? tag("good", "Ready") : tag("doing", "Missing")))),
    make("p", {className: "lead"}, "Both are set up once, in the Terminal of your Mac. Never send a key in a chat, and never type one on this page."));
}

function openTrades(d) {
  return d.trades.length ? rows(d.trades.map((t) => row(`${t.name}, ${COIN[t.coin] || t.coin}`,
    `${count(t.lots)} ${t.lots === 1 ? "contract" : "contracts"}, since ${clock(t.opened)}. At most ${paisa(t.risk)} at risk.${t.line ? ` Loss line at Delta: ${money(t.line)}.` : ""}${t.expiry ? ` Ends ${clock(t.expiry)}.` : ""}`,
    make("div", {className: "tr-side"}, make("b", {className: "num"}, plusMinus(t.now)), t.closing ? tag("doing", "Closing") : careful("close " + t.id, "Close", "Press again to close", "plain", () => order("close", {trade: t.id})))))) : make("p", {className: "soft"}, d.on ? "None now. It copies the next trade that practice opens." : "None.");
}

function record(d) {
  const done = d.closed, won = done.filter((t) => Number(t.made) > 0).length;
  return facts([["Closed trades", count(d.count)], ["Won", done.length ? `${won} of ${done.length}` : "none yet"], ["Result of all, after fees", plusMinus(d.made)], ["Fees paid", paisa(done.reduce((sum, t) => sum + Number(t.fees), 0))], d.gap !== null && d.gap !== undefined ? ["Difference to Delta's own money count", paisa(d.gap)] : null]);
}

// The list for a tax adviser. A cell that a spreadsheet could take for a formula gets a mark in front.
function csv(d) {
  const cell = (v) => { const s = String(v ?? ""); return `"${(/^[=+@]|^-(?![\d.])/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`; }, stamp = (s) => new Date(s * 1000).toISOString();
  const lines = [["Opened (UTC)", "Closed (UTC)", "Trade", "Coin", "Contracts", "Contract size", "Result in rupees after fees", "Fees in rupees", "Reason", "Delta contracts", "Version"], ...d.closed.map((t) => [stamp(t.opened), stamp(t.closed), t.name, t.coin, t.lots, t.lot, t.made, t.fees, t.reason, t.legs.map((l) => l[0]).join(" "), t.version])];
  const link = make("a", {href: URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(cell).join(",")).join("\r\n")], {type: "text/csv"})), download: `binduflux-${desk}-trades.csv`});
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function trading() {
  if (!deals) { readDeals(); return dealsWrong ? [make("h1", {}, "Live trading"), make("p", {className: "problem"}, dealsWrong)] : [make("h1", {}, "Live trading"), make("p", {className: "soft loading", role: "status"}, "Asking the trader.")]; }
  const all = deals.desks;
  if (!all) return [make("h1", {}, "Live trading"), make("p", {className: "lead"}, "The trader has not reported yet. It starts with the next installation on the server.")];
  desk ??= all.real.on || all.real.trades.length ? "real" : "demo";
  const d = all[desk], quiet = deals.now - d.at, real = desk === "real", choice = make("div", {className: "choose", role: "group", ariaLabel: "Which money"},
    ...Object.entries(DESK).map(([id, words]) => { const b = make("button", {type: "button", onclick: () => { desk = id; sure = null; render(); }}, `${words}: ${all[id].on ? all[id].paused ? "paused" : "ON" : "off"}`); b.setAttribute("aria-pressed", id === desk); return b; }));
  const state = d.closing ? "closing everything" : !d.on ? "off" : d.paused ? "paused" : d.stops.length ? "on, but holding back" : "on";
  const out = [make("p", {className: "tr-mark " + desk}, real ? "REAL MONEY" : "PLAY MONEY"), make("h1", {}, `${DESK[desk]}: ${state}`), choice,
    make("p", {className: "lead"}, `BinduFlux AI's practice account goes on the same whether this is on or off. ${real ? "Here its new trades are copied to your Delta account with real money. More than half of its trades are expected to lose, and no profit is proven." : "Here its new trades are rehearsed on Delta's practice site, where no real money exists."}`)];
  if (dealsWrong) out.push(make("p", {className: "problem"}, dealsWrong));
  if (quiet > 150) out.push(make("p", {className: "problem"}, `The trader was last heard of ${span(quiet)} ago. What you see is from then. Loss lines of futures lie at Delta and still work.`));
  if (d.why && !d.on) out.push(make("p", {className: "tr-answer"}, `Last switched off because ${d.why}.`));
  out.push(outcome(d));
  if (d.on || d.trades.length) {
    if (d.stops.length) out.push(make("div", {className: "tr-stops"}, make("b", {}, "Nothing new is opened, because:"), make("ul", {}, ...d.stops.map((s) => make("li", {}, s)))));
    out.push(facts([["Amount", rupees(d.amount)], ["Today", plusMinus(d.today)], ["Since it was switched on", plusMinus(d.result), d.since ? clock(d.since) : null], ["Size", d.tiny ? "smallest" : "by your limits"]]));
    const f = draft(d);
    out.push(make("div", {className: "tr-buttons"}, d.on && !d.paused ? make("button", {type: "button", className: "plain", onclick: () => order("pause")}, "Pause") : null,
      careful("stop", "Stop and close all", "Press again: close everything now", "", () => order("stop"))));
    if (d.paused) out.push(make("form", {className: "tr-form", onsubmit: (e) => { e.preventDefault(); order("resume", {code: plain(f.code)}); }}, codeField(f), make("button", {}, "Go on")));
  }
  if (!d.on && !d.trades.length) {
    if (!d.ready || !d.phone) out.push(setUp(d));
    else out.push(make("section", {}, make("h2", {}, real ? "Enable BinduFlux AI with real money" : "Start a rehearsal"),
      real ? make("div", {className: "tr-stops"}, make("b", {}, "What the rehearsal shows so far"), make("p", {}, all.demo.count ? `${count(all.demo.count)} trades closed on the practice site, result ${plusMinus(all.demo.made)}.` : "No trade has been closed on the practice site yet. You decide, but we advise to rehearse at least seven days first.")) : null,
      settings(d, real ? "Enable BinduFlux AI, real money" : "Enable BinduFlux AI, play money", "on", real ? "tr-real" : "")));
  }
  out.push(make("h2", {}, "Open trades"), openTrades(d));
  if (d.on) {
    const change = make("details", {className: "tr-extra"}, make("summary", {}, "Change the amount or the limits"), make("p", {className: "soft"}, "Lowering needs no code. Raising does. It counts for new trades."), settings(d, "Save", "set", ""));
    change.dataset.key = "change"; out.push(change);
    if (!real) {
      const f = draft(d), one = (kind, words) => make("button", {type: "button", className: "plain", onclick: () => order("test", {kind, code: plain(f.code)})}, words);
      const box = make("details", {className: "tr-extra"}, make("summary", {}, "Try a test trade"), make("p", {className: "soft"}, "One contract with play money. It closes by itself after two minutes, so you see every step."), make("div", {className: "tr-form"}, codeField(f), make("div", {className: "tr-buttons"}, one("future", "Test a future"), one("option", "Test an option spread"))));
      box.dataset.key = "test"; out.push(box);
    }
  }
  out.push(make("h2", {}, "Results"), record(d));
  if (d.closed.length) out.push(rows([...d.closed].reverse().slice(0, 20).map((t) => row(`${t.name}, ${COIN[t.coin] || t.coin}`, `${clock(t.closed)}. Reason: ${t.reason}. Fees ${paisa(t.fees)}`, make("b", {className: "num"}, plusMinus(t.made))))), make("p", {}, make("button", {type: "button", className: "plain", onclick: () => csv(d)}, "Download the trades (CSV)")));
  out.push(make("h2", {}, "Everything it did"), d.log.length ? make("ol", {className: "tr-log"}, ...[...d.log].reverse().map((r) => make("li", {}, make("time", {className: "num"}, clock(r.at)), make("span", {}, r.what)))) : make("p", {className: "soft"}, "Nothing yet."));
  return out.filter(Boolean);
}
