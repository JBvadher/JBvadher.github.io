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
  const failed = () => [make("section", {className: "answer"}, make("h1", {}, `No ${COIN[coin]} view right now`), make("p", {className: "problem"}, `${view().error}. The other coin is not affected.`)), brainPanel()];
  return [coinBar(), old, ...(view().error ? failed() : body())].filter(Boolean);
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
  return [make("h3", {}, "Its last decisions"), make("p", {className: "soft"}, `One block for every 15 minutes, newest on the right. The tallest are trades. A smaller one shows how strongly its signs leaned while it waited.${list[0].at > at(0) ? ` Written down since ${when(list[0].at)}.` : ""}`), make("div", {className: "decisions"}, picture),
    make("p", {className: "keys soft"}, ...kinds.map((k) => make("span", {}, make("i", {className: "key " + k, ariaHidden: "true"}), BLOCK[k][3])), acted ? make("span", {}, make("i", {className: "key acted", ariaHidden: "true"}), "Opened, changed or closed a trade") : null), out];
}
// The same in words, newest first. Quarters in which nothing changed are one line.
function decisionWords(list) {
  const out = [], hour = (s) => ist(s, {hour: "numeric", minute: "2-digit"});
  for (const d of [...list].reverse()) {
    const last = out.at(-1), kind = blockOf(d);
    if (last && !d.acted && !last.acted && last.kind === kind && last.head === d.head && last.from === d.at + 900) last.from = d.at;
    else out.push({...d, kind, from: d.at});
  }
  return said(out.map((d) => [`${hour(d.from)} to ${hour(d.at + 900)}: ${d.head}`, `${d.why} ${BLOCK[d.kind][3]}.`]));
}

function brainPanel() {
  const b = data.market.brain, box = (...kids) => make("section", {className: "brain"}, make("h2", {}, "BinduFlux AI says"), ...kids);
  if (!b) return box(make("p", {className: "soft"}, "It has not looked at the market yet."));
  const c = b.error ? b : b.coins[coin], a = b.account, count100 = (n) => `${Math.round(n * 100)} in 100`;
  const alarms = (b.alarms || []).map(([what, then]) => make("p", {className: "problem"}, `Safety gate: ${what}. ${then}`));
  const held = a && a.open.length ? rows(a.open.map((t) => row(`${t.name}, ${COIN[t.coin]}`, `Earns if ${t.hope}. ${t.kind}: ${t.why}. ${t.detail}.${t.expiry ? ` The options end on ${when(t.expiry)}.` : ""} Most it can still lose: ${inr(t.risk)}.${t.advice ? ` ${t.advice}` : ""}${t.outlook ? ` Chance that it still ends well: ${count100(t.outlook.win)}.` : ""}${(t.signs || []).some(([, on]) => on) ? ` Signs that its move is over, ${t.signs.filter(([, on]) => on).length} of ${t.signs.length}: ${t.signs.filter(([, on]) => on).map(([w]) => w).join("; ")}.` : ""}`, make("span", {className: "stack num"}, tag(DO[t.do] || "", t.do), make("small", {}, t.result === null ? "no price now" : inr(t.result)))))) : null;
  if (c.error || !a) return box(...alarms, make("p", {className: "problem"}, `${c.error || "The practice account can't be shown right now"}.`), held);
  const old = data.market.at - b.at > 900;
  const lines = c.change.map((x) => make("li", {}, typeof x === "string" ? x : `${x.text} ${when(x.at)}.`));
  const best = c.best, past = c.decisions || [], news = b.adviser && b.adviser.news;
  const reasons = [c.notes.length ? rows(c.notes.map(([what, then]) => row(what, then))) : make("p", {className: "soft"}, "Nothing special about this moment."),
    best ? make("h3", {}, "Best trade on its list") : null,
    best ? facts([[best.name, best.kind, `Earns if ${best.hope}: ${best.legs}`], ["Ends with a profit", count100(best.win), `in ${count(best.played)} simulated price paths`], ["Average result", Math.abs(best.average) < 0.005 ? "About \u20b90" : `${best.average > 0 ? "+" : ""}${inr(best.average * 100)}`, "for every \u20b9100 at risk, after costs"], ["Usual length", span(best.hours * 3600)]]) : null].filter(Boolean);
  const book = [facts([["Account", inr(a.equity), `started with ${inr(a.start)}`], ["At risk now", inr(a.risk)], ["Trades in 7 days", String(a.week), "it aims for 2 or more"], ["Finished trades", String(a.finished), a.finished ? `${a.won} made money` : "none yet"]]),
    a.closed.length ? make("h3", {}, "Last finished") : null, a.closed.length ? rows(a.closed.map((t) => row(`${t.name}, ${COIN[t.coin]}`, `${t.kind}. Closed ${when(t.closed)}: ${t.reason}.`, make("span", {className: "num"}, inr(t.result))))) : null].filter(Boolean);
  return box(...alarms, make("p", {className: "say"}, c.head), make("p", {}, c.why), c.strong ? make("p", {className: "careful"}, `Strong chance. ${c.strong}.`) : null, old ? make("p", {className: "problem"}, `This is from ${when(b.at)} and may be out of date.`) : null,
    ...(past.length ? decisionBar(past) : []), make("p", {className: "soft"}, `It looks at the market every minute. It searches all trades again every 15 minutes, and every 5 minutes while there is a strong chance. Last search: ${when(c.thinking.at)}.`),
    news && news.mood && data.market.at - news.at < 86400 ? make("p", {}, `The news as its reasoning model read it, ${when(news.at)}: ${news.mood.text}`) : null, held, make("h3", {}, "What would change this"), make("ul", {className: "lines"}, ...lines),
    folds([opener("Reasons and best trade", null, c.side ? tag(c.side, `Leans ${c.side}`) : tag("", "No clear side"), reasons), ...(past.length ? [opener("Its last decisions in words", null, "", [decisionWords(past)])] : []), opener("Practice account", null, make("span", {className: "num"}, inr(a.equity)), book)]), make("p", {className: "links"}, make("a", {href: "#thinking"}, "See its full thinking, step by step")),
    make("p", {className: "soft"}, "Practice money only, no real orders. Not yet proven to make money."));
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
function secondOpinion(a) {
  const out = [heading("What the reasoning model says", "A language model reads the news and looks for reasons against a trade. It sees only facts that our program has read, and it can only make a trade smaller or later. Every number and name it writes is compared with those facts. What does not match is thrown away.")];
  if (!a || !a.on) return [...out, make("p", {className: "soft"}, "Not connected yet. The tested rules decide alone.")];
  const r = a.record, further = (n) => n === null ? "" : `, price then went ${Math.abs(n).toFixed(1)} normal days ${n >= 0 ? "the trade's way" : "against it"}`;
  if (a.silent) out.push(make("p", {className: "problem"}, "It did not answer three times in a row. The rules decide alone, and it is asked again after an hour."));
  out.push(facts([["Cost this month", a.spent === null ? "Not known" : inr(a.spent), a.spent === null ? "its money book can't be read, so it stays silent" : `it stops at ${inr(a.most)}`], ["Questions", count(a.asked), a.thrown ? `${count(a.thrown)} statements thrown away` : "nothing thrown away yet"],
    ["Its objections", r.objected[0] < r.enough ? "Too few to judge" : r.counts ? "They count" : "No longer count", `${r.objected[0]} with a known result${further(r.objected[1])}. After a yes: ${r.agreed[0]}${further(r.agreed[1])}`]]));
  if (a.news) out.push(make("h3", {}, `The news as it read it, ${when(a.news.at)}`), a.news.mood ? make("p", {}, a.news.mood.text) : null, a.news.stories.length ? rows(a.news.stories.map((s) => row(s.text, `${s.view ? `Its own view: ${s.view} ` : ""}${s.outlets === 1 ? "One outlet, not confirmed" : `${s.outlets} outlets`}. ${NEWS_WAY[s.push]}.${s.fresh ? " Less than three hours old." : ""}`, tag("", `${s.weight[0].toUpperCase()}${s.weight.slice(1)}`)))) : make("p", {className: "soft"}, "No story that matters."));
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
function thinkingPage() {
  const b = data.market.brain, c = b && !b.error ? b.coins[coin] : null;
  if (!c || c.error) return [make("h1", {}, "Its thinking"), make("p", {className: "problem"}, b ? `${b.error || c.error}.` : "It has not looked at the market yet.")];
  const step = (s, k) => make("section", {className: "step"}, make("h2", {}, make("span", {className: "num soft"}, `${k + 1}`), s.title), make("p", {className: "say"}, s.answer), make("ul", {className: "lines"}, ...s.lines.map((t) => make("li", {}, t))),
    s.check ? make("p", {className: "check"}, make("b", {}, "Check it yourself: "), s.check) : null);
  const angles = c.families.map((f) => opener(f.name, f.live < f.all ? `${f.all - f.live} of ${f.all} have no data right now` : `${f.all} angles`, f.side ? tag(f.side, SIDE[f.side]) : "", [f.says.length ? make("ul", {className: "lines"}, ...f.says.map(([t, job, waits, on]) => make("li", {}, t, make("small", {}, JOB[job]), on.length ? make("small", {}, `Counts now: ${on.join("; ")}`) : waits.length ? make("small", {}, `Waits for: ${waits.join("; ")}`) : null))) : make("p", {className: "soft"}, "Not in yet.")]));
  const then = b.account ? b.account.open.filter((t) => t.coin === coin && t.thinking) : [];
  return [make("section", {className: "answer"}, make("h1", {}, `${COIN[coin]}: ${c.head.toLowerCase()}`), make("p", {}, c.why), make("p", {className: "soft"}, `Its full thinking from ${when(c.thinking.at)}. It thinks everything through again every 15 minutes, and every 5 minutes while there is a strong chance.`)),
    ...c.thinking.steps.map(step), ...secondOpinion(b.adviser), ...whatIf(b.whatif), ...sideAccounts(b.sides, b.holding || {}), ...whyPriceMoved(b), heading("Everything it watches", `${c.live} of ${c.angles} angles have data. What they are for:`), rows(Object.entries(JOB).filter(([k]) => c.jobs[k]).map(([k, words]) => row(words[0].toUpperCase() + words.slice(1), "", make("span", {className: "num"}, String(c.jobs[k]))))), folds(angles),
    then.length ? heading("What it thought when it opened the trades that are open now") : null, then.length ? folds(then.map((t) => opener(t.name, when(t.opened), "", t.thinking.steps.map(step)))) : null];
}

const marketScreens = {
  thinking: () => wrap("Its thinking", true, thinkingPage),

  market: () => wrap("Market", true, () => {
    const v = view(), m = v.market, week = v.frames[1], all = allSources(), bad = all.filter((h) => !h.ok).length;
    return [make("section", {className: "first"}, heading("Trend on each chart", "What each chart looks like now. A picture of the present, not a forecast."), trendStrip(v.trends)),
      make("div", {className: "top"}, make("section", {className: "answer"}, make("h1", {}, v.verdict.headline), beads(week, true), make("p", {}, v.verdict.ticks, " ", tag(...TRUST[week.trust])), make("p", {className: "soft"}, v.verdict.past),
          week.ends ? make("p", {className: "num"}, `Price has to ${week.side === "short" ? "rise above" : "fall below"} ${usd(week.ends)} for this view to stop leaning ${week.side}.`) : null,
          v.verdict.careful ? make("p", {className: "careful"}, v.verdict.careful) : null, make("p", {className: "links"}, make("a", {href: "#checklist", onclick: () => { horizon = "medium"; }}, "See both checklists"), make("a", {href: "#trades"}, "See trade ideas"))),
        make("section", {className: "brief"}, make("h2", {}, "In short"), make("dl", {className: "num"}, ...v.brief.map((b) => make("div", {}, make("dt", {}, b.topic), make("dd", {}, b.text)))))), brainPanel(), guideRow(),
      heading("Short, medium and long term", "Each bead is one check that passed our test on nine years of history. Only the 7-day view has shown an edge on years it had not seen."),
      make("div", {className: "frames"}, ...v.frames.map(frameCard)),
      heading("Price, and how far it usually gets in a week", "The shaded area is where price ends 8 times in 10, the darker part 5 in 10. The bars below show what the 7-day view said each day."), priceChart(v),
      m ? heading(`What suited ${m.name.toLowerCase()} markets like this one`, "How simple strategies did in the same kind of market since 2017, after costs. A map for research, not proof.") : heading("Kind of market", "Not enough data to say."),
      m ? playbook(m) : null, two(make("section", {}, make("h2", {}, "Today"), todayBlock()), make("section", {}, make("h2", {}, "Prices worth knowing"), ladder(v))),
      two(make("section", {}, make("h2", {}, "What traders are doing"), rows(v.crowd.map((c) => row(c.name, c.detail, make("span", {className: "num"}, c.value))))), make("section", {}, make("h2", {}, "What option prices say"), optionFacts(v.options))),
      make("p", {className: "sources"}, make("a", {href: "#sources"}, bad ? `${bad} of ${all.length} sources are out of date` : `All ${all.length} sources are up to date`), ` Updated ${clock(data.market.at)}.`)];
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
      make("p", {className: "lead"}, "How the average is worked out: each trade is settled at 100 equally likely prices, taken from how far price really moved in the past and centred on today's price. When the 7-day view leans, we add only half of what such a lean was really worth before. We repeat that with the moves options expect and with the moves of recent weeks. Last, we take the option market's own prices as right: then an option trade costs its spread and fees, and only a tested lean can earn more. The worst answer counts.")];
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
    rows(allSources().map((h) => row(h.name, `${h.source}${h.age === null ? "" : h.age < 60 ? ", less than a minute ago" : `, ${span(h.age)} ago`}${h.error ? `. ${h.error}` : ""}`, h.ok ? tag("good", "Up to date") : tag("bad", "Out of date")))),
    heading("Credits", "Free sources, used under their own terms for private research. Nothing here is passed on or sold."), rows(CREDITS.map(([name, link, note]) => row(make("a", {href: link, target: "_blank", rel: "noopener noreferrer"}, name), note))),
    heading("Not covered yet"), rows([row("Money going in and out of Bitcoin funds (ETFs)", "We found no free source we are allowed to read and can depend on."), row("Forecast models and a written news summary", "Planned. A model joins only after it beats the simple checks above.")])]),
};
