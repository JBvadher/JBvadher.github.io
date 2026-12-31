"use strict";
// The market screens. Every number comes from the engine (src/binduflux/market); nothing is worked out or judged here.
let coin = "BTC", horizon = "medium", risk = 100, topic = "All", every = false, picked = null, choice = null, thought = -1, part = "angles", date = null, playing = 0;
const COIN = {BTC: "Bitcoin", ETH: "Ether"};
const usd = (n) => "$" + Number(n).toLocaleString("en-US", {maximumFractionDigits: Math.abs(n) >= 5000 ? 0 : Math.abs(n) >= 100 ? 1 : 2});
const cents = (n) => "$" + Number(n).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const share = (n, places = 0) => (n * 100).toFixed(places) + "%";
const change = (n, places = 1) => n === null || n === undefined ? "no data" : (n >= 0 ? "+" : "\u2212") + Math.abs(n * 100).toFixed(places) + "%";
const when = (s) => ist(s, {weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit"}) + " IST";
const two = (...kids) => make("div", {className: "two"}, ...kids);
const folds = (items) => { const list = rows(items); list.classList.add("folds"); return list; };  // rows that open, with a chevron
const small = (words) => words[0].toLowerCase() + words.slice(1);
const heading = (words, note) => make("div", {className: "heading"}, make("h2", {}, words), note ? make("p", {className: "lead"}, note) : null);
const facts = (pairs) => make("dl", {className: "facts num"}, ...pairs.filter(Boolean).map(([k, v, more]) => make("div", {}, make("dt", {}, k), make("dd", {}, v, more ? make("small", {}, more) : null))));
const SIDE = {long: "Long", short: "Short"};
const TRUST = {"Good": ["good", "Trust: good"], "Fair": ["doing", "Trust: fair"], "Not proven": ["", "Not proven"]};
const GRADE = {strong: "Strong evidence", fair: "Fair evidence", watch: "Pointed the right way, but failed a rule", dropped: "Failed the test"};
const CREDITS = [
  ["alternative.me", "https://alternative.me/crypto/fear-and-greed-index/", "The Fear and Greed index"],
  ["CoinGecko", "https://www.coingecko.com/", "Data provided by CoinGecko: the size of the whole crypto market"],
  ["Coin Metrics", "https://www.talos.com/our-solutions/data/community-resources", "Network activity and value. Community data under the CC BY-NC 4.0 licence, not for commercial use"],
  ["DefiLlama", "https://defillama.com/stablecoins", "The amount of digital dollars. For personal, non-commercial use"],
  ["US Treasury", "https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics", "US interest rates"],
  ["Board of Governors of the Federal Reserve System", "https://www.federalreserve.gov/data.htm", "The dollar, the Fed's balance sheet, money supply and meeting dates"],
  ["Federal Reserve Bank of New York", "https://www.newyorkfed.org/markets/desk-operations/reverse-repo", `Cash left overnight at the Fed. \u00a9 ${new Date().getUTCFullYear()} Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org`],
  ["US Office of Financial Research", "https://www.financialresearch.gov/financial-stress-index/", "The financial stress index"],
  ["US Bureau of Labor Statistics", "https://www.bls.gov/schedule/", "Dates of the inflation and jobs reports"],
  ["US Bureau of Economic Analysis", "https://www.bea.gov/news/schedule", "Dates of the growth and spending reports"]];
const view = () => data.market.coins[coin];

// ------------------------------------------------------------------ pieces
const tight = () => innerWidth < 860;
const link = (href, words, act) => make("a", {href, onclick: act || null}, words);
// Longer explanations live in a drawer: from the side on a laptop, from below on a phone. It is built only when someone opens it.
const drawers = new Map();
function more(words, key, title, body) {
  drawers.set(key, [title, body]);
  const b = make("button", {type: "button", className: "more-in", onclick: () => openSheet(key)}, words);
  b.dataset.more = key;
  return b;
}
const buttons = (...kids) => make("div", {className: "act"}, ...kids);
// One idea with its picture. On a phone each fills the screen; on a laptop they are wide bands.
function scene(id, name, kind, ...kids) { const box = make("section", {className: "scene " + kind, id: "s-" + id}, ...kids); box.dataset.name = name; return box; }
const talk = (...kids) => make("div", {className: "talk"}, ...kids);
const chooser = (label, items, chosen, act) => make("div", {className: "choose", role: "group", ariaLabel: label}, ...items.map(([id, words]) => { const b = make("button", {type: "button", onclick: () => { act(id); render(); }}, words); b.setAttribute("aria-pressed", id === chosen); return b; }));
const horizons = () => chooser("Time frame", view().frames.map((f) => [f.id, f.name.replace("Next ", "")]), horizon, (id) => { horizon = id; picked = null; });
const frameNow = () => view().frames.find((f) => f.id === horizon);

const ARROW = {Up: "\u25B2", Down: "\u25BC", Sideways: "\u25C6"};
function trendLanes(list) {
  const said = list.map((t) => `${t.chart}: ${t.now || "no data"}`).join(", ");
  return make("section", {className: "lanes"}, make("h2", {}, "Trend on each chart"), stage("currents", currents, list, `${said}.`, "currents"),
    make("ul", {className: "trend"}, ...list.map((t) => make("li", {className: t.now ? t.now.toLowerCase() : ""}, make("i", {ariaHidden: "true"}, t.now ? ARROW[t.now] : ""), make("b", {}, t.now || "No data"), make("span", {}, t.chart)))));
}

// One day of elephant trades: large orders on Bybit, heard live by BinduFlux AI's listener, beside the price of each minute.
const dollars = (x) => x >= 1e6 ? `$${(x / 1e6).toFixed(1)} million` : `$${Math.round(x / 1000)},000`;
const short = (x) => x >= 1e6 ? `$${(x / 1e6).toFixed(1)}m` : `$${Math.round(x / 1000)}k`, big = (x) => tight() ? short(x) : dollars(x);
const moved = (x) => x === 0 ? "0.00%" : `${x > 0 ? "\u25B2 +" : "\u25BC \u2212"}${Math.abs(x).toFixed(2)}%`;
function elephantScene(v) {
  const b = data.market.brain, e = b && b.elephants && b.elephants[coin], whole = e && e.to - e.from > 85500, heard = b && b.listening, hour = (t, exact = true) => ist(t, {hour: "numeric", minute: exact ? "2-digit" : undefined});
  const title = make("h1", {}, !e || whole ? `${COIN[coin]}'s elephant trades, last 24 hours` : `${COIN[coin]}'s elephant trades since ${hour(e.from)} IST`);
  if (!e || !e.price) return [title, make("p", {className: "problem"}, "No elephant trades can be shown: nobody has listened to the large orders yet.")];
  const out = make("output", {className: "impact num"}), cell = (name, ...kids) => make("div", {}, make("small", {}, name), ...kids);
  const later = (q, k, minutes) => cell(minutes === 60 ? "1 hour later" : `${minutes} min later`, make("b", {}, q.after[k] !== null ? moved(q.after[k]) : q.t + minutes * 60 > e.to - 120 ? "not yet" : "no data"));
  const amount = (worth, way) => make("b", {className: way > 0 ? "up" : "down"}, `${big(worth)} ${way > 0 ? "bought" : "sold"}`), sides = (q) => [q.bought ? amount(q.bought, 1) : null, q.sold ? amount(q.sold, -1) : null].filter(Boolean);
  // every single trade of the minute, when the listener has kept them all; before that only the sums are known
  const each = (q) => q.count < 2 ? [] : q.each.length === q.count ? [make("ol", {className: "each"}, ...q.each.map(([t, way, worth, price]) => make("li", {}, make("span", {}, ist(t, {hour: "numeric", minute: "2-digit", second: "2-digit"})), amount(worth, way), make("span", {}, `at ${usd(price)}`))))]
    : q.count === 2 && q.bought && q.sold ? [make("p", {className: "soft"}, "One trade bought and one sold. Their seconds were not kept yet at that time.")]
    : [make("p", {className: "soft"}, `${q.count} trades, known only as sums: each single one was not kept yet at that time.`)];
  const beside = (q, all) => all.length < 2 ? [] : [make("div", {className: "touching"}, make("small", {}, `${all.length} dots touch here`), ...all.map((o) => { const b = make("button", {type: "button", onclick: () => stages.get("elephants").art.choose(o.t)}, make("span", {}, hour(o.t)), ...[[o.bought, 1], [o.sold, -1]].filter(([x]) => x).map(([x, way]) => make("b", {className: way > 0 ? "up" : "down"}, short(x)))); b.setAttribute("aria-pressed", o === q); return b; }))];
  const tell = (q, all = []) => { out.replaceChildren(...(q ? [cell(`${clock(q.t)}${q.count > 1 ? `, ${q.count} trades` : ""}`, ...sides(q)), cell("Price then", make("b", {}, q.price === null ? "not in yet" : usd(q.price))), ...[5, 15, 60].map((n, k) => later(q, k, n)), ...each(q), ...beside(q, all)] : [make("p", {}, "No elephant trade in this time.")])); const mine = $("[aria-pressed=true]", out); if (mine) mine.parentNode.scrollLeft = mine.offsetLeft - mine.parentNode.offsetLeft - 90; };
  const zoom = (words, name, k) => make("button", {type: "button", className: "more-in", ariaLabel: name, onclick: () => stages.get("elephants").art.closer(k)}, words);
  const about = make("output", {className: "zone-told", hidden: true}), z = e.zones, closed = (q) => [[q.longs, "longs"], [q.shorts, "shorts"]].filter(([x]) => x).map(([x, who]) => `${big(x)} of ${who}`).join(" and ");
  const tellZone = (q) => { about.hidden = !q; out.hidden = Boolean(q); about.replaceChildren(...(q ? q.kind === "session" ? [make("b", {}, SESSION[q.who]), make("span", {className: "num"}, `${spell(q.from, q.to)}.`), make("span", {}, sessionMeans(q.who, e.sessions))] : q.kind === "forced" ? [make("b", {}, `Forced closing, ${hour(q.t)}`), make("span", {}, `The exchange closed ${closed(q)} within this minute, because their losses had grown too large.`)] : [make("b", {}, zoneName(q)), make("span", {className: "num"}, `${zoneWhere(q)}, ${zoneAway(q)}.`), make("span", {}, zoneMeans(q))] : [])); };
  const has = (id) => id === "forced" ? e.forced && e.forced.length : id === "sessions" ? e.sessions && e.sessions.bands.length : z && (id === "volume" ? z.volume : id === "levels" ? z.levels.length : z.zones.some((q) => (q.kind === "gap") === (id === "gaps")));
  const show = make("div", {className: "layers", role: "group", ariaLabel: "Show in the chart"}, ...LAYERS.filter(([id]) => has(id)).map(([id, words]) => { const b = make("button", {type: "button", onclick: () => { layersOn = layersOn.includes(id) ? layersOn.filter((n) => n !== id) : [...layersOn, id]; try { localStorage.setItem("bf-chart", JSON.stringify(layersOn)); } catch { /* private window: it holds until the page closes */ } b.setAttribute("aria-pressed", layersOn.includes(id)); stages.get("elephants").art.layers(layersOn); }}, make("i", {ariaHidden: "true", className: id}), words); b.setAttribute("aria-pressed", layersOn.includes(id)); return b; }),
    z ? more("What they mean", "zones", "Zones and levels", () => zoneList(e)) : null);
  const box = make("div", {className: "herd-box"}, stage("elephants", elephants, {...e, key: coin, show: usd, time: hour, money: short, tell, name: zoneName, tellZone},
    `${COIN[coin]}, ${clock(e.from)} to ${clock(e.to)}: ${e.count} elephant trades, ${dollars(e.bought)} bought and ${dollars(e.sold)} sold.`, "elephants"), show.children.length ? show : null, about, out);
  stages.get("elephants").art.layers(layersOn);
  const q = e.record.find((r) => r.minutes === 15), usual = (n) => n === null ? "" : ` Any time: ${n} in 100.`, name = (r) => r.minutes === 60 ? "One hour later" : `${r.minutes} minutes later`;
  const record = () => [make("p", {}, "How often price went the way of the trade, beside how often it went that way after any minute of the same day. If the two are alike, the trades told nothing. A minute with buying and selling goes to the larger side."),
    rows(e.record.flatMap((r) => [row(`${name(r)}: higher after a buy`, r.up === null ? "Too little of the day is known to compare." : `After any minute: ${r.up} in 100. Usual move: ${r.usual.toFixed(2)}%.`, make("span", {className: "num"}, `${r.rose[0]} of ${r.rose[1]}`)), row(`${name(r)}: lower after a sell`, r.down === null ? "Too little of the day is known to compare." : `After any minute: ${r.down} in 100.`, make("span", {className: "num"}, `${r.fell[0]} of ${r.fell[1]}`))])),
    make("p", {className: "soft"}, "A few trades in one day prove nothing. In an earlier project 145,230 large trades did not predict price after costs.")];
  return [title, heard !== "yes" ? make("p", {className: "problem"}, `The listening has stopped: ${heard}. What you see ends there.`) : null, box,
    make("div", {className: "act"}, ...[[1, "1 hour"], [4, "4 hours"], [24, "Day"]].map(([n, words]) => make("button", {type: "button", className: "more-in", ariaLabel: `Show ${n === 24 ? "the whole day" : words}`, onclick: () => stages.get("elephants").art.span(n * 3600)}, words)), zoom("+", "Zoom in", 2), zoom("\u2212", "Zoom out", 0.5), make("button", {type: "button", className: "more-in", onclick: () => stages.get("elephants").art.again()}, "Play the day again"), more("Did they move price?", "record", "Did they move price?", record), more("How to read this", "guide", "How to read this", guide), more("In short", "brief", "In short", () => [rows(v.brief.map((x) => row(x.topic, x.text)))])),
    make("ul", {className: "herd num"}, make("li", {className: "up"}, make("b", {}, big(e.bought)), "bought"), make("li", {className: "down"}, make("b", {}, big(e.sold)), "sold"),
      make("li", {}, make("b", {}, `${q.rose[0]} of ${q.rose[1]}`), `buys: price higher 15 min later.${usual(q.up)}`), make("li", {}, make("b", {}, `${q.fell[0]} of ${q.fell[1]}`), `sells: price lower 15 min later.${usual(q.down)}`))].filter(Boolean);
}

// The quiet layer of the chart: what each thing is called, and what traders make of it. Where they lie is the engine's.
const LAYERS = [["blocks", "Blocks"], ["volume", "Volume"], ["levels", "Levels"], ["sessions", "London and New York"], ["gaps", "Gaps"], ["forced", "Forced closings"]];
const LEVEL = {average: ["Average price today", "Average", "The average price paid since the day began, at 5:30 am IST."], open: ["Start of the day", "Day start", "The price when the day began, at 5:30 am IST."],
  yesterday_high: ["Yesterday's high", "Yest. high", "The highest price of yesterday. Many orders often wait just above it."], yesterday_low: ["Yesterday's low", "Yest. low", "The lowest price of yesterday. Many orders often wait just below it."],
  last_week_high: ["Last week's high", "Week high", "The highest price of last week, Monday to Sunday."], last_week_low: ["Last week's low", "Week low", "The lowest price of last week, Monday to Sunday."]};
const zoneName = (q, brief) => q.kind === "order" ? (q.side === "buy" ? "Buyers' order block" : "Sellers' order block").replace(brief ? " order" : "\n", "") : q.kind === "breaker" ? "Breaker block" : q.kind === "gap" ? "Open gap" : q.kind === "busy" ? (brief ? "High volume" : "High volume node") : q.kind === "thin" ? (brief ? "Low volume" : "Low volume node") : LEVEL[q.name || q.id][brief ? 1 : 0];
const visits = (n) => n ? ` Price has come back to it ${n === 1 ? "once" : `${n} times`} since.` : " Price has not come back to it yet.";
const zoneMeans = (q) => q.kind === "order" ? `The last ${q.side === "buy" ? "fall before a strong rise" : "rise before a strong fall"}. Many traders expect ${q.side === "buy" ? "buyers" : "sellers"} here again.${visits(q.touched)}`
  : q.kind === "breaker" ? `A block of ${q.side === "buy" ? "sellers" : "buyers"} that price broke through. Many traders now expect ${q.side === "buy" ? "buyers" : "sellers"} here.${visits(q.touched)}`
  : q.kind === "gap" ? `Price ${q.side === "buy" ? "rose" : "fell"} so fast that it skipped these prices. Many traders expect it to come back and fill them.`
  : q.kind === "busy" ? "Much money changed hands here in the last 24 hours. Many traders expect price to slow down here." : q.kind === "thin" ? "Little money changed hands here in the last 24 hours. Many traders expect price to pass quickly." : LEVEL[q.name || q.id][2];
const zoneWhere = (q) => q.low !== undefined ? `${usd(q.low)} to ${usd(q.high)}` : usd(q.price), zoneAway = (q) => q.away === 0 ? "price is here now" : `${Math.abs(q.away).toFixed(2)}% ${q.away > 0 ? "above" : "below"}`;
let layersOn = (() => { try { const kept = JSON.parse(localStorage.getItem("bf-chart")); return Array.isArray(kept) ? kept.filter((n) => LAYERS.some(([id]) => id === n)) : null; } catch { return null; } })() || ["blocks", "volume", "levels", "sessions"];
const SESSION = {both: "London and New York together", london: "Only London", new_york: "Only New York"};
const spell = (from, to) => `${ist(from, {weekday: "short", hour: "numeric", minute: "2-digit"})} to ${ist(to, {hour: "numeric", minute: "2-digit"})} IST`;
const larger = (s) => s.size === null ? "" : ` On working days of three past years, moves in these hours were ${Math.abs(Math.round(100 * s.size))}% ${s.size >= 0 ? "larger" : "smaller"} than usual, up or down.`;
const sessionMeans = (who, s) => who === "both" ? `The offices of both cities are at work.${larger(s)}` : `The offices of ${who === "london" ? "London are at work, those of New York are not" : "New York are at work, those of London are not"}.`;
function zoneList(e) {
  const z = e.zones, v = z.volume, s = e.sessions, all = [...z.zones, ...z.levels.map((l) => ({...l, kind: "level"})), ...(v ? [...v.busy.map(([price, away]) => ({kind: "busy", price, away})), ...v.thin.map(([price, away]) => ({kind: "thin", price, away}))] : [])];
  const at = (q) => q.low !== undefined ? (q.low + q.high) / 2 : q.price, line = (q) => make("li", {}, make("div", {}, make("b", {}, zoneName(q)), make("small", {}, zoneMeans(q))), make("span", {className: "num"}, zoneWhere(q), make("small", {}, zoneAway(q))));
  all.sort((a, b) => at(b) - at(a));
  return [make("p", {}, "What lies above and below the price of now, from the highest to the lowest. These are the places that many traders watch. We have not tested whether price really turns there, so they are no signal, and BinduFlux AI does not use them."),
    make("ol", {className: "zones"}, ...all.filter((q) => at(q) > z.price).map(line), make("li", {className: "here"}, make("b", {}, "Price now"), make("span", {className: "num"}, usd(z.price))), ...all.filter((q) => at(q) <= z.price).map(line)),
    v ? make("p", {className: "num"}, `70% of the money of the last 24 hours changed hands between ${usd(v.value[0])} and ${usd(v.value[1])}, most of it around ${usd(v.most)}.`) : make("p", {className: "problem"}, "Too many minutes are missing to show where the money was traded."),
    s && s.next ? make("p", {className: "num"}, `${s.next[0] <= e.to ? "London and New York are at work together now" : "London and New York are next at work together"}: ${spell(...s.next)}.${larger(s)}`) : null,
    make("p", {className: "soft"}, "Blocks and gaps come from finished candles of 15 minutes over the last two days. Volume is Binance's future; each minute's money is spread over the prices of that minute, so a node is right to within a few dollars, not to the cent. London and New York are shown from 8 am to 5 pm on their own clocks, without weekends and holidays.")].filter(Boolean);
}

// Where the elephants' money of the day stands beside the price of now. The sums and the sentences are the engine's.
function pressureScene() {
  const b = data.market.brain, e = b && b.elephants && b.elephants[coin], p = e && e.pressure;
  if (!p) return null;
  const most = Math.max(p.above.bought, p.above.sold, p.below.bought, p.below.sold, 1);
  const part = (worth, way, behind) => { const bar = make("i", {ariaHidden: "true"}); bar.style.width = `${Math.max(worth ? 2 : 0, 100 * worth / most)}%`;
    return make("div", {className: `${way} ${behind ? "behind" : "ahead"}`}, make("p", {}, make("b", {className: "num"}, worth ? big(worth) : "Nothing"), ` ${way === "buy" ? "bought" : "sold"}`), make("div", {className: "load"}, bar), make("small", {}, behind ? "behind now" : "ahead now")); };
  return scene("pressure", "Pressure", "split", talk(make("h2", {}, "Pressure from the elephants"), make("p", {className: "say"}, p.say), make("p", {}, p.means),
      make("p", {className: "num"}, `Last hour: ${big(p.hour[0])} bought, ${big(p.hour[1])} sold.`),
      make("p", {className: "soft fine"}, `${e.to - e.from > 85500 ? "All elephant trades of the last 24 hours." : `All elephant trades since ${ist(e.from, {hour: "numeric", minute: "2-digit"})} IST.`} Nobody can see who still holds a trade, and we have not tested this as a signal.${p.unknown ? ` ${dollars(p.unknown)} is left out, because its price is not known.` : ""}`)),
    make("div", {className: "press"}, make("small", {className: "where"}, "Traded above the price of now"), part(p.above.bought, "buy", true), part(p.above.sold, "sell", false),
      make("p", {className: "now num"}, make("span", {}, `${COIN[coin]} now ${usd(p.price)}`)), part(p.below.bought, "buy", false), part(p.below.sold, "sell", true), make("small", {className: "where"}, "Traded below the price of now")));
}

// Every check of a time frame that has not failed the test, the strongest kind first. "counts" moves the score, "proven" passed the same test later (R-060), "early" pointed the right way but too weakly.
const KIND = {counts: "Counts in the score", proven: "Proven, but not in the score yet", early: "Early signs, too weak to count"}, KINDS = Object.keys(KIND);
function points(f) {
  const grade = (id) => data.market.guide[id].grade;
  const all = [...f.counted.map((id) => ["counts", id, f.checks[id]]), ...Object.entries(f.more || {}).filter(([id]) => ["strong", "fair"].includes(grade(id))).map(([id, c]) => ["proven", id, c]), ...Object.entries({...f.checks, ...f.more}).filter(([id]) => !f.counted.includes(id) && grade(id) === "watch").map(([id, c]) => ["early", id, c])];
  return all.map(([tier, id, c]) => ({tier, id, c, state: c.state, gone: c.state === null, g: data.market.guide[id]}));
}
const says = (p) => p.state === 1 ? p.g.long : p.state === -1 ? p.g.short : `${p.g.long}, or the opposite: neither`;
function galaxyPicture(f, key) {
  const all = points(f), of = (want) => all.filter((p) => p.state === want), long = of(1), low = of(-1), rest = all.filter((p) => !p.state), told = make("output", {className: "told"});
  const tell = (id) => { const p = all.find((o) => o.id === id); told.replaceChildren(...(p ? [make("b", {}, says(p)), make("span", {}, `${p.gone ? "No data right now" : p.c.now[0].toUpperCase() + p.c.now.slice(1)}. ${KIND[p.tier]}.`)] : [make("span", {}, `${rest.length} of ${all.length} say neither. Tap a star to read it.`)])); };
  return make("div", {className: "galaxy-box"}, stage(key, galaxies, {key: `${coin} ${f.id}`, long, short: low, idle: rest, score: f.score, lean: f.lean, tell}, `${long.length} of ${all.length} checks say Long, ${low.length} say Short, ${rest.length} say neither. Of those that count, ${f.long} say Long and ${f.short} Short.`, "galaxies"),
    make("div", {className: "tally num"}, ...[[long, "Long", f.long], [low, "Short", f.short]].map(([list, name, n]) => make("p", {}, make("b", {}, list.length), `say ${name}`, make("small", {}, `${n} of them ${n === 1 ? "counts" : "count"}`)))), told);
}

const HOW = {"Follow the trend, both ways": "Long above the 50-day average, short below it", "Hold only in uptrends": "Long above the 50-day average, otherwise out", "Buy dips": "Buy a sharp fall, hold a week", "Fade the range": "Buy the low edge, sell the high edge",
  "Hold the coin": "Buy and wait", "Collect funding": "Own the coin, short the future, collect the payments", "Sell volatility": "Sell options, betting on smaller moves than expected", "Buy volatility": "Buy options, betting on bigger moves than expected"};
function playbook(m) {
  const list = [...m.playbook].sort((a, b) => b.suited - a.suited || Math.abs(b.t) - Math.abs(a.t)), most = Math.max(...list.map((p) => Math.abs(p.t)), 1);
  const amount = (p) => p.name.endsWith("volatility") ? `${p.average >= 0 ? "+" : "\u2212"}${Math.abs(p.average).toFixed(1)} points` : `${change(p.average)} a month`;
  return make("ul", {className: "race"}, ...list.map((p) => { const bar = make("i", {ariaHidden: "true"}); bar.style.width = `${Math.max(2, Math.abs(p.t) / most * 50)}%`;
    return make("li", {className: p.suited ? "held" : "fell"}, make("div", {}, make("b", {}, p.name), make("small", {}, HOW[p.name])), make("span", {className: "track"}, bar), make("span", {className: "num"}, amount(p), make("small", {}, p.suited ? (Math.abs(p.t) >= 2 ? "Held up, clearly" : "Held up, weakly") : "Did not hold up"))); }));
}

function ladder(v) {
  const price = v.price, above = v.levels.filter((l) => l.price > price), below = v.levels.filter((l) => l.price <= price);
  const line = (l) => make("li", {}, make("span", {}, l.name), make("span", {className: "num"}, usd(l.price)), make("span", {className: "num soft"}, change(l.away)));
  return make("ol", {className: "ladder"}, ...above.map(line), make("li", {className: "here"}, make("span", {}, "Price now"), make("span", {className: "num"}, usd(price)), make("span", {})), ...below.map(line));
}

function optionFacts(o) {
  if (!o) return make("p", {className: "problem"}, "The worldwide options feed is out of date, so nothing is shown.");
  const gap = o.moved === null ? null : o.index - o.moved, near = o.term[0], far = o.term.findLast((t) => t.days < 100);
  const skew = (s) => s === null || s === undefined ? "no data" : `${s >= 0 ? "+" : "\u2212"}${Math.abs(s).toFixed(1)} points`;
  return rows([
    row("Swings expected over 30 days", o.place === null ? "" : `Higher than ${share(o.place)} of the last year`, make("span", {className: "num"}, `${o.index.toFixed(0)}% a year`)),
    row("Swings that actually happened", gap === null ? "" : Math.abs(gap) < 5 ? "Options are priced about right for recent moves" : gap > 0 ? "Options cost more than recent moves justify" : "Options cost less than recent moves would justify", make("span", {className: "num"}, o.moved === null ? "no data" : `${o.moved.toFixed(0)}% a year`)),
    row("Fear of a fall, next week", "How much dearer protection is than the same bet upward", make("span", {className: "num"}, skew(o.skew_week))),
    row("Fear of a fall, next month", "", make("span", {className: "num"}, skew(o.skew_month))),
    far ? row("Tomorrow against three months out", near.vol > far.vol + 2 ? "Traders expect the next days to be the wild part" : near.vol < far.vol - 2 ? "Traders expect calm first, more movement later" : "About the same", make("span", {className: "num"}, `${near.vol.toFixed(0)}% and ${far.vol.toFixed(0)}%`)) : null,
    row("Puts held for each call", "Below 1 means more bets on a rise than on a fall", make("span", {className: "num"}, o.puts_per_call_open === null ? "no data" : o.puts_per_call_open.toFixed(2))),
  ].filter(Boolean));
}

function todayBlock() {
  const t = data.market.today, next = data.market.events.find((e) => e.major && e.at > data.market.at), hour = t.hour - 1;
  const bigger = (n) => `${Math.round(Math.abs(n) * 100)}% ${n < 0 ? "smaller" : "bigger"}`;
  return rows([row(`${t.day}${t.weekend ? ", the weekend" : ""}`, "Compared with an average day. No weekday reliably points up or down: we tested all seven.", make("span", {className: "num"}, `moves ${bigger(t.size)}`)),
    row("This hour", "The busiest hours are 6:30 to 11:30 pm IST, when the US is trading", make("span", {className: "num"}, `moves ${bigger(hour)}`)),
    next ? row(next.name, `${when(next.at)}${next.size ? `. Moves that day are usually ${bigger(next.size)}` : ""}`, make("span", {className: "num"}, `in ${span(next.at - data.market.at)}`)) : null].filter(Boolean));
}

function guide() {
  return [make("ol", {},
    make("li", {}, "The golden point is always now: price now, the decision now, or a trade now. Teal is Long and orange is Short, everywhere."),
    make("li", {}, "The white line is the price of every minute. Each dot lies on it at the minute of an elephant trade, a very large order on the exchange Bybit. The bigger the dot, the more money. Green with an arrow up bought, red with an arrow down sold. A number means that several fell into the same minute: the green part was bought, the red part sold. The bars below show the same trades as amounts."),
    make("li", {}, "Tap a dot. The golden part of the line is the hour after it, and the numbers say how far price had moved 5, 15 and 60 minutes later. If dots touch, all of them are listed below the chart. Zoom with two fingers, or on a laptop by pinching the trackpad. Slide the chart sideways with one finger or the mouse, or push the frame in the small strip below it. Two quick taps zoom in."),
    make("li", {}, "The bars at the right edge show at which prices the elephants traded all day. Bright bars are trades that price has gone against since. The dotted golden line is the price of now."),
    make("li", {}, "Behind the line lie the places that many traders watch: order blocks, breaker blocks, prices where much or little was traded, and the high and low of yesterday and last week. Teal is a side for buyers, orange one for sellers. The name tags above the chart show when London and New York are at work, and the brightest one when both are. The buttons below the chart show or hide each kind. Tap a place to read what it means. None of them is tested as a signal."),
    make("li", {}, "A move after a trade is not proof that the trade caused it. Compare it with the usual move, and with how often price went the same way: 5 of 10 is a coin toss. In an earlier project 145,230 large trades did not predict price after costs. Bybit is one exchange, not the whole market. The price is Binance's future."),
    make("li", {}, "Look at the two galaxies. Each star is one check: teal says Long, orange says Short. Large stars with a white ring count: they hold the golden point on a thread and pull it to their side. Bright stars passed the same test today but don\u2019t pull yet. Small ones are early signs. Hollow stars between them say neither. Tap a star to read it."),
    make("li", {}, "Look at the trust label. Fair means a small edge on years the rules had not seen. Not proven means it has not beaten a coin toss, so use it as background. Only the 7-day view has shown an edge on years it had not seen."),
    make("li", {}, "Open Checklist to see both sides line by line, and the price at which each check changes its mind."),
    make("li", {}, "Open Trades for ideas priced on Delta India. If none passes every rule, the answer is to stand aside."),
    make("li", {}, "The pictures move when new numbers arrive, about once a minute. BinduFlux AI thinks everything through every 15 minutes. What moves in between is there to be looked at: it is not news."))];
}

// ------------------------------------------------------------------ trade ideas
const keyOf = (i) => `${i.coin} ${i.name} ${i.expiry}`;
function payoff(i) {
  const week = view().ranges.find((r) => r.days === 7), spot = Number(i.spot);
  return stage("terrain " + keyOf(i), terrain, {key: keyOf(i), curve: i.curve, spot, now: `now ${usd(spot)}`, low: week ? week.low : spot, high: week ? week.high : spot, even: i.even.map((e) => ({at: Number(e), words: usd(e)}))}, `Result by final price. Breaks even at ${i.even.map(usd).join(" and ")}.`, "terrain");
}
// A hundred marbles for the engine's chances. Between its lowest and its highest view the marbles are hollow.
function hundred(i) {
  const n = (x) => Math.round(x * 100), race = i.race, [a, b] = race ? race.target : i.chance, lost = race ? n(race.stop[0]) : 100 - n(b), rest = 100 - n(a) - lost;
  const bins = race ? [{name: "Target", n: n(a), kind: "good"}, {name: "Neither, or unsure", n: rest, kind: "maybe"}, {name: "Stop", n: lost, kind: "bad"}] : [{name: "Profit", n: n(a), kind: "good"}, ...(rest ? [{name: "Unsure", n: rest, kind: "maybe"}] : []), {name: "Loss", n: lost, kind: "bad"}];
  return stage("marbles " + keyOf(i), marbles, {key: keyOf(i) + bins.map((q) => q.n), bins}, `Of 100 such trades: ${bins.map((q) => `${q.n} ${q.name.toLowerCase()}`).join(", ")}.`, "marbles");
}

const ticked = (c) => make("li", {className: c.ok === true ? "yes" : c.ok === false ? "no" : "unknown"}, make("i", {className: "mark", ariaHidden: "true"}, c.ok === true ? "\u2713" : c.ok === false ? "\u2715" : "?"),
  make("div", {}, make("span", {className: "sr"}, c.ok === true ? "Passed: " : c.ok === false ? "Failed: " : "Unknown: "), c.text, make("small", {}, c.detail)));
const band = ([a, b], show) => show(a) === show(b) ? show(a) : `${show(a)} to ${show(b)}`;
const perHundred = (n) => { const whole = Math.round(n * 100); return whole ? `${whole < 0 ? "\u2212" : "+"}$${Math.abs(whole)}` : "$0"; };
const passed = (i) => i.checks.filter((c) => c.ok === true).length;

function ideaBody(i) {
  const lose = Number(i.lose), win = i.win === null ? null : Number(i.win), sized = make("p", {className: "sized num"});
  const field = make("input", {type: "number", min: "1", step: "1", value: risk, inputMode: "decimal"});
  const size = () => {
    risk = Number(field.value) || 0;
    const lots = Math.floor(risk / lose);
    sized.textContent = risk <= 0 ? "Enter an amount." : lots < 1 ? `One lot already risks ${cents(lose)}, so this trade is too big for that amount.` : `${count(lots)} ${lots === 1 ? "lot" : "lots"}: lose at most ${cents(lots * lose)}, ${win === null ? "the gain has no upper limit" : `win at most ${cents(lots * win)}`}.`;
  };
  field.oninput = size; size();
  return [make("ul", {className: "legs num"}, ...i.legs.map((l) => make("li", {}, make("b", {}, l.do), ` ${l.strike ? `${usd(l.strike)} ${l.kind}` : `${COIN[i.coin]} future`} at ${usd(l.price)}`, make("small", {}, l.symbol)))),
    facts([i.type === "future" ? ["Stop", usd(i.stop), i.stop_why] : null, i.type === "future" ? ["Target", usd(i.target), "lower or upper edge of the usual week"] : null,
      ["Most you can lose", `${cents(lose)} a lot`], ["Most you can win", win === null ? "No limit" : `${cents(win)} a lot`], ["Breaks even at", i.even.map(usd).join(" and ")],
      i.race ? ["Target before stop", band(i.race.target, share)] : ["Chance of a profit", band(i.chance, share)],
      ["Average result", band(i.average, perHundred), "for every $100 at risk"], ["Fees and tax to open" + (i.type === "future" ? " and close" : ""), `${cents(i.fees)} a lot`], ["One lot", `${i.lot} ${i.coin}`, usd(i.lot * i.spot) + " worth"]]),
    make("h3", {}, "Rules"), make("ul", {className: "ticks"}, ...i.checks.map(ticked)),
    make("label", {className: "size"}, "If I am ready to lose this many dollars", field), sized];
}

// The mix of options that the wild card built by itself. The picture shows only its legs: where each begins to count, and which way.
const LEG = /^(buy|sell) (\d+) (call|put)s? at \$([\d,.]+)$/;
function ownMix(w) {
  const x = w && w.mix;
  if (!x) return null;
  const legs = x.legs.map((l) => LEG.exec(l)).map((m) => m && {sign: m[1] === "buy" ? 1 : -1, many: Number(m[2]), way: m[3] === "call" ? 1 : -1, at: Number(m[4].replaceAll(",", "")), words: `$${m[4]}`});
  const known = data.market.coins[x.coin], spot = known && known.price ? Number(known.price) : null, key = `${x.coin} ${x.ends} ${x.legs}`, n = Math.round(x.win * 100), per = (v) => `${v < 0 ? "\u2212" : ""}\u20b9${Math.abs(v * 100).toFixed(1)}`;
  const bins = [{name: `${n} of 100 with a profit`, n, kind: "good"}, {name: `${100 - n} without`, n: 100 - n, kind: "bad"}];
  return make("section", {className: "own-mix"}, make("div", {className: "talk"}, make("p", {className: "kicker"}, `Built by the brain, ${when(x.at)}`), make("h1", {}, `${x.name} on ${COIN[x.coin]}`), make("p", {className: "say"}, `Wins with ${wants(x)}`),
      make("ul", {className: "legs num"}, ...x.legs.map((l) => make("li", {}, `${l[0].toUpperCase()}${l.slice(1)}`))),
      facts([["Average result", per(x.average), "for every \u20b9100 at risk, if its view is right"], ["It asks for", per(x.need), x.average < x.need ? "so it doesn\u2019t take this one now" : "so this one pays enough"], ["At best", `${x.pays.toFixed(1)} times`, "what it can lose"], ["Ends", when(x.ends)]]),
      make("p", {className: "soft fine"}, "No list of known trades was used: it builds mixes from the options on offer and keeps the best. On two years of past prices such mixes lost a little money together, so nothing is proven. Practice money only, not advice.")),
    make("div", {className: "seen"}, legs.every(Boolean) ? stage("wings", wings, {key, legs, spot, now: spot === null ? "" : `now ${usd(spot)}`}, `What the options do at the end: ${x.legs.join(", ")}.`, "wings") : null,
      legs.every(Boolean) ? make("p", {className: "soft fine"}, "Each wing is one option, from the price where it starts to count. The bright shape is all of them together: higher is worth more. The money paid or received at the start is not in this picture.") : null,
      stage("marbles mix", marbles, {key: key + n, bins}, `Of 100 such trades: ${n} with a profit, ${100 - n} without, by its own view.`, "marbles")));
}

const ends = (i) => i.expiry ? `ends ${when(i.expiry)}` : "up to a week, with a stop";
const ruleDots = (i) => make("span", {className: "rules"}, ...i.checks.map((c) => make("i", {className: c.ok === true ? "yes" : "", ariaHidden: "true"})), `${passed(i)} of ${i.checks.length} rules`);
function tradeCard(i, full) {
  const missed = i.checks.filter((c) => c.ok !== true), box = make("article", {className: "idea"}, make("h2", {}, i.name), make("p", {className: "soft"}, `${i.hope}. ${ends(i)[0].toUpperCase()}${ends(i).slice(1)}.`),
    make("div", {className: "badge"}, i.passes ? tag("good", "Passes every rule") : ruleDots(i), make("b", {className: "num"}, `${band(i.average, perHundred)} per $100`)), payoff(i), hundred(i),
    missed.length ? make("p", {className: "miss"}, `Misses: ${missed.map((c) => small(c.text)).join("; ")}.`) : null, ...(full ? ideaBody(i) : [buttons(more("Orders, size and rules", "idea " + keyOf(i), i.name, () => ideaBody(i)))]));
  box.dataset.idea = keyOf(i);
  return box;
}

// ------------------------------------------------------------------ checklists
function checkDetail(id, c) {
  const g = data.market.guide[id], days = {short: "24 hours", medium: "7 days", long: "30 days"}[g.frame];
  const after = (f) => `price was higher ${share(f.up)} of the time ${days} later, ${change(f.average)} on average`;
  return [make("p", {}, g.why), c.flips ? make("p", {className: "num"}, `Changes its mind when price crosses ${usd(c.flips)}.`) : null,
    g.after_long && g.after_short ? make("ul", {className: "num"}, make("li", {}, `After a Long tick, ${after(g.after_long)}.`), make("li", {}, `After a Short tick, ${after(g.after_short)}.`), make("li", {}, `At any time, ${after(g.after_any)}.`)) : null,
    make("p", {className: "soft"}, `${GRADE[g.grade] || "Not tested"}, tested from ${g.from || "?"}. Score ${g.t ?? "none"}: 2 is the minimum to count, 3 is strong.${g.fails.length ? ` Reason: ${g.fails.join(", ")}.` : ""}`)].filter(Boolean);
}

function caseCard(f, side) {
  const want = side === "long" ? 1 : -1, all = points(f), mine = all.filter((p) => p.state === want), not = all.filter((p) => p.state !== want);
  const line = (p, on) => {
    const item = opener(p.g[side], p.c.now, "", checkDetail(p.id, p.c)), head = $("summary > div", item), state = on ? side : p.gone ? "gone" : "none";
    $("details", item).dataset.key = `${side} ${p.id}`;
    head.before(make("i", {className: `bead ${state} ${p.tier}`, ariaHidden: "true"}));
    head.prepend(make("span", {className: "sr"}, on ? "Ticked: " : p.gone ? "No data: " : "Not ticked: "));
    return item;
  };
  const rest = make("details", {className: "unticked"}, make("summary", {}, `${not.length} not ticked`), folds(not.map((p) => line(p, false))));
  rest.dataset.key = `${side} not ticked ${f.id}`;
  return make("section", {className: "case " + side}, make("h2", {}, make("i", {ariaHidden: "true"}, side === "long" ? "\u25B2" : "\u25BC"), ` The case for ${SIDE[side]}`, make("span", {className: "num"}, `${mine.length} of ${all.length}`)),
    ...KINDS.map((k) => [k, mine.filter((p) => p.tier === k)]).filter(([, list]) => list.length).flatMap(([k, list]) => [make("h3", {}, KIND[k], make("span", {className: "num"}, list.length)), folds(list.map((p) => line(p, true)))]), mine.length ? null : make("p", {className: "soft"}, "Nothing speaks for this side now."), rest);
}

const SAYS = {1: "Long", "-1": "Short", 0: "Neither", null: "No data"};
function droppedChecks(f) {
  const list = Object.entries({...f.checks, ...f.more}).filter(([id]) => !f.counted.includes(id) && data.market.guide[id].grade === "dropped");
  if (!list.length) return null;
  const item = opener("Tested and dropped", `${list.length} checks pointed the wrong way, some of them famous. They have no star.`, "", [make("ul", {className: "plain-list"}, ...list.map(([id, c]) => {
    const g = data.market.guide[id];
    return make("li", {}, make("div", {}, c.state === -1 ? g.short : g.long, make("small", {}, c.now), make("small", {}, `Score ${g.t}. ${g.fails.join(", ")}`)), make("b", {className: "says"}, SAYS[c.state]));
  }))]);
  $("details", item).dataset.key = "dropped" + f.id;
  return item;
}

function ownRecord() {
  const r = data.market.record, name = {short: "24-hour view", medium: "7-day view", long: "30-day view"};
  return rows(Object.entries(r).map(([k, x]) => row(name[k], x.written ? `${x.written} written down since ${day(x.first)}, ${x.finished} finished` : "The first one is written down when the day closes at 5:30 am IST",
    make("span", {className: "num"}, x.called >= 20 ? `${share(x.right / x.called)} right` : "Too early to say"))));
}

// ------------------------------------------------------------------ news and the wider world
const EFFECT = {helps: ["long", "Helps"], hurts: ["short", "Hurts"], neutral: ["", "Neutral"], "no data": ["bad", "No data"], "not tested": ["", "Not tested"], "tested, no use": ["", "Tested, no use"]};
function spark(values) {
  if (!values || values.length < 3) return make("span", {className: "spark"});
  const W = 240, H = 64, lo = Math.min(...values), hi = Math.max(...values), y = (v) => 3 + (H - 6) * (hi === lo ? 0.5 : (hi - v) / (hi - lo));
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, class: "spark", preserveAspectRatio: "none", "aria-hidden": "true"});
  picture.append(svg("path", {d: "M" + values.map((v, i) => `${(3 + (W - 8) * i / (values.length - 1)).toFixed(1)} ${y(v).toFixed(1)}`).join("L"), pathLength: 1}));
  return picture;
}
const bigRow = (b) => { const [kind, words] = EFFECT[b.effect]; return make("li", {className: "wide"}, make("div", {}, b.name, make("small", {className: "num"}, b.change + (b.date ? `. Latest figure: ${day(b.date)}` : ""))), spark(b.line), make("b", {className: "num"}, b.value), tag(kind, words + (b.counts ? "" : kind === "long" || kind === "short" ? ", weakly" : ""))); };

// Every screen goes through here: what to say when there is no data, old data, or no data for this coin.
const wrap = (title, byCoin, body) => {
  const m = data.market;
  if (!m || m.error) return [make("h1", {}, title), make("p", {className: "problem"}, "The market engine has not sent anything yet, or it can't be read. The rest of BinduFlux still works.")];
  const old = m.age > 300 ? make("p", {className: "careful"}, `The market engine last answered ${span(m.age)} ago. Treat everything here as out of date.`) : null;
  const failed = () => [make("section", {className: "answer"}, make("h1", {}, `No ${COIN[coin]} view right now`), make("p", {className: "problem"}, `${view().error}. The other coin is not affected.`)), brainPanel()];
  return [old, ...(byCoin && view().error ? failed() : body())].filter(Boolean);
};

// Every source, and with them the live line that BinduFlux AI listens to.
const allSources = () => {
  const says = data.market.brain && data.market.brain.listening;
  return [...data.market.health, ...(says ? [{name: "Every trade and forced closing, as it happens", source: "Bybit, live", age: null, ok: says === "yes", error: says === "yes" ? "" : says}] : [])];
};

// ------------------------------------------------------------------ BinduFlux AI
const inr = (n) => (n < 0 ? "\u2212" : "") + "\u20b9" + Math.abs(Math.round(n)).toLocaleString("en-IN");
const DO = {Hold: "", Open: "good", Add: "good", Reduce: "doing", Exit: "doing"};
// Its last twelve hours: one block for each quarter of an hour, up for a rise and down for a fall. The tall ones are trades, the others only leanings.
const BLOCK = {up: ["is-long", -24, 24, "In a trade that earns if price rises"], down: ["is-short", 0, 24, "In a trade that earns if price falls"], flat: ["is-none", -12, 24, "In a trade that needs no direction"],
  "lean-up": ["is-long", -1, 1, "Waited, its signs leaned up"], "lean-down": ["is-short", 0, 1, "Waited, its signs leaned down"], none: ["is-none", -2, 4, "Waited, no clear side"]};
const blockOf = (d) => d.way === null ? {long: "lean-up", short: "lean-down"}[d.side] || "none" : d.way > 0 ? "up" : d.way < 0 ? "down" : "flat";
function decisionBar(list) {
  const N = 48, QUARTER = 900, tight = innerWidth < 720, W = tight ? 330 : 1000, wide = W / N, mid = 34, H = 80;
  const newest = Math.floor(data.market.at / QUARTER) * QUARTER, at = (k) => newest - (N - 1 - k) * QUARTER, by = new Map(list.map((d) => [d.at, d])), hour = (s) => ist(s, {hour: "numeric", minute: "2-digit"});
  const kinds = Object.keys(BLOCK).filter((k) => list.some((d) => blockOf(d) === k)), acted = list.some((d) => d.acted);
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Its decisions of the last 12 hours, in quarters of an hour. ${kinds.map((k) => `${BLOCK[k][3]}: ${list.filter((d) => blockOf(d) === k).length}`).join(". ")}.`});
  const mark = svg("rect", {y: 2, width: wide, height: 62, rx: 2, class: "chosen", visibility: "hidden"});
  picture.append(mark, svg("line", {x1: 0, x2: W, y1: mid, y2: mid, class: "grid"}));
  for (let k = 0; k < N; k++) {
    const d = by.get(at(k)), [kind, up, tall] = d ? BLOCK[blockOf(d)] : [], size = d && tall === 1 ? 5 + 11 * Math.min(1, Math.abs(d.lean) / 0.5) : 1;   // a leaning is as tall as it is strong
    if (d) picture.append(svg("rect", {x: k * wide + 1, y: mid + up * size, width: wide - 2, height: tall * size, rx: 1.5, class: kind}));
    if (d && d.acted) picture.append(svg("circle", {cx: (k + 0.5) * wide, cy: 5, r: 3, class: "acted"}));
    if (k % (tight ? 16 : 8) === 0) picture.append(svg("text", {x: k * wide + 1, y: H - 4}, hour(at(k))));
  }
  picture.append(svg("text", {x: W, y: H - 4, "text-anchor": "end"}, "now"));
  const out = make("p", {className: "told num"}), idle = "Point at a block, or tap it, to read what it decided.";
  const show = (e) => { const box = picture.getBoundingClientRect(), k = Math.min(N - 1, Math.max(0, Math.floor((e.clientX - box.left) / box.width * N))), d = by.get(at(k));
    out.textContent = d ? `${hour(d.at)}: ${d.head}. ${d.why} ${BLOCK[blockOf(d)][3]}.` : `${hour(at(k))}: nothing is written down for this quarter of an hour.`;
    mark.setAttribute("x", k * wide); mark.setAttribute("visibility", "visible"); };
  picture.addEventListener("pointermove", show); picture.addEventListener("pointerdown", show);
  picture.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { out.textContent = idle; mark.setAttribute("visibility", "hidden"); } });
  out.textContent = idle;
  return [make("h3", {}, "Its last decisions"), make("p", {className: "soft"}, `One block for every 15 minutes. Tall ones are trades, small ones show how strongly its signs leaned while it waited.${list[0].at > at(0) ? ` Written down since ${when(list[0].at)}.` : ""}`), make("div", {className: "decisions"}, picture),
    make("p", {className: "keys soft"}, ...kinds.map((k) => make("span", {}, make("i", {className: "key " + k, ariaHidden: "true"}), BLOCK[k][3])), acted ? make("span", {}, make("i", {className: "key acted", ariaHidden: "true"}), "Opened, changed or closed a trade") : null), out];
}

// The mind as a picture: small on Market, large on its own page.
function mindPicture(key, c, small, step = -1) {
  const b = data.market.brain, s = c.thinking.steps, wrong = s.find((x) => x.title.startsWith("What would prove"));
  return stage(key, mind, {key: coin, small, at: c.thinking.at, families: c.families, side: c.side, step, chosen: choice, pick: (name) => { if (small) { location.hash = "#thinking"; return; } choice = name; openFamily(name); },
    figure: {strong: Boolean(c.strong), win: c.best ? c.best.win : undefined, open: /^(Open|Add)/.test(c.head), watch: wrong ? wrong.lines.length : 0, finished: b.report ? b.report.finished : 0, enough: b.report ? b.report.enough : 0}},
  `${c.live} of ${c.angles} angles have data. ${c.families.filter((f) => f.side).map((f) => `${f.name} leans ${f.side}`).join(", ") || "No family leans to a side"}. Together: ${c.side ? `leans ${c.side}` : "no clear side"}.`, small ? "orb" : "mind");
}

function openTrade(t) {
  const lit = (t.signs || []).filter(([, on]) => on), money = t.result === null ? "no price now" : inr(t.result);
  return make("article", {className: "held"}, make("h3", {}, `${t.name}, ${COIN[t.coin]}`), make("p", {className: "badge"}, tag(DO[t.do] || "", t.do), make("b", {className: "num"}, money)),
    stage("rope " + t.id, rope, {result: t.result, risk: t.risk, left: `\u2212${inr(t.risk)}`}, `Result now: ${money}. Most it can still lose: ${inr(t.risk)}.`, "rope"),
    make("p", {className: "soft"}, `Earns if ${t.hope}. Most it can still lose: ${inr(t.risk)}.${t.outlook ? ` Chance that it still ends well: ${Math.round(t.outlook.win * 100)} in 100.` : ""}`),
    t.signs && t.signs.length ? make("p", {className: "rules"}, ...t.signs.map(([, on]) => make("i", {className: on ? "yes" : "", ariaHidden: "true"})), `${lit.length} of ${t.signs.length} signs that its move is over`) : null,
    more("Why it holds this", "trade " + t.id, `${t.name}, ${COIN[t.coin]}`, () => [make("p", {}, `${t.kind}: ${t.why}. ${t.detail}.${t.expiry ? ` The options end on ${when(t.expiry)}.` : ""}${t.advice ? ` ${t.advice}` : ""}`), lit.length ? said(lit.map(([w]) => w)) : null].filter(Boolean)));
}

function brainPanel() {
  const b = data.market.brain, box = (...kids) => scene("ai", "BinduFlux AI", "brain", make("h2", {}, "BinduFlux AI says"), ...kids);
  if (!b) return box(make("p", {className: "soft"}, "It has not looked at the market yet."));
  const c = b.error ? b : b.coins[coin], a = b.account, count100 = (n) => `${Math.round(n * 100)} in 100`;
  const alarms = (b.alarms || []).map(([what, then]) => make("p", {className: "problem"}, `Safety gate: ${what}. ${then}`));
  const held = a && a.open.length ? make("div", {className: "holding"}, ...a.open.map(openTrade)) : null;
  if (c.error || !a) return box(...alarms, make("p", {className: "problem"}, `${c.error || "The practice account can't be shown right now"}.`), held);
  const old = data.market.at - b.at > 900;
  const lines = c.change.map((x) => make("li", {}, typeof x === "string" ? x : `${x.text} ${when(x.at)}.`));
  const best = c.best, past = c.decisions || [], news = b.adviser && b.adviser.news;
  const reasons = () => [make("h3", {}, "What would change this"), make("ul", {className: "lines"}, ...lines.map((l) => l.cloneNode(true))), make("h3", {}, "True right now"), c.notes.length ? rows(c.notes.map(([what, then]) => row(what, then))) : make("p", {className: "soft"}, "Nothing special about this moment."),
    best ? make("h3", {}, "Best trade on its list") : null,
    best ? facts([[best.name, best.kind, `Earns if ${best.hope}: ${best.legs}`], ["Ends with a profit", count100(best.win), `in ${count(best.played)} simulated price paths`], ["Average result", Math.abs(best.average) < 0.005 ? "About \u20b90" : `${best.average > 0 ? "+" : ""}${inr(best.average * 100)}`, "for every \u20b9100 at risk, after costs"], ["Usual length", span(best.hours * 3600)]]) : null,
    news && news.mood && data.market.at - news.at < 86400 ? make("h3", {}, "The news") : null, news && news.mood && data.market.at - news.at < 86400 ? make("p", {}, `The news as its reasoning model read it, ${when(news.at)}: ${news.mood.text}`) : null].filter(Boolean);
  const book = () => [facts([["Account", inr(a.equity), `started with ${inr(a.start)}`], ["At risk now", inr(a.risk)], ["Trades in 7 days", String(a.week), "it aims for 2 or more"], ["Finished trades", String(a.finished), a.finished ? `${a.won} made money` : "none yet"]]), make("p", {className: "soft"}, "Practice money only, no real orders. Not yet proven to make money."),
    a.closed.length ? make("h3", {}, "Last finished") : null, a.closed.length ? rows(a.closed.map((t) => row(`${t.name}, ${COIN[t.coin]}`, `${t.kind}. Closed ${when(t.closed)}: ${t.reason}.`, make("span", {className: "num"}, inr(t.result))))) : null].filter(Boolean);
  return box(...alarms, make("div", {className: "brain-top"}, mindPicture("orb", c, true), make("div", {}, make("p", {className: "say"}, c.head), make("p", {}, c.why), c.strong && !c.why.includes(c.strong) ? make("p", {className: "careful"}, `Strong chance. ${c.strong}.`) : null, old ? make("p", {className: "problem"}, `This is from ${when(b.at)} and may be out of date.`) : null, b.wildcard && b.wildcard.words ? make("p", {className: "soft"}, b.wildcard.words) : null,
      buttons(link("#thinking", "Watch it think"), more("Reasons and best trade", "reasons", "Why it says this", reasons), more(`Practice account ${inr(a.equity)}`, "account", "Practice account", book)))),
    held, ...(past.length ? [make("div", {className: "bar-box"}, ...decisionBar(past))] : []));
}

// Why price moved: each unusual move as a picture and as the report that was written when it was found.
const SURE = {likely: ["good", "Likely"], possible: ["doing", "Possible"], unknown: ["", "Cause unknown"]};
const signed = (x, places = 2) => `${x < 0 ? "\u2212" : "+"}${Math.abs(x).toFixed(places)}`;
function movePicture(m) {
  const tight = innerWidth < 720, W = tight ? 420 : 760, H = 180, L = 8, R = 58, T = 14, B = 26, p = m.path;
  const values = p.map((q) => q[1]), low = Math.min(...values), top = Math.max(...values), first = p[0][0], last = p.at(-1)[0];
  const x = (t) => L + (W - L - R) * (t - first) / (last - first || 1), y = (v) => T + (H - T - B) * (top - v) / (top - low || 1);
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${m.head}. From ${usd(m.prices[0])} to ${usd(m.prices[1])}.`});
  picture.append(svg("line", {x1: L, x2: W - R, y1: y(0), y2: y(0), class: "grid"}), svg("line", {x1: x(0), x2: x(0), y1: T, y2: H - B, class: "grid"}), svg("path", {d: "M" + p.map(([t, v]) => `${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join("L"), class: "price"}));
  const room = W - R - x(0) > 330;   // a short move leaves no space between its start and its end for two labels
  picture.append(svg("circle", {cx: x(0), cy: y(0), r: 4, class: "dot"}), svg("text", {x: x(0), y: H - 8, "text-anchor": x(0) < 60 ? "start" : room ? "middle" : "end"}, `Start, ${clock(m.from)}`), room ? svg("text", {x: W - R, y: H - 8, "text-anchor": "end"}, `Found, ${clock(m.at)}`) : "",
    svg("text", {x: W - R + 6, y: y(values.at(-1)) + 4, class: "strong"}, `${signed(values.at(-1), 1)}%`));
  const cross = svg("line", {y1: T, y2: H - B, class: "cross"}), dot = svg("circle", {r: 4.5, class: "dot"}), out = make("output", {className: "num soft"});
  picture.append(cross, dot);
  const show = ([t, v], on) => {
    out.textContent = t === 0 ? `The move began at ${usd(m.prices[0])}` : `${span(Math.abs(t) * 60).replace(".0 ", " ")} ${t < 0 ? "before the start" : "after the start"}: ${signed(v)}%`;
    dot.setAttribute("cx", x(t)); dot.setAttribute("cy", y(v)); cross.setAttribute("x1", x(t)); cross.setAttribute("x2", x(t)); cross.setAttribute("visibility", on ? "visible" : "hidden");
  };
  picture.addEventListener("pointermove", (e) => { const box = picture.getBoundingClientRect(), t = first + ((e.clientX - box.left) / box.width * W - L) / (W - L - R) * (last - first);
    show(p.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), true); });
  picture.addEventListener("pointerleave", () => show(p.at(-1), false));
  show(p.at(-1), false);
  return make("div", {className: "chart"}, make("div", {className: "pick"}, out), picture);
}
const said = (list) => make("ul", {className: "lines"}, ...list.map((t) => Array.isArray(t) ? make("li", {}, t[0], make("small", {}, t[1])) : make("li", {}, t)));
const CAUSE = {news: "News", us_report: "A US report", central_bank: "A central bank", politics: "Politics", hack: "A hack", law: "Laws and regulators", funds: "Funds and companies", forced_closing: "Forced closing", large_orders: "Large orders",
  whole_market: "The whole market moved", thin_market: "Few orders were waiting", unknown: "No cause found"};
const resting = (points) => points.filter(Boolean).map((p) => [p.text, `Rests on: ${p.facts.join(" ")}`]);  // a statement of the reasoning model, with the facts it named
function moveReport(m) {
  const past = m.past, part = (title, list) => list.length ? [make("h3", {}, title), said(list)] : [], r = m.read;
  return [movePicture(m), ...part("What set it off", m.trigger.map((t) => [t.sure === "unknown" ? t.what : `${SURE[t.sure][1]}: ${t.what}`, t.written ? `${t.proof} Written around that time: ${t.written}.` : t.proof])), ...part("What carried it", m.drivers.map((d) => [d.what, d.proof])),
    ...(r ? part("What the reasoning model read in the news", [`${CAUSE[r.cause]}${r.cause === "unknown" ? "" : `, ${SURE[r.sure][1].toLowerCase()}`}.`, ...resting([r.why, ...r.story, r.lesson]), ...(r.missing ? [`What it could not see: ${r.missing}`] : [])]) : []),
    ...part("Who was behind it", m.players), ...part("How it went", [...m.shape, ...m.kept]),
    ...part("What its signs say", [...m.signs.for.map((t) => `For it: ${t}`), ...m.signs.against.map((t) => `Against it: ${t}`), `Together ${signed(m.score)}. From ${signed(m.line)} on a move is worth joining.`]),
    ...(past ? part("The past moves most like it", [`After 8 hours ${past.on_8} of ${past.of_8} had gone further, after a day ${past.on_24} of ${past.of_24}. A memory, not a forecast: this failed our test.`,
      ...past.closest.map((c) => `${c.coin === "BTC" ? "Bitcoin" : "Ether"}, ${day(c.at)}: ${signed(c.percent * 100, 1)}% in ${span(c.minutes * 60)}${c.after_24 === null || c.after_24 === undefined ? "" : `, and ${Math.abs(c.after_24).toFixed(1)} normal days ${c.after_24 >= 0 ? "further" : "back"} a day later`}`)]) : [])];
}
function whyPriceMoved(b) {
  const mine = (b.moves || []).filter((m) => m.coin === coin), stuck = b.crowd ? b.crowd.cases.filter((c) => c.coin === coin) : [], book = b.lessons;
  const out = [heading("Why price moved", "Every unusual move of the last 30 days: when it began, what may have set it off, who was behind it, and how it held. Written when it was found, then followed for a week.")];
  out.push(mine.length ? folds(mine.map((m) => opener(m.head, `${when(m.at)}. ${SURE[m.trigger[0].sure][1]}${m.trigger[0].sure === "unknown" ? "" : `: ${m.trigger[0].what}`}`, m.joins ? tag("good", "Worth joining") : tag("", "Left alone"), moveReport(m)))) : make("p", {className: "soft"}, "No unusual move since it started watching."));
  if (b.crowd) out.push(heading("Small traders against large ones", "Small accounts means all accounts that trade futures at Binance: each counts once, whatever its size, so the many small ones decide. They bet against price on four of five large days. When more of them stand on one side than in 95 of 100 hours of three months, and price still does not come back to them, it tends to go further against them for days."),
    b.crowd.stand[coin] === null ? make("p", {className: "problem"}, "Their positions can't be read right now.") : make("p", {className: "num now"}, `Now they stand more on the ${b.crowd.stand[coin] >= 0.5 ? "long" : "short"} side than in ${Math.floor(Math.max(b.crowd.stand[coin], 1 - b.crowd.stand[coin]) * 100 + 1e-9)} of 100 hours of the last three months.`),
    ...(stuck.length ? [folds(stuck.map((c) => { const [head, proof] = c.head.split(": "); return opener(head, when(c.at), tag(c.way > 0 ? "long" : "short", c.way > 0 ? "Speaks for a rise" : "Speaks for a fall"), [said([`${proof[0].toUpperCase()}${proof.slice(1)}.`, ...(c.kept.length ? c.kept : ["Too early to say what became of it."])])]); }))] : []));
  if (book) out.push(heading("What past moves taught it", `${count(book.moves)} unusual moves since 2020, and every new one is added. The score says how surely a sign points the right way: from 1 it has a say, from 2 it is proven, and it can lose both.`),
    folds([opener("The signs, best first", `A move is worth joining from ${signed(book.line)} on`, "", [make("ul", {className: "plain-list"}, ...book.signs.map((s) => make("li", {}, make("div", {}, s.for, make("small", {}, `Seen ${count(s.count[0])} times, the opposite ${count(s.count[1])} times.${s.gap === null ? "" : ` Eight hours later price was ${Math.abs(s.gap).toFixed(2)} normal days ${s.gap >= 0 ? "further" : "less far"} on average. Score ${s.t.toFixed(1)}.`}`)), make("b", {className: "says"}, s.proven ? "Proven" : s.speaks ? "Has a say" : "No say"))))]),
      ...(book.changes.length ? [opener("What changed lately", null, "", [said(book.changes.map((c) => [c.sign, `${c.speaks ? "Won" : "Lost"} its say${c.at ? `, ${when(c.at)}` : ""}. Score ${c.t.toFixed(1)}.`]))])] : [])]));
  return out;
}

// The reasoning model: a second opinion that can only make a trade smaller or later.
const VERDICT = {agree: ["good", "No objection"], hold: ["good", "No objection"], half: ["doing", "Half the size"], halve: ["doing", "Close half"], wait: ["doing", "Wait"]};
const NEWS_WAY = {up: "Such news usually lifts prices", down: "Such news usually presses prices", unclear: "Which way it pushes is unclear"};
const NEWS_WORD = {new: "New in this reading", "goes on": "The story goes on", "as before": "Nothing new since the reading before", over: "Over"};
function secondOpinion(a) {
  const out = [heading("What the reasoning model says", "A language model reads the news and looks for reasons against a trade. It sees only facts that our program has read, and it can only make a trade smaller or later. Every number and name it writes is compared with those facts. What does not match is thrown away.")];
  if (!a || !a.on) return [...out, make("p", {className: "soft"}, "Not connected yet. The tested rules decide alone.")];
  const r = a.record, further = (n) => n === null ? "" : `, price then went ${Math.abs(n).toFixed(1)} normal days ${n >= 0 ? "the trade's way" : "against it"}`;
  if (a.silent) out.push(make("p", {className: "problem"}, "It did not answer three times in a row. The rules decide alone, and it is asked again after an hour."));
  out.push(facts([["Cost this month", a.spent === null ? "Not known" : inr(a.spent), a.spent === null ? "its money book can't be read, so it stays silent" : `it stops at ${inr(a.most)}`], ["Questions", count(a.asked), a.thrown ? `${count(a.thrown)} statements thrown away` : "nothing thrown away yet"],
    ["Its objections", r.objected[0] < r.enough ? "Too few to judge" : r.counts ? "They count" : "No longer count", `${r.objected[0]} with a known result${further(r.objected[1])}. After a yes: ${r.agreed[0]}${further(r.agreed[1])}`]]));
  if (a.news) out.push(make("h3", {}, `The news as it read it, ${when(a.news.at)}`), a.news.read || a.news.since ? make("p", {className: "soft"}, [a.news.read ? `It read ${count(a.news.read)} ${a.news.read === 1 ? "headline" : "headlines"}. No headline is read twice.` : "", a.news.since || ""].filter(Boolean).join(" ")) : null, a.news.mood ? make("p", {}, a.news.mood.text) : null, a.news.stories.length ? rows(a.news.stories.map((s) => row(s.text, `${s.view ? `Its own view: ${s.view} ` : ""}${s.outlets === 1 ? "One outlet, not confirmed" : `${s.outlets} outlets`}. ${NEWS_WAY[s.push]}.${s.fresh ? " Less than three hours old." : ""}${NEWS_WORD[s.word] ? ` ${NEWS_WORD[s.word]}${s.first && s.last ? s.first === s.last ? `, heard ${when(s.first)}` : `, first heard ${when(s.first)}, last ${when(s.last)}` : ""}.` : ""}`, tag("", `${s.weight[0].toUpperCase()}${s.weight.slice(1)}`)))) : make("p", {className: "soft"}, "No story that matters."));
  if (a.looks.length) out.push(make("h3", {}, "Trades it was asked about"), folds(a.looks.map((l) => opener(l.words, `${when(l.at)}. ${l.told}`, tag(...VERDICT[l.verdict]), [said([...resting(l.objections), ...resting([l.against]).map(([t, f]) => [`Strongest point against it: ${t}`, f]), ...resting([l.watch]).map(([t, f]) => [`What would show it is wrong: ${t}`, f]),
    ...(l.missing ? [`What it could not see: ${l.missing}`] : []), ...l.struck.map((t) => [`Thrown away: ${t}`, "Our program could not find this in the facts."])])]))));
  if (a.week) out.push(folds([opener("Its look back at the week", when(a.week.at), "", [["What went well", a.week.well], ["What went badly", a.week.badly], ["What a person should check", a.week.check]].flatMap(([t, list]) => list.length ? [make("h3", {}, t), said(resting(list))] : []))]));
  return out;
}

// The choices it did not take, and the same brain with one rule changed. Every number is for each ₹100 at risk, or in rupees for a whole account.
const WAY = {same: "What it did", hour: "The same trade, one hour later", four: "The same trade, four hours later", other: "The other type: a future for options, or options for a future", day: "The same trade, closed after a day",
  lines: "The same trade, left alone until its loss line, target or end", against: "The opposite direction, left alone as well"};
const gained = (x) => `${Math.round(100 * x) < 0 ? "\u2212" : "+"}\u20b9${Math.abs(Math.round(100 * x))}`;
function whatIf(w) {
  if (!w) return [];
  const out = [heading("What if it had chosen otherwise?", "For every trade that it opens, its other choices are fixed in the same minute. All of them are followed at the same prices and costs. Every amount is for each \u20b9100 at risk. Nothing here can touch the practice account, and no rule changes by itself.")];
  if (w.since === null) return [...out, make("p", {className: "soft"}, "It begins with its next look at the market.")];
  const line = (words, m, had = m[0]) => m[2] === null ? null : row(words, `${count(m[0])} finished, begun on ${count(m[1])} ${m[1] === 1 ? "day" : "days"}. ${had < w.enough ? "Too early to say." : `Give or take \u20b9${Math.round(100 * m[3])}.`}`, make("span", {className: "num"}, gained(m[2])));
  const known = [line("What it did", w.same), ...Object.entries(w.ways).map(([k, m]) => line(`${WAY[k]}: more or less than what it did`, m)), line("Its direction against the opposite one", w.direction), line("The first trade on its list against the last one", w.choosing, w.choosing[1]),
    line("The first trade on its list against what its odds promised", w.stated, w.stated[1]), line("What the objections of the reasoning model saved", w.saved)].filter(Boolean);
  out.push(known.length ? rows(known) : make("p", {className: "soft"}, `It follows ${count(w.open)} choices since ${when(w.since)}. A choice counts a week after it began, because losers end sooner than winners. So the first numbers come then.`));
  if (w.cases.length) out.push(folds(w.cases.map((c) => opener(c.name, `${COIN[c.coin]}, ${when(c.at)}${c.about === "objection" ? `. The reasoning model wanted it ${c.share ? "smaller" : "later"}: ${c.said}` : ""}`, "",
    [rows(Object.keys(WAY).filter((k) => k in c.stated || k in c.results).map((k) => { const r = c.results[k]; return row(c.about === "objection" ? "The trade at its full size" : WAY[k], r === undefined ? "Still open" : r === null ? "It could not be had any more" : `Ended ${when(r.at)}: ${r.why}`, r ? make("span", {className: "num"}, gained(r.made)) : ""); }))]))));
  return out;
}
function sideAccounts(list, held) {
  if (!list || !list.length) return [];
  return [heading("The same brain with one rule changed", `Each side account began as a copy of the practice account, ${when(list[0].since)}. One account for each is a hint, not a proof. Simply holding a coin is the plainest comparison, but its value swings far more.`),
    rows([row("The practice account itself", "Since the same moment", make("span", {className: "num"}, inr(list[0].main))), ...list.map((x) => row(x.words, `${count(x.finished)} finished ${x.finished === 1 ? "trade" : "trades"}, ${count(x.won)} won, ${count(x.open)} open`, make("span", {className: "num"}, inr(x.made)))),
      ...Object.entries(held).map(([k, made]) => row(`Simply holding ${COIN[k]}`, "All the money in it since the same moment, before costs", make("span", {className: "num"}, inr(made))))])];
}

const JOB = {direction: "speaks about direction", simulator: "shapes the simulated prices", rules: "matters in its own moment: can change size, timing or type", lines: "helps to place loss lines and targets", exits: "follows an open trade", failed: "failed our test, so it has no say", shown: "shown only, not proven useful"};
const AFTER = [["angles", "Everything it watches"], ["model", "Reasoning model"], ["whatif", "What if"], ["moves", "Why price moved"]];
const WILD = ["wild", "Wild card"];   // only once the engine has sent one
const familyBody = (f) => f.says.length ? [make("ul", {className: "lines"}, ...f.says.map(([t, job, waits, on]) => make("li", {}, t, make("small", {}, JOB[job]), on.length ? make("small", {}, `Counts now: ${on.join("; ")}`) : waits.length ? make("small", {}, `Waits for: ${waits.join("; ")}`) : null)))] : [make("p", {className: "soft"}, "Not in yet.")];
const familyNote = (f) => f.live < f.all ? `${f.all - f.live} of ${f.all} have no data right now` : `${f.all} angles`;
function openFamily(name) {
  const f = data.market.brain.coins[coin].families.find((x) => x.name === name);
  if (!f) return;
  drawers.set("family", [name, () => [make("p", {className: "soft"}, familyNote(f), " ", f.side ? tag(f.side, `Leans ${f.side}`) : ""), ...familyBody(f)]]);
  render(); openSheet("family");
}
const stepBody = (s) => [make("p", {className: "say"}, s.answer), make("ul", {className: "lines"}, ...s.lines.map((t) => make("li", {}, t))), s.check ? make("p", {className: "check"}, make("b", {}, "Check it yourself: "), s.check) : null].filter(Boolean);
// The ten steps of its last round of thinking, one at a time, each with its own figure around the decision.
function goThought(k, keep = false) { const n = data.market.brain.coins[coin].thinking.steps.length; thought = Math.max(-1, Math.min(n - 1, k)); choice = null; if (!keep) stopThoughts(); render(); }
function stopThoughts() { clearInterval(playing); playing = 0; }
function playThoughts() {
  if (playing) { stopThoughts(); return render(); }
  stages.get("mind")?.art.replay();
  goThought(0);
  playing = setInterval(() => { if (document.hidden || $("#sheet").open) return; const c = data.market.brain.coins?.[coin]; if (shown !== "thinking" || !c || c.error || thought >= c.thinking.steps.length - 1) { stopThoughts(); return render(); } goThought(thought + 1, true); }, 5200);
  render();
}
function thoughtCard(c) {
  const steps = c.thinking.steps, s = steps[thought], press = (words, act, label) => { const b = make("button", {type: "button", className: "plain", onclick: act}, words); if (label) b.setAttribute("aria-label", label); return b; };
  const dots = make("div", {className: "beats" + (playing ? " playing" : "")}, ...steps.map((x, k) => { const b = make("button", {type: "button", className: k < thought ? "done" : k === thought ? "here" : "", onclick: () => goThought(k)}, make("i")); b.setAttribute("aria-label", `Step ${k + 1}: ${x.title}`); if (k === thought) b.setAttribute("aria-current", "step"); return b; }));
  const card = make("div", {className: "thought"}, dots, ...(s ? [make("h2", {}, s.title), make("p", {className: "say" + (s.answer.length > 60 ? " long-say" : "")}, s.answer), buttons(more("Its full reasoning", "step", s.title, () => stepBody(s)))]
    : [make("h1", {}, `${COIN[coin]}: ${c.head.toLowerCase()}`), make("p", {}, c.why), make("p", {className: "soft"}, `Every light is one angle, ${c.live} of ${c.angles} with data. Teal families lean Long, orange ones Short. Turn it, or tap a family.`)]),
    make("div", {className: "pilot"}, press("Back", () => goThought(thought - 1), "Step back"), make("button", {type: "button", onclick: playThoughts}, playing ? "Pause" : `Play its ${ist(c.thinking.at, {hour: "numeric", minute: "2-digit"})} thinking`), press("Next", () => goThought(thought + 1), "Next step")));
  let from = null;   // a swipe turns the page on a phone
  card.addEventListener("touchstart", (e) => { from = [e.touches[0].clientX, e.touches[0].clientY]; }, {passive: true});
  card.addEventListener("touchend", (e) => { const x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1]; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) goThought(thought + (x < 0 ? 1 : -1)); });
  return card;
}
// The wild card: the part of BinduFlux AI that asks whether it is too careful, and tries unusual ideas with a small purse. An idea speaks about how far price goes, never which way:
// side 1 is farther than expected, -1 less far, and what it made is positive when it was right. Sentences and numbers are the engine's.
const farther = (x) => `${Math.abs(x * 100).toFixed(0)}% ${x >= 0 ? "farther" : "less far"}`, wants = (t) => t.wants || (t.side ? t.side > 0 ? "a rise" : "a fall" : "a large move, up or down"), SOURCE = {search: "Its own search", "a missed move": "Missed moves"};
function wildCard(w) {
  const out = [heading("Wild card", w.words || ""), make("p", {className: "soft"}, "It keeps asking whether the brain is too careful, and tries unusual ideas with a small purse of practice money. None of them is proven.")];
  const g = w.ideas, m = w.meter, p = w.purse, t = w.trade;
  if (g && g.alive) {
    const each = [1, 2, 5, 10, 20, 50].find((n) => g.alive / n <= 500) || 100, named = w.speaking || [], told = make("output", {className: "told"});
    const tell = (id) => { const q = named.find((o) => o.id === id); told.replaceChildren(...(q ? [make("b", {}, `${q.says}: ${COIN[q.coin]} goes ${q.side > 0 ? "farther" : "less far"} than expected within ${q.hours} hours`), make("span", {}, `Seen ${q.seen} times, right ${q.won}. Price went ${farther(q.side * q.made)} than our forecast; we count on ${farther(q.side * q.believed)}. This says nothing about up or down.`)] : [make("span", {}, `${g.words} ${each > 1 ? `One dot stands for ${each}` : "Each dot is one"}, bright ones speak now.${named.length ? " Large ones: rings running out mean farther than expected, a closed ring less far. Tap one." : ""}`)])); };
    out.push(make("div", {className: "galaxy-box"}, stage("colony", colony, {...g, each, named, tell}, `${g.alive} ideas are alive, ${g.speaking} speak now, ${g.born} were born and ${g.died} died in the last weekly round.`, "colony"), told));
    if (g.from) out.push(facts(Object.entries(g.from).map(([k, n]) => [SOURCE[k] || k, count(n), "ideas came from here"])));
  }
  if (m) {
    const mark = make("i", {ariaHidden: "true"}); if (m.place !== null && m.place !== undefined) mark.style.left = `${(Math.max(-1, Math.min(1, m.place)) + 1) * 50}%`; else mark.hidden = true;
    out.push(make("h3", {}, "Is the brain too careful?"), make("p", {className: "say"}, m.say), make("div", {className: "careful-line"}, make("div", {className: "string"}, mark), make("p", {className: "ends"}, make("span", {}, "Right to wait"), make("span", {}, "Too careful"))), m.words ? make("p", {}, m.words) : null);
  }
  if (t) out.push(make("h3", {}, t.paper ? "Its trade now, without money" : "Its trade now"), t.paper ? make("p", {className: "soft"}, "This one goes on without money, only to learn from it.") : null, facts([[`${t.name}, ${COIN[t.coin]}`, `Wants ${wants(t)}`, t.legs.join(", ")], ["Now", inr(t.worth), "if closed now"], ["Can lose", inr(t.risk), "at most"], ["Can win", t.best === null ? "no fixed limit" : inr(t.best), "at best"], ["Ends", when(t.ends)]]), t.why ? make("p", {}, t.why) : null);
  else if (w.why_not) out.push(make("h3", {}, "Its trade now"), make("p", {}, w.why_not));
  if (p) out.push(make("h3", {}, "Its purse"), make("p", {className: "num"}, p.words), p.trades ? make("p", {className: "num"}, `${p.trades} finished, ${p.won} won, ${inr(p.made)} in all.`) : null);
  if (w.asked && w.asked.length) out.push(make("h3", {}, "What it asked the brain"), make("ol", {className: "asked"}, ...w.asked.map((q) => make("li", {}, make("small", {className: "num"}, when(q.at)), make("b", {}, q.asked), ...[["Found", q.found], ["Did", q.did], ["Came of it", q.came]].filter(([, x]) => x).map(([k, x]) => make("p", {}, make("span", {}, k), x))))));
  if (w.trades && w.trades.length) out.push(make("h3", {}, "Finished"), rows(w.trades.map((x) => row(`${x.name}, ${COIN[x.coin]}`, `Wanted ${wants(x)}. ${when(x.closed)}. ${x.why}.`, make("span", {className: "num"}, inr(x.made))))));
  return out;
}

function thinkingPage() {
  const b = data.market.brain, c = b && !b.error ? b.coins[coin] : null;
  if (!c || c.error) return [make("h1", {}, "Its thinking"), make("p", {className: "problem"}, b ? `${b.error || c.error}.` : "It has not looked at the market yet.")];
  thought = Math.min(thought, c.thinking.steps.length - 1);
  const angles = c.families.map((f) => opener(f.name, familyNote(f), f.side ? tag(f.side, SIDE[f.side]) : "", familyBody(f)));
  const then = b.account ? b.account.open.filter((t) => t.coin === coin && t.thinking) : [];
  const parts = {
    angles: () => [heading("Everything it watches", `${c.live} of ${c.angles} angles have data. What they are for:`), make("ul", {className: "jobs"}, ...Object.entries(JOB).filter(([k]) => c.jobs[k]).map(([k, words]) => make("li", {}, make("b", {className: "num"}, String(c.jobs[k])), words))), folds(angles),
      then.length ? heading("What it thought when it opened the trades that are open now") : null, then.length ? folds(then.map((t) => opener(t.name, when(t.opened), "", t.thinking.steps.flatMap((s) => [make("h3", {}, s.title), ...stepBody(s)])))) : null],
    model: () => secondOpinion(b.adviser), whatif: () => [...whatIf(b.whatif), ...sideAccounts(b.sides, b.holding || {})], moves: () => whyPriceMoved(b), wild: () => wildCard(b.wildcard)};
  if (part === "wild" && !b.wildcard) part = "angles";
  const under = parts[part]();
  return [thought >= 0 ? make("h1", {className: "sr"}, `${COIN[coin]}: its thinking`) : null, make("section", {className: "mind-box"}, mindPicture("mind", c, false, thought), thoughtCard(c)),
    make("p", {className: "soft fine"}, `From ${when(c.thinking.at)}. It thinks everything through again every 15 minutes, and every 5 minutes while there is a strong chance.`),
    chooser("More about BinduFlux AI", b.wildcard ? [WILD, ...AFTER] : AFTER, part, (id) => { part = id; }), make("div", {className: "under"}, ...(under.length ? under : [make("p", {className: "soft"}, "Nothing here yet.")]).filter(Boolean))];
}

// Small and large accounts as two crowds. The numbers are the engine's; a crowd is drawn only when its number is there.
function crowdScene(v) {
  const small = v.crowd.find((c) => c.name.startsWith("Small traders")), large = v.crowd.find((c) => c.name.startsWith("Largest accounts")), ratio = (c) => c && parseFloat(c.value) > 0 ? parseFloat(c.value) : null;
  const groups = [ratio(small) && {name: "Small traders", ratio: ratio(small), many: 150, size: 3.4}, ratio(large) && {name: "Largest accounts", ratio: ratio(large), many: 22, size: 9}].filter(Boolean), mood = v.crowd.find((c) => c.name.startsWith("Fear"));
  const strings = v.crowd.map((c) => [c, /^higher than (\d+)%/.exec(c.detail)]).filter(([, m]) => m);
  return scene("crowd", "The crowd", "split", talk(make("h2", {}, "What traders are doing"), groups.length ? make("p", {}, groups.map((g) => `${g.name}: ${g.ratio} longs for each short.`).join(" ")) : make("p", {className: "soft"}, "The crowd can't be read right now."),
    mood ? make("p", {className: "num"}, `Fear and Greed: ${mood.value}.`) : null,
    make("ul", {className: "strings"}, ...strings.map(([c, m]) => { const bead = make("i", {ariaHidden: "true"}); bead.style.left = `${m[1]}%`; return make("li", {}, make("span", {}, c.name), make("b", {className: "num"}, c.value), make("div", {className: "string"}, bead), make("small", {}, c.detail)); })),
    buttons(more("All crowd numbers", "crowd", "What traders are doing", () => [v.crowd.length ? rows(v.crowd.map((c) => row(c.name, c.detail, make("span", {className: "num"}, c.value)))) : make("p", {}, "Nothing to show right now.")]))),
    groups.length ? make("div", {className: "seen"}, stage("crowd", crowd, groups, groups.map((g) => `${g.name}: ${g.ratio} longs for each short`).join(", "), "crowd"), make("p", {className: "ends"}, make("span", {}, "Long"), make("span", {}, "Short"))) : null);
}

function optionScene(v) {
  const o = v.options, gap = o && o.moved !== null ? o.index - o.moved : null;
  return scene("options", "Options", "split flip", talk(make("h2", {}, "What option prices say"), ...(o ? [make("p", {className: "say"}, gap === null ? "How price really swung is not known" : Math.abs(gap) < 5 ? "Priced about right for recent moves" : gap > 0 ? "Dear for recent moves" : "Cheap for recent moves"),
      make("ul", {className: "keys2 num"}, make("li", {}, make("i", {className: "dots"}), "Swings expected", make("b", {}, `${o.index.toFixed(0)}% a year`)), make("li", {}, make("i"), "Swings that happened", make("b", {}, o.moved === null ? "no data" : `${o.moved.toFixed(0)}% a year`)))] : [make("p", {className: "problem"}, "The worldwide options feed is out of date, so nothing is shown.")]),
    o ? buttons(more("More from options", "options", "What option prices say", () => [optionFacts(o)])) : null), o ? stage("waves", waves, {expected: o.index, happened: o.moved}, `Options expect swings of ${o.index.toFixed(0)}% a year`, "waves") : null);
}

function dayScene() {
  const t = data.market.today;
  return scene("day", "Today", "split", talk(make("h2", {}, "Today"), todayBlock(), buttons(link("#news", "See what is coming"))), stage("dial", dial, {hours: t.hours, hour: new Date(data.market.at * 1000).getUTCHours(), day: t.day}, `${t.day}. Each petal is one hour in India, as long as moves in that hour usually are.`, "dial"));
}

function levelScene(v) {
  return scene("levels", "Prices worth knowing", "tall split flip", talk(make("h2", {}, "Prices worth knowing"), make("p", {className: "soft"}, "Each at its true distance from price now."), buttons(more("With distances", "levels", "Prices worth knowing", () => [ladder(v)]))),
    stage("shaft", shaft, {levels: v.levels.map((l) => ({name: l.name, price: l.price, words: usd(l.price)})), price: v.price, now: usd(v.price)}, `Price now ${usd(v.price)}. ${v.levels.map((l) => `${l.name} ${usd(l.price)}`).join(", ")}.`, "shaft"));
}

const marketScreens = {
  thinking: () => wrap("Its thinking", true, thinkingPage),

  market: () => wrap("Market", true, () => {
    const v = view(), m = v.market, f = v.frames.find((x) => x.id === "medium"), all = allSources(), bad = all.filter((h) => !h.ok).length;
    return [scene("now", "Elephants", "hero", trendLanes(v.trends), ...elephantScene(v)), pressureScene(),
      scene("scales", "The pull", "split flip", talk(make("h2", {}, v.verdict.headline), make("p", {}, tag(...TRUST[f.trust])), f.ends ? make("p", {className: "num"}, `Price has to ${f.side === "short" ? "rise above" : "fall below"} ${usd(f.ends)} for this view to stop leaning ${f.side}.`) : null,
          v.verdict.careful ? make("p", {className: "careful"}, v.verdict.careful) : null, buttons(link("#checklist", "See every check"), more("What happened before", "past", "After weeks like this", () => [make("p", {}, v.verdict.ticks), make("p", {}, v.verdict.past), make("p", {className: "soft"}, "The stars that count passed our test on nine years of history. Only the 7-day view has shown an edge on years it had not seen.")]))), galaxyPicture(f, "galaxies")),
      brainPanel(), crowdScene(v), optionScene(v), dayScene(), levelScene(v),
      scene("suited", "What suited", "wide-scene", make("h2", {}, m ? `What suited ${m.name.toLowerCase()} markets like this one` : "Kind of market"), make("p", {className: "soft"}, m ? "Simple strategies in the same kind of market since 2017, after costs. The longer the bar, the surer the result. A map for research, not proof." : "Not enough data to say."), m ? playbook(m) : null,
        make("p", {className: "sources"}, link("#sources", bad ? `${bad} of ${all.length} sources are out of date` : `All ${all.length} sources are up to date`), ` Updated ${clock(data.market.at)}.`))].filter(Boolean);
  }),

  checklist: () => wrap("Checklist", true, () => {
    const f = frameNow(), dropped = droppedChecks(f), turns = f.counted.map((id) => [id, f.checks[id]]).filter(([, c]) => c.flips);
    return [make("div", {className: "headline"}, make("h1", {}, `${COIN[coin]}, ${f.name.toLowerCase()}: ${f.lean.toLowerCase()}`), horizons()),
      scene("scales", "The pull", "wide-scene", galaxyPicture(f, "galaxies-large"), make("div", {className: "trust-line"}, tag(...TRUST[f.trust]), make("span", {}, f.trust === "Not proven" ? "Taken together, these checks have not beaten a coin toss on years they had not seen. Use them as background." : "Taken together, the checks that count showed a small edge on years they had not seen."),
        f.ends ? make("span", {className: "num"}, `The view stops leaning ${f.side} if price reaches ${usd(f.ends)}.`) : null)),
      turns.length ? scene("turns", "Turning points", "split flip tall", talk(make("h2", {}, "Where checks change their mind"), make("p", {className: "soft"}, "When price crosses one of these, that star changes sides.")), stage("turns", shaft, {levels: turns.map(([id, c]) => ({name: c.state === -1 ? data.market.guide[id].short : data.market.guide[id].long, price: c.flips, words: usd(c.flips)})), price: view().price, now: usd(view().price)}, `Price now ${usd(view().price)}. ${turns.length} checks change their mind at a known price.`, "shaft")) : null,
      scene("cases", "Both sides", "", make("div", {className: "two cases"}, caseCard(f, "long"), caseCard(f, "short")), dropped ? folds([dropped]) : null),
      scene("record", "Our record", "", heading("How our own calls are doing", "Every call is written down when it is made and scored when its time is up."), ownRecord())];
  }),

  trades: () => wrap("Trades", true, () => {
    const t = view().trades, list = [...t.ideas].sort((a, b) => b.passes - a.passes), good = list.filter((i) => i.passes), chosen = list.find((i) => keyOf(i) === picked) || list[0];
    const own = ownMix(data.market.brain && data.market.brain.wildcard);
    const head = make("section", {className: "answer"}, own ? make("p", {className: "kicker"}, "Known kinds of trades, held against fixed rules") : null, make(own ? "h2" : "h1", {}, good.length ? `${good.length} ${COIN[coin]} ${good.length === 1 ? "trade passes" : "trades pass"} every rule` : `No ${COIN[coin]} trade passes every rule right now`),
      make("p", {}, good.length ? "Open it to see the orders, the most it can lose, and why it passed." : `${t.ideas.length} trades priced. The rules say stand aside, and that is a decision too.`),
      buttons(more("How the average is worked out", "average", "How the average is worked out", () => [make("p", {}, "Each trade is settled at 100 equally likely prices, taken from how far price really moved in the past and centred on today's price. When the 7-day view leans, we add only half of what such a lean was really worth before. We repeat that with the moves options expect and with the moves of recent weeks. Last, we take the option market's own prices as right: then an option trade costs its spread and fees, and only a tested lean can earn more. The worst answer counts.")]),
        t.compare ? more("Options or the future?", "compare", "Options or the future?", () => [make("p", {className: "num"}, t.compare)]) : ""));
    const foot = [...t.problems.map((p) => make("p", {className: "problem"}, `Not priced: ${p}.`)), make("p", {className: "careful"}, "Research by fixed rules, not advice. None of these trades has been backtested on Delta prices yet, and BinduFlux cannot place orders.")];
    if (!list.length) return [own, head, ...foot].filter(Boolean);
    if (tight()) {
      const deck = make("div", {className: "deck", tabIndex: 0, role: "group", ariaLabel: `${list.length} trades. Swipe sideways.`}, ...list.map((i) => tradeCard(i, false)));
      deck.dataset.keep = "deck " + coin;
      const dots = make("p", {className: "deck-at num", ariaHidden: "true"}, `1 of ${list.length}`), at = () => { dots.textContent = `${Math.min(list.length, Math.round(deck.scrollLeft / (deck.firstChild.offsetWidth + 14)) + 1)} of ${list.length}, swipe for more`; };
      deck.addEventListener("scroll", at, {passive: true}); queueMicrotask(at);
      return [own, head, deck, dots, ...foot].filter(Boolean);
    }
    const chance = (i) => i.race ? i.race.target : i.chance, choose = (key) => { picked = key; render(); };
    const picks = make("div", {className: "names"}, ...list.map((i) => { const b = make("button", {type: "button", onclick: () => choose(keyOf(i))}, i.name, make("small", {}, i.expiry ? ist(i.expiry, {day: "numeric", month: "short"}) : "future")); b.setAttribute("aria-pressed", i === chosen); return b; }));
    return [own, head, make("div", {className: "space"}, make("div", {className: "space-left"}, stage("planets", planets, {key: coin, chosen: keyOf(chosen), pick: choose, list: list.map((i) => ({key: keyOf(i), name: i.name, chance: chance(i), average: i.average, direction: i.direction, rules: i.checks.map((c) => c.ok === true)}))}, `${list.length} trades by how often they win and what they earn on average.`, "planets"),
        make("p", {className: "soft fine"}, "Each planet stands at the worst of our views, and its tail runs to the best. The ring shows the rules it passes. Teal earns from a rise, orange from a fall."), picks), tradeCard(chosen, true)), ...foot].filter(Boolean);
  }),

  news: () => wrap("News", false, () => {
    const m = data.market, names = ["All", ...[...new Set(m.news.map((n) => n.topic))].sort((a, b) => (a === "Other") - (b === "Other"))], listed = m.news.filter((n) => topic === "All" || n.topic === topic), first = every ? listed : listed.slice(0, 8);
    const out = (href, words) => make("a", {href, target: "_blank", rel: "noopener noreferrer"}, words);
    const bigger = (n) => `Moves that day are usually ${Math.round(Math.abs(n) * 100)}% ${n < 0 ? "smaller" : "bigger"}`;
    const event = (e) => row(e.name, `${when(e.at)}${e.size ? ". " + bigger(e.size) : ""}`, e.major ? tag("doing", e.at > m.at ? `Big one, in ${span(e.at - m.at)}` : "Just out") : make("span", {className: "soft num"}, e.at > m.at ? `in ${span(e.at - m.at)}` : "just out"));
    const at = Math.min(date ?? Math.max(0, m.events.findIndex((e) => e.major && e.at > m.at)), m.events.length - 1);
    return [scene("sky", "What is coming", "sky-scene", make("div", {className: "headline"}, make("h1", {}, "What is coming")), ...(m.events.length ? [stage("sky", sky, {list: m.events.slice(0, 12), lag: Date.now() / 1000 - data.market.at, chosen: at, pick: (k) => { date = k; render(); }}, `${m.events.length} events in the next three weeks. ${m.events.map((e) => `${e.name}, ${when(e.at)}`).join(". ")}.`, "sky"), rows([event(m.events[at])]),
        buttons(more("All dates", "dates", "Next three weeks", () => [rows(m.events.map(event))]))] : [make("p", {className: "soft"}, "Nothing on the calendar.")])),
      scene("big", "The big picture", "", heading("The big picture", "Helps and hurts are for crypto, and come from our tests. Weakly means the check failed at least one rule, so it counts in no view."), make("ul", {className: "tides"}, ...m.big.map(bigRow))),
      scene("lines", "Headlines", "", heading("Headlines", "Sorted by topic. We do not score their mood, because no such score has passed a test here yet."), chooser("Topic", names.map((n) => [n, n === "All" ? n : `${n} (${m.news.filter((x) => x.topic === n).length})`]), topic, (n) => { topic = n; }),
        listed.length ? rows(first.map((n) => row(out(n.link, n.title), `${n.source}, ${clock(n.at)}`))) : make("p", {className: "soft"}, "No headlines under this topic."),
        listed.length > first.length ? make("button", {type: "button", className: "plain all", onclick: () => { every = true; render(); }}, `Show all ${listed.length} headlines`) : null)].filter(Boolean);
  }),

  sources: () => wrap("Data sources", false, () => { const all = allSources(), good = all.filter((h) => h.ok).length;
    return [make("h1", {}, "Where the numbers come from"), make("div", {className: "lamps", role: "img", ariaLabel: `${good} of ${all.length} sources are up to date`}, ...all.map((h) => make("i", {className: h.ok ? "on" : "", title: h.name}))), make("p", {className: "lead"}, `${good} of ${all.length} up to date. When a source goes quiet its last answer is kept for a while, then dropped. Checks that need it say “no data” and tick neither side.`),
      rows(all.map((h) => row(h.name, `${h.source}${h.age === null ? "" : h.age < 60 ? ", less than a minute ago" : `, ${span(h.age)} ago`}${h.error ? `. ${h.error}` : ""}`, h.ok ? tag("good", "Up to date") : tag("bad", "Out of date")))),
      heading("Credits", "Free sources, used under their own terms for private research. Nothing here is passed on or sold."), rows(CREDITS.map(([name, link, note]) => row(make("a", {href: link, target: "_blank", rel: "noopener noreferrer"}, name), note))),
      heading("Not covered yet"), rows([row("Money going in and out of Bitcoin funds (ETFs)", "We found no free source we are allowed to read and can depend on."), row("Forecast models and a written news summary", "Planned. A model joins only after it beats the simple checks above.")])]; }),
};
