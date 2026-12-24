/* GALEO — the graphics behind every habit (v1.23.0): the heat map, the trend, the week's rhythm and the small maps.

   One idea per graphic: the map answers "how often?", the trend "is it going up?", the rhythm "on which days?".
   Everything is drawn in the habit's color (--tc) on grey: the more you did, the stronger the square.
   Drawing is cheap on purpose. A year is 371 squares but only a handful of SVG paths (one per strength), and what
   moves is transform only: a cover that slides away, a dot that glides, bars that rise.
   Screens keep what they're looking at in HZ; taps go through HZ_ACT (merged into ACT by app.js). */

const HZ = { zoom: 'year', off: 0, day: '', allDay: '', allOff: 0, trend: 'w', pt: -1, allTrend: 'w', allPt: -1 };
const HZ_C = 12, HZ_G = 3, HZ_P = HZ_C + HZ_G, HZ_TOP = 18;   // square, gap, step and the row of month names
const hzIsCount = h => h.type === 'count';
const hzHabit = id => S.habits.find(h => h.id === id);
/* The habit's color, and the text color that reads on top of it */
const hzStyle = h => `--tc:${habitColor(h)};--hz-on:${!h.color ? 'var(--on-accent)' : h.color.startsWith('var(--') ? h.color.replace('var(--', 'var(--on-') : '#0b0b0d'}`;
const hzStart = h => h.type === 'quit' ? dayOf(h.quitStart) : h.created;

/* ---------- Numbers ---------- */
/* How strong a day is: 1–4 (4 = the whole goal), 0 nothing done, 5 a slip, -1 it didn't count (not scheduled, or before the habit), -2 future */
function hzLevel(h, k) {
  if (k > today()) return -2;
  if (!h) { if (k < S.created) return -1; const p = dayShare(k); return p >= 1 ? 4 : Math.min(3, Math.ceil(p * 4)); }
  if (h.type === 'quit') return k < dayOf(h.quitStart) ? -1 : quitCleanOn(h, k) ? 4 : 5;
  if (!isDue(h, k)) return -1;
  if (habitDone(h, k)) return 4;
  return hzIsCount(h) ? Math.min(3, Math.ceil(habitValue(h, k) / habitTarget(h) * 4)) : 0;
}
/* n days from a date. id '' = all habits together */
const hzLevels = memoState((id, from, n) => { const h = id ? hzHabit(id) : null; return Array.from({ length: n }, (_, i) => hzLevel(h, addDays(from, i))); });

/* The trend, oldest first: { a, b: first and last day, v: height, done, due }.
   d = the last 30 days (amounts) · w = 12 weeks · m = 12 months. Periods before the habit existed are left out.
   A height in % (all habits together), the week's rhythm and the 30 days count each day by the part of the goal reached
   (habitPart: 1 liter of 3 = 33%). "done" for one habit is a number of days: those with any of it (habitKept). */
const hzSeries = memoState((id, mode) => {
  const h = id ? hzHabit(id) : null, t = today(), from = h ? hzStart(h) : S.created, out = [];
  const span = i => {
    if (mode === 'd') { const k = addDays(t, -i); return [k, k]; }
    if (mode === 'w') { const a = addDays(weekKey(), -7 * i); return [a, addDays(a, 6)]; }
    const d = parseDay(t); return [dayKey(new Date(d.getFullYear(), d.getMonth() - i, 1)), dayKey(new Date(d.getFullYear(), d.getMonth() - i + 1, 0))];
  };
  for (let i = mode === 'd' ? 29 : 11; i >= 0; i--) {
    const [a, b] = span(i); if (b < from) continue;
    if (!h) { out.push({ a, b, v: goalShare(goalRows(a < from ? from : a, b)) * 100 }); continue; }
    let done = 0, due = 0, v = 0;
    for (let k = a < from ? from : a; k <= b && k <= t; k = addDays(k, 1)) {
      if (h.type === 'quit') { v += h.urges[k] || 0; continue; }
      if (!isDue(h, k)) continue;
      const ok = habitKept(h, k); due++; if (ok) done++;
      if (hzIsCount(h)) v += habitValue(h, k);
    }
    out.push({ a, b, done, due, v: h.type === 'quit' || hzIsCount(h) ? v : done });
  }
  return out;
});

/* Monday → Sunday over the last 12 weeks: how much of the goal gets done on each day (quit habits: how many urges) */
const hzDow = memoState(id => {
  const h = id ? hzHabit(id) : null, t = today(), from = h ? hzStart(h) : S.created, R = Array.from({ length: 7 }, () => [0, 0]);
  for (let i = 0; i < 84; i++) {
    const k = addDays(t, -i); if (k < from) break;
    const r = R[(parseDay(k).getDay() + 6) % 7];
    for (const x of h ? (isDue(h, k) ? [h] : []) : buildDue(k)) {
      if (x.type === 'quit') { r[0] += x.urges[k] || 0; r[1]++; continue; }
      const p = habitPart(x, k); if (p < 1 && k === t) continue;   // today isn't over
      r[1]++; r[0] += p;
    }
  }
  const n = sum(R.map(r => r[1])), top = Math.max(...R.map(r => r[0]), 1);
  return { n, rate: R.map(([d, u]) => !u ? null : h && h.type === 'quit' ? d / top : d / u), count: R.map(r => r[0]) };
});
/* 30 days, starting `back` days ago: d of u days had some of it; r = the part of the goal reached, 0–1 */
const hzRate = memoState((id, back) => {
  const h = hzHabit(id); let d = 0, u = 0;
  for (let i = back; i < back + 30; i++) { const k = addDays(today(), -i); if (!isDue(h, k)) continue; const ok = habitKept(h, k); if (!ok && !i) continue; u++; if (ok) d++; }
  return { d, u, r: goalShare(goalRows(addDays(today(), -back - 29), addDays(today(), -back), h)) };
});
const hzDayName = i => { const s = fmtDate(addDays('2024-01-01', i), { weekday: 'long' }); return s[0].toUpperCase() + s.slice(1); };   // 2024-01-01 was a Monday

/* The number, in one sentence: the first thing that is true and worth knowing */
function hzSay(h, st) {
  const R = hzRate(h.id, 0), P = hzRate(h.id, 30), W = hzDow(h.id), r = W.rate.map((v, i) => [v, i]).filter(x => x[0] !== null);
  const age = daysBetween(h.created, today());
  if (!st.total) return 'Nothing here yet. The first check is the hardest one.';
  if (age < 10) return 'Just started. For now, only showing up counts.';
  if (st.current >= 3 && st.current >= st.best) return streakUnit(h) === 'week' ? `${st.current} weeks in a row, your best yet.` : `${st.current} days in a row, your best yet.`;
  const up = Math.round((R.r - P.r) * 100);
  if (P.u >= 10 && up >= 10) return `Up ${up} points on the 30 days before.`;
  if (age > 27 && r.length > 2) {
    const lo = r.reduce((a, b) => b[0] < a[0] ? b : a), hi = r.reduce((a, b) => b[0] > a[0] ? b : a);
    if (lo[0] < .6 && hi[0] - lo[0] >= .3) return `${hzDayName(lo[1])} is where it slips. Plan that day first.`;
  }
  if (P.u >= 10 && up <= -10) return `Down ${-up} points on the 30 days before. Start with today.`;
  if (hzIsCount(h) && R.r < .8 && R.d >= R.u * .8) return 'You show up almost every day. Now get a little closer to the goal.';
  return R.r >= .8 ? 'Solid. This is part of your life now.' : R.r >= .5 && R.d >= R.u / 2 ? 'More days than not. Keep it easy to start.' : 'Make it smaller. Two minutes still count.';
}

/* ---------- The heat map ---------- */
const hzSq = (x, y, s = HZ_C, r = 3.5) => `M${x + r} ${y}h${s - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${s - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${s - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${s - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;
/* Squares → one path per strength */
function hzPaths(levels, at, size) {
  const P = {};
  levels.forEach((l, i) => { if (l > -2) P[l] = (P[l] || '') + hzSq(...at(i), size, size > 11 ? 3.5 : 3); });
  return Object.keys(P).sort((a, b) => a - b).map(l => `<path class="hz-l${l < 0 ? 'x' : l}" d="${P[l]}"/>`).join('');
}
/* The window the map shows: a year of weeks ending this week, or fewer while there is little to show */
function hzWindow(from, off) {
  const last = addDays(weekKey(), -7 * 52 * off), weeks = Math.min(53, Math.max(19, Math.round(daysBetween(weekKey(from), last) / 7) + 2));
  return { start: addDays(last, -7 * ((off ? 53 : weeks) - 1)), weeks: off ? 53 : weeks, end: off ? addDays(last, 6) : today(), more: from < addDays(last, -7 * 52) };
}
function hzYear(id, from, off, sel) {
  const { start, weeks } = hzWindow(from, off), L = hzLevels(id, start, weeks * 7), W = weeks * HZ_P - HZ_G, H = HZ_TOP + 7 * HZ_P - HZ_G;
  const at = i => [Math.floor(i / 7) * HZ_P, HZ_TOP + i % 7 * HZ_P];
  let months = '', lastX = -99;
  for (let w = 0; w < weeks; w++) {
    const k = addDays(start, w * 7), d = +k.slice(8), x = w * HZ_P;
    if (d <= 7 && x - lastX > 26 && x < W - 20) { months += `<text x="${x}" y="10">${esc(fmtDate(k, { month: 'short' }).replace('.', ''))}</text>`; lastX = x; }
  }
  const mark = (k, cls) => { const i = daysBetween(start, k); if (!k || i < 0 || i >= weeks * 7) return ''; const [x, y] = at(i); return `<rect class="${cls}" x="${x - 1.5}" y="${y - 1.5}" width="${HZ_C + 3}" height="${HZ_C + 3}" rx="5"/>`; };
  const done = L.filter(l => l === 4).length;
  return `<div class="hz-year"><div class="hz-days" aria-hidden="true">${[0, 2, 4].map(i => `<span style="grid-row:${i + 1}">${DOW1[(i + 1) % 7]}</span>`).join('')}</div>
    <div class="hz-scroll"><svg class="hz-map" viewBox="-2 0 ${W + 4} ${H + 2}" style="width:${W + 4}px;max-width:${weeks * 20}px" data-act="hzPick" data-id="${id}" data-from="${start}" role="img" aria-label="${done} full days on this map"><g class="hz-mo">${months}</g>${hzPaths(L, at, HZ_C)}${mark(today(), 'hz-now')}${mark(sel, 'hz-sel')}</svg></div></div>`;
}
/* One month, big enough to read the dates */
function hzMonth(h) {
  const [y, m] = habitMonth.split('-').map(Number), n = new Date(y, m, 0).getDate(), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const L = hzLevels(h.id, `${habitMonth}-01`, n);
  return `<div class="hz-cal"><div class="hz-dow" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 0].map(d => `<span>${DOW1[d]}</span>`).join('')}</div>
    <div class="hz-grid">${'<i></i>'.repeat(lead)}${L.map((l, i) => { const k = `${habitMonth}-${pad(i + 1)}`; return `<button class="hz-d hz-l${l === -2 ? 'f' : l < 0 ? 'x' : l}${k === today() ? ' now' : ''}${k === HZ.day ? ' sel' : ''}" data-act="hzDay" data-id="${h.id}" data-k="${k}" ${l === -2 ? 'disabled' : ''}>${i + 1}</button>`; }).join('')}</div></div>`;
}
function hzDayText(h, k) {
  const l = hzLevel(h, k);
  if (!h) { const d = buildDue(k); return l === -1 || !d.length ? 'Nothing to do that day' : `${d.filter(x => habitDone(x, k)).length} of ${d.length} habits`; }
  if (h.type === 'quit') return l === 5 ? 'A slip' : l === 4 ? 'A clean day' : 'Before you started';
  if (l === -1) return k < h.created ? 'Before you started' : 'Not scheduled';
  if (hzIsCount(h)) return `${fmtV(habitValue(h, k))} / ${fmtV(habitTarget(h))} <i>${esc(h.unit)}</i><span> · ${goalPct(habitPart(h, k))}%</span>`;   // the unit on its own, so it gets translated
  return l === 4 ? 'Done' : k === today() ? 'Still open' : 'Missed';
}
const hzFoot = (h, k, steps) => `<div class="hz-foot"><p>${k ? `<b>${esc(fmtDate(k))}</b> <span>${hzDayText(h, k)}</span>` : '<span>Tap a day</span>'}</p>
  ${steps ? `<span class="hz-key"><span>Less</span>${[0, 1, 2, 3, 4].map(l => `<i class="hz-l${l}"></i>`).join('')}<span>More</span></span>` : ''}</div>`;
const hzTop = (title, right, id) => `<div class="hz-top"><h3>${title}</h3>${right}${id ? foldBtn(id) : ''}</div>`;   // id: only the cards of a screen can be closed, not the ones inside a habit
const hzSeg = (act, opts, on) => `<div class="seg sm hz-seg">${opts.map(([v, l]) => `<button class="${on === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
const hzNav = (act, label, prev, next, id = '') => `<div class="hz-nav"><button class="icon-btn" data-act="${act}" data-id="${id}" data-d="-1" ${prev ? '' : 'disabled'} aria-label="Earlier">${icon('left', 'sm')}</button><b>${label}</b>
  <button class="icon-btn" data-act="${act}" data-id="${id}" data-d="1" ${next ? '' : 'disabled'} aria-label="Later">${icon('right', 'sm')}</button></div>`;
const hzSpan = w => `${fmtDate(w.start, { month: 'short', year: 'numeric' })} – ${fmtDate(w.end, { month: 'short', year: 'numeric' })}`;

function hzMapCard(h) {
  const year = HZ.zoom === 'year', w = hzWindow(hzStart(h), HZ.off), [y, m] = habitMonth.split('-').map(Number);
  return `<section class="hz-card lv hz-lv"><div class="hz-top"><h3>Your days</h3>${hzSeg('hzZoom', [['month', 'Month'], ['year', 'Year']], HZ.zoom)}</div>
    ${year ? (w.more || HZ.off ? hzNav('hzOff', hzSpan(w), w.more, HZ.off > 0, h.id) : '') : hzNav('habitMonth', new Date(y, m - 1, 1).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }), habitMonth > hzStart(h).slice(0, 7), habitMonth < today().slice(0, 7), h.id)}
    <div class="hz-plot">${year ? hzYear(h.id, hzStart(h), HZ.off, HZ.day) : hzMonth(h)}</div>
    ${hzFoot(h, HZ.day, hzIsCount(h))}</section>`;
}

/* ---------- The trend: a smooth line you can touch ---------- */
/* Curve through the points that never dips below or above them (monotone cubic) */
function hzCurve(p) {
  const n = p.length, m = [], s = [];
  for (let i = 0; i < n - 1; i++) s.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]));
  const f = v => v.toFixed(1);
  return p.reduce((d, [x, y], i) => { if (!i) return `M${f(x)} ${f(y)}`; const [a, b] = p[i - 1], h = (x - a) / 3; return `${d}C${f(a + h)} ${f(b + m[i - 1] * h)} ${f(x - h)} ${f(y - m[i] * h)} ${f(x)} ${f(y)}`; }, '');
}
function hzArea(pts, { max, goal = 0, sel, act, id = '' }) {
  const W = 320, H = 120, x0 = 8, x1 = W - 8, top = 12, base = H - 4, n = pts.length;
  const P = pts.map((p, i) => [x0 + i / (n - 1) * (x1 - x0), base - p.v / max * (base - top)]), full = P.slice(0, -1), line = hzCurve(full), end = full[full.length - 1], gid = 'hz' + hashStr(act + id);   // the last one isn't over yet: it hangs from a dotted line instead of looking like a fall
  const [sx, sy] = P[sel], step = (x1 - x0) / (n - 1);
  return `<svg class="hz-area" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--tc)" stop-opacity=".34"/><stop offset="1" stop-color="var(--tc)" stop-opacity="0"/></linearGradient></defs>
    <path d="${line}V${base}H${x0}Z" fill="url(#${gid})"/>
    ${goal ? `<line class="hz-goal" x1="${x0}" x2="${x1}" y1="${(base - goal / max * (base - top)).toFixed(1)}" y2="${(base - goal / max * (base - top)).toFixed(1)}"/>` : ''}
    <path class="hz-line" d="${line}"/><path class="hz-line hz-open" d="M${end[0].toFixed(1)} ${end[1].toFixed(1)}L${x1} ${P[n - 1][1].toFixed(1)}"/>
    <g class="hz-dot" style="transform:translate(${sx.toFixed(1)}px,0)"><line y1="${top - 8}" y2="${base}"/><g style="transform:translate(0,${sy.toFixed(1)}px)"><circle r="5.5"/></g></g>
    ${P.map(([x], i) => `<rect x="${(x - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent" data-act="${act}" data-id="${id}" data-i="${i}"/>`).join('')}</svg>`;
}
function hzTrendCard(h) {
  const all = !h, quit = h && h.type === 'quit', count = h && hzIsCount(h), opts = [...(count ? [['d', 'Days']] : []), ['w', 'Weeks'], ['m', 'Months']];
  let mode = all ? HZ.allTrend : HZ.trend; if (!opts.some(o => o[0] === mode)) mode = 'w';
  const pts = hzSeries(h ? h.id : '', mode), pt = all ? HZ.allPt : HZ.pt, sel = pt >= 0 && pt < pts.length ? pt : pts.length - 1, p = pts[sel];
  const goal = mode === 'd' ? habitTarget(h) : 0, max = all ? 100 : Math.max(goal * 1.15, ...pts.map(x => x.v), mode === 'w' && !count && !quit ? 7 : 1) || 1;
  const when = !p ? '' : sel === pts.length - 1 ? { d: 'Today so far', w: 'This week so far', m: 'This month so far' }[mode] : mode === 'd' ? fmtDate(p.a) : mode === 'w' ? `${fmtDate(p.a, { month: 'short', day: 'numeric' })} – ${fmtDate(p.b, { month: 'short', day: 'numeric' })}` : fmtDate(p.a, { month: 'long', year: 'numeric' });
  const val = !p ? '' : all ? `${goalPct(p.v / 100)}<small class="pc">%</small>` : quit ? `${p.v}<small> urges resisted</small>` : count ? `${fmtV(p.v)}<small> ${esc(h.unit)}</small>` : `${p.done}<small> of ${p.due} ${p.due === 1 ? 'day' : 'days'}</small>`;
  return `<section class="hz-card">${hzTop(quit ? 'Urges resisted' : 'Trend', hzSeg(all ? 'hzAllTrend' : 'hzTrend', opts, mode), all && 'trend')}
    ${pts.length < 2 ? `<p class="hz-empty">${mode === 'm' ? 'This line starts with your second month.' : mode === 'w' ? 'This line starts with your second week.' : 'This line starts tomorrow.'}</p>`
      : `<p class="hz-read"><b>${val}</b><span>${esc(when)}</span></p><div class="hz-plot">${hzArea(pts, { max, goal, sel, act: all ? 'hzAllPt' : 'hzPt', id: h ? h.id : '' })}</div>
    <div class="hz-ends"><span>${esc(fmtDate(pts[0].a, mode === 'm' ? { month: 'short' } : { month: 'short', day: 'numeric' }))}</span>${goal ? `<span class="hz-goal-k">Goal ${fmtV(goal)}</span>` : ''}<span>${mode === 'd' ? 'Today' : mode === 'w' ? 'This week' : 'This month'}</span></div>`}</section>`;
}

/* ---------- The week's rhythm ---------- */
function hzRhythmCard(h) {
  const D = hzDow(h ? h.id : ''), quit = h && h.type === 'quit', known = D.rate.map((v, i) => [v, i]).filter(x => x[0] !== null);
  if (quit && !sum(D.count)) return '';
  const enough = D.n >= 14 && known.length > 1;
  const best = enough ? known.reduce((a, b) => b[0] > a[0] ? b : a) : null, low = enough ? known.reduce((a, b) => b[0] < a[0] ? b : a) : null;
  const say = !enough ? 'Two weeks of check-ins and your rhythm shows up here.' : quit ? `${hzDayName(best[1])} is when urges come most. Have a plan ready.`
    : best[0] - low[0] < .12 ? 'Every day is about the same. That is what a habit looks like.' : `${hzDayName(best[1])} is your best day. ${hzDayName(low[1])} is the hardest.`;
  return `<section class="hz-card">${hzTop('Your week', '<span class="tiny muted">12 weeks</span>', !h && 'rhythm')}
    <p class="hz-say">${say}</p>
    <div class="hz-week${enough ? '' : ' off'}">${D.rate.map((v, i) => `<div class="${best && best[1] === i ? 'best' : ''}"><span class="hz-pct">${v === null || !enough ? '' : quit ? D.count[i] || '' : goalPct(v) + '%'}</span><span class="hz-bar"><i style="transform:translateY(${v === null || !enough ? 100 : Math.round((1 - Math.max(v, .04)) * 100)}%)"></i></span><b>${DOW1[(i + 1) % 7]}</b></div>`).join('')}</div></section>`;
}

/* ---------- Inside a habit ---------- */
/* Every habit one tap away, without closing the sheet */
function hzRail(h) {
  return `<div class="hz-rail-row"><div class="hz-rail">${activeHabits().map(x => `<button class="${x.id === h.id ? 'on' : ''}" data-act="hzGo" data-id="${x.id}" aria-label="${esc(x.name)}">${icon(x.icon || 'check', 'sm')}</button>`).join('')}</div>
    <button class="icon-btn" data-act="closeSheet" aria-label="Close">${icon('x', 'sm')}</button></div>`;
}
const hzTiles = list => `<div class="hz-tiles">${list.map(([v, l, ic, u = '']) => `<div><span class="hz-ti">${icon(ic, 'sm')}</span><b>${v}${u ? `<small> ${u}</small>` : ''}</b><span>${l}</span></div>`).join('')}</div>`;
function hzHabitStats(h, st) {
  if (h.type === 'quit') return `${hzMapCard(h)}
    ${hzTiles([[st.current, 'Days free', 'shield'], [st.best, 'Best run', 'trophy'], [st.urges, 'Urges resisted', 'check'], [st.slips, 'Slips', 'refresh']])}
    ${st.urges ? hzTrendCard(h) : ''}${hzRhythmCard(h)}`;
  const R = hzRate(h.id, 0), week = streakUnit(h) === 'week', amount = h.type === 'count';
  const un = n => week ? (n === 1 ? 'week' : 'weeks') : n === 1 ? 'day' : 'days';
  return `<section class="hz-card hz-hero">${ring({ pct: R.r, size: 112, sw: 10, color: 'var(--tc)', glow: false, inner: `<b class="day-num"><span data-count="${goalPct(R.r)}" data-ck="hz">${goalPct(R.r)}</span><small>%</small></b>` })}
      <div class="grow"><p class="day-say">${hzSay(h, st)}</p>${amount ? `<p class="small muted mt-xs">${goalPct(R.r)}% of your goal on average</p><p class="small muted">Some of it on ${R.d} of the last ${R.u} days</p>` : `<p class="small muted mt-xs">${R.d} of the last ${R.u} days</p>`}</div></section>
    ${hzMapCard(h)}
    ${hzTiles([[st.current, 'Current streak', 'flame', un(st.current)], [st.best, 'Best streak', 'trophy', un(st.best)], [fmtN(st.full), 'Days done', 'check'],
      amount ? [fmtN(st.sum), `<i>${esc(h.unit)}</i> <i>in total</i>`, 'plus'] : [hzSeries(h.id, 'm').slice(-1)[0].done, 'This month', 'calendar', 'days']])}
    ${hzTrendCard(h)}${hzRhythmCard(h)}`;
}

/* ---------- All habits together (Habits screen) ---------- */
const hzAllMap = () => foldable('days', 'Your days', '', hzAllOpen, 'span2');
function hzAllOpen() {
  const w = hzWindow(S.created, HZ.allOff);
  return `<section class="card span2 hz-all lv hz-lv">${hzTop('Your days', '<span class="tiny muted">All habits</span>', 'days')}
    ${w.more || HZ.allOff ? hzNav('hzAllOff', hzSpan(w), w.more, HZ.allOff > 0) : ''}
    <div class="hz-plot">${hzYear('', S.created, HZ.allOff, HZ.allDay)}</div>${hzFoot(null, HZ.allDay, true)}</section>`;
}
/* Each habit as a small map of its last five weeks */
function hzMini(h) {
  const start = addDays(weekKey(), -28), L = hzLevels(h.id, start, 35), R = h.type === 'quit' ? null : hzRate(h.id, 0), st = habitStreak(h);
  return `<button class="hz-mini lv hz-lv" data-act="openHabit" data-id="${h.id}" style="--tc:${habitColor(h)}">
    <span class="hz-mini-t">${icon(h.icon || 'check', 'xs')}<b>${esc(h.name)}</b></span>
    <svg viewBox="-1.5 -1.5 114 81" aria-hidden="true">${L.map((l, i) => l > -2 ? `<rect class="hz-l${l < 0 ? 'x' : l}" x="${+(i % 7 * 16.2).toFixed(1)}" y="${+(Math.floor(i / 7) * 16.2).toFixed(1)}" width="13.5" height="13.5" rx="3.5"/>` : '').join('')}${(i => `<rect class="hz-now" x="${i % 7 * 16.2 - 1}" y="${Math.floor(i / 7) * 16.2 - 1}" width="15.5" height="15.5" rx="4.5"/>`)(daysBetween(start, today()))}</svg>
    <span class="hz-mini-b"><b>${R ? goalPct(R.r) + '%' : `${st}<small> ${st === 1 ? 'day free' : 'days free'}</small>`}</b>${R && st ? `<span>${flame()}${st}</span>` : ''}</span></button>`;
}
function hzHabitsCards() {
  const list = activeHabits();
  if (!can('habitStats') || !list.length) return '';
  const card = draw => () => draw(null).replace('hz-card', 'card glass hz-all');
  return `${foldable('minis', 'Habit by habit', '', () => `<section class="span2 hz-minis-sec">${hzTop('Habit by habit', '<span class="tiny muted">Last 5 weeks</span>', 'minis')}<div class="hz-minis">${list.map(hzMini).join('')}</div></section>`, 'span2')}
    ${buildDue().length ? foldable('trend', 'Trend', '', card(hzTrendCard)) + foldable('rhythm', 'Your week', '', card(hzRhythmCard)) : ''}`;
}

/* ---------- Taps ---------- */
/* Replays the reveal on the graphics of a habit: only when what they show is a different thing */
function hzDraw() { const d = document.querySelector('.sheet .hd'); if (!d) return; d.classList.remove('hz-draw'); void d.offsetWidth; d.classList.add('hz-draw'); }
function hzReset() { HZ.zoom = 'year'; HZ.off = 0; HZ.day = ''; HZ.pt = -1; HZ.trend = 'w'; habitMonth = today().slice(0, 7); }
const hzOpenId = el => (el.closest('.hd') || { dataset: {} }).dataset.hab;
const hzShow = (el, draw) => { SFX.play('tap'); rerenderHabitSheet(hzOpenId(el)); if (draw) hzDraw(); };
const HZ_ACT = {
  hzGo: d => {
    if (document.querySelector('.hd')?.dataset.hab === d.id) return;
    hzReset(); SFX.play('tap'); haptic(6); rerenderHabitSheet(d.id); hzDraw(); countUps();
    const on = document.querySelector('.hz-rail .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  },
  hzZoom: (d, el) => { HZ.zoom = d.v; hzShow(el, true); },
  hzOff: (d, el) => { HZ.off = Math.max(0, HZ.off - +d.d); HZ.day = ''; hzShow(el, true); },
  hzDay: (d, el) => { HZ.day = HZ.day === d.k ? '' : d.k; haptic(6); hzShow(el); },
  /* A tap on the map: which square is under the finger */
  hzPick: (d, el, e) => {
    if (!e || !e.clientX) return;
    const r = el.getBoundingClientRect(), s = el.viewBox.baseVal.width / r.width, c = Math.floor(((e.clientX - r.left) * s - 2 + HZ_G / 2) / HZ_P), w = Math.floor(((e.clientY - r.top) * s - HZ_TOP + HZ_G / 2) / HZ_P);
    if (c < 0 || w < 0 || w > 6) return;
    const k = addDays(d.from, c * 7 + w), f = d.id ? 'day' : 'allDay'; if (k > today()) return;
    HZ[f] = HZ[f] === k ? '' : k; haptic(6);
    if (d.id) hzShow(el); else { SFX.play('tap'); render(); }
  },
  hzTrend: (d, el) => { HZ.trend = d.v; HZ.pt = -1; hzShow(el, true); },
  hzPt: (d, el) => { HZ.pt = +d.i; haptic(4); hzShow(el); },
  hzAllOff: d => { HZ.allOff = Math.max(0, HZ.allOff - +d.d); HZ.allDay = ''; SFX.play('tap'); render(); },
  hzAllTrend: d => { HZ.allTrend = d.v; HZ.allPt = -1; SFX.play('tap'); render(); },
  hzAllPt: d => { HZ.allPt = +d.i; haptic(4); render(); },
};
