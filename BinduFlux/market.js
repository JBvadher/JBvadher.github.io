"use strict";
// The market screens. Every number comes from the engine (src/binduflux/market); nothing is worked out or judged here.
let coin = "BTC", horizon = "medium", risk = 100, topic = "All", every = false;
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
function coinBar() {
  return make("div", {className: "coins", role: "group", ariaLabel: "Coin"}, ...Object.keys(COIN).map((c) => {
    const v = data.market.coins[c];
    const b = make("button", {type: "button", onclick: () => { coin = c; render(); }}, make("span", {}, COIN[c]), make("b", {className: "num"}, v.error ? "no data" : usd(v.now ? v.now.price : v.price)),
      make("span", {className: "num soft"}, v.now ? change(v.now.change) + " in a day" : ""));
    b.setAttribute("aria-pressed", c === coin);
    return b;
  }));
}

// One bead per tested check, on a wire. It sits on the side it ticks; a bead that ticks neither side waits below.
function beads(frame, big = false) {
  const bead = (kind) => make("i", {className: "bead " + kind});
  const many = (n, kind) => Array.from({length: n}, () => bead(kind));
  const wire = make("div", {className: "wire" + (big ? " big" : ""), role: "img", ariaLabel: `${frame.long} checks tick Long, ${frame.short} tick Short, ${frame.neither} neither, ${frame.missing} without data`},
    make("span", {className: "end num"}, make("b", {}, frame.long), " Long"), make("span", {className: "half left"}, ...many(frame.long, "long")), make("span", {className: "post"}),
    make("span", {className: "half"}, ...many(frame.short, "short")), make("span", {className: "end right num"}, make("b", {}, frame.short), " Short"));
  const idle = frame.neither + frame.missing;
  return make("div", {}, wire, idle ? make("p", {className: "idle soft"}, ...many(frame.neither, "none"), ...many(frame.missing, "gone"), ` ${frame.neither ? frame.neither + " tick neither side" : ""}${frame.neither && frame.missing ? ", " : ""}${frame.missing ? frame.missing + " without data" : ""}`) : null);
}

function frameCard(f) {
  const r = view().ranges.find((x) => x.days === f.days);
  const go = make("a", {className: "frame", href: "#checklist", onclick: () => { horizon = f.id; }}, make("h3", {}, f.name), make("p", {className: "lean"}, f.lean), beads(f), tag(...TRUST[f.trust]),
    r ? make("p", {className: "soft num"}, r.proven ? `8 times in 10, price ends between ${usd(r.low)} and ${usd(r.high)}.` : `Rough guide only: ${usd(r.low)} to ${usd(r.high)}. This range failed its test.`) : null, make("span", {className: "go"}, "See the checks"));
  return go;
}

const ARROW = {Up: "\u25B2", Down: "\u25BC", Sideways: "\u25C6"};
const trendStrip = (list) => make("ul", {className: "trend"}, ...list.map((t) => make("li", {}, make("span", {className: "soft"}, t.chart), make("b", {className: t.now ? t.now.toLowerCase() : ""}, make("i", {ariaHidden: "true"}, t.now ? ARROW[t.now] : ""), " ", t.now || "No data"))));

// Price for the last 60 days, the usual reach of the next week, and below it what the 7-day view said each day.
function priceChart(v) {
  const past = v.frames[1].past.filter((p) => p[2] !== null), week = v.ranges.find((r) => r.days === 7), DAY = 86400;
  if (past.length < 2 || !week) return make("p", {className: "problem"}, "The chart needs prices and expected swings, and one of them is missing.");
  const tight = innerWidth < 720, W = tight ? 420 : 1000, H = tight ? 330 : 360, L = 8, R = tight ? 62 : 74, T = 12, B = 24, S = 46;
  const now = past.at(-1)[2], t0 = past[0][0], t1 = past.at(-1)[0], t2 = t1 + 7 * DAY;
  const all = [...past.map((p) => p[2]), week.low, week.high], top = Math.max(...all), low = Math.min(...all), pad = (top - low) * 0.06;
  const x = (t) => L + (W - L - R) * (t - t0) / (t2 - t0), floor = H - B - S - 12, y = (p) => T + (floor - T) * (top + pad - p) / (top - low + 2 * pad);
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${COIN[coin]} price over 60 days, now ${usd(now)}. Next week it usually ends between ${usd(week.low)} and ${usd(week.high)}.`});
  const raw = (top - low) / 4, unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find((m) => m * unit >= raw) * unit;
  for (let p = Math.ceil((low - pad) / step) * step; p <= top + pad; p += step) {
    picture.append(svg("line", {x1: L, x2: W - R, y1: y(p), y2: y(p), class: "grid"}));
    if ([now, week.low, week.high].every((q) => Math.abs(y(q) - y(p)) > 15)) picture.append(svg("text", {x: W - R + 6, y: y(p) + 4}, usd(p)));
  }
  // the reach grows with the square root of time, so the cone is curved
  const cone = (a, b) => { const at = (edge, k) => `${x(t1 + k * DAY / 2).toFixed(1)} ${y(now * (edge / now) ** Math.sqrt(k / 14)).toFixed(1)}`, steps = [...Array(15).keys()];
    return "M" + steps.map((k) => at(a, k)).join("L") + "L" + steps.reverse().map((k) => at(b, k)).join("L") + "Z"; };
  picture.append(svg("path", {d: cone(week.high, week.low), class: "reach"}), svg("path", {d: cone(week.upper, week.lower), class: "reach"}));
  picture.append(svg("path", {d: "M" + past.map((p) => `${x(p[0]).toFixed(1)} ${y(p[2]).toFixed(1)}`).join("L"), class: "price"}));
  for (const [p, bold] of [[week.high, 0], [now, 1], [week.low, 0]]) picture.append(svg("text", {x: W - R + 6, y: y(p) + 4, class: bold ? "strong" : ""}, usd(p)));
  const mid = H - B - S / 2, wide = Math.max(2, (W - L - R) / 67 - 2);
  picture.append(svg("line", {x1: L, x2: W - R, y1: mid, y2: mid, class: "grid"}), svg("text", {x: W - R + 6, y: mid - 8}, "Long"), svg("text", {x: W - R + 6, y: mid + 16}, "Short"));
  for (const [t, s] of past) if (s) picture.append(svg("rect", {x: x(t) - wide / 2, y: s > 0 ? mid - s * S / 2 : mid, width: wide, height: Math.max(1, Math.abs(s) * S / 2), rx: 1.5, class: s > 0 ? "is-long" : "is-short"}));
  for (let i = 7; i < past.length - (tight ? 12 : 3); i += tight ? 21 : 14) picture.append(svg("text", {x: x(past[i][0]), y: H - 6, "text-anchor": "middle"}, ist(past[i][0] - DAY / 2, {day: "numeric", month: "short"})));
  picture.append(svg("text", {x: x(t2), y: H - 6, "text-anchor": "end"}, "next week"));
  const line = svg("line", {y1: T, y2: H - B, class: "cross"}), dot = svg("circle", {r: 4.5, class: "dot"}), out = make("output", {className: "num soft"});
  picture.append(line, dot);
  const show = ([t, s, p], cross) => {
    out.textContent = `${ist(t - DAY / 2, {day: "numeric", month: "short"})}: ${usd(p)}. The 7-day view ${s === null ? "had no data" : s >= 0.2 ? "leaned long" : s <= -0.2 ? "leaned short" : "was mixed"}.`;
    dot.setAttribute("cx", x(t)); dot.setAttribute("cy", y(p)); line.setAttribute("x1", x(t)); line.setAttribute("x2", x(t)); line.setAttribute("visibility", cross ? "visible" : "hidden");
  };
  picture.addEventListener("pointermove", (e) => { const box = picture.getBoundingClientRect(), t = t0 + ((e.clientX - box.left) / box.width * W - L) / (W - L - R) * (t2 - t0);
    show(past.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), true); });
  picture.addEventListener("pointerleave", () => show(past.at(-1), false));
  show(past.at(-1), false);
  return make("div", {className: "chart"}, make("div", {className: "pick"}, out), picture);
}

const HOW = {"Follow the trend, both ways": "Long above the 50-day average, short below it", "Hold only in uptrends": "Long above the 50-day average, otherwise out", "Buy dips": "Buy a sharp fall, hold a week", "Fade the range": "Buy the low edge, sell the high edge",
  "Hold the coin": "Buy and wait", "Collect funding": "Own the coin, short the future, collect the payments", "Sell volatility": "Sell options, betting on smaller moves than expected", "Buy volatility": "Buy options, betting on bigger moves than expected"};
function playbook(m) {
  const list = [...m.playbook].sort((a, b) => Math.abs(b.t) - Math.abs(a.t));
  const amount = (p) => p.name.endsWith("volatility") ? `${p.average >= 0 ? "+" : "\u2212"}${Math.abs(p.average).toFixed(1)} points` : `${change(p.average)} a month`;
  const part = (suited, title) => { const some = list.filter((p) => p.suited === suited);
    return make("section", {}, make("h3", {}, title), some.length ? rows(some.map((p) => row(p.name, HOW[p.name], make("span", {className: "stack num"}, amount(p), suited ? tag(Math.abs(p.t) >= 2 ? "good" : "", Math.abs(p.t) >= 2 ? "Clearly" : "Weakly") : "")))) : make("p", {className: "soft"}, "None.")); };
  return two(part(true, "Held up"), part(false, "Did not hold up"));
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

function guideRow() {
  const item = opener("How to read this", null, "", [make("ol", {},
    make("li", {}, "Read the headline. It says which side the 7-day view leans to, or that there is no clear side."),
    make("li", {}, "Look at the beads. Each one is a check that passed our test on nine years of history. Beads left of the line tick Long, beads right of it tick Short."),
    make("li", {}, "Look at the trust label. Fair means a small edge on years the rules had not seen. Not proven means it has not beaten a coin toss, so use it as background."),
    make("li", {}, "Open Checklist to see both sides line by line, and the price at which each check changes its mind."),
    make("li", {}, "Open Trades for ideas priced on Delta India. If none passes every rule, the answer is to stand aside."))]);
  const list = folds([item]);
  list.classList.add("guide");
  return list;
}

// ------------------------------------------------------------------ trade ideas
function payoff(i) {
  const W = innerWidth < 720 ? 330 : 420, H = 150, L = 10, R = 10, T = 22, B = 24, c = i.curve, xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  const a = Math.min(...xs), b = Math.max(...xs), hi = Math.max(...ys, 0), lo = Math.min(...ys, 0), spot = Number(i.spot);
  const x = (p) => L + (W - L - R) * (p - a) / (b - a), y = (v) => T + (H - T - B) * (hi - v) / (hi - lo);
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", class: "payoff", "aria-label": `Result by final price. Breaks even at ${i.even.map(usd).join(" and ")}.`});
  const hair = (hi - lo) / 500;
  for (const [test, kind] of [[(v) => v >= -hair, "is-long"], [(v) => v <= hair, "is-short"]]) {
    for (let k = 1; k < c.length; k++) if (test(c[k - 1][1]) && test(c[k][1])) picture.append(svg("path", {d: `M${x(c[k - 1][0])} ${y(0)}L${x(c[k - 1][0])} ${y(c[k - 1][1])}L${x(c[k][0])} ${y(c[k][1])}L${x(c[k][0])} ${y(0)}Z`, class: "wash " + kind}));
  }
  picture.append(svg("line", {x1: L, x2: W - R, y1: y(0), y2: y(0), class: "grid"}), svg("path", {d: "M" + c.map((p) => `${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("L"), class: "price"}));
  const side = (px) => px < 60 ? "start" : px > W - 60 ? "end" : "middle";
  picture.append(svg("line", {x1: x(spot), x2: x(spot), y1: T - 6, y2: H - B, class: "cross"}), svg("text", {x: x(spot), y: 12, "text-anchor": side(x(spot))}, `now ${usd(spot)}`));
  for (const e of i.even) picture.append(svg("circle", {cx: x(Number(e)), cy: y(0), r: 4, class: "dot"}), svg("text", {x: x(Number(e)), y: H - 8, "text-anchor": side(x(Number(e)))}, usd(e)));
  return picture;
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
  return [payoff(i), make("ul", {className: "legs num"}, ...i.legs.map((l) => make("li", {}, make("b", {}, l.do), ` ${l.strike ? `${usd(l.strike)} ${l.kind}` : `${COIN[i.coin]} future`} at ${usd(l.price)}`, make("small", {}, l.symbol)))),
    facts([i.type === "future" ? ["Stop", usd(i.stop), i.stop_why] : null, i.type === "future" ? ["Target", usd(i.target), "lower or upper edge of the usual week"] : null,
      ["Most you can lose", `${cents(lose)} a lot`], ["Most you can win", win === null ? "No limit" : `${cents(win)} a lot`], ["Breaks even at", i.even.map(usd).join(" and ")],
      i.race ? ["Target before stop", band(i.race.target, share)] : ["Chance of a profit", band(i.chance, share)],
      ["Average result", band(i.average, perHundred), "for every $100 at risk"], ["Fees and tax to open" + (i.type === "future" ? " and close" : ""), `${cents(i.fees)} a lot`], ["One lot", `${i.lot} ${i.coin}`, usd(i.lot * i.spot) + " worth"]]),
    make("h3", {}, "Rules"), make("ul", {className: "ticks"}, ...i.checks.map(ticked)),
    make("label", {className: "size"}, "If I am ready to lose this many dollars", field), sized];
}

const ends = (i) => i.expiry ? `ends ${when(i.expiry)}` : "up to a week, with a stop";
function ideaRow(i, open) {
  const missed = i.checks.filter((c) => c.ok !== true);
  const side = make("span", {className: "stack num"}, tag(i.passes ? "good" : "", i.passes ? "Passes every rule" : `${passed(i)} of ${i.checks.length} rules`), make("small", {}, `${band(i.average, perHundred)} per $100`));
  const item = opener(i.name, `${i.hope}. ${ends(i)[0].toUpperCase()}${ends(i).slice(1)}.${missed.length ? ` Misses: ${missed.map((c) => small(c.text)).join("; ")}.` : ""}`, side, ideaBody(i));
  item.className = "idea";
  $("details", item).dataset.key = `${i.coin} ${i.name} ${i.expiry}`;
  if (open) $("details", item).open = true;
  return item;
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
  const want = side === "long" ? 1 : -1, n = side === "long" ? f.long : f.short;
  const items = f.counted.map((id) => {
    const c = f.checks[id], g = data.market.guide[id], state = c.state === null ? "gone" : c.state === want ? side : "none";
    const item = opener(g[side], c.now, "", checkDetail(id, c)), head = $("summary > div", item);
    $("details", item).dataset.key = `${side} ${id}`;
    head.before(make("i", {className: "bead " + state, ariaHidden: "true"}));
    head.prepend(make("span", {className: "sr"}, state === side ? "Ticked: " : state === "gone" ? "No data: " : "Not ticked: "));
    return item;
  });
  return make("section", {className: "case " + side}, make("h2", {}, make("i", {ariaHidden: "true"}, side === "long" ? "\u25B2" : "\u25BC"), ` The case for ${SIDE[side]}`, make("span", {className: "num"}, `${n} of ${f.counted.length}`)), folds(items));
}

const SAYS = {1: "Long", "-1": "Short", 0: "Neither", null: "No data"};
function others(f, grade, words, note) {
  const list = Object.entries(f.checks).filter(([id]) => !f.counted.includes(id) && data.market.guide[id].grade === grade);
  if (!list.length) return null;
  const n = (s) => list.filter(([, c]) => c.state === s).length;
  const item = opener(words, `${list.length} checks. Now: ${n(1)} say Long, ${n(-1)} say Short, ${n(0)} neither. ${note}`, "", [make("ul", {className: "plain-list"}, ...list.map(([id, c]) => {
    const g = data.market.guide[id];
    return make("li", {}, make("div", {}, c.state === -1 ? g.short : g.long, make("small", {}, c.now), make("small", {}, `Score ${g.t}. ${g.fails.join(", ")}`)), make("b", {className: "says"}, SAYS[c.state]));
  }))]);
  $("details", item).dataset.key = grade + f.id;
  return item;
}

function ownRecord() {
  const r = data.market.record, name = {short: "24-hour view", medium: "7-day view", long: "30-day view"};
  return rows(Object.entries(r).map(([k, x]) => row(name[k], x.written ? `${x.written} written down since ${day(x.first)}, ${x.finished} finished` : "The first one is written down when the day closes at 5:30 am IST",
    make("span", {className: "num"}, x.called >= 20 ? `${share(x.right / x.called)} right` : "Too early to say"))));
}

// ------------------------------------------------------------------ news and the wider world
const EFFECT = {helps: ["good", "Helps"], hurts: ["short", "Hurts"], neutral: ["", "Neutral"], "no data": ["bad", "No data"], "not tested": ["", "Not tested"], "tested, no use": ["", "Tested, no use"]};
function spark(values) {
  if (!values || values.length < 3) return make("span", {className: "spark"});
  const W = 90, H = 26, lo = Math.min(...values), hi = Math.max(...values), y = (v) => 3 + (H - 6) * (hi === lo ? 0.5 : (hi - v) / (hi - lo));
  const picture = svg("svg", {viewBox: `0 0 ${W} ${H}`, class: "spark", "aria-hidden": "true"});
  picture.append(svg("path", {d: "M" + values.map((v, i) => `${(3 + (W - 8) * i / (values.length - 1)).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}), svg("circle", {cx: W - 5, cy: y(values.at(-1)), r: 2.5}));
  return picture;
}
const bigRow = (b) => { const [kind, words] = EFFECT[b.effect]; return make("li", {className: "wide"}, make("div", {}, b.name, make("small", {className: "num"}, b.change + (b.date ? `. Latest figure: ${day(b.date)}` : ""))), spark(b.line), make("b", {className: "num"}, b.value), tag(kind, words + (b.counts ? "" : kind === "good" || kind === "short" ? ", weakly" : ""))); };

// Every screen goes through here: what to say when there is no data, old data, or no data for this coin.
const wrap = (title, byCoin, body) => {
  const m = data.market;
  if (!m || m.error) return [make("h1", {}, title), make("p", {className: "problem"}, "The market engine has not sent anything yet, or it can't be read. The rest of BinduFlux still works.")];
  const old = m.age > 300 ? make("p", {className: "careful"}, `The market engine last answered ${span(m.age)} ago. Treat everything here as out of date.`) : null;
  if (!byCoin) return [old, ...body()].filter(Boolean);
  const failed = () => [make("section", {className: "answer"}, make("h1", {}, `No ${COIN[coin]} view right now`), make("p", {className: "problem"}, `${view().error}. The other coin is not affected.`))];
  return [coinBar(), old, ...(view().error ? failed() : body())].filter(Boolean);
};

const marketScreens = {
  market: () => wrap("Market", true, () => {
    const v = view(), m = v.market, week = v.frames[1], bad = data.market.health.filter((h) => !h.ok).length;
    return [make("div", {className: "top"}, make("section", {className: "answer"}, make("h1", {}, v.verdict.headline), beads(week, true), make("p", {}, v.verdict.ticks, " ", tag(...TRUST[week.trust])), make("p", {className: "soft"}, v.verdict.past),
          week.ends ? make("p", {className: "num"}, `Price has to ${week.side === "short" ? "rise above" : "fall below"} ${usd(week.ends)} for this view to stop leaning ${week.side}.`) : null,
          v.verdict.careful ? make("p", {className: "careful"}, v.verdict.careful) : null, make("p", {className: "links"}, make("a", {href: "#checklist", onclick: () => { horizon = "medium"; }}, "See both checklists"), make("a", {href: "#trades"}, "See trade ideas"))),
        make("section", {className: "brief"}, make("h2", {}, "In short"), make("dl", {className: "num"}, ...v.brief.map((b) => make("div", {}, make("dt", {}, b.topic), make("dd", {}, b.text)))))), guideRow(),
      heading("Short, medium and long term", "Each bead is one check that passed our test on nine years of history. Only the 7-day view has shown an edge on years it had not seen."),
      make("div", {className: "frames"}, ...v.frames.map(frameCard)),
      heading("Trend on each chart", "What each chart looks like now. A picture of the present, not a forecast."), trendStrip(v.trends),
      heading("Price, and how far it usually gets in a week", "The shaded area is where price ends 8 times in 10, the darker part 5 in 10. The bars below show what the 7-day view said each day."), priceChart(v),
      m ? heading(`What suited ${m.name.toLowerCase()} markets like this one`, "How simple strategies did in the same kind of market since 2017, after costs. A map for research, not proof.") : heading("Kind of market", "Not enough data to say."),
      m ? playbook(m) : null, two(make("section", {}, make("h2", {}, "Today"), todayBlock()), make("section", {}, make("h2", {}, "Prices worth knowing"), ladder(v))),
      two(make("section", {}, make("h2", {}, "What traders are doing"), rows(v.crowd.map((c) => row(c.name, c.detail, make("span", {className: "num"}, c.value))))), make("section", {}, make("h2", {}, "What option prices say"), optionFacts(v.options))),
      make("p", {className: "sources"}, make("a", {href: "#sources"}, bad ? `${bad} of ${data.market.health.length} sources are out of date` : `All ${data.market.health.length} sources are up to date`), ` Updated ${clock(data.market.at)}.`)];
  }),

  checklist: () => wrap("Checklist", true, () => {
    const f = view().frames.find((x) => x.id === horizon);
    const pick = make("div", {className: "pick frames-pick", role: "group", ariaLabel: "Time frame"}, ...view().frames.map((x) => { const b = make("button", {type: "button", onclick: () => { horizon = x.id; render(); }}, x.name.replace("Next ", "")); b.setAttribute("aria-pressed", x.id === horizon); return b; }));
    const more = [others(f, "watch", "Watching, not counted", "They pointed the right way in the past, but too weakly to trust."), others(f, "dropped", "Tested and dropped", "They pointed the wrong way, including some famous ones.")].filter(Boolean);
    return [pick, make("section", {className: "answer"}, make("h1", {}, `${COIN[coin]}, ${f.name.toLowerCase()}: ${f.lean.toLowerCase()}`), beads(f, true), make("p", {}, tag(...TRUST[f.trust]), " ",
        f.trust === "Not proven" ? "These ticks have not beaten a coin toss on years the rules had not seen. Use them as background." : "These ticks showed a small edge on years the rules had not seen."),
        f.ends ? make("p", {className: "num"}, `This view stops leaning ${f.side} if price reaches ${usd(f.ends)}.`) : null),
      make("div", {className: "two cases"}, caseCard(f, "long"), caseCard(f, "short")), more.length ? heading("Everything else we looked at") : null, more.length ? folds(more) : null,
      heading("How our own calls are doing", "Every call is written down when it is made and scored when its time is up. Nothing is added afterwards."), ownRecord()];
  }),

  trades: () => wrap("Trades", true, () => {
    const t = view().trades, good = t.ideas.filter((i) => i.passes), rest = t.ideas.filter((i) => !i.passes);
    return [make("section", {className: "answer"}, make("h1", {}, good.length ? `${good.length} ${COIN[coin]} ${good.length === 1 ? "trade passes" : "trades pass"} every rule` : `No ${COIN[coin]} trade passes every rule right now`),
        make("p", {}, good.length ? "Open it to see the orders, the most it can lose, and why it passed." : `We priced ${t.ideas.length} standard trades with live Delta India prices. The rules say stand aside, and that is a decision too.`),
        t.compare ? make("p", {className: "num"}, make("b", {}, "Options or the future? "), t.compare) : null,
        make("p", {className: "careful"}, "Research by fixed rules, not advice. None of these trades has been backtested on Delta prices yet, and BinduFlux cannot place orders.")),
      ...(good.length ? [heading("Passing now"), folds(good.map((i, k) => ideaRow(i, k === 0)))] : []),
      rest.length ? heading(good.length ? "The others" : "Closest to passing", "Open one to see its orders and which rule it fails.") : null, rest.length ? folds(rest.slice(0, 4).map((i) => ideaRow(i, false))) : null,
      rest.length > 4 ? heading("The rest of the menu") : null, rest.length > 4 ? folds(rest.slice(4).map((i) => ideaRow(i, false))) : null,
      ...t.problems.map((p) => make("p", {className: "problem"}, `Not priced: ${p}.`)),
      make("p", {className: "lead"}, "How the average is worked out: each trade is settled at 100 equally likely prices, taken from how far price really moved in the past and centred on today's price. When the 7-day view leans, we add only half of what such a lean was really worth before. We repeat that with the moves options expect and with the moves of recent weeks, and count the worst answer.")];
  }),

  news: () => wrap("News", false, () => {
    const m = data.market, names = ["All", ...[...new Set(m.news.map((n) => n.topic))].sort((a, b) => (a === "Other") - (b === "Other"))], shown = m.news.filter((n) => topic === "All" || n.topic === topic), first = every ? shown : shown.slice(0, 12);
    const out = (href, words) => make("a", {href, target: "_blank", rel: "noopener noreferrer"}, words);
    const bigger = (n) => `Moves that day are usually ${Math.round(Math.abs(n) * 100)}% ${n < 0 ? "smaller" : "bigger"}`;
    return [make("h1", {}, "What is coming, and what moves the market"),
      heading("Next three weeks"), m.events.length ? rows(m.events.map((e) => row(e.name, `${when(e.at)}${e.size ? ". " + bigger(e.size) : ""}`, e.major ? tag("doing", e.at > m.at ? `Big one, in ${span(e.at - m.at)}` : "Just out") : make("span", {className: "soft num"}, e.at > m.at ? `in ${span(e.at - m.at)}` : "just out")))) : make("p", {className: "soft"}, "Nothing on the calendar."),
      heading("The big picture", "Helps and hurts are for crypto, and come from our tests. Weakly means the check failed at least one rule, so it counts in no view."), rows(m.big.map(bigRow)),
      heading("Headlines", "Sorted by topic. We do not score the mood of the news, because no such score has passed a test here yet."),
      make("div", {className: "pick"}, ...names.map((n) => { const b = make("button", {type: "button", onclick: () => { topic = n; render(); }}, n === "All" ? n : `${n} (${m.news.filter((x) => x.topic === n).length})`); b.setAttribute("aria-pressed", n === topic); return b; })),
      shown.length ? rows(first.map((n) => row(out(n.link, n.title), `${n.source}, ${clock(n.at)}`))) : make("p", {className: "soft"}, "No headlines under this topic."),
      shown.length > first.length ? make("button", {type: "button", className: "plain all", onclick: () => { every = true; render(); }}, `Show all ${shown.length} headlines`) : null].filter(Boolean);
  }),

  sources: () => wrap("Data sources", false, () => [make("h1", {}, "Where the numbers come from"), make("p", {className: "lead"}, "When a source goes quiet its last answer is kept for a while, then dropped. Checks that need it say “no data” and tick neither side."),
    rows(data.market.health.map((h) => row(h.name, `${h.source}${h.age === null ? "" : h.age < 60 ? ", less than a minute ago" : `, ${span(h.age)} ago`}${h.error ? `. ${h.error}` : ""}`, h.ok ? tag("good", "Up to date") : tag("bad", "Out of date")))),
    heading("Credits", "Free sources, used under their own terms for private research. Nothing here is passed on or sold."), rows(CREDITS.map(([name, link, note]) => row(make("a", {href: link, target: "_blank", rel: "noopener noreferrer"}, name), note))),
    heading("Not covered yet"), rows([row("Money going in and out of Bitcoin funds (ETFs)", "We found no free source we are allowed to read and can depend on."), row("Forced selling (liquidations)", "Needs a live recording of its own."), row("Forecast models and a written news summary", "Planned. A model joins only after it beats the simple checks above.")])]),
};
