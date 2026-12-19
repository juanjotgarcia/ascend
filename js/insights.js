/* GALEO — Insights (v1.16.0): reviews and analytics for a day, week, month, quarter or year.

   Everything is computed from what Galeo already logs: workouts, skill practice, habits, food, water, bodyweight
   and XP (whose timestamps give the day's timeline). Nothing new has to be tracked.

   - insCompute(start, end) → one metrics object for any span of days (remembered until the next save).
     Days before the person started (S.created) and after today are left out. Today is unfinished: it counts in
     full when it's the only day so far, otherwise only when it raises the period's average.
   - Score 0–100: training days vs planned (35), habits done (30), nutrition vs targets (20), water (15).
     A pillar the person doesn't track (no food logged, no water ever) drops out and the rest are re-weighted.
   - Reviews: when a week (starting on the review day, Me → Settings → Reviews & insights), month, quarter or year
     ends, its review opens full-screen the first time the app opens, once. Unopened, it waits on Today for a few days.
   - Every finished period is stored as a compact snapshot in S.reviews (schema v1: plain numbers, English
     names, documented in INS_SCHEMA), so it syncs and backs up with the rest of the data, and an algorithm or an
     AI can read the history without the UI (Settings → Reviews & insights → Export for AI).
   - Tips are rules over those numbers. Each one quotes the numbers it used and says what to do next. */

const INS_TABS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']];
const INS_META = {
  day: { review: 'Daily review', last: 'yesterday', this: 'today', next: 'tomorrow', best: 'Your best day yet.', tc: 'var(--accent)' },
  week: { review: 'Weekly review', last: 'last week', this: 'this week', next: 'next week', best: 'Your best week yet.', tc: 'var(--accent)', window: 3, min: 2, keep: 26 },
  month: { review: 'Monthly review', last: 'last month', this: 'this month', next: 'next month', best: 'Your best month yet.', tc: 'var(--water)', window: 7, min: 5, keep: 12 },
  quarter: { review: 'Quarterly review', last: 'last quarter', this: 'this quarter', next: 'next quarter', best: 'Your best quarter yet.', tc: 'var(--faith)', window: 10, min: 12, keep: 4 },
  year: { review: 'Year in review', last: 'last year', this: 'this year', next: 'next year', best: 'Your best year yet.', tc: 'var(--xp)', window: 14, min: 30, keep: 2 },
};
const INS_KIND_ID = { d: 'day', w: 'week', m: 'month', q: 'quarter', y: 'year' };
const INS_PILLARS = [
  ['train', 'Training', 'var(--accent)', 'dumbbell', 35],
  ['habits', 'Habits', 'var(--success)', 'habits', 30],
  ['food', 'Nutrition', 'var(--kcal)', 'fuel', 20],
  ['water', 'Water', 'var(--water)', 'drop', 15],
];
const INS_PUSH = ['chest', 'triceps', 'shoulders'], INS_PULL = ['back', 'biceps'], INS_LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
let insKind = 'week', insAt = today(), insStripDone = false;

function revSet() {
  if (!S.settings.review) S.settings.review = { day: 1, auto: true, week: true, month: true, quarter: true, year: true };
  return S.settings.review;
}

/* ---------- Periods ---------- */
function insRange(kind, k = today()) {
  const d = parseDay(k);
  let start, end;
  if (kind === 'day') start = end = k;
  else if (kind === 'week') { start = addDays(k, -((d.getDay() - revSet().day + 7) % 7)); end = addDays(start, 6); }
  else if (kind === 'month') { start = dayKey(new Date(d.getFullYear(), d.getMonth(), 1)); end = dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
  else if (kind === 'quarter') { const m = Math.floor(d.getMonth() / 3) * 3; start = dayKey(new Date(d.getFullYear(), m, 1)); end = dayKey(new Date(d.getFullYear(), m + 3, 0)); }
  else { start = `${d.getFullYear()}-01-01`; end = `${d.getFullYear()}-12-31`; }
  return { kind, start, end, id: kind[0] + ':' + start };
}
const insPrev = r => insRange(r.kind, addDays(r.start, -1));
const insNext = r => insRange(r.kind, addDays(r.end, 1));
/* A stored review keeps the dates it was made with, even if the review day changed since */
function insRangeOf(id) {
  const s = S.reviews && S.reviews[id];
  if (s) return { kind: s.kind, start: s.start, end: s.end, id };
  return insRange(INS_KIND_ID[id[0]] || 'week', id.slice(2));
}
const insCap = s => s.charAt(0).toUpperCase() + s.slice(1);
function insLabel(r) {
  const d = parseDay(r.start);
  if (r.kind === 'day') return insCap(fmtDate(r.start, { weekday: 'long', month: 'short', day: 'numeric' }));
  if (r.kind === 'week') return `${fmtDate(r.start, { month: 'short', day: 'numeric' })} – ${fmtDate(r.end, { month: 'short', day: 'numeric' })}`;
  if (r.kind === 'month') return insCap(d.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }));
  if (r.kind === 'quarter') return `${LANG === 'es' ? 'T' : 'Q'}${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`;
  return String(d.getFullYear());
}

/* ---------- Numbers ---------- */
function insScore(p) {
  let a = 0, w = 0;
  for (const [k, , , , wt] of INS_PILLARS) if (p[k] != null) { a += p[k] * wt; w += wt; }
  return w ? Math.round(a / w * 100) : null;
}
const insGrade = s => s == null ? 'No data yet' : s >= 85 ? 'Outstanding' : s >= 70 ? 'Strong' : s >= 50 ? 'Steady' : s >= 30 ? 'Building' : 'A reset';
const insScoreColor = s => s == null ? 'var(--text-3)' : s >= 70 ? 'var(--success)' : s >= 40 ? 'var(--xp)' : 'var(--danger)';
const insBarColor = b => b.a === today() ? 'var(--accent)' : insScoreColor(b.s);   // today isn't over: no red or green yet
const insPct = (a, b) => b ? Math.round((a - b) / b * 100) : null;
const insLogged = k => !!(S.food[k] && S.food[k].items && S.food[k].items.length);

const insCompute = memoState(function (start, end) {
  const now = today(), born = S.created || start;
  const from = start > born ? start : born, to = end < now ? end : now;
  const M = {
    v: 1, start, end, from, to, days: 0, active: 0, score: null, xp: 0,
    pillars: { train: null, habits: null, food: null, water: null },
    train: { days: 0, planned: 0, sessions: 0, mins: 0, sets: 0, reps: 0, secs: 0, kg: 0, prs: 0, skills: 0, groups: {}, missed: [0, 0, 0, 0, 0, 0, 0] },
    habits: { due: 0, done: 0, rate: null, perfect: 0, per: [] },
    food: { days: 0, kcal: 0, kcalT: 0, p: 0, pT: 0, pHit: 0, kcalOk: 0 },
    water: { days: 0, avg: 0, target: 0, hit: 0 },
    body: { n: 0, first: null, last: null, change: null, pts: [] },
    dow: [null, null, null, null, null, null, null], daily: [],
  };
  if (from > to) return M;
  const wBy = {}, skBy = {}, xpBy = {};
  for (const w of S.workouts) if (w.date >= from && w.date <= to) (wBy[w.date] || (wBy[w.date] = [])).push(w);
  for (const l of S.skillLog) if (l.date >= from && l.date <= to) skBy[l.date] = (skBy[l.date] || 0) + 1;
  const t0 = parseDay(from).getTime(), t1 = parseDay(addDays(to, 1)).getTime();   // compare timestamps first: only entries in range get a date
  for (const v of Object.values(S.xpLog)) if (v[1] >= t0 && v[1] < t1) { const k = dayKey(new Date(v[1])); xpBy[k] = (xpBy[k] || 0) + v[0]; }
  // Water counts once it's tracked: any glass in the period or the 30 days before it
  const wFrom = addDays(from, -30);
  let waterOn = false;
  for (const k in S.food) if (k >= wFrom && k <= to && S.food[k].water > 0) { waterOn = true; break; }

  const per = {}, dowS = [0, 0, 0, 0, 0, 0, 0], dowN = [0, 0, 0, 0, 0, 0, 0], T = M.train;
  let fScore = 0, wScore = 0, tH = null, tF = null, tW = null;   // today's numbers, folded in after the loop
  for (let k = from; k <= to; k = addDays(k, 1)) {
    const isNow = k === now, dw = parseDay(k).getDay(), ws = wBy[k] || [], trained = ws.length > 0 || !!skBy[k], plan = isTrainingDay(k);
    const dp = { train: null, habits: null, food: null, water: null };
    M.days++;
    // Training: a day counts when there's a workout or skill practice
    if (trained) { T.days++; dp.train = 1; } else if (plan && !isNow) { dp.train = 0; T.missed[dw]++; }
    if (plan && (trained || !isNow)) T.planned++;
    for (const w of ws) {
      T.sessions++; T.mins += w.mins || 0; T.prs += (w.prs || []).length;
      for (const e of w.entries) {
        const ex = getEx(e.ex), ds = doneSets(e);
        T.sets += ds.length;
        if (ex && ds.length) { const g = ex.group || 'core'; T.groups[g] = (T.groups[g] || 0) + ds.length; }
        for (const s of ds) { if (ex && ex.kind === 'hold') T.secs += s.v; else T.reps += s.v; if (isGym(ex) && ex.kind !== 'hold') T.kg += s.v * (s.kg || 0); }
      }
    }
    T.skills += skBy[k] || 0;
    // Habits (yes/no and amount habits; quit habits keep their own clean-time count)
    const due = buildDue(k);
    let hd = 0;
    for (const h of due) {
      const ok = habitDone(h, k); if (ok) hd++;
      if (ok || !isNow) { const p = per[h.id] || (per[h.id] = [0, 0]); p[1]++; if (ok) p[0]++; }
    }
    if (due.length) {
      dp.habits = hd / due.length;
      if (isNow) tH = [hd, due.length]; else { M.habits.done += hd; M.habits.due += due.length; }
      if (hd === due.length) M.habits.perfect++;
    }
    // Nutrition and water against that day's targets
    const tg = targets(k), tot = dayTotals(k), fl = insLogged(k);
    if (fl) {
      const pS = Math.min(1, tot.p / tg.protein), kS = Math.max(0, 1 - Math.abs(tot.kcal - tg.kcal) / tg.kcal / .3), fs = (pS + kS) / 2;
      dp.food = fs;
      const fx = () => { const F = M.food; F.days++; F.kcal += tot.kcal; F.p += tot.p; F.kcalT += tg.kcal; F.pT += tg.protein; fScore += fs; if (tot.p >= tg.protein) F.pHit++; if (Math.abs(tot.kcal - tg.kcal) <= tg.kcal * .1) F.kcalOk++; };
      if (isNow) tF = [fs, fx]; else fx();
    }
    if (waterOn) {
      const wv = Math.min(1, tot.water / tg.water); dp.water = wv;
      const wx = () => { const W = M.water; W.days++; W.avg += tot.water; W.target += tg.water; wScore += wv; if (wv >= 1) W.hit++; };
      if (isNow) tW = [wv, wx]; else wx();
    }
    const sc = insScore(dp), xp = xpBy[k] || 0;
    if (trained || hd || fl || tot.water > 0) M.active++;
    M.xp += xp;
    if (sc != null && !isNow) { dowS[dw] += sc; dowN[dw]++; }
    M.daily.push({ k, s: sc, dp, tr: ws.length, sk: skBy[k] || 0, plan, hd, hu: due.length, fl, kcal: tot.kcal, p: tot.p, w: tot.water, kt: tg.kcal, pt: tg.protein, wt: tg.water, xp });
  }
  /* Today is still going: it counts in full when it's the only day so far, otherwise only when it raises the
     average, so an unfinished morning never drags a good week down (and a fresh week never reads 100). */
  const H0 = M.habits;
  if (tH && (!H0.due || (H0.done + tH[0]) / (H0.due + tH[1]) > H0.done / H0.due)) { H0.done += tH[0]; H0.due += tH[1]; }
  if (tF && (!M.food.days || tF[0] > fScore / M.food.days)) tF[1]();
  if (tW && (!M.water.days || tW[0] > wScore / M.water.days)) tW[1]();
  M.pillars.train = T.planned ? Math.min(1, T.days / T.planned) : T.days ? 1 : null;
  M.pillars.habits = M.habits.due ? M.habits.done / M.habits.due : null;
  M.pillars.food = M.food.days ? fScore / M.food.days : null;
  M.pillars.water = M.water.days ? wScore / M.water.days : null;
  M.score = insScore(M.pillars);
  M.habits.rate = M.pillars.habits;
  T.kg = Math.round(T.kg);
  if (M.food.days) for (const f of ['kcal', 'p', 'kcalT', 'pT']) M.food[f] = Math.round(M.food[f] / M.food.days);
  if (M.water.days) { M.water.avg = Math.round(M.water.avg / M.water.days); M.water.target = Math.round(M.water.target / M.water.days); }
  M.habits.per = Object.entries(per).map(([id, [d, u]]) => {
    const h = S.habits.find(x => x.id === id);
    return { id, name: h ? h.name : id, color: h ? habitColor(h) : 'var(--accent)', icon: (h && h.icon) || 'check', auto: !!(h && h.auto), done: d, due: u, rate: u ? d / u : 0 };
  }).sort((a, b) => b.rate - a.rate || b.due - a.due);
  M.dow = dowS.map((s, i) => dowN[i] ? Math.round(s / dowN[i]) : null);
  // Bodyweight: the last weigh-in before the period is where it started
  const bw = S.bodyweight.filter(b => b.date >= from && b.date <= to);
  let before = null; for (const b of S.bodyweight) if (b.date < from) before = b;
  const base = before || bw[0];
  M.body.n = bw.length; M.body.pts = bw;
  if (bw.length && base) { M.body.first = base.kg; M.body.last = bw[bw.length - 1].kg; M.body.change = Math.round((M.body.last - M.body.first) * 10) / 10; }
  return M;
});
/* The previous period. While a period is still running it is compared with the same number of days of the one
   before (Monday–Wednesday with last Monday–Wednesday), so a half week never looks worse than a full one. */
function insPrevFor(r) {
  const p = insPrev(r), now = today();
  if (r.end < now || r.kind === 'day') return { r: p, M: insCompute(p.start, p.end), partial: false };
  const e = addDays(p.start, daysBetween(r.start, now));
  return { r: p, M: insCompute(p.start, e < p.end ? e : p.end), partial: true };
}

/* Chart buckets: days for a week or month, weeks for a quarter, months for a year */
function insBuckets(r, M) {
  const byK = {}; for (const d of M.daily) byK[d.k] = d;
  const now = today(), out = [];
  const agg = (a, b) => {
    const o = { a, b, future: a > now, s: null, tr: 0, hd: 0, hu: 0, fl: 0, kcal: 0, p: 0, w: 0, wn: 0, kt: 0, pt: 0, wt: 0, n: 0 };
    let ss = 0, sn = 0;
    for (let k = a; k <= b; k = addDays(k, 1)) {
      const d = byK[k]; if (!d) continue;
      o.n++; if (d.s != null) { ss += d.s; sn++; }
      o.tr += d.tr; o.hd += d.hd; o.hu += d.hu; o.kt += d.kt; o.pt += d.pt; o.wt += d.wt;
      if (d.fl) { o.fl++; o.kcal += d.kcal; o.p += d.p; }
      if (d.w > 0 || d.dp.water != null) { o.wn++; o.w += d.w; }
    }
    if (sn) o.s = Math.round(ss / sn);
    if (o.fl) { o.kcal = Math.round(o.kcal / o.fl); o.p = Math.round(o.p / o.fl); }
    if (o.wn) o.w = Math.round(o.w / o.wn);
    if (o.n) { o.kt = Math.round(o.kt / o.n); o.pt = Math.round(o.pt / o.n); o.wt = Math.round(o.wt / o.n); }
    return o;
  };
  const short = { month: 'short', day: 'numeric' };
  if (r.kind === 'week' || r.kind === 'month') {
    let i = 0;
    for (let k = r.start; k <= r.end; k = addDays(k, 1), i++) {
      const o = agg(k, k), dn = parseDay(k).getDate();
      o.label = r.kind === 'week' ? fmtDate(k, { weekday: 'short' }) : (dn === 1 || dn % 7 === 1 ? String(dn) : '');
      o.tl = fmtDate(k); o.one = true; out.push(o);
    }
  } else if (r.kind === 'quarter') {
    for (let a = r.start, i = 0; a <= r.end; a = addDays(a, 7), i++) {
      const b0 = addDays(a, 6), b = b0 < r.end ? b0 : r.end, o = agg(a, b);
      o.label = i % 3 === 0 ? fmtDate(a, short) : ''; o.tl = `${fmtDate(a, short)} – ${fmtDate(b, short)}`; out.push(o);
    }
  } else if (r.kind === 'year') {
    const y = parseDay(r.start).getFullYear();
    for (let m = 0; m < 12; m++) {
      const a = dayKey(new Date(y, m, 1)), b = dayKey(new Date(y, m + 1, 0)), o = agg(a, b);
      o.label = fmtDate(a, { month: 'narrow' }); o.tl = parseDay(a).toLocaleDateString(LOCALE, { month: 'long' }); out.push(o);
    }
  }
  return out;
}

/* ---------- Words ---------- */
function insBest(r) {
  let best = null;
  for (const s of Object.values(S.reviews || {})) if (s.kind === r.kind && s.id !== r.id && s.score != null && (!best || s.score > best.score)) best = s;
  return best;
}
function insHeadline(r, M, P) {
  const m = INS_META[r.kind];
  if (M.score == null) return M.days ? `Nothing logged ${insThis(r)} yet.` : 'This period is before you started with Galeo.';
  const d = P.score == null ? null : M.score - P.score, best = insBest(r);
  if (r.end >= today() && (r.kind === 'day' || M.days <= 1) && !(d >= 8))   // still the first (unfinished) day
    return r.kind === 'day' ? 'Today so far. Every check-in moves this up.' : 'A fresh start. Here’s where today stands.';
  const nBest = Object.values(S.reviews || {}).filter(s => s.kind === r.kind).length;
  if (best && nBest >= 3 && M.score > best.score && r.end < today()) return m.best;
  if (d != null && d >= 8) return `Up ${d} points on ${insLast(r)}. Keep the momentum.`;
  if (d != null && d <= -8) return `${-d} points below ${insLast(r)}. Here's how to bounce back.`;
  if (d != null) return `About the same as ${insLast(r)}. Steady wins.`;
  return M.score >= 70 ? 'A strong start. Keep stacking days like these.' : 'Every day you log makes this review smarter.';
}
/* A change of 3 points or less is a normal week: shown in grey, so red and green keep meaning something */
function insDelta(d, { unit = '%', good = 1 } = {}) {
  if (d == null || !isFinite(d)) return '';
  // A change of 3 or less is noise: grey, never red (DESIGN.md). good = 0: no better or worse (calories), always grey.
  const cls = !good || Math.abs(d) <= 3 ? 'flat' : (d > 0) === (good > 0) ? 'up' : 'down';
  return `<span class="ia-delta ${cls}">${d === 0 ? '' : icon(d > 0 ? 'up' : 'down', 'xs')}${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)}${unit}</span>`;
}
/* "today" / "yesterday" only fit when the day shown is today */
const insThis = r => r.kind === 'day' && r.start !== today() ? 'this day' : INS_META[r.kind].this;
const insLast = r => r.kind === 'day' && r.start !== today() ? 'the day before' : INS_META[r.kind].last;
const insWorkouts = n => n === 1 ? '1 workout' : `${n} workouts`;
const insDayName = dw => parseDay(addDays('2026-11-01', dw)).toLocaleDateString(LOCALE, { weekday: 'long' });   // 2026-11-01 is a Sunday

/* ---------- Tips: rules over the numbers, most important first ---------- */
function insTips(r, M, P) {
  const m = INS_META[r.kind], T = M.train, PT = P.train, F = M.food, W = M.water, H = M.habits, out = [];
  const add = (pri, id, ic, c, title, lines, act) => out.push({ pri, id, ic, c, title, lines, act });
  const long = r.kind !== 'day', goal = S.profile.bodyGoal;
  if (M.active === 0) {
    add(100, 'start', 'bolt', 'var(--accent)', 'Start small', ['Log one workout, one habit or one glass of water and this review fills itself in.'], { go: 'today', label: 'Go to Today' });
    return out;
  }
  // Training
  if (long && T.planned >= 2 && T.days < T.planned * .75) {
    const md = T.missed.indexOf(Math.max(...T.missed));
    add(90 - 40 * T.days / T.planned, 'train_miss', 'dumbbell', 'var(--accent)', 'Protect your training days',
      [`You trained on ${T.days} of ${T.planned} planned days.`, T.missed[md] >= 2 ? `Most missed: ${insDayName(md)}.` : '', 'Set a workout reminder, or move that session to a day you can keep.'],
      { go: 'settings/notifications', label: 'Set a reminder' });
  }
  if (long && M.days >= 6 && T.days >= M.days) add(70, 'rest', 'moon', 'var(--faith)', 'Plan a rest day', [`You trained on ${T.days} of ${M.days} days.`, 'Muscles grow while you recover. Take at least one full rest day a week.']);
  if (long && PT.sets >= 10 && T.sets > PT.sets * 1.3) add(60, 'vol_up', 'up', 'var(--xp)', 'Ease into the extra volume', [`Your sets went from ${PT.sets} to ${T.sets} (+${insPct(T.sets, PT.sets)}%).`, 'Keep the next increase under 10% so your joints and recovery can keep up.']);
  else if (long && PT.sets >= 10 && T.sets && T.sets < PT.sets * .7 && !isDeload()) add(55, 'vol_down', 'down', 'var(--xp)', 'Rebuild your volume', [`Your sets went from ${PT.sets} to ${T.sets} (${insPct(T.sets, PT.sets)}%).`, 'If it wasn\'t a planned easy week, add one set to your first two exercises.']);
  const gs = g => sum(g.map(x => T.groups[x] || 0)), push = gs(INS_PUSH), pull = gs(INS_PULL), legs = gs(INS_LEGS);
  if (long && push + pull >= 12 && (push > pull * 1.5 || pull > push * 1.5))
    add(58, 'balance', 'swap', 'var(--accent)', 'Balance push and pull', [`${push} pushing sets vs ${pull} pulling sets.`,
      push > pull ? 'Add rows or pull-ups until they are about even. Your shoulders will thank you.' : 'Add push-ups, dips or presses until they are about even.']);
  if (long && T.sessions >= 2 && T.sets >= 12 && legs === 0) add(52, 'legs', 'legs', 'var(--accent)', 'Train your legs', [`No leg sets ${m.this}.`, 'Add squats, lunges or a pistol progression to your next session.']);
  // Habits
  const weak = H.per.filter(h => !h.auto && h.due >= 3 && h.rate < .6).sort((a, b) => a.rate - b.rate)[0];
  if (H.due >= 7 && H.rate < .5)
    add(80, 'habits_many', 'habits', 'var(--success)', 'Fewer habits, done better', [`You completed ${Math.round(H.rate * 100)}% of your habits.`, 'Pause one or two for now and nail the rest. Consistency beats quantity.'], { go: 'habits', label: 'Open Habits' });
  else if (weak)
    add(75 - 30 * weak.rate, 'habit_weak', 'habits', 'var(--success)', `Make “${weak.name}” easier`, [`Done on ${weak.done} of ${weak.due} days.`, 'Shrink it to a 2-minute version and tie it to something you already do every day.'], { go: 'habits', label: 'Open Habits' });
  const dows = M.dow.map((s, i) => [s, i]).filter(x => x[0] != null);
  if (M.days >= 21 && dows.length >= 5) {
    const lo = dows.reduce((a, b) => b[0] < a[0] ? b : a), hi = dows.reduce((a, b) => b[0] > a[0] ? b : a);
    if (hi[0] - lo[0] >= 20) add(50, 'dow', 'calendar', 'var(--xp)', `${insDayName(lo[1])} is your hardest day`, [`Average score ${lo[0]} on ${insDayName(lo[1])} vs ${hi[0]} on ${insDayName(hi[1])}.`, 'Plan that day the night before: one workout time and one habit to win.']);
  }
  // Nutrition
  const want = r.kind === 'day' ? 1 : Math.max(2, Math.round(M.days * .4));
  if (F.days < want && r.kind !== 'day') add(62, 'food_log', 'fuel', 'var(--kcal)', 'Log your meals', [`You logged food on ${F.days} of ${M.days} days.`, 'Log at least 4 days a week so your nutrition insights are accurate.'], { go: 'fuel', label: 'Open Fuel' });
  if (F.days >= 2 && F.pHit < F.days * .6 && F.p < F.pT) {   // not when the average already meets the target
    const foods = FOODS.filter(f => f.p >= 8).sort((a, b) => b.p / b.kcal - a.p / a.kcal).slice(0, 3);
    add(72 - 30 * F.pHit / F.days, 'protein', 'fuel', 'var(--protein)', 'Hit your protein', [`Protein target reached on ${F.pHit} of ${F.days} logged days (average ${F.p} g of ${F.pT} g).`, 'Easy protein adds:'], { go: 'fuel', label: 'Open Fuel' });
    out[out.length - 1].foods = foods;
  }
  if (F.days >= 3 && F.kcalT) {
    const diff = F.kcal - F.kcalT, x = Math.max(100, Math.round(Math.abs(diff) / 50) * 50);
    if (goal === 'gain' && diff < -F.kcalT * .12) add(64, 'kcal_low', 'fuel', 'var(--kcal)', 'Eat a little more', [`You averaged ${fmtN(F.kcal)} kcal a day, ${fmtN(-diff)} under your ${fmtN(F.kcalT)} kcal target.`, `Lean gain needs a small surplus: add about ${x} kcal a day, like rice and beans or a banana with peanut butter.`], { go: 'fuel', label: 'Open Fuel' });
    else if (goal === 'cut' && diff > F.kcalT * .1) add(64, 'kcal_high', 'fuel', 'var(--kcal)', 'Trim your calories', [`You averaged ${fmtN(F.kcal)} kcal a day, ${fmtN(diff)} over your ${fmtN(F.kcalT)} kcal target.`, `Fat loss needs a steady deficit: cut about ${x} kcal a day, starting with drinks and snacks.`], { go: 'fuel', label: 'Open Fuel' });
    else if (goal === 'maintain' && Math.abs(diff) > F.kcalT * .15) add(45, 'kcal_off', 'fuel', 'var(--kcal)', 'Steady your calories', [diff > 0 ? `You averaged ${fmtN(F.kcal)} kcal a day, ${fmtN(diff)} over your ${fmtN(F.kcalT)} kcal target.` : `You averaged ${fmtN(F.kcal)} kcal a day, ${fmtN(-diff)} under your ${fmtN(F.kcalT)} kcal target.`, 'To maintain, stay within 10% of your target most days.']);
  }
  // Water
  if (!W.days && !(M.daily.some(d => d.dp.water != null))) add(48, 'water_off', 'drop', 'var(--water)', 'Track your water', ['Tap + Glass on Fuel each time you drink to see your hydration here.'], { go: 'fuel', label: 'Open Fuel' });
  else if (W.days && W.avg < W.target * .8) add(66 - 30 * W.avg / W.target, 'water_low', 'drop', 'var(--water)', 'Drink more water', [`Average ${fmtL(W.avg)} of ${fmtL(W.target)} a day.`, `A glass with each meal and one after training adds about ${fmtL(S.settings.glassMl * 4)}.`], { go: 'fuel', label: 'Open Fuel' });
  // Bodyweight
  if (long && r.kind !== 'week' && !M.body.n) add(40, 'weigh', 'scale', 'var(--water)', 'Weigh in once a week', [`No weigh-ins ${m.this}.`, 'Same time each week, in the morning, keeps the trend honest.'], { act: 'weighIn', label: 'Log weight' });
  if (long && M.body.n >= 2 && M.days >= 21) {
    if (goal === 'gain' && M.body.change < -.2) add(60, 'w_down', 'scale', 'var(--water)', 'Your weight is going down', [`${M.body.first} kg → ${M.body.last} kg while aiming for lean gain.`, 'Add about 200 kcal a day and check again in two weeks.']);
    if (goal === 'cut' && M.body.change > .3) add(60, 'w_up', 'scale', 'var(--water)', 'Your weight is going up', [`${M.body.first} kg → ${M.body.last} kg while aiming for fat loss.`, 'Trim about 200 kcal a day and keep protein high.']);
  }
  if (!out.length) add(10, 'keep', 'star', 'var(--xp)', 'Keep it going', ['Everything is on track. Repeat what worked: same days, same habits.']);
  return out.sort((a, b) => b.pri - a.pri);
}

/* Positive highlights for the review */
function insWins(r, M, P) {
  const T = M.train, H = M.habits, W = [], m = INS_META[r.kind];
  if (T.prs) W.push(['trophy', 'var(--xp)', T.prs === 1 ? '1 personal record' : `${T.prs} personal records`]);
  if (T.planned && T.days >= T.planned) W.push(['check', 'var(--success)', 'Every planned training day done']);
  else if (T.sessions) W.push(['dumbbell', 'var(--accent)', `${insWorkouts(T.sessions)} · ${fmtN(T.mins)} min`]);
  if (H.perfect) W.push(['star', 'var(--success)', H.perfect === 1 ? '1 perfect habit day' : `${H.perfect} perfect habit days`]);
  const top = H.per.find(h => h.rate >= 1 && h.due >= 3);
  if (top) W.push(['habits', top.color, `${top.name}: every time`]);
  if (M.water.hit >= 2 && M.water.hit >= M.water.days / 2) W.push(['drop', 'var(--water)', `Water goal on ${M.water.hit} of ${M.water.days} days`]);
  if (M.food.pHit >= 2 && M.food.pHit >= M.food.days / 2) W.push(['fuel', 'var(--protein)', `Protein goal on ${M.food.pHit} of ${M.food.days} logged days`]);
  if (M.score != null && P.score != null && M.score - P.score >= 5) W.push(['up', 'var(--success)', `+${M.score - P.score} points vs ${m.last}`]);
  if (M.xp) W.push(['bolt', 'var(--xp)', `${fmtN(M.xp)} XP earned`]);
  return W.slice(0, 5);
}

/* ---------- Building blocks ---------- */
function insBars(items, { h = 132, goal = 0, max = 1, legend = '' } = {}) {
  let sel = -1;
  items.forEach((it, i) => { if (it.v != null && !it.future) sel = i; });
  const pct = v => clamp(v / max, .025, 1).toFixed(3);
  return `<div class="ia-chart">
    <p class="ia-read" aria-live="polite">${sel >= 0 ? esc(items[sel].tip) : 'Tap a bar for details'}</p>
    <div class="ia-bars" style="height:${h}px;--n:${items.length}">
      ${goal ? `<i class="ia-goal" style="bottom:${clamp(goal / max) * 100}%"></i>` : ''}
      ${items.map((it, i) => `<button class="ia-bar${i === sel ? ' on' : ''}${it.v == null ? ' nil' : ''}" style="--v:${it.v == null ? .025 : pct(it.v)};--i:${i};--bc:${it.c || 'var(--tc)'}" data-act="insBar" aria-label="${esc(it.tip)}"><i></i>${it.pv != null ? `<s style="bottom:${(clamp(it.pv / max) * 100).toFixed(1)}%"></s>` : ''}</button>`).join('')}
    </div>
    <div class="ia-axis" style="--n:${items.length}">${items.map(it => `<span>${esc(it.label || '')}</span>`).join('')}</div>
    ${legend ? `<p class="ia-legend-line tiny muted">${legend}</p>` : ''}
  </div>`;
}
function insPillars(M) {
  const T = M.train, sub = {
    train: T.planned || T.days ? `${T.days}/${T.planned || T.days} days` : 'Rest',
    habits: M.habits.due ? `${M.habits.done}/${M.habits.due} done` : 'No habits due',
    food: M.food.days ? (M.food.days === 1 ? '1 day logged' : `${M.food.days} days logged`) : 'Not tracked',
    water: M.water.days ? `avg ${fmtL(M.water.avg)}` : 'Not tracked',
  };
  return `<div class="ia-pillars">${INS_PILLARS.map(([k, name, c, ic]) => {
    const v = M.pillars[k];
    return `<div class="ia-pillar${v == null ? ' off' : ''}" style="--pc:${c}">${ring({ pct: v || 0, size: 58, sw: 5.5, color: c, inner: icon(ic, 'xs'), glow: false })}
      <b>${v == null ? '–' : Math.round(v * 100) + '%'}</b><span data-i18n="pillar">${name}</span><small>${sub[k]}</small></div>`;
  }).join('')}</div>`;
}
function insHero(r, M, P, big = false) {
  const m = INS_META[r.kind], fresh = r.kind !== 'day' && r.end >= today() && M.days <= 1;
  const d = M.score != null && P.score != null && !fresh ? M.score - P.score : null;
  return `<section class="ia-hero${big ? ' big' : ''}" style="--tc:${m.tc}">
    <div class="ia-ring">${ring({ pct: (M.score || 0) / 100, size: big ? 168 : 124, sw: big ? 12 : 9, color: 'var(--tc)', inner: `<b class="ia-score" ${M.score == null ? '' : big ? `data-to="${M.score}"` : `data-count="${M.score}" data-ck="ia-${r.kind}"`}>${M.score ?? '–'}</b><span class="tiny muted">Score</span>` })}</div>
    <div class="ia-hero-t">
      <p class="eyebrow" style="color:${fresh || r.kind === 'day' && r.start === today() ? 'var(--text-2)' : insScoreColor(M.score)}">${fresh ? 'So far' : insGrade(M.score)}</p>
      <h2>${esc(insHeadline(r, M, P))}</h2>
      ${d != null ? `<p class="ia-vs">${insDelta(d, { unit: ' pts' })}<span class="tiny muted">vs ${insLast(r)}</span></p>` : ''}
    </div>
  </section>`;
}
function insTiles(list) {
  return `<div class="ia-tiles">${list.map(([v, label, d, good]) => `<div class="ia-tile"><b>${v}</b><span>${label}</span>${d == null ? '' : insDelta(d, { good: good ?? 1 })}</div>`).join('')}</div>`;
}
function insGroupsHTML(T) {
  const g = Object.entries(T.groups).sort((a, b) => b[1] - a[1]);
  if (!g.length) return '';
  const tot = sum(g.map(x => x[1])), top = g.slice(0, 5), rest = sum(g.slice(5).map(x => x[1]));
  const parts = top.map(([id, n]) => [GROUPS[id] ? GROUPS[id].name : id, n, col(GROUPS[id] ? GROUPS[id].color : 'blue')]);
  if (rest) parts.push(['Other', rest, 'var(--text-3)']);
  return `<p class="ia-sub">Sets by muscle group</p>
    <div class="ia-stack">${parts.map(([, n, c]) => `<i style="flex:${n};background:${c}"></i>`).join('')}</div>
    <div class="ia-legend">${parts.map(([name, n, c]) => `<div><i style="background:${c}"></i><span>${esc(name)}</span><b>${Math.round(n / tot * 100)}%</b><small>${n} sets</small></div>`).join('')}</div>`;
}
function insHabitList(M, n = 8) {
  const list = M.habits.per;
  if (!list.length) return '<p class="small muted">No habits were due.</p>';
  return `<ul class="ia-hlist">${list.slice(0, n).map(h => `<li style="--hc:${h.color}"><span class="ia-hic">${icon(h.icon, 'xs')}</span>
    <span class="grow"><b>${esc(h.name)}</b><span class="ia-hbar"><i style="width:${(h.rate * 100).toFixed(0)}%"></i></span></span>
    <span class="tiny muted">${h.done}/${h.due}</span></li>`).join('')}</ul>${list.length > n ? `<p class="tiny muted mt-s">+${list.length - n} more</p>` : ''}`;
}
function insTipsHTML(tips, n = 99) {
  return `<ol class="ia-tips">${tips.slice(0, n).map((t, i) => `<li class="ia-tip" style="--c:${t.c}">
    <span class="ia-tip-n">${i + 1}</span>
    <div class="grow"><b>${esc(t.title)}</b>
      <p class="small muted">${t.lines.filter(Boolean).map(l => `<span>${esc(l)}</span>`).join(' ')}</p>
      ${t.foods ? `<div class="ia-foods">${t.foods.map(f => `<span class="chip">${esc(f.name)} · ${Math.round(f.p)} g</span>`).join('')}</div>` : ''}
      ${t.act ? `<button class="btn soft xs mt-s" ${t.act.go ? `data-go="${t.act.go}"` : `data-act="${t.act.act}"`}>${esc(t.act.label)} ${icon('right', 'xs')}</button>` : ''}
    </div></li>`).join('')}</ol>`;
}
function insCompare(r, M, P) {
  const T = M.train, PT = P.train;
  const rows = [
    ['Score', M.score, P.score, 'pts'],
    ['Training days', T.days, PT.days],
    ['Workouts', T.sessions, PT.sessions],
    ['Minutes trained', T.mins, PT.mins],
    ['Sets', T.sets, PT.sets],
    T.kg || PT.kg ? ['Volume (kg)', T.kg, PT.kg] : ['Reps', T.reps, PT.reps],
    ['Habits done', M.habits.rate == null ? null : Math.round(M.habits.rate * 100), P.habits.rate == null ? null : Math.round(P.habits.rate * 100), '%'],
    ['Perfect days', M.habits.perfect, P.habits.perfect],
    ['Avg calories', M.food.days ? M.food.kcal : null, P.food.days ? P.food.kcal : null, '', 0],
    ['Avg protein (g)', M.food.days ? M.food.p : null, P.food.days ? P.food.p : null],
    ['Avg water', M.water.days ? M.water.avg : null, P.water.days ? P.water.avg : null, 'ml'],
    ['XP earned', M.xp, P.xp],
  ].filter(([, a, b]) => (a || b));
  if (!rows.length) return '<p class="small muted">Nothing to compare yet.</p>';
  const f = (v, u) => v == null ? '–' : u === 'ml' ? fmtL(v) : u === '%' ? v + '%' : fmtN(v);
  return `<div class="ia-cmp"><div class="ia-cmp-h"><span></span><span>${insThis(r)}</span><span>${insLast(r)}</span><span></span></div>
    ${rows.map(([name, a, b, u, good]) => `<div class="ia-cmp-r"><span>${name}</span><b>${f(a, u)}</b><span class="muted">${f(b, u)}</span>${a == null || b == null ? '<span></span>' : u === 'pts' || u === '%' ? insDelta(a - b, { unit: u === 'pts' ? '' : ' pts' }) : b ? insDelta(insPct(a, b), { good: good ?? 1 }) : '<span></span>'}</div>`).join('')}
  </div>`;
}
function scoreItems(r, M, P, prevR) {
  const bs = insBuckets(r, M), ps = P ? insBuckets(prevR, P) : [];
  return bs.map((b, i) => {
    const pv = ps[i] && ps[i].s != null ? ps[i].s / 100 : null;
    const parts = [b.tl];
    if (b.future) parts.push('Still to come');
    else if (b.s == null) parts.push('Nothing logged');
    else {
      parts.push(`Score ${b.s}`, insWorkouts(b.tr));
      if (b.hu) parts.push(`${b.hd} of ${b.hu} habits`);
      if (b.wn && b.w) parts.push(b.one ? `${fmtL(b.w)} water` : `${fmtL(b.w)} water a day`);
    }
    return { v: b.s == null ? null : b.s / 100, c: insBarColor(b), pv, label: b.label, future: b.future, tip: parts.join(' · ') };
  });
}
function insNutritionHTML(r, M) {
  const F = M.food, W = M.water, bs = insBuckets(r, M);
  if (!F.days && !W.days) return `<p class="small muted">Log meals and water on Fuel to see how your nutrition supports your training.</p><button class="btn soft sm mt-s" data-go="fuel">${icon('fuel', 'xs')} Open Fuel</button>`;
  let h = '';
  if (F.days) {
    h += insTiles([[fmtN(F.kcal), `avg kcal · target ${fmtN(F.kcalT)}`], [`${F.p} g`, `avg protein · target ${F.pT} g`], [`${F.pHit}/${F.days}`, 'protein goal days'], [`${F.kcalOk}/${F.days}`, 'calories on target']]);
    if (bs.length) {
      const mx = Math.max(F.kcalT * 1.35, ...bs.map(b => b.kcal));
      h += `<p class="ia-sub">Calories</p>` + insBars(bs.map(b => ({ v: b.fl ? b.kcal : null, c: 'var(--kcal)', label: b.label, future: b.future, tip: b.fl ? `${b.tl} · ${fmtN(b.kcal)} kcal · ${b.p} g protein` : `${b.tl} · Nothing logged` })), { h: 96, max: mx, goal: F.kcalT, legend: `Line = your ${fmtN(F.kcalT)} kcal target` });
    }
  }
  if (W.days) {
    h += `<p class="ia-sub">Water</p>` + insTiles([[fmtL(W.avg), `avg a day · target ${fmtL(W.target)}`], [`${W.hit}/${W.days}`, 'water goal days']]);
    if (bs.length) {
      const mx = Math.max(W.target * 1.3, ...bs.map(b => b.w));
      h += insBars(bs.map(b => ({ v: b.wn ? b.w : null, c: b.wn && b.w >= b.wt ? 'var(--water)' : 'color-mix(in srgb, var(--water) 55%, transparent)', label: b.label, future: b.future, tip: b.wn ? `${b.tl} · ${fmtL(b.w)} water` : `${b.tl} · Nothing logged` })), { h: 84, max: mx, goal: W.target });
    }
  }
  return h;
}
function insDowHTML(M) {
  if (M.dow.filter(v => v != null).length < 4) return '';
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `<p class="ia-sub">Your weekly rhythm · average score per weekday</p>` + insBars(order.map(i => ({ v: M.dow[i] == null ? null : M.dow[i] / 100, c: insScoreColor(M.dow[i]),
    label: parseDay(addDays('2026-11-01', i)).toLocaleDateString(LOCALE, { weekday: 'narrow' }),
    tip: M.dow[i] == null ? `${insDayName(i)} · Nothing logged` : `${insDayName(i)} · Average score ${M.dow[i]}` })), { h: 80 });
}

/* ---------- Insights screen ---------- */
function viewInsights() {
  if (!can('analytics')) return `<header class="page-head set-head"><button class="round-btn glass" data-go="today" aria-label="Back">${icon('right', 'flip')}</button>
    <div class="grow"><p class="eyebrow">Your progress</p><h1>Insights</h1></div></header>${lockedHTML('analytics')}${lockedPreview(() => viewInsights().replace(/^\s*<header[\s\S]*?<\/header>/, ''))}`;
  if (insAt > today()) insAt = today();
  const r = insRange(insKind, insAt), M = insCompute(r.start, r.end), C = insPrevFor(r), P = C.M, m = INS_META[r.kind];
  const live = r.end >= today(), nextOk = insNext(r).start <= today();
  const tabs = insKind === 'quarter' ? [...INS_TABS.slice(0, 3), ['quarter', 'Quarter'], INS_TABS[3]] : INS_TABS;
  if (insKind === 'day' && !insStripDone) requestAnimationFrame(() => { const s = document.querySelector('.ia-days'); if (s) { s.scrollLeft = s.scrollWidth; insStripDone = true; } });
  return `<header class="page-head set-head"><button class="round-btn glass" data-go="today" aria-label="Back">${icon('right', 'flip')}</button>
    <div class="grow"><p class="eyebrow">Your progress</p><h1>Insights</h1></div></header>
  <div class="ia-wrap" style="--tc:${m.tc}">
  <div class="seg ia-tabs">${tabs.map(([k, l]) => `<button class="${insKind === k ? 'on' : ''}" data-act="insKind" data-k="${k}">${l}</button>`).join('')}</div>
  ${insKind === 'day' ? insDayStrip() : `<div class="ia-nav glass">
    <button class="round-btn" data-act="insShift" data-d="-1" aria-label="Previous">${icon('left', 'sm')}</button>
    <div class="grow"><b>${esc(insLabel(r))}</b><span>${live ? (C.partial ? `So far · compared with the same days of ${m.last}` : 'So far') : `Compared with ${m.last}`}</span></div>
    <button class="round-btn" data-act="insShift" data-d="1" ${nextOk ? '' : 'disabled'} aria-label="Next">${icon('right', 'sm')}</button></div>`}
  ${card(insHero(r, M, P) + insPillars(M), 'ia-top')}
  ${insKind === 'day' ? insDayBody(r, M, P) : insPeriodBody(r, M, C)}
  </div>`;
}
function insDayStrip() {
  const now = today(), days = [];
  for (let i = 20; i >= 0; i--) days.push(addDays(now, -i));
  return `<div class="ia-days">${days.map(k => {
    const M = insCompute(k, k), d = parseDay(k);
    return `<button class="ia-day glass-btn${k === insAt ? ' on' : ''}" data-act="insDay" data-k="${k}" aria-label="${esc(fmtDate(k))}">
      <span>${esc(fmtDate(k, { weekday: 'short' }))}</span><b>${d.getDate()}</b><i style="background:${insScoreColor(M.score)};opacity:${M.score == null ? .25 : 1}"></i></button>`;
  }).join('')}</div>`;
}
function insPeriodBody(r, M, C) {
  const P = C.M, T = M.train, PT = P.train, m = INS_META[r.kind], tips = insTips(r, M, P);
  const by = { week: 'Day by day', month: 'Day by day', quarter: 'Week by week', year: 'Month by month' }[r.kind];
  // One decision first (audit M6): the score and its sentence (top card), the one change worth making, the bars.
  // Everything else (the other tips, the four areas, the comparison, past reviews) opens with one tap.
  return `<div class="grid">
    ${tips.length ? card(`${cardHead('Change one thing', '', 'target')}${insTipsHTML(tips.slice(0, 1))}`, 'span2 ia-card ia-one') : ''}
    ${card(`${cardHead(by, '', 'chart')}${insBars(scoreItems(r, M, P, C.r), { legend: `Bars = score · dashes = ${m.last}` })}`, 'span2 ia-card')}
  </div>
  <details class="ia-more"><summary class="glass-btn">${icon('down', 'sm')} <span>Training, habits, food and body</span></summary><div class="grid mt-s">
    ${tips.length > 1 ? card(`${cardHead('More ways to improve', `<span class="tiny muted">${tips.length - 1}</span>`, 'target')}${insTipsHTML(tips.slice(1))}`, 'ia-card') : ''}
    ${card(`${cardHead('Training', '', 'dumbbell')}
      ${insTiles([[`${T.days}/${T.planned || T.days}`, 'training days', T.days - PT.days ? insPct(T.days, PT.days) : 0],
        [fmtN(T.sessions), 'workouts', insPct(T.sessions, PT.sessions)], [fmtN(T.mins), 'minutes', insPct(T.mins, PT.mins)],
        [fmtN(T.sets), 'sets', insPct(T.sets, PT.sets)], T.kg ? [fmtN(T.kg), 'kg lifted', insPct(T.kg, PT.kg)] : [fmtN(T.reps), 'reps', insPct(T.reps, PT.reps)], [T.prs, 'personal records', null]])}
      ${insGroupsHTML(T)}
      ${T.skills ? `<p class="tiny muted mt-s">${T.skills} skill practice logs</p>` : ''}`, 'ia-card')}
    ${card(`${cardHead('Habits', M.habits.rate == null ? '' : `<span class="chip">${Math.round(M.habits.rate * 100)}%</span>`, 'habits')}
      ${insTiles([[M.habits.rate == null ? '–' : Math.round(M.habits.rate * 100) + '%', 'completed', M.habits.rate != null && P.habits.rate != null ? Math.round((M.habits.rate - P.habits.rate) * 100) : null],
        [M.habits.perfect, 'perfect days', null], [`${M.habits.done}`, 'check-ins', insPct(M.habits.done, P.habits.done)]])}
      ${insHabitList(M)}${insDowHTML(M)}`, 'ia-card')}
    ${card(`${cardHead('Nutrition & water', '', 'fuel')}${insNutritionHTML(r, M)}`, 'ia-card')}
    ${card(`${cardHead('Body', M.body.change != null ? `<span class="chip">${M.body.change > 0 ? '+' : ''}${M.body.change} kg</span>` : '', 'scale')}
      ${M.body.n ? lineChart(M.body.pts.map(b => ({ x: fmtDate(b.date, { month: 'short', day: 'numeric' }), y: b.kg })), { unit: ' kg', h: 120 }) + (M.body.first != null ? `<p class="tiny muted mt-s">${M.body.first} kg → ${M.body.last} kg · ${M.body.n} weigh-ins</p>` : '')
        : `<p class="small muted">No weigh-ins ${m.this}.</p><button class="btn soft sm mt-s" data-act="weighIn">${icon('plus', 'xs')} Log weight</button>`}`, 'ia-card')}
    ${card(`${cardHead(`Compared with ${m.last}`, '', 'swap')}${insCompare(r, M, P)}`, 'ia-card')}
    ${card(`${cardHead('Past reviews', '', 'calendar')}${insArchiveHTML()}`, 'ia-card')}
  </div></details>`;
}
function insDayBody(r, M, P) {
  const k = r.start, d = M.daily[0], isNow = k === today(), tg = targets(k), tot = dayTotals(k);
  const ws = workoutsOn(k), due = habitsDue(k), plan = isTrainingDay(k);
  const left = [];
  if (isNow) {
    if (plan && !ws.length) left.push(['dumbbell', 'Today\'s workout']);
    const hl = buildDue(k).filter(h => !habitDone(h, k)).length; if (hl) left.push(['habits', hl === 1 ? '1 habit left' : `${hl} habits left`]);
    if (tot.water < tg.water) left.push(['drop', `${fmtL(tg.water - tot.water)} of water to go`]);
    if (tot.p < tg.protein) left.push(['fuel', `${tg.protein - tot.p} g of protein to go`]);
  }
  return `<div class="grid">
    ${isNow && left.length ? card(`${cardHead('To finish today', '', 'target')}<div class="ia-left">${left.map(([ic, t]) => `<span class="chip">${icon(ic, 'xs')} ${esc(t)}</span>`).join('')}</div>`, 'span2 ia-card') : ''}
    ${card(`${cardHead('Your day', '', 'timer')}${insTimeline(k)}`, 'span2 ia-card')}
    ${card(`${cardHead('Training', '', 'dumbbell')}${ws.length ? `<ul class="ia-wlist">${ws.map(w => { const v = workoutVolume(w), sets = sum(w.entries.map(e => doneSets(e).length));
      return `<li><b>${esc(w.name)}</b><span class="tiny muted">${[`${w.mins || 0} min`, `${sets} sets`, v.kg ? `${fmtN(v.kg)} kg` : `${v.reps} reps`, (w.prs || []).length ? `${w.prs.length} PR` : ''].filter(Boolean).join(' · ')}</span></li>`; }).join('')}</ul>`
      : `<p class="small muted">${d && d.sk ? 'Skill practice logged.' : plan ? (isNow ? 'Training day — not trained yet.' : 'Training day missed.') : 'Rest day.'}</p>`}`, 'ia-card')}
    ${card(`${cardHead('Habits', d && d.hu ? `<span class="chip">${d.hd}/${d.hu}</span>` : '', 'habits')}${due.length ? `<ul class="ia-hday">${due.map(h => { const ok = habitDone(h, k);
      return `<li class="${ok ? 'ok' : ''}" style="--hc:${habitColor(h)}"><span class="ia-hic">${icon(ok ? 'check' : (h.icon || 'check'), 'xs')}</span><span class="grow">${esc(h.name)}</span><span class="tiny muted">${ok ? 'Done' : h.type === 'quit' ? 'Slipped' : isNow ? 'Not yet' : 'Not done'}</span></li>`; }).join('')}</ul>` : '<p class="small muted">No habits were due.</p>'}`, 'ia-card')}
    ${card(`${cardHead('Nutrition & water', '', 'fuel')}
      <div class="ia-meter"><span>Calories</span><b>${fmtN(tot.kcal)} / ${fmtN(tg.kcal)}</b>${bar(tot.kcal / tg.kcal, 'var(--kcal)')}</div>
      <div class="ia-meter"><span>Protein</span><b>${tot.p} / ${tg.protein} g</b>${bar(tot.p / tg.protein, 'var(--protein)')}</div>
      <div class="ia-meter"><span>Water</span><b>${fmtL(tot.water)} / ${fmtL(tg.water)}</b>${bar(tot.water / tg.water, 'var(--water)')}</div>
      ${insLogged(k) ? '' : `<p class="tiny muted mt-s">No meals logged ${isNow ? 'yet' : 'this day'}.</p>`}`, 'ia-card')}
    ${card(`${cardHead(`Compared with ${insLast(r)}`, '', 'swap')}${insCompare(r, M, P)}`, 'ia-card')}
  </div>`;
}
const INS_EV = { workout: ['dumbbell', 'var(--accent)'], water: ['drop', 'var(--water)'], protein: ['fuel', 'var(--protein)'], meal: ['fuel', 'var(--kcal)'], habit: ['habits', 'var(--success)'], allhabits: ['star', 'var(--success)'],
  coach: ['chat', 'var(--accent-hi)'], badge: ['trophy', 'var(--xp)'], quest: ['target', 'var(--xp)'], skill: ['skill', 'var(--faith)'], skilllog: ['skill', 'var(--faith)'], weigh: ['scale', 'var(--water)'], quit: ['shield', 'var(--success)'], urge: ['shield', 'var(--success)'] };
function insTimeline(k) {
  const t0 = parseDay(k).getTime(), t1 = parseDay(addDays(k, 1)).getTime();
  const ev = Object.entries(S.xpLog).filter(([, v]) => v[1] >= t0 && v[1] < t1).map(([key, v]) => ({ key, t: v[1], xp: v[0], why: v[2], m: INS_EV[key.split(':')[0]] || ['star', 'var(--xp)'] })).sort((a, b) => a.t - b.t);
  if (!ev.length) return '<p class="small muted">Nothing logged this day. Workouts, habits, meals and water show up here with the time you logged them.</p>';
  const pos = t => ((t - t0) / (t1 - t0) * 100).toFixed(2);
  return `<div class="ia-tl"><div class="ia-tl-track">${ev.map(e => `<i style="left:${pos(e.t)}%;--c:${e.m[1]}"></i>`).join('')}</div>
    <div class="ia-tl-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>
    <ul class="ia-evs">${ev.map(e => `<li><span class="ia-ev-ic" style="--c:${e.m[1]}">${icon(e.m[0], 'xs')}</span><span class="grow">${esc(e.why)}</span><span class="tiny muted">${new Date(e.t).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })}</span><b class="tiny ia-xp">+${e.xp}</b></li>`).join('')}</ul>`;
}
function insArchiveHTML() {
  const list = Object.values(S.reviews || {}).filter(s => s.kind !== 'day').sort((a, b) => b.end < a.end ? -1 : b.end > a.end ? 1 : 0).slice(0, 12);
  if (!list.length) return '<p class="small muted">Your finished weeks, months and years are saved here.</p>';
  return `<div class="ia-arch">${list.map(s => `<button class="ia-arch-r" data-act="openReview" data-id="${s.id}" style="--c:${insScoreColor(s.score)}">
    <span class="ia-arch-s">${s.score ?? '–'}</span><span class="grow"><b>${INS_META[s.kind].review}</b><span class="tiny muted">${esc(insLabel(s))}</span></span>${icon('right', 'sm')}</button>`).join('')}</div>`;
}

/* ---------- Today ---------- */
/* Finished reviews the person hasn't opened yet. Once opened, a review lives in Insights → Past reviews. */
function insReadyCard() {
  if (!can('analytics')) return '';
  const list = Insights.ready().filter(x => !((S.reviews || {})[x.r.id] || {}).seen);
  if (!list.length) return '';
  const { r, M, P } = list[0], m = INS_META[r.kind];
  const d = M.score != null && P.score != null ? M.score - P.score : null;
  return `<section class="card glass tint ia-ready new" style="--tc:${m.tc}">
    <div class="row center gap">
      ${ring({ pct: (M.score || 0) / 100, size: 66, sw: 6, color: 'var(--tc)', inner: `<b>${M.score ?? '–'}</b>` })}
      <div class="grow"><p class="eyebrow">${m.review} · <span class="ia-new">New</span></p><h3 class="ia-ready-t">${esc(insGrade(M.score))} ${insDelta(d, { unit: ' pts' })}</h3><p class="tiny muted">${esc(insLabel(r))}</p></div>
    </div>
    <button class="btn soft wide mt" data-act="openReview" data-id="${r.id}">${icon('play', 'sm')} Open your review</button>
    ${list.length > 1 ? `<p class="tiny muted mt-s center-t">Also ready: ${list.slice(1).map(x => `<button class="link" data-act="openReview" data-id="${x.r.id}">${INS_META[x.r.kind].review}</button>`).join(' · ')}</p>` : ''}
  </section>`;
}
function insWeekCard() {
  if (!can('analytics')) return '';
  const r = insRange('week'), M = insCompute(r.start, r.end), C = insPrevFor(r), d = M.score != null && C.M.score != null && M.days > 1 ? M.score - C.M.score : null;
  const bs = insBuckets(r, M), T = M.train, now = today();
  return card(`${cardHead('This week', `<button class="link" data-act="openInsights" data-k="week">Insights ${icon('right', 'xs')}</button>`, 'chart')}
    <div class="row center gap">
      ${ring({ pct: (M.score || 0) / 100, size: 70, sw: 6.5, color: 'var(--tc)', inner: `<b>${M.score ?? '–'}</b>` })}
      <div class="grow ia-wk-stats">
        <div><b>${T.days}/${trainWeekdays().length}</b><span>training days</span></div>
        <div><b>${M.habits.rate == null ? '–' : Math.round(M.habits.rate * 100) + '%'}</b><span>habits</span></div>
        <div><b>${M.water.days ? fmtL(M.water.avg) : '–'}</b><span>water a day</span></div>
      </div>
    </div>
    <div class="ia-mini">${bs.map(b => `<div class="${b.a === now ? 'now' : ''}"><i style="--v:${b.s == null ? .04 : Math.max(.06, b.s / 100)};background:${b.future ? 'var(--fill-2)' : insBarColor(b)}"></i><span>${esc(fmtDate(b.a, { weekday: 'narrow' }))}</span></div>`).join('')}</div>
    <p class="tiny muted mt-s">${d == null ? 'Your score so far this week.' : `${(d >= 0 ? '+' : '−') + Math.abs(d)} points vs the same days last week.`}</p>
    <button class="btn soft wide mt-s" data-act="openInsights" data-k="week">${icon('chart', 'sm')} Open Insights</button>`, 'ia-week');
}

/* ---------- Full-screen review ---------- */
function reviewHTML(r) {
  const M = insCompute(r.start, r.end), C = insPrevFor(r), P = C.M, m = INS_META[r.kind], T = M.train, PT = P.train;
  const tips = insTips(r, M, P), wins = insWins(r, M, P), name = S.profile.name ? `, ${esc(S.profile.name)}` : '';
  const by = { week: 'Your week, day by day', month: 'Your month, day by day', quarter: 'Your quarter, week by week', year: 'Your year, month by month' }[r.kind] || '';
  const sec = (inner, cls = '') => `<section class="rv-sec glass ${cls}">${inner}</section>`;
  return `<div class="rv" style="--tc:${m.tc}">
    <div class="rv-top"><div><p class="eyebrow">${m.review}</p><p class="rv-range">${esc(insLabel(r))}</p></div>
      <button class="round-btn glass" data-act="closeSheet" aria-label="Close">${icon('x')}</button></div>
    <p class="rv-hi">Here's how it went${name}.</p>
    ${insHero(r, M, P, true)}
    ${sec(`<h4>At a glance</h4>${insPillars(M)}`)}
    ${by ? sec(`<h4>${by}</h4>${insBars(scoreItems(r, M, P, C.r), { legend: `Tap a bar · dashes = ${m.last}` })}`) : ''}
    ${wins.length ? sec(`<h4>Wins</h4><div class="rv-wins">${wins.map(([ic, c, t]) => `<div style="--c:${c}"><span>${icon(ic, 'sm')}</span><b>${esc(t)}</b></div>`).join('')}</div>`) : ''}
    ${T.sessions || T.days ? sec(`<h4>Training</h4>${insTiles([[`${T.days}/${T.planned || T.days}`, 'training days', null], [fmtN(T.sets), 'sets', insPct(T.sets, PT.sets)], [fmtN(T.mins), 'minutes', insPct(T.mins, PT.mins)]])}${insGroupsHTML(T)}`) : ''}
    ${M.habits.per.length ? sec(`<h4>Habits</h4>${insTiles([[M.habits.rate == null ? '–' : Math.round(M.habits.rate * 100) + '%', 'completed', M.habits.rate != null && P.habits.rate != null ? Math.round((M.habits.rate - P.habits.rate) * 100) : null], [M.habits.perfect, 'perfect days', null]])}${insHabitList(M, 5)}`) : ''}
    ${M.food.days || M.water.days ? sec(`<h4>Nutrition & water</h4>${insNutritionHTML(r, M)}`) : ''}
    ${sec(`<h4>Focus for ${m.next}</h4>${insTipsHTML(tips, 3)}`, 'rv-focus')}
    ${sec(`<h4>Compared with ${m.last}</h4>${insCompare(r, M, P)}`)}
    <div class="rv-end">
      <button class="btn primary wide" data-act="reviewInsights" data-id="${r.id}">${icon('chart', 'sm')} See all insights</button>
      <button class="btn ghost wide mt-s" data-act="closeSheet">Done</button>
      <p class="tiny muted center-t mt-s">Saved in Insights → Past reviews.</p>
    </div>
  </div>`;
}

/* ---------- Stored snapshots (schema v1) ---------- */
const INS_SCHEMA = {
  about: 'Galeo review snapshots. One per finished week, month, quarter and year. Numbers come from the person\'s own logs.',
  score: '0–100. Weighted: training 35, habits 30, nutrition 20, water 15; pillars not tracked (null) are left out.',
  pillars: 'Each 0–100 or null. train = training days / planned days; habits = check-ins / due; food = protein and calories vs targets; water = intake vs target.',
  train: 'days trained, planned days, sessions, mins, sets, reps, secs (holds), kg (sets × reps × kg), prs, skills (skill practice logs), groups (sets per muscle group)',
  habits: 'rate 0–100, due, done, perfect (days with every habit done), per: [id, name, done, due]',
  food: 'days logged; kcal, kcalT (target), p, pT (protein g) are daily averages over logged days; pHit = protein goal days; kcalOk = days within 10% of the calorie target',
  water: 'days counted; avg and target in ml a day; hit = goal days',
  body: 'n weigh-ins, first/last kg, change kg',
  daily: 'scores per day (week, month), per week (quarter) or per month (year); null = nothing logged',
  tips: 'ids of the improvement tips shown',
};
function insSnap(r) {
  const M = insCompute(r.start, r.end), P = insPrevFor(r).M, pc = v => v == null ? null : Math.round(v * 100), T = M.train;
  const old = (S.reviews || {})[r.id] || {};
  return {
    v: 1, id: r.id, kind: r.kind, start: r.start, end: r.end, at: Date.now(), seen: old.seen || 0,
    score: M.score, prevScore: P.score, days: M.days, active: M.active, xp: M.xp,
    pillars: { train: pc(M.pillars.train), habits: pc(M.pillars.habits), food: pc(M.pillars.food), water: pc(M.pillars.water) },
    train: { days: T.days, planned: T.planned, sessions: T.sessions, mins: T.mins, sets: T.sets, reps: T.reps, secs: T.secs, kg: T.kg, prs: T.prs, skills: T.skills, groups: { ...T.groups } },
    habits: { rate: pc(M.habits.rate), due: M.habits.due, done: M.habits.done, perfect: M.habits.perfect, per: M.habits.per.slice(0, 12).map(h => [h.id, h.name, h.done, h.due]) },
    food: { ...M.food }, water: { ...M.water }, body: { n: M.body.n, first: M.body.first, last: M.body.last, change: M.body.change },
    daily: insBuckets(r, M).map(b => b.s), tips: insTips(r, M, P).map(t => t.id),
  };
}

const Insights = {
  /* Reviews whose period just ended (biggest first: year, quarter, month, week). Finished periods rarely change,
     so this is worked out once a day (or when the review settings change), not on every save. */
  ready() {
    const set = revSet(), key = today() + JSON.stringify(set) + S.onboarded + (S.created || '') + S.workouts.length;   // a restored backup changes the count
    if (this._rk !== key) { this._rk = key; this._rv = this._ready(); }
    return this._rv;
  },
  _ready() {
    const out = [], set = revSet(), now = today();
    if (!S.onboarded) return out;
    for (const kind of ['year', 'quarter', 'month', 'week']) {
      if (!set[kind]) continue;
      const cur = insRange(kind), m = INS_META[kind];
      if (daysBetween(cur.start, now) >= m.window) continue;
      const r = insPrev(cur);
      if (r.end < (S.created || r.end)) continue;
      const M = insCompute(r.start, r.end), P = insCompute(insPrev(r).start, insPrev(r).end);
      if (M.active >= m.min) out.push({ r, M, P });
    }
    return out;
  },
  /* On start-up (and back in the foreground): open the newest unseen review once, never over a workout or a sheet */
  maybeShow(delay = 1500) {
    if (!S.onboarded || S.active) return;
    this.archive();   // on every plan, so the reviews are there if the person moves to Pro later
    if (!revSet().auto || !can('analytics')) return;
    const next = this.ready().find(x => !(S.reviews[x.r.id] || {}).seen);
    if (!next) return;
    let tries = 0;
    clearTimeout(this._t);
    const attempt = () => {
      if (S.active || document.hidden || route === 'settings') return;
      if (document.querySelector('.sheet-wrap')) { if (++tries < 40) this._t = setTimeout(attempt, 1500); return; }
      if (!(S.reviews[next.r.id] || {}).seen) this.open(next.r);
    };
    this._t = setTimeout(attempt, delay);
  },
  open(r) {
    if (!requirePlan('analytics')) return;
    const snap = insSnap(r); snap.seen = Date.now();
    S.reviews[r.id] = snap; this.prune(); save();
    const wrap = openSheet(reviewHTML(r), { cls: 'review', tc: INS_META[r.kind].tc, onClose: () => setTimeout(() => render(), 0) });
    SFX.play('levelUp'); haptic([20, 40, 20]);
    const sheet = wrap.querySelector('.sheet'), secs = wrap.querySelectorAll('.rv-sec');
    if (!('IntersectionObserver' in window) || !Gfx.motion()) secs.forEach(s => s.classList.add('in'));
    else {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { root: sheet, threshold: .12 });
      secs.forEach(s => io.observe(s));
    }
    const sc = wrap.querySelector('.ia-score[data-to]'), to = sc ? +sc.dataset.to : 0;
    if (sc && to && Gfx.motion()) {
      const t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0 - 250) / 1100); if (k > 0) sc.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      sc.textContent = '0'; requestAnimationFrame(step);
    }
  },
  /* Keeps a snapshot of every finished period with activity (recent ones are refreshed, older ones stay as saved).
     Runs a few periods at a time so start-up stays smooth. */
  archive() {
    if (this._archiving || !S.onboarded) return;
    const now = today(), todo = [];
    for (const kind of ['week', 'month', 'quarter', 'year']) {
      let r = insPrev(insRange(kind));
      for (let i = 0; i < INS_META[kind].keep; i++, r = insPrev(r)) {
        if (r.end < (S.created || r.end)) break;
        const s = S.reviews[r.id];
        if (s && (s.at > parseDay(addDays(r.end, 8)).getTime() || daysBetween(r.end, now) > 60)) continue;   // settled
        todo.push(r);
      }
    }
    if (!todo.length) return;
    this._archiving = true;
    let changed = false;
    const run = () => {
      const t = performance.now();
      while (todo.length && performance.now() - t < 12) {
        const r = todo.shift(), M = insCompute(r.start, r.end);
        if (M.active) { S.reviews[r.id] = insSnap(r); changed = true; }
      }
      if (todo.length) setTimeout(run, 30);
      else { this._archiving = false; if (changed) { this.prune(); save(); if (route === 'insights' || route === 'today') render(); } }
    };
    setTimeout(run, 400);
  },
  prune() {
    const ids = Object.keys(S.reviews);
    if (ids.length <= 260) return;
    ids.sort((a, b) => (S.reviews[a].end < S.reviews[b].end ? -1 : 1)).slice(0, ids.length - 260).forEach(id => delete S.reviews[id]);
  },
  /* Everything an algorithm or an AI needs, as one JSON file */
  exportJSON() {
    const cur = {};
    for (const kind of ['week', 'month', 'quarter', 'year']) cur[kind] = insSnap(insRange(kind));
    const data = {
      app: 'Galeo', version: VERSION, generated: new Date().toISOString(), schema: INS_SCHEMA,
      profile: { goal: S.goal ? S.goal.title : null, bodyGoal: S.profile.bodyGoal, discipline: S.profile.discipline, trainDays: S.profile.trainDays, experience: S.profile.experience },
      targets: targets(), current: cur,
      reviews: Object.values(S.reviews).sort((a, b) => a.start < b.start ? -1 : 1),
    };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `galeo-insights-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Insights downloaded');
  },
  /* Coach Caleb: "how was my week?" */
  coachReply(kind) {
    let r = insRange(kind);
    if (kind !== 'day' && daysBetween(r.start, today()) < (INS_META[kind].window || 1)) r = insPrev(r);
    const M = insCompute(r.start, r.end), P = insPrevFor(r).M, m = INS_META[r.kind], T = M.train, tips = insTips(r, M, P);
    if (M.score == null) return { text: `Nothing logged ${m.this} yet. Log a workout, a habit or a glass of water and I'll have a review for you.`, chips: ['Today\'s workout', 'My progress'] };
    const d = P.score == null ? null : M.score - P.score;
    const lines = [`**${m.review} · ${insLabel(r)}**`, `• Score ${M.score} · ${insGrade(M.score)}`];
    if (d != null) lines.push(`• ${(d >= 0 ? '+' : '−') + Math.abs(d)} points vs ${m.last}`);
    lines.push(`• Training: ${T.days} of ${T.planned || T.days} planned days · ${T.sets} sets`);
    if (M.habits.rate != null) lines.push(`• Habits: ${Math.round(M.habits.rate * 100)}% done · ${M.habits.perfect} perfect days`);
    lines.push(M.food.days ? `• Nutrition: protein goal on ${M.food.pHit} of ${M.food.days} logged days` : '• Nutrition: not tracked');
    lines.push(M.water.days ? `• Water: average ${fmtL(M.water.avg)} of ${fmtL(M.water.target)}` : '• Water: not tracked');
    if (tips[0]) { const ls = tips[0].lines.filter(l => l && !/:$/.test(l)); lines.push('', `Focus: ${tips[0].title}`, ls[ls.length - 1]); }
    return { text: lines.join('\n'), chips: kind === 'week' ? ['How was my month?', 'My progress'] : ['How was my week?', 'My progress'], action: { act: 'review', id: r.id, label: 'Open the full review' } };
  },
};

/* ---------- Actions ---------- */
const INSIGHTS_ACT = {
  openReview: d => { closeSheet(true); Insights.open(insRangeOf(d.id)); },
  reviewInsights: d => { const r = insRangeOf(d.id); insKind = r.kind; insAt = r.start; insStripDone = false; closeSheet(true); go('insights'); },
  openInsights: d => { insKind = d.k || 'week'; insAt = today(); insStripDone = false; closeSheet(true); go('insights'); },
  insKind: d => { SFX.play('tap'); insKind = d.k; insStripDone = false; if (insAt > today()) insAt = today(); render(); },
  insShift: d => { SFX.play('tap'); const r = insRange(insKind, insAt), n = +d.d > 0 ? insNext(r) : insPrev(r); if (n.start > today()) return; insAt = n.start; render(); },
  insDay: d => { SFX.play('tap'); insAt = d.k; render(); },
  insBar: (d, el) => {
    const chart = el.closest('.ia-chart'); if (!chart) return;
    chart.querySelectorAll('.ia-bar.on').forEach(b => b.classList.remove('on'));
    el.classList.add('on'); haptic(8);
    setText(chart.querySelector('.ia-read'), el.getAttribute('aria-label'));
  },
  reviewAuto: () => { revSet().auto = !revSet().auto; save(); render(); },
  reviewKind: d => { revSet()[d.k] = !revSet()[d.k]; save(); render(); },
  exportInsights: () => Insights.exportJSON(),
};
const INSIGHTS_CHG = {
  reviewDay: el => { revSet().day = +el.value; save(); render(); toast(`Weekly review: ${insDayName(+el.value)}`); },
};
/* Desktop: hovering a bar shows its details too */
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const b = e.target.closest && e.target.closest('.ia-bar');
  if (b) INSIGHTS_ACT.insBar(b.dataset, b);
});

function insSettingsHTML() {
  const s = revSet();
  return `${cardHead('Reviews & insights', '', 'chart')}
    <p class="small muted">Galeo reviews your training, habits, nutrition and water, compares them with the period before and suggests what to do next.</p>
    <div class="form-grid mt">
      <label class="field span2"><span>Weekly review day <em>· the review of the 7 days before appears that day</em></span>
        <select data-change="reviewDay">${[0, 1, 2, 3, 4, 5, 6].map(i => `<option value="${i}" ${s.day === i ? 'selected' : ''}>${esc(insDayName(i))}</option>`).join('')}</select></label>
    </div>
    <div class="nrow mt"><div class="grow"><b class="small">Show reviews when I open the app</b><span class="tiny muted">Full screen, once. After that they stay in Insights.</span></div>
      <button class="switch ${s.auto ? 'on' : ''}" data-act="reviewAuto" role="switch" aria-checked="${s.auto}" aria-label="Show reviews when I open the app"><i></i></button></div>
    <p class="small mt"><b>Reviews to get</b></p>
    <div class="ia-kinds mt-s">${['week', 'month', 'quarter', 'year'].map(k => `<button class="choice glass-btn ${s[k] ? 'on' : ''}" data-act="reviewKind" data-k="${k}">${icon(s[k] ? 'check' : 'plus', 'xs')} ${INS_META[k].review}</button>`).join('')}</div>
    <div class="row gap mt wrap">
      <button class="btn soft" data-act="openInsights" data-k="week">${icon('chart', 'sm')} Open Insights</button>
      <button class="btn soft" data-act="exportInsights">${icon('download', 'sm')} Export for AI (JSON)</button>
    </div>
    <p class="tiny muted mt-s">Every finished week, month, quarter and year is saved with your data (and your backup) as plain numbers, so you can hand the file to an AI or a spreadsheet for deeper analysis.</p>`;
}
