import { all, day, esc, safeUrl, setPage } from "./site.js?v=3";
const $ = (id) => document.getElementById(id);
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const slug = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
const here = (row, n) => same(row.neighborhood, n.title) || same(row.neighborhood, "All Boston");
const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
let hoods = [], readings = [], issues = [], pins = [], topicLines = [], turn = 0, drawing = 0, open = "", folders = [];

const icons = {
  above: '<path d="M9 1 17 16H1Z"/>',
  below: '<circle cx="9" cy="9" r="8"/>',
  watch: '<path d="M9 1 17 9 9 17 1 9Z"/>',
  info: '<rect x="2" y="2" width="14" height="14"/>'
};
function status(text) {
  if (!text) return "";
  const t = text.toLowerCase();
  const k = t.startsWith("above") ? "above" : t.startsWith("below") || t === "good" ? "below" : t === "watch" ? "watch" : "info";
  if (t === "info") return "";
  return `<div><span class="status ${k}"><svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">${icons[k]}</svg>${k === "watch" ? `<a href="#labels" title="What Watch means">${esc(text)}</a>` : esc(text)}</span></div>`;
}
const num = (v) => { const m = String(v ?? "").replace(/,/g, "").match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : NaN; };
const isNum = (v) => typeof v === "number" && !isNaN(v);
const suffix = (v) => (String(v ?? "").match(/[+%]\s*$/) || [""])[0].trim();
const nice = (v) => v.toLocaleString("en-US");
const image = (cls, alt, html) => `<div class="${cls}" role="img" aria-label="${esc(alt)}">${html}</div>`;

// ---------- Charts. Each one is drawn from the numbers in a Readings row. ----------
function limitBar(r) {
  const v = r.numericValue, l = r.limitValue;
  if (!isNum(v) || !isNum(l) || l <= 0) return "";
  const max = Math.max(v, l) * 1.12, at = (l / max) * 100, label = r.limitLabel || "Limit: " + nice(l);
  const side = at > 50 ? `text-align:right;padding-right:${99.5 - at}%` : `padding-left:${at}%`;
  return image("gauge", `${r.valueText} ${r.unit || ""}. ${label}`, `<div class="bar${v > l ? " over" : ""}"><i style="width:${(v / max) * 100}%"></i><b style="left:${at}%"></b></div><div class="lim" style="${side}">${esc(label)}</div>`);
}
const house = (on) => `<svg class="${on ? "on" : ""}" width="30" height="30" viewBox="0 0 30 30"><path d="M15 3 28 14h-3v13H5V14H2Z"/></svg>`;
function houses(r) {
  if (!isNum(r.count) || !isNum(r.outOf) || r.outOf < 1 || r.outOf > 200) return "";
  return image("houses", `${r.count} of ${r.outOf} homes`, Array.from({ length: r.outOf }, (_, i) => house(i < r.count)).join(""));
}
function trees(r) {
  const v = num(r.valueText);
  if (!(v >= 0 && v <= 100)) return "";
  const n = Math.round(v);
  return image("trees", `${n} of 100 trees filled in, for ${r.valueText}`, `<svg viewBox="0 0 360 120">${Array.from({ length: 100 }, (_, i) => {
    const x = (i % 20) * 18 + 9, y = Math.floor(i / 20) * 24;
    return `<g class="${i < n ? "on" : ""}"><circle cx="${x}" cy="${y + 8}" r="7"/><path d="M${x} ${y + 15}v5"/></g>`;
  }).join("")}</svg>`);
}
function hours(r) {
  const v = num(r.valueText);
  if (!(v > 0 && v <= 168)) return "";
  const days = Math.ceil(v / 24);
  return image("hours", `${r.valueText} hours, shown as ${days} rows of 24`, Array.from({ length: days }, (_, d) =>
    `<div><span>Day ${d + 1}</span><p>${Array.from({ length: 24 }, (_, h) => `<i class="${d * 24 + h < v ? "on" : ""}"></i>`).join("")}</p></div>`).join("") + `<small>Each box is one hour.</small>`);
}
function grade(r) {
  const g = String(r.valueText || "").trim().toUpperCase()[0];
  return "ABCDF".includes(g || "?") ? image("grade", `Grade ${r.valueText} on a scale from A to F`, [..."ABCDF"].map((x) => `<span class="${x === g ? "on" : ""}">${x}</span>`).join("")) : "";
}
function growth(r) {
  const a = num(r.valueText), b = r.compareValue, s = suffix(r.valueText);
  if (isNaN(a) || !isNum(b) || Math.max(a, b) <= 0) return "";
  const m = Math.max(a, b), col = (v, l, on) => `<div><strong>${nice(v)}${s}</strong><i class="${on ? "on" : ""}" style="height:${(v / m) * 160}px"></i><span>${esc(l)}</span></div>`;
  return image("growth", `${r.title}: ${nice(a)}${s} ${r.valueLabel || ""}, ${nice(b)}${s} ${r.compareLabel || ""}`, col(a, r.valueLabel || "Now") + col(b, r.compareLabel || "Later", true));
}
const canCompare = (r) => { const v = num(r.valueText); return same(r.chart, "Before and after") && isNum(r.compareValue) && v >= 0 && v <= 100 && r.compareValue >= 0 && r.compareValue <= 100; };
function beforeAfter(rows) {
  const [{ compareLabel = "Before", valueLabel = "Now" }] = rows;
  return `<div class="key"><span><i></i>${esc(compareLabel)}</span><span><i class="on"></i>${esc(valueLabel)}</span><span>Scale: 0 to 100</span></div>` + rows.map((r) => {
    const a = r.compareValue, b = num(r.valueText);
    return `<div class="change"><h4>${esc(r.title)}</h4>${image("track", `${a} ${r.compareLabel || "before"}, ${b} ${r.valueLabel || "now"}`, `<em style="left:${Math.min(a, b)}%;width:${Math.abs(b - a)}%"></em><i style="left:${a}%"></i><i class="on" style="left:${b}%"></i><small style="left:${a}%">${a}${suffix(r.valueText)}</small>`)}<strong>${esc(r.valueText)}</strong></div>`;
  }).join("");
}
const charts = { trees, hours, grade, growth };

function source(row) {
  const s = row.source;
  if (!s || typeof s !== "object") return "";
  const u = safeUrl(s.url);
  return u ? `<a href="${u}">${esc(s.title)}</a>` : esc(s.title);
}
const more = (html, rows) => {
  const from = [...new Set(rows.map(source).filter(Boolean))].join(", ");
  return html || from ? `<details><summary>Details and source</summary>${html}${from ? `<p class="note">Source: ${from}</p>` : ""}</details>` : "";
};
const city = (r) => same(r.neighborhood, "All Boston");
function reading(r) {
  const kind = String(r.chart || "").trim().toLowerCase(), pic = charts[kind] ? charts[kind](r) : "";
  const when = [city(r) ? "Citywide" : "", r.period].filter(Boolean).join(", ");
  const big = kind === "growth" && pic ? "" : `<div class="num"><div class="val${String(r.valueText ?? "").length > 6 ? " long" : ""}">${esc(r.valueText)}</div><span class="unit">${esc(r.unit)}</span></div>`;
  return `<article class="card"><h3>${esc(r.title)}</h3>${when ? `<p class="note">${esc(when)}</p>` : ""}${big}${r.short ? `<p>${esc(r.short)}</p>` : ""}${houses(r)}${pic}${limitBar(r)}${status(r.status)}${more(r.meaning ? `<p>${esc(r.meaning)}</p>` : "", [r])}</article>`;
}
function readingGroup(name, rows) {
  const when = [...new Set(rows.map((r) => r.period).filter(Boolean))].join(", ");
  return `<article class="card"><h3>${esc(name)}</h3>${when ? `<p class="note">${esc(when)}</p>` : ""}${beforeAfter(rows)}${more(rows.map((r) => (r.meaning ? `<p><strong>${esc(r.title)}:</strong> ${esc(r.meaning)}</p>` : "")).join(""), rows)}</article>`;
}

// ---------- Maps. /maps/<neighborhood>.json holds the drawing; the "Map pins" table holds the points. ----------
const maps = {};
function getMap(name) {
  const key = slug(name);
  return (maps[key] ??= fetch(`maps/${key}.json`).then((r) => (r.ok ? r.json() : null)).then((m) => (m && m.svg ? { ...m, svg: m.svg.replaceAll("{land}", m.land) } : null)).catch(() => null));
}
const spot = (m, p) => {
  const [w, s, e, n] = m.box;
  return [((p.longitude ?? p.lon) - w) / (e - w) * m.w, (n - (p.latitude ?? p.lat)) / (n - s) * m.h];
};
const placed = (m, p) => { if (!isNum(p.latitude) || !isNum(p.longitude)) return false; const [x, y] = spot(m, p); return x > 0 && y > 0 && x < m.w && y < m.h; };
const lines = (s) => esc(s).replace(/\n/g, "<br>");
function closeUp(m, all, title) {
  const list = m ? all.filter((p) => placed(m, p)) : [];
  if (!list.length) return "";
  const at = list.map((p) => spot(m, p)), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = Math.min(m.w, m.h * 1.5, Math.max(250, (x1 - x0) * 1.9, (y1 - y0) * 1.5 * 1.35)), h = w / 1.5;
  const x = Math.max(0, Math.min(m.w - w, (x0 + x1) / 2 - w / 2)), y = Math.max(0, Math.min(m.h - h, (y0 + y1) / 2 - h / 2));
  const pct = ([a, b]) => [(a - x) / w * 100, (b - y) / h * 100];
  const dots = list.map((p, i) => {
    const [a, b] = pct(at[i]), left = a > 50;
    return `<i class="dot" style="left:${a}%;top:${b}%"></i><span class="tag" style="${left ? `right:${100 - a}%` : `left:${a}%`};top:${b}%">${esc(p.label || p.title)}</span>`;
  }).join("");
  const names = m.labels.map((l) => [l, pct(spot(m, l))]).filter(([, [a, b]]) => a > 3 && a < 74 && b > 4 && b < 86 && at.every((q) => Math.abs(pct(q)[1] - b) > 13))
    .map(([l, [a, b]]) => `<span class="name${l.light ? " light" : ""}" style="left:${a}%;top:${b}%">${lines(l.text)}</span>`).join("");
  return image("map close", `Map for ${title}: ${list.map((p) => p.label || p.title).join(", ")}`, `<svg viewBox="${x} ${y} ${w} ${h}">${m.svg}</svg>${names}${dots}`);
}
function hero(m, n) {
  const mine = pins.filter((p) => same(p.neighborhood, n.title) && p.mainMap !== false && p.title);
  const titles = [...new Set(mine.map((p) => p.title.trim()))];
  $("places").innerHTML = titles.map((t, i) => {
    const p = mine.find((q) => q.title.trim() === t);
    return `<li><b>${i + 1}</b><span><strong>${esc(t)}</strong>${p.note ? `<br><small>${esc(p.note)}</small>` : ""}</span><em>${esc(p.value)}</em></li>`;
  }).join("");
  $("map").innerHTML = !m ? "" : image("map", `Map of ${n.title}${titles.length ? ", with numbered pins that match the list" : ""}`, `<svg viewBox="0 0 ${m.w} ${m.h}">${m.svg}</svg>` +
    m.labels.map((l) => { const [a, b] = spot(m, l); return `<span class="name${l.light ? " light" : ""}${l.center ? " center" : ""}" style="left:${a / m.w * 100}%;top:${b / m.h * 100}%">${lines(l.text)}</span>`; }).join("") +
    mine.filter((p) => placed(m, p)).map((p) => { const [a, b] = spot(m, p); return `<b class="pin" style="left:${a / m.w * 100}%;top:${b / m.h * 100}%">${titles.indexOf(p.title.trim()) + 1}</b>`; }).join("")) +
    `<p class="credit">${mine.length ? "Pins are approximate. " : ""}Map data: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> and <a href="https://overturemaps.org/">Overture Maps Foundation</a>.</p>`;
  $("where").hidden = !m;
  $("key").hidden = !titles.length;
  $("main").classList.toggle("nomap", !m);
}

// ---------- Drawings an issue can use when it has no map. Named in the Issues table, "Picture" column. ----------
const pictures = {
  storm: ["", '<svg class="icon" viewBox="0 0 72 72" aria-hidden="true"><path d="M20 42a13 13 0 0 1 2-26 17 17 0 0 1 32 5 11 11 0 0 1 0 21Z"/><path d="M24 52l-4 10M38 52l-4 10M52 52l-4 10"/></svg>'],
  "lead pipe": ["A lead service line carries water from the main under the street to a home", '<svg viewBox="0 0 360 240"><rect width="360" height="240" fill="#eaf5dd"/><path d="M0 128H360V240H0Z" fill="#c5e09e"/><path d="M0 128H132" stroke="#49563b" stroke-width="7"/><circle cx="62" cy="192" r="21" fill="#49563b"/><circle cx="62" cy="192" r="12" fill="#eaf5dd"/><path d="M83 192H268V100" fill="none" stroke="#1f251a" stroke-width="9"/><path d="M212 128V72L268 32 324 72V128Z" fill="#fff" stroke="#1f251a" stroke-width="4" stroke-linejoin="round"/><path d="M268 130V98H252V106" fill="none" stroke="#1f251a" stroke-width="6"/><g font-size="16" fill="#1f251a"><text x="20" y="112">Street</text><text x="26" y="232">Water main</text><text x="112" y="180" font-weight="700">Lead service pipe</text></g></svg>'],
  heat: ["Sun heats a dark roof and street, which give the heat back to the air", '<svg viewBox="0 0 360 240"><rect width="360" height="240" fill="#eaf5dd"/><circle cx="66" cy="58" r="25" fill="#c5e09e" stroke="#1f251a" stroke-width="4"/><path d="M66 14v10M66 92v10M22 58h10M100 58h10M35 27l7 7M90 82l7 7M97 27l-7 7M42 82l-7 7" stroke="#1f251a" stroke-width="4" stroke-linecap="round"/><path d="M0 196H360V240H0Z" fill="#49563b"/><path d="M196 88h62v108h-62zM258 118h70v78h-70z" fill="#fff" stroke="#1f251a" stroke-width="4"/><path d="M190 88h74M264 118h70" stroke="#1f251a" stroke-width="10"/><path d="M210 106h12v14h-12zM232 106h12v14h-12zM210 134h12v14h-12zM232 134h12v14h-12zM210 162h12v14h-12zM232 162h12v14h-12zM274 138h12v14h-12zM300 138h12v14h-12zM274 166h12v14h-12zM300 166h12v14h-12z" fill="#75875a"/><path d="M212 74c-7-9 7-14 0-24M232 74c-7-9 7-14 0-24M284 104c-7-9 7-14 0-24M304 104c-7-9 7-14 0-24M40 184c-7-9 7-14 0-24M66 184c-7-9 7-14 0-24M92 184c-7-9 7-14 0-24" fill="none" stroke="#1f251a" stroke-width="4" stroke-linecap="round"/><g font-size="16"><text x="20" y="224" fill="#fff">Dark street holds heat</text><text x="202" y="36" fill="#1f251a">Dark roofs hold heat</text></g></svg>']
};
function issue(i, m) {
  const sudden = same(i.kind, "Sudden"), p = pictures[String(i.picture || "").trim().toLowerCase()];
  const pic = closeUp(m, pins.filter((q) => same(q.showWith, i.title)), i.title) || (p ? (p[0] ? image("drawing", p[0], p[1]) : p[1]) : "");
  const line = i.short || i.summary, rest = i.short && i.summary ? `<p>${esc(i.summary)}</p>` : "";
  return `<article class="issue${sudden ? " sudden" : ""}">${pic}<div>${sudden ? `<div class="when">Sudden${i.startDate ? ", " + esc(day(i.startDate)) : ""}</div>` : ""}<h3>${esc(i.title)}</h3><p>${esc(line)}</p>${more(`${rest}${i.action ? `<p><strong>What you can do:</strong> ${esc(i.action)}</p>` : ""}${city(i) ? '<p class="note">Applies to all of Boston.</p>' : ""}`, [i])}</div></article>`;
}
function section(t, n, rows, m) {
  const line = topicLines.find((x) => same(x.title, t) && same(x.neighborhood, n.title)) || topicLines.find((x) => same(x.title, t) && city(x));
  const done = new Set(), cards = [];
  for (const r of rows) {
    if (done.has(r)) continue;
    const mates = canCompare(r) ? rows.filter((q) => canCompare(q) && same(q.group, r.group)) : [];
    mates.forEach((q) => done.add(q));
    cards.push(mates.length ? readingGroup(r.group || r.title, mates) : reading(r));
  }
  const map = closeUp(m, pins.filter((p) => same(p.neighborhood, n.title) && same(p.showWith, t)), t);
  return `<h2>${esc(t)}</h2>${line?.line ? `<p class="lead">${esc(line.line)}</p>` : ""}<div class="cards">${map ? `<div class="card">${map}</div>` : ""}${cards.join("")}</div>`;
}
// The newest edit to any row this page uses. Wix records the time of each edit.
function lastUpdated(rows) {
  const times = rows.map((r) => new Date(r._updatedDate?.$date ?? r._updatedDate ?? NaN).getTime()).filter((t) => t > 0);
  if (!times.length) return "";
  const date = new Date(Math.max(...times)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
  return `<p class="note updated"><strong>Last updated ${date}.</strong> Weather alerts and air quality above update on their own.</p>`;
}
// Explains "Watch". The wording comes from the "Watch label" row in the Topics table.
function watchNote(rows) {
  if (!rows.some((r) => same(r.status, "Watch"))) return "";
  const line = topicLines.find((x) => same(x.title, "Watch label"))?.line || "means it is worth keeping an eye on. It is this project's own label, not an official warning.";
  return `<p id="labels" class="labels" hidden><span class="status watch"><svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">${icons.watch}</svg>Watch</span> ${esc(line)}</p>`;
}
// ---------- Folders. One topic is open at a time, and the others are stacked behind it. ----------
const fromAddress = () => folders.find((f) => "#" + f.id === location.hash)?.id;
function openFolder(id) {
  const total = folders.length, at = Math.max(0, folders.findIndex((f) => f.id === id));
  $("stack").classList.toggle("empty", !total);
  if (!total) return;
  open = folders[at].id;
  // On a phone, four or more tabs are split into two rows, with the open folder's row in front.
  const first = total > 3 ? Math.ceil(total / 2) : total, rowOf = (i) => (i < first ? 0 : 1);
  $("stack").classList.toggle("tworows", total > 3);
  $("stack").style.setProperty("--n", total);
  [...$("tabs").children].forEach((tab, i) => {
    const depth = i === at ? 0 : i < at ? i + 1 : i, row = rowOf(i);
    tab.className = `tab d${Math.min(depth, 4)} ${row === rowOf(at) ? "front" : "back"}`;
    tab.style.cssText = `--k:${i};--d:${depth};--col:${row ? i - first : i};--cols:${row ? total - first : first}`;
    tab.setAttribute("aria-selected", i === at);
    tab.tabIndex = i === at ? 0 : -1;
  });
  for (const f of folders) $("folder-" + f.id).hidden = f.id !== open;
  if ($("labels")) $("labels").hidden = !folders[at].watch;
}
function choose(id) {
  openFolder(id);
  const u = new URL(location.href);
  u.hash = open;
  history.replaceState(null, "", u);
}
$("tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) choose(b.id.slice(4)); });
$("tabs").addEventListener("keydown", (e) => {
  const at = folders.findIndex((f) => f.id === open), last = folders.length - 1;
  const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at ? at - 1 : last, Home: 0, End: last }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  choose(folders[to].id);
  $("tab-" + open).focus();
});
const count = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : "");
function picker(n) {
  const el = $("pick");
  if (hoods.length > 5) {
    if (!el.querySelector("select")) {
      el.innerHTML = `<select aria-labelledby="zoom">${hoods.map((h) => `<option value="${slug(h.title)}">${esc(h.title)}</option>`).join("")}</select>`;
      el.querySelector("select").addEventListener("change", (e) => go(e.target.value));
    }
    el.querySelector("select").value = slug(n.title);
    return;
  }
  if (!el.querySelector("button")) {
    el.innerHTML = hoods.map((h) => `<button type="button" data-n="${slug(h.title)}">${esc(h.title)}</button>`).join("");
    el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(b.dataset.n); });
  }
  el.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.n === slug(n.title)));
}
function go(name) {
  const u = new URL(location.href);
  u.searchParams.set("neighborhood", name);
  history.pushState(null, "", u);
  draw(true);
}
async function draw(announce) {
  const run = ++drawing;
  const want = new URLSearchParams(location.search).get("neighborhood");
  const n = hoods.find((h) => slug(h.title) === want) || hoods[0];
  picker(n);
  const m = await getMap(n.title);
  if (run !== drawing) return;
  hero(m, n);
  $("summary").textContent = n.summary || "";
  setPage(n.title);
  const mine = readings.filter((r) => here(r, n));
  const topics = [...new Set(mine.map((r) => (r.category || "Other").trim()))];
  const current = issues.filter((i) => here(i, n) && !(i.endDate && i.endDate < today));
  current.sort((a, b) => same(b.kind, "Sudden") - same(a.kind, "Sudden"));
  const sudden = current.filter((i) => same(i.kind, "Sudden")), slow = current.filter((i) => !sudden.includes(i));
  folders = (current.length ? [{ id: "issues", name: "Issues", html: `<h2>What is happening</h2><p class="lead">${[count(sudden.length, "sudden issue", "sudden issues"), count(slow.length, "long-term problem", "long-term problems")].filter(Boolean).join(" and ")}.</p>${sudden.map((i) => issue(i, m)).join("")}<div class="issues">${slow.map((i) => issue(i, m)).join("")}</div>` }] : []).concat(topics.map((t) => {
    const rows = mine.filter((r) => (r.category || "Other").trim() === t);
    return { id: slug(t), name: t, html: section(t, n, rows, m), watch: rows.some((r) => same(r.status, "Watch")) };
  }));
  const used = [n, ...mine, ...current, ...pins.filter((p) => same(p.neighborhood, n.title)), ...topicLines.filter((t) => here(t, n))];
  $("tabs").innerHTML = folders.map((f) => `<button type="button" role="tab" id="tab-${f.id}" aria-controls="folder-${f.id}">${esc(f.name)}</button>`).join("");
  $("sheets").innerHTML = folders.slice(1).map((_, i) => `<i class="sheet d${Math.min(i + 1, 4)}" style="--d:${i + 1}"></i>`).join("");
  $("content").innerHTML = (folders.map((f) => `<section role="tabpanel" id="folder-${f.id}" aria-labelledby="tab-${f.id}" hidden>${f.html}</section>`).join("") || `<section><h2>No data yet for ${esc(n.title)}</h2><p>Check back soon.</p></section>`) + watchNote(mine) + lastUpdated(used);
  openFolder(fromAddress() || open);
  if (announce) $("say").textContent = `Now showing ${n.title}`;
  live(n);
}
async function getJson(url, tries = 3) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) {
    if (tries > 1) return getJson(url, tries - 1);
    throw e;
  } finally { clearTimeout(t); }
}
const level = (a) => a <= 50 ? "Good" : a <= 100 ? "Moderate" : a <= 150 ? "Unhealthy for sensitive groups" : a <= 200 ? "Unhealthy" : a <= 300 ? "Very unhealthy" : "Hazardous";
function live(n) {
  const mine = ++turn, a = $("alerts"), q = $("aqi");
  const put = (el, html) => { if (mine === turn) el.innerHTML = html; };
  const nws = '<a href="https://www.weather.gov/box/">National Weather Service</a>';
  if (typeof n.latitude !== "number" || typeof n.longitude !== "number") {
    put(a, `Check ${nws} for alerts.`); put(q, "Not available for this neighborhood yet."); return;
  }
  put(a, "Checking…"); put(q, "Checking…");
  getJson(`https://api.weather.gov/alerts/active?point=${n.latitude},${n.longitude}`).then((d) => {
    const names = [...new Set(d.features.map((f) => f.properties.event))];
    put(a, names.length ? `<span class="alert">${names.map(esc).join(", ")}</span><br><small>Read the details at the ${nws}.</small>` : `No active alerts.<br><small>From the ${nws}.</small>`);
  }).catch(() => put(a, `Live alerts did not load. Check the ${nws}.`));
  getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${n.latitude}&longitude=${n.longitude}&current=us_aqi&timezone=America%2FNew_York`).then((d) => {
    const v = d.current.us_aqi;
    if (typeof v !== "number") throw new Error("empty");
    const when = new Date(d.current.time + ":00").toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    put(q, `<strong>${Math.round(v)}, ${level(v)}</strong><br><small>U.S. Air Quality Index at ${when}. Model estimate from <a href="https://open-meteo.com/">Open-Meteo</a> and CAMS, not a street monitor.</small>`);
  }).catch(() => put(q, 'The live estimate did not load. Check <a href="https://www.airnow.gov/">AirNow</a>.'));
}
window.addEventListener("popstate", () => { if (hoods.length && location.hash !== "#labels") draw(false); });
try {
  const extra = (table) => all(table).catch((e) => (console.error(e), []));
  [hoods, readings, issues, pins, topicLines] = await Promise.all([all("Neighborhoods"), all("Readings", { include: ["source"] }), all("Issues", { include: ["source"] }), extra("MapPins"), extra("Topics")]);
  hoods = hoods.filter((h) => h.show !== false && h.title);
  if (!hoods.length) throw new Error("no neighborhoods");
  await draw(false);
  if (fromAddress()) $("stack").scrollIntoView();
} catch (e) {
  console.error(e);
  $("stack").classList.add("empty");
  $("content").innerHTML = '<p class="err" role="alert">The data did not load. Please refresh the page.</p>';
}
