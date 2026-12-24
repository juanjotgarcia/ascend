/* GALEO — advanced habits.
   Three kinds:  check (yes/no) · count (an amount: glasses, pages, minutes…) · quit (break a bad habit).
   Schedules: every day, chosen weekdays, or N times per week. Time of day groups the list.
   Streaks respect schedules; quit habits track clean time live, with milestones, urges and slips.
   An amount answers three questions (v1.46), here with 1 liter of 3:
     habitKept  did I do some of it?      yes → streaks and "N times a week"
     habitDone  did I reach the goal?     no  → "2 of 5 done", the XP and the perfect day
     habitPart  how much of the goal?     33% → every percentage: rings, 30-day, trends, rhythm, Insights, widgets */

const HABIT_KINDS = {
  check: { name: 'Do it', sub: 'Yes / no each day', icon: 'check' },
  count: { name: 'Amount', sub: 'Count glasses, pages, minutes…', icon: 'plus' },
  quit:  { name: 'Break free', sub: 'Stop a bad habit, track clean time', icon: 'ban' },
};
const TODS = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', any: 'Anytime' };
const DOW1 = LANG === 'es' ? ['D', 'L', 'M', 'X', 'J', 'V', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const QUIT_MILESTONES = [1, 3, 7, 14, 30, 60, 90, 180, 365];
const MILESTONE_XP = { 1: 10, 3: 25, 7: 60, 14: 100, 30: 200, 60: 300, 90: 450, 180: 700, 365: 1200 };
const SLIP_TRIGGERS = ['Stress', 'Boredom', 'Tired', 'Alone', 'With others', 'Phone', 'Other'];
const HABIT_ICONS = ['check', 'cross', 'book', 'heart', 'moon', 'sun', 'leaf', 'drop', 'bolt', 'flame', 'star', 'shield', 'timer', 'target', 'mountain', 'train', 'fuel', 'edit', 'phone', 'ban', 'chat', 'trophy'];
/* A habit's color (h.color): '' follows the song, THEME_COLOR stays on the palette while music plays, anything else is its own.
   The swatches are real colors, not theme roles: in a grey palette those were nearly all the same grey. */
const THEME_COLOR = 'var(--theme)';
const HABIT_SWATCHES = { Red: '#ff453a', Coral: '#ff7a59', Orange: '#ff9f0a', Yellow: '#ffd60a', Lime: '#c3e64b', Green: '#30d158', Mint: '#3ee6b0', Teal: '#2cc3c9',
  'Sky blue': '#64d2ff', Blue: '#0a84ff', Indigo: '#7d7aff', Purple: '#bf5af2', Pink: '#ff6ad5', Rose: '#ff8fab', Sand: '#d2a679', Silver: '#d1d1d6' };
const HABIT_TEMPLATES = [
  { name: 'Read the Bible', type: 'count', target: 10, unit: 'min', step: 5, icon: 'book', cat: 'faith', tod: 'morning' },
  { name: 'Pray', type: 'check', icon: 'cross', cat: 'faith', tod: 'morning' },
  { name: 'Drink water', type: 'count', target: 3, unit: 'liters', step: 0.5, icon: 'drop', cat: 'fuel', tod: 'any' },
  { name: 'Push-ups through the day', type: 'count', target: 100, unit: 'reps', step: 10, icon: 'bolt', cat: 'body', tod: 'any' },
  { name: 'Walk', type: 'count', target: 8000, unit: 'steps', step: 1000, icon: 'mountain', cat: 'body', tod: 'any' },
  { name: 'Read a book', type: 'count', target: 20, unit: 'pages', step: 5, icon: 'book', cat: 'mind', tod: 'evening' },
  { name: 'Cold shower', type: 'check', icon: 'drop', cat: 'body', tod: 'morning' },
  { name: 'Journal', type: 'check', icon: 'edit', cat: 'mind', tod: 'evening' },
  { name: 'In bed by 10:30 pm', type: 'check', icon: 'moon', cat: 'body', tod: 'evening' },
  { name: 'No social media before noon', type: 'quit', icon: 'phone', cat: 'mind' },
  { name: 'No sugar & sweets', type: 'quit', icon: 'ban', cat: 'fuel' },
  { name: 'No soda', type: 'quit', icon: 'ban', cat: 'fuel' },
  { name: 'Quit smoking / vaping', type: 'quit', icon: 'flame', cat: 'body' },
  { name: 'Purity (no pornography)', type: 'quit', icon: 'shield', cat: 'faith' },
  { name: 'No phone in bed', type: 'quit', icon: 'moon', cat: 'mind' },
];

let habitDay = today(), habitTod = 'all', habitMonth = today().slice(0, 7), habitDraft = null;

/* ---------- Model ---------- */
function normHabit(h) {
  if (!h.type) h.type = h.auto === 'protein' ? 'count' : 'check';
  if (!h.sched) h.sched = { kind: 'daily', days: [0, 1, 2, 3, 4, 5, 6], times: 3 };
  if (!h.tod) h.tod = ({ pray: 'morning', word: 'morning', sleep: 'morning', stretch: 'evening', grateful: 'evening' })[h.id] || 'any';
  if (!h.cat) h.cat = 'body';
  if (h.color && !/^(#[\da-f]{6}|var\(--[\w-]+\))$/i.test(h.color)) h.color = '';   // it goes into a style, and a backup file can hold anything
  if (!h.created) h.created = (typeof S !== 'undefined' && S && S.created) || today();
  if (h.type === 'count' && !h.auto) { h.target = h.target || 1; h.unit = h.unit || 'times'; h.step = h.step || 1; }
  if (h.type === 'quit') { h.quitStart = h.quitStart || Date.now(); h.slips = h.slips || []; h.urges = h.urges || {}; }
  return h;
}
const habitColor = h => h.color || 'var(--accent)';   // the accent is the palette's, or the song's while one plays
/* The old protein habit filled in by itself from Fuel, which left the app in v1.46: it steps aside (nothing is deleted) */
const habitAway = h => h.auto === 'protein';
/* One order everywhere (v1.47): Today, the Habits tab and the widgets all read this list, and it is the order of S.habits, so
   it is saved, synced and backed up like the rest. Until the person arranges it, the workout goes first. */
const orderMine = () => S.settings.habitOrder === true;
const activeHabits = () => { const l = S.habits.filter(h => !h.archived && !habitAway(h)); return orderMine() ? l : l.sort((a, b) => (b.auto === 'train') - (a.auto === 'train')); };
/* ids: the active habits in their new order. Archived ones keep their place in between */
function setHabitOrder(ids) {
  const at = new Map(ids.map((id, i) => [id, i])), moved = S.habits.filter(h => at.has(h.id)).sort((a, b) => at.get(a.id) - at.get(b.id));
  let n = 0;
  S.habits = S.habits.map(h => at.has(h.id) ? moved[n++] : h);
  S.settings.habitOrder = true;
}
/* How many more habits fit in the plan. Everything that adds a habit or brings one back asks here: New habit, saving
   the editor, Restore and Faith mode. Someone who has more from a plan that ended keeps using them all, and can add
   again once they are under the limit. */
const habitRoom = () => can('habits') ? Infinity : Math.max(0, FREE_HABITS - activeHabits().length);
const habitFits = () => habitRoom() > 0 || requirePlan('habits');
const fmtV = v => (Math.round(v * 10) / 10).toLocaleString('en-US');
const dayOf = t => dayKey(new Date(t));

function isDue(h, k = today()) {
  if (h.archived) return false;
  if (h.type === 'quit') return k >= dayOf(h.quitStart);
  if (k < (h.created || '0')) return false;
  return h.sched.kind === 'days' ? h.sched.days.includes(parseDay(k).getDay()) : true;
}
function habitTarget(h) {
  if (h.type === 'count') return h.target || 1;
  return 1;
}
function habitValue(h, k = today()) {
  if (h.auto === 'train') return workoutsOn(k).length > 0 || S.skillLog.some(l => l.date === k) ? 1 : 0;
  if (h.type === 'quit') return quitCleanOn(h, k) ? 1 : 0;
  if (h.type === 'count') return (S.habitVals[k] || {})[h.id] || 0;
  return (S.habitLog[k] || []).includes(h.id) ? 1 : 0;
}
const habitDone = (h, k = today()) => habitValue(h, k) >= habitTarget(h);   // the whole goal
const habitKept = (h, k = today()) => habitValue(h, k) > 0;                 // something of it: 1 liter of 3 still counts as showing up
const habitPart = (h, k = today()) => clamp(habitValue(h, k) / habitTarget(h));   // how much of the goal, 0–1: 1 liter of 3 = 0.33. Above the goal is still 1
const goalPct = p => p >= 1 ? 100 : p > 0 ? clamp(Math.round(p * 100), 1, 99) : 0;   // 0–1 → a whole %. 100 only when it's really all of it
/* The part of the goals reached between two days, 0–1. rows = goalRows(from, to). Every habit weighs its days, and one of
   "3 times a week" weighs 3 days in 7. Today isn't over, so it counts only if it lifts the result (or if it's all there is). */
function goalShare(rows) {
  const upTo = now => {
    let got = 0, of = 0;
    for (const r of rows) {
      const days = now ? r.days : r.days.filter(k => k !== today()), n = days.length; if (!n) continue;
      const weekly = r.h.sched.kind === 'weekly', w = weekly ? Math.max(1, n * r.h.sched.times / 7) : n;
      got += w * sum(days.map(k => weekly ? weekPart(r, weekKey(k), now) : habitPart(r.h, k))) / n; of += w;
    }
    return of ? got / of : 0;
  };
  return Math.round(Math.max(upTo(false), upTo(true)) * 1e9) / 1e9;   // without the crumbs of decimal math: 0.9999999999999999 is 1
}
/* One week of "3 times a week": the average of its 3 best days, so many half days never add up to a whole goal. A shorter
   piece of a week asks for fewer days. A period of a week or more looks at whole weeks, also the ones its edges cut. */
function weekPart({ h, from, to, days }, wk, now) {
  const p = [], whole = daysBetween(from, to) >= 6, last = now ? today() : addDays(today(), -1);
  for (let i = 0; i < 7; i++) { const k = addDays(wk, i); if (k <= last && (whole ? isDue(h, k) : days.includes(k))) p.push(habitPart(h, k)); }
  const m = Math.max(1, Math.round(h.sched.times * p.length / 7));
  return sum(p.sort((a, b) => b - a).slice(0, m)) / m;
}
/* One row per habit (or only one of them) with the days it was due: { h, from, to, days } */
function goalRows(from, to, only) {
  const R = new Map();
  for (let k = from; k <= to && k <= today(); k = addDays(k, 1)) for (const h of only ? (isDue(only, k) ? [only] : []) : buildDue(k)) {
    if (!R.has(h.id)) R.set(h.id, { h, from, to, days: [] });
    R.get(h.id).days.push(k);
  }
  return [...R.values()];
}
const quitRunStart = h => Math.max(h.quitStart, ...h.slips.map(s => s.t));
function quitCleanOn(h, k) { return k >= dayOf(h.quitStart) && !h.slips.some(s => dayOf(s.t) === k); }
function weekCount(h, wk) {
  let n = 0;
  for (let i = 0; i < 7; i++) { const k = addDays(wk, i); if (k <= today() && k >= (h.created || '0') && habitKept(h, k)) n++; }
  return n;
}

/* ---------- Streaks & stats ---------- */
function habitStreak(h) {
  if (h.type === 'quit') return Math.floor((Date.now() - quitRunStart(h)) / 86400000);
  if (h.sched.kind === 'weekly') {
    let wk = weekKey(), n = 0;
    if (weekCount(h, wk) < h.sched.times) wk = addDays(wk, -7);
    while (n < 520 && wk >= weekKey(h.created) && weekCount(h, wk) >= h.sched.times) { n++; wk = addDays(wk, -7); }
    return n;
  }
  let k = today(), n = 0, g = 0;
  if (isDue(h, k) && !habitKept(h, k)) k = addDays(k, -1);
  while (g++ < 3700 && k >= h.created) { if (isDue(h, k)) { if (!habitKept(h, k)) break; n++; } k = addDays(k, -1); }
  return n;
}
const streakUnit = h => h.sched.kind === 'weekly' && h.type !== 'quit' ? 'week' : 'day';
function habitStats(h) {
  const t = today(), k7 = addDays(t, -6);
  if (h.type === 'quit') {
    const pts = [h.quitStart, ...h.slips.map(s => s.t).sort((a, b) => a - b), Date.now()];
    let best = 0; for (let i = 1; i < pts.length; i++) best = Math.max(best, pts[i] - pts[i - 1]);
    let clean = 0, k = dayOf(h.quitStart), g = 0;
    while (k <= t && g++ < 3700) { if (quitCleanOn(h, k)) clean++; k = addDays(k, 1); }
    return { current: habitStreak(h), best: Math.floor(best / 86400000), total: clean, slips: h.slips.length, urges: Object.values(h.urges).reduce((a, b) => a + b, 0) };
  }
  let k = h.created < t ? h.created : t, run = 0, best = 0, total = 0, full = 0, sum = 0, sum7 = 0, g = 0;
  while (k <= t && g++ < 3700) {
    if (isDue(h, k)) {
      const d = habitKept(h, k);
      if (habitDone(h, k)) full++;
      if (d) { run++; total++; best = Math.max(best, run); } else if (k !== t) run = 0;
    }
    if (h.type === 'count') { const v = habitValue(h, k); sum += v; if (k >= k7) sum7 += v; }
    k = addDays(k, 1);
  }
  if (h.sched.kind === 'weekly') {   // its streak counts weeks, so the best one too
    run = best = 0;
    for (let wk = weekKey(h.created < t ? h.created : t); wk <= t; wk = addDays(wk, 7)) { if (weekCount(h, wk) >= h.sched.times) best = Math.max(best, ++run); else run = 0; }
  }
  return { current: habitStreak(h), best: Math.max(best, habitStreak(h)), total, full, sum, avg7: sum7 / 7 };
}
function habitsDue(k = today()) { return activeHabits().filter(h => isDue(h, k)); }
function buildDue(k = today()) { return habitsDue(k).filter(h => h.type !== 'quit'); }
function habitsDoneCount(k = today()) { return habitsDue(k).filter(h => habitDone(h, k)).length; }
function dayCompletion(k) { const d = buildDue(k); return d.length ? d.filter(h => habitDone(h, k)).length / d.length : 0; }
function dayShare(k) { const d = buildDue(k); return d.length ? sum(d.map(h => habitPart(h, k))) / d.length : 0; }   // the same day in parts of a goal: 1 liter of 3 adds 0.33
function activeDay(k) { return workoutsOn(k).length > 0 || buildDue(k).some(h => habitKept(h, k)); }
function streak() {
  let k = today(), n = 0;
  if (!activeDay(k)) k = addDays(k, -1);
  while (activeDay(k) && n < 3650) { n++; k = addDays(k, -1); }
  return n;
}
function perfectStreak() {
  let k = today(), n = 0;
  if (dayCompletion(k) < 1) k = addDays(k, -1);
  while (n < 3650 && buildDue(k).length && dayCompletion(k) >= 1) { n++; k = addDays(k, -1); }
  return n;
}
function consistency30() { const a = addDays(today(), -29); return goalShare(goalRows(S.created > a ? S.created : a, today())); }

/* XP for amounts, perfect days and clean-time milestones (idempotent: keys are unique) */
function syncDailyXP(k = today()) {
  for (const h of activeHabits()) {
    if (h.type === 'count' && !h.auto) { if (isDue(h, k) && habitDone(h, k)) habitXP(k, h); else removeXP(`habit:${k}:${h.id}`); }
    if (h.type === 'quit' && k === today()) {
      const days = habitStreak(h), run = quitRunStart(h);
      for (const m of QUIT_MILESTONES) if (days >= m && seenSince(run) >= Math.ceil(m / 4)) addXP(`quit:${h.id}:${run}:${m}`, MILESTONE_XP[m], `${m} day${m > 1 ? 's' : ''} free · ${h.name}`);
    }
  }
  const due = buildDue(k);
  if (due.length && due.every(h => habitDone(h, k))) addXP(`allhabits:${k}`, 30, 'Perfect day — all habits done'); else removeXP(`allhabits:${k}`);
}

/* XP for a habit done on day k: 10, for at most HABIT_XP_DAY habits a day. Without the cap, fifty tiny habits ticked
   every day were 500 XP. The tick, the streak and the history always count; only the XP stops. Undoing one frees a place. */
const HABIT_XP_DAY = 10;
function habitXP(k, h) {
  const key = `habit:${k}:${h.id}`, pre = `habit:${k}:`;
  if (S.xpLog[key]) return 0;
  let n = 0; for (const x in S.xpLog) if (x.startsWith(pre) && ++n >= HABIT_XP_DAY) return 0;
  return addXP(key, 10, h.name);
}

/* ---------- Actions on data ---------- */
function toggleHabit(id, forceOn, k = today()) {
  const h = S.habits.find(x => x.id === id); if (!h || h.type !== 'check' || h.auto) return;
  const list = S.habitLog[k] = S.habitLog[k] || [], on = list.includes(id);
  if (on && !forceOn) { list.splice(list.indexOf(id), 1); removeXP(`habit:${k}:${id}`); }
  else if (!on) { list.push(id); habitXP(k, h); }
}
function setHabitValue(h, v, k = habitDay) {
  const day = S.habitVals[k] = S.habitVals[k] || {};
  day[h.id] = Math.max(0, Math.round(v * 100) / 100);
}
function clockText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
  return d ? `${d}d ${pad(hh)}h ${pad(mm)}m` : `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
}
function nextMilestone(days) { return QUIT_MILESTONES.find(m => m > days) || null; }
function quitTick() {
  document.querySelectorAll('[data-quit-clock]').forEach(el => {
    const h = S.habits.find(x => x.id === el.dataset.quitClock); if (h) setText(el, clockText(Date.now() - quitRunStart(h)));
  });
}
function schedLabel(h) {
  if (h.type === 'quit') return 'Every day';
  if (h.sched.kind === 'days') return h.sched.days.length === 7 ? 'Every day' : [1, 2, 3, 4, 5, 6, 0].filter(d => h.sched.days.includes(d)).map(d => DOW3[d]).join(' · ');
  if (h.sched.kind === 'weekly') return `${h.sched.times}× per week`;
  return 'Every day';
}

/* =====================================================================
   VIEWS
   ===================================================================== */
function habitSub(h, k) {
  if (!isDue(h, k)) return `Rest · ${schedLabel(h)}`;
  if (h.type === 'count') return `<b>${fmtV(habitValue(h, k))}</b> / ${fmtV(habitTarget(h))} ${esc(h.unit)}${habitKept(h, k) && !habitDone(h, k) ? `<span> · ${goalPct(habitPart(h, k))}%</span>` : ''}`;
  if (h.auto === 'train') { const n = workoutsOn(k).length; return n ? `${n} workout${n > 1 ? 's' : ''} logged` : 'Log a workout or skill practice'; }
  if (h.sched.kind === 'weekly') return `<b>${weekCount(h, weekKey(k))}</b> / ${h.sched.times} this week`;
  return TODS[h.tod] === 'Anytime' ? schedLabel(h) : `${TODS[h.tod]} · ${schedLabel(h)}`;
}
function habitRing(h, k) {
  const done = habitDone(h, k), c = habitColor(h);
  if (!isDue(h, k)) return `<span class="hring off">${icon('moon', 'sm')}</span>`;
  if (done && h.type === 'check') return `<button class="hring done" data-act="${h.auto ? 'openHabit' : 'toggleHabit'}" data-id="${h.id}" aria-label="Done — tap to undo">${icon('check')}</button>`;
  const r = 20, circ = 2 * Math.PI * r, pct = habitPart(h, k);
  const dashed = pct === 0 && h.type === 'check';
  let act = 'toggleHabit', glyph = 'check', go = '';
  if (h.auto === 'train') { act = ''; go = 'train'; glyph = 'play'; }
  else if (h.type === 'count') { act = 'habitInc'; glyph = done ? 'check' : 'plus'; }
  return `<button class="hring ${done ? 'full' : ''}" ${act ? `data-act="${act}"` : `data-go="${go}"`} data-id="${h.id}" aria-label="${h.type === 'count' ? `Add ${h.step || 1}` : 'Complete'}">
    <svg class="r" viewBox="0 0 46 46"><circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="2.4" ${dashed ? 'stroke-dasharray="5 4.2"' : ''}/>
    ${pct > 0 ? `<circle cx="23" cy="23" r="${r}" fill="none" stroke="${done ? 'var(--success)' : c}" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - pct)}" transform="rotate(-90 23 23)"/>` : ''}</svg>
    ${icon(glyph)}</button>`;
}
function habitRow(h, k, i = 0) {
  if (h.type === 'quit') return quitCard(h, i);
  const done = habitDone(h, k), st = habitStreak(h);
  return `<div class="hrow glass tint ${done ? 'done' : ''} ${isDue(h, k) ? '' : 'rest'}" data-hid="${h.id}" style="--tc:${habitColor(h)};animation-delay:${i * 0.03}s">
    <button class="h-main" data-act="openHabit" data-id="${h.id}">
      <span class="h-icon">${icon(h.icon || 'check')}</span>
      <span class="grow"><span class="h-name"><span class="t">${esc(h.name)}</span>${st ? `<span class="str">${flame()}${st}${streakUnit(h) === 'week' ? 'w' : ''}</span>` : ''}</span>
      <span class="h-sub">${habitSub(h, k)}</span></span>
    </button>
    ${habitRing(h, k)}
  </div>`;
}
function quitCard(h, i = 0) {
  const days = habitStreak(h), next = nextMilestone(days), prev = [...QUIT_MILESTONES].reverse().find(m => m <= days) || 0;
  const pct = next ? (days - prev) / (next - prev) : 1, urgesToday = h.urges[today()] || 0;
  return `<div class="qcard glass tint" data-hid="${h.id}" style="--tc:${habitColor(h)};animation-delay:${i * 0.03}s">
    <button class="q-top" data-act="openHabit" data-id="${h.id}">
      <span class="h-icon">${icon(h.icon || 'ban')}</span>
      <span class="grow"><span class="h-name">${esc(h.name)}</span><span class="h-sub">Free since ${fmtDate(dayOf(quitRunStart(h)), { month: 'short', day: 'numeric' })}</span></span>
      ${icon('right', 'sm muted')}
    </button>
    <div class="q-clock"><b>${days}</b><span>day${days === 1 ? '' : 's'} free</span><em data-quit-clock="${h.id}">${clockText(Date.now() - quitRunStart(h))}</em></div>
    <div class="q-next">${bar(pct, 'var(--tc)', 'thin')}<span class="tiny muted nowrap">${next ? `${next - days} day${next - days === 1 ? '' : 's'} to ${next}-day badge` : 'Every milestone earned 🏆'}</span></div>
    <div class="row gap-s mt-s"><button class="chip-btn" data-act="urge" data-id="${h.id}">${icon('shield', 'xs')} Resisted an urge${urgesToday ? ` <span class="n">${urgesToday}</span>` : ''}</button></div>
  </div>`;
}
function weekStrip() {
  let out = '';
  for (let i = 6; i >= 0; i--) {
    const k = addDays(today(), -i), pct = dayShare(k), d = parseDay(k);
    out += `<button class="wday ${k === habitDay ? 'on' : ''} ${pct >= 1 ? 'full' : ''}" data-act="habitDayPick" data-k="${k}" aria-label="${fmtDate(k)}">
      <span>${DOW1[d.getDay()]}</span>${ring({ pct, size: 34, sw: 3.4, color: pct >= 1 ? 'var(--success)' : 'var(--accent)', glow: pct >= 1, inner: `<b>${d.getDate()}</b>` })}</button>`;
  }
  return `<div class="wstrip">${out}</div>`;
}

function viewHabits() {
  const k = habitDay, isToday = k === today();
  const due = buildDue(k), done = due.filter(h => habitDone(h, k)).length;
  const quits = activeHabits().filter(h => h.type === 'quit');
  const rest = activeHabits().filter(h => h.type !== 'quit' && !isDue(h, k));
  const list = due.filter(h => habitTod === 'all' || h.tod === habitTod);
  const mine = orderMine() && habitTod === 'all';   // their own order is one list; the time of day is still a filter
  const groups = mine ? [['', list]].filter(([, l]) => l.length) : habitTod === 'all' ? Object.keys(TODS).map(t => [t, list.filter(h => h.tod === t)]).filter(([, l]) => l.length) : [[habitTod, list]];
  const ps = perfectStreak();
  let i = 0;
  return `
  <section class="hero habits-hero glass">
    <p class="eyebrow">${isToday ? 'Today' : relDay(k)} · Habits</p>
    <div class="row center gap">
      ${ring({ pct: dayShare(k), size: 112, sw: 10, color: done === due.length && due.length ? 'var(--success)' : 'var(--accent)', inner: `<b class="big">${done}<small>/${due.length}</small></b><span class="tiny muted">done</span>` })}
      <div class="grow">
        <h1 class="hero-title">${done === due.length && due.length ? 'Perfect day' : due.length - done === 1 ? 'One to go' : `${due.length - done} to go`}</h1>
        <div class="hero-stats">
          <div><b>${ps ? flame() : ''}${ps}</b><span>perfect days</span></div>
          ${can('habitStats') ? `<div><b>${goalPct(consistency30())}%</b><span>30-day</span></div>` : ''}
          ${quits.length ? `<div><b>${Math.max(...quits.map(habitStreak))}</b><span>days free</span></div>` : ''}
        </div>
      </div>
    </div>
    ${weekStrip()}
  </section>
  ${verseCard()}

  <div class="hcats">
    ${[['all', 'All'], ...Object.entries(TODS)].map(([v, l]) => `<button class="chip-btn ${habitTod === v ? 'on' : ''}" data-act="habitTod" data-v="${v}">${l}</button>`).join('')}
  </div>
  ${groups.map(([t, l], g) => `${t ? `<h4 class="sec-h">${g ? '' : orderBtn()}${icon(t === 'morning' ? 'sun' : t === 'evening' ? 'moon' : t === 'afternoon' ? 'leaf' : 'timer', 'sm')} ${TODS[t]}</h4>` : `<h4 class="sec-h">${orderBtn()}${icon('habits', 'sm')} Your order</h4>`}<div class="hlist">${l.map(h => habitRow(h, k, i++)).join('')}</div>`).join('') || '<p class="muted small mt">Nothing scheduled here.</p>'}
  ${quits.length ? `<h4 class="sec-h">${icon('shield', 'sm')} Breaking free</h4><div class="hlist">${quits.map(h => quitCard(h, i++)).join('')}</div>` : ''}
  ${rest.length ? `<details class="rest-list"><summary class="sec-h">${icon('moon', 'sm')} Not scheduled ${isToday ? 'today' : 'this day'} · ${rest.length}</summary><div class="hlist">${rest.map(h => habitRow(h, k, i++)).join('')}</div></details>` : ''}
  <button class="btn primary wide mt" data-act="newHabit">${icon(habitRoom() ? 'plus' : 'lock', 'sm')} New habit</button>
  ${can('habits') ? '' : `<p class="tiny muted center-t mt-s">${habitRoom() ? `${activeHabits().length} of ${FREE_HABITS} habits on the Free plan` : `You're using your ${FREE_HABITS} Free habits. ${PLAN_NAMES[FEATURES.habits.need]} has no limit; archiving one also makes room.`}</p>`}
  <div class="grid mt">
    ${hzAllMap()}
    ${hzHabitsCards()}
    ${lockedRows('habitStats')}
  </div>`;
}
/* The training row on Today while it is open: which workout, how it starts and the one white button of the screen.
   On a rest day it says what comes next, without pushing. Once you train it is a normal habit row again. */
const firstUp = memoState(() => {   // read only: building the workout on every render would be wasteful
  const e = buildWorkout(nextTemplate()).entries[0];
  return e && e.sets.length ? `Starts with ${entryName(e)}, ${setsTxt(e.sets.map(s => s.t)).replace(/ /g, '\u00a0')}${unitOf(getEx(e.ex))}` : 'You choose the exercises';
});
function trainRow(h, k, i) {
  const st = habitStreak(h), on = !!S.active, train = isTrainingDay(k), tpl = nextTemplate();
  const name = on ? S.active.name : train ? tplInfo(tpl).name : 'Rest day', sub = on ? 'In progress' : train ? firstUp(k) : nextSession();
  return `<div class="hrow now glass tint" data-hid="${h.id}" style="--tc:${habitColor(h)};animation-delay:${i * 0.03}s">
    <button class="h-main" data-go="train">
      <span class="h-icon">${icon(h.icon || 'bolt')}</span>
      <span class="grow"><span class="h-name"><span>${esc(name)}</span>${st ? `<span class="str">${flame()}${st}${streakUnit(h) === 'week' ? 'w' : ''}</span>` : ''}</span>
      <span class="h-sub">${esc(sub)}</span></span>
    </button>
    ${on ? '<button class="btn primary" data-go="train">Continue</button>' : train ? `<button class="btn primary" data-act="start" data-tpl="${esc(tpl)}">Start</button>` : habitRing(h, k)}
  </div>`;
}
/* Compact list for the Today screen, in the same order as the widget and with the same rule (page() in Widgets.java): a checked
   habit stays in its place, and if they don't all fit, the next ones come when everything on this page is done */
const TODAY_FIT = 6;
function habitPage(due, k = today()) {
  if (due.length <= TODAY_FIT) return due;
  for (let i = 0; i < due.length; i += TODAY_FIT) {
    const from = Math.min(i, due.length - TODAY_FIT), page = due.slice(from, from + TODAY_FIT);
    if (page.some(h => !habitDone(h, k))) return page;
  }
  return due.slice(0, TODAY_FIT);
}
function todayHabits() {
  const k = today(), due = buildDue(k), open = due.filter(h => !habitDone(h, k));
  const show = habitPage(due, k), quits = activeHabits().filter(h => h.type === 'quit');
  return `<section class="habits-sec">
    <div class="card-head" style="margin:0 2px 8px"><h3 class="grow">Today's update</h3>${due.length > 1 ? orderBtn() : ''}<button class="chip ${open.length ? '' : 'green'}" data-go="habits">${due.length - open.length}/${due.length} done ${icon('right', 'xs')}</button></div>
    ${due.length ? `<div class="hlist">${show.map((h, i) => (h.auto === 'train' && !habitDone(h, k) ? trainRow : habitRow)(h, k, i)).join('')}</div>` : `<p class="muted small">Nothing scheduled here.</p><button class="btn soft wide mt" data-act="newHabit">${icon(habitRoom() ? 'plus' : 'lock', 'sm')} New habit</button>`}
    ${quits.length ? `<div class="qpills">${quits.map(h => `<button class="qpill glass" data-act="openHabit" data-id="${h.id}" style="--tc:${habitColor(h)}">${icon(h.icon || 'ban', 'xs')}<b>${habitStreak(h)}d</b> ${esc(h.name)}</button>`).join('')}</div>` : ''}
    ${due.length > show.length ? `<button class="btn ghost wide mt-s" data-go="habits">See all ${due.length} habits</button>` : ''}
  </section>`;
}

/* ---------- Your order ----------
   Drag a row by its handle, or tap a row for the two arrows (also for a keyboard or a screen reader). A long press on a
   habit opens it too. All rows have the same height, so where the finger is says which place it is. */
const orderBtn = () => `<button class="icon-btn ord-btn" data-act="habitOrder" aria-label="Change the order">${icon('order', 'sm')}</button>`;
function orderSheet() {
  const all = activeHabits(), row = h => `<li class="ord" data-oid="${esc(h.id)}" style="--tc:${habitColor(h)}">
      <button class="ord-main" data-act="ordPick"><span class="h-icon">${icon(h.icon || 'check')}</span><span class="grow">${esc(h.name)}</span></button>
      <span class="ord-arrows"><button class="icon-btn" data-act="ordMove" data-d="-1" aria-label="Move up">${icon('up', 'sm')}</button><button class="icon-btn" data-act="ordMove" data-d="1" aria-label="Move down">${icon('down', 'sm')}</button></span>
      <span class="ord-grip" aria-hidden="true"><i></i><i></i><i></i></span></li>`;
  const list = l => `<ul class="ord-list">${l.map(row).join('')}</ul>`, quits = all.filter(h => h.type === 'quit');
  return `<h3 class="sheet-title">Your order</h3><p class="small muted">Drag them into place. Today, Habits and your widgets follow the same order.</p>
    ${list(all.filter(h => h.type !== 'quit'))}
    ${quits.length ? `<h4 class="sec-h">${icon('shield', 'sm')} Breaking free</h4>${list(quits)}` : ''}
    <button class="btn primary wide mt" data-act="closeSheet">Done</button>
    ${orderMine() ? '<button class="btn ghost wide mt-s" data-act="ordReset">Group by time of day again</button>' : ''}`;
}
function saveOrder() {
  const ids = [...document.querySelectorAll('.ord[data-oid]')].map(li => li.dataset.oid);
  if (ids.length) { setHabitOrder(ids); save(); render(); }
}
function orderGrab(e) {
  const grip = e.target.closest && e.target.closest('.ord-grip'); if (!grip || e.button) return;
  e.preventDefault();
  const li = grip.closest('.ord'), ul = li.parentNode, sheet = li.closest('.sheet'), rows = [...ul.children], from = rows.indexOf(li);
  const step = rows.length > 1 ? rows[1].offsetTop - rows[0].offsetTop : li.offsetHeight, y0 = e.clientY + sheet.scrollTop;
  let to = from, y = e.clientY, raf = 0;
  const place = () => {
    const dy = Math.max(-from * step, Math.min((rows.length - 1 - from) * step, y + sheet.scrollTop - y0)), at = Math.round(from + dy / step);
    li.style.transform = `translate3d(0,${dy.toFixed(1)}px,0) scale(1.02)`;
    if (at === to) return;
    to = at; haptic(6); SFX.play('tap');
    rows.forEach((r, i) => { if (r !== li) r.style.transform = i > from && i <= to ? `translate3d(0,${-step}px,0)` : i < from && i >= to ? `translate3d(0,${step}px,0)` : ''; });
  };
  const box = sheet.getBoundingClientRect();   // a long list scrolls while the finger waits at its edge
  const edge = () => { const v = y < box.top + 70 ? -7 : y > box.bottom - 70 ? 7 : 0; if (v) { sheet.scrollTop += v; place(); } raf = requestAnimationFrame(edge); };
  const move = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } };
  const end = ev => {
    if (ev.pointerId !== e.pointerId) return;
    cancelAnimationFrame(raf); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
    const keep = ev.type === 'pointerup' && to !== from;
    li.style.transform = keep ? `translate3d(0,${(to - from) * step}px,0)` : '';   // settle, then make it real
    li.classList.remove('drag');
    setTimeout(() => {
      ul.classList.remove('live'); rows.forEach(r => { r.style.transform = ''; });
      if (!keep || !li.isConnected) return;
      ul.insertBefore(li, to > from ? rows[to].nextSibling : rows[to]);
      SFX.play('nav'); haptic(12); saveOrder();
    }, 200);
  };
  ul.classList.add('live'); li.classList.add('drag'); haptic(10);
  try { grip.setPointerCapture(e.pointerId); } catch (err) { }
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  raf = requestAnimationFrame(edge);
}
document.addEventListener('pointerdown', orderGrab);
document.addEventListener('contextmenu', e => {   // a long press on a habit
  if (e.pointerType !== 'touch' || !e.target.closest('#view .hrow .h-main, #view .q-top') || activeHabits().length < 2) return;
  e.preventDefault(); haptic(14); openSheet(orderSheet());
});

/* ---------- Detail sheet ---------- */
function habitSheet(id) {
  const h = S.habits.find(x => x.id === id); if (!h) return '';
  return h.type === 'quit' ? quitSheet(h) : buildSheet(h);
}
const habitHead = (h, meta) => `<div class="hz-head"><span class="hz-ic">${icon(h.icon || 'check')}</span><div class="grow"><h2>${esc(h.name)}</h2><p class="small muted">${meta}</p></div>
    <button class="icon-btn" data-act="editHabit" data-id="${h.id}" aria-label="Edit habit">${icon('edit', 'sm')}</button></div>${h.why ? `<p class="hz-why">“${esc(h.why)}”</p>` : ''}`;
function buildSheet(h) {
  const k = habitDay, st = habitStats(h), done = habitDone(h, k), u = streakUnit(h);
  const v = habitValue(h, k), t = habitTarget(h), kept = h.type === 'count' && v > 0 && !done;
  const control = !isDue(h, k) ? `<p class="small muted mt center-t">Not scheduled ${k === today() ? 'today' : 'this day'} (${schedLabel(h)}).</p>`
    : h.auto === 'train' ? `<button class="btn primary wide mt" data-go="train">${icon('play', 'sm')} Go train</button>`
    : h.type === 'count' ? `<div class="amount mt"><button class="round-btn glass" data-act="habitInc" data-id="${h.id}" data-d="-1" data-sheet="1" aria-label="Less">${icon('minus')}</button>
        <div class="grow center-t"><b>${fmtV(v)}<small> / ${fmtV(t)} ${esc(h.unit)}</small></b>${bar(v / t, done ? 'var(--success)' : habitColor(h))}</div>
        <button class="round-btn glass" data-act="habitInc" data-id="${h.id}" data-d="1" data-sheet="1" aria-label="More">${icon('plus')}</button></div>
        <p class="small muted center-t mt-s">${done ? 'Goal reached.' : kept ? `<b>${goalPct(habitPart(h, k))}% of the goal.</b> <span>This day already counts for your streak.</span>` : 'Any amount keeps your streak.'}</p>
        <div class="row gap-s mt-s wrap center-j">${[h.step * 2, h.step * 5].filter((x, i, a) => a.indexOf(x) === i).map(n => `<button class="chip-btn" data-act="habitInc" data-id="${h.id}" data-n="${n}" data-sheet="1">+${fmtV(n)}</button>`).join('')}
        <input class="inp sm" type="number" inputmode="decimal" id="habitAmt" placeholder="Amount" data-enter="habitAdd" data-id="${h.id}" data-noautofocus><button class="chip-btn" data-act="habitAdd" data-id="${h.id}">Add</button></div>`
    : `<div class="hd-actions">
        <div class="side">${flame()}<span>${st.current} ${u}${st.current === 1 ? '' : 's'}</span></div>
        <button class="hd-check ${done ? '' : 'off'}" data-act="habitCheck" data-id="${h.id}" aria-label="${done ? 'Completed' : 'Complete'}">${icon('check')}</button>
        <button class="side" data-act="habitCheck" data-id="${h.id}" data-undo="1" ${done ? '' : 'disabled'}>${icon('undo')}<span>Undo</span></button></div>`;
  return `<div class="hd" data-hab="${h.id}" style="${hzStyle(h)}">
    ${hzRail(h)}
    ${habitHead(h, `${schedLabel(h)} · ${TODS[h.tod]}${h.auto ? ' · <span class="chip blue">Automatic</span>' : ''}${k !== today() ? ` · <span class="chip gold">${relDay(k)}</span>` : ''}`)}
    ${control}
    ${can('habitStats') ? hzHabitStats(h, st) : `<div class="mt">${lockedRows('habitStats')}</div>`}
  </div>`;
}
function quitSheet(h) {
  const st = habitStats(h), days = st.current, slips = [...h.slips].sort((a, b) => b.t - a.t).slice(0, 8);
  return `<div class="hd" data-hab="${h.id}" style="${hzStyle(h)}">
    ${hzRail(h)}
    ${habitHead(h, `Since ${fmtDate(dayOf(h.quitStart), { month: 'short', day: 'numeric', year: 'numeric' })}`)}
    <div class="q-big"><span class="tiny muted">Free for</span><b data-quit-clock="${h.id}">${clockText(Date.now() - quitRunStart(h))}</b><span class="small muted">since ${new Date(quitRunStart(h)).toLocaleString(LOCALE, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></div>
    <div class="miles">${QUIT_MILESTONES.map(m => `<div class="mile ${days >= m ? 'on' : ''}"><span>${days >= m ? flame() : icon('shield', 'xs')}</span><b>${m >= 365 ? '1y' : m + 'd'}</b></div>`).join('')}</div>
    <div class="row gap mt"><button class="btn soft grow" data-act="urge" data-id="${h.id}" data-sheet="1">${icon('shield', 'sm')} I resisted an urge</button>
      <button class="btn ghost grow danger-text" data-act="slip" data-id="${h.id}">I slipped</button></div>
    ${faithOn() ? '<p class="verse-text small mt center-t">“For a just man falleth seven times, and riseth up again.”</p><p class="verse-ref center-t">Proverbs 24:16</p>' : '<p class="quote small mt center-t">Fall seven times, stand up eight.</p>'}
    ${can('habitStats') ? hzHabitStats(h, st) : `<div class="mt">${lockedRows('habitStats')}</div>`}
    ${slips.length && can('habitStats') ? `<h4 class="mt">${icon('calendar', 'sm')} Slip history</h4><ul class="slips">${slips.map(s => `<li><span>${new Date(s.t).toLocaleString(LOCALE, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span><span class="muted">${esc([s.trigger, s.note].filter(Boolean).join(' · ') || '—')}</span></li>`).join('')}</ul>` : ''}
  </div>`;
}
function slipSheet(id) {
  return `<h3 class="sheet-title">It's okay. Be honest.</h3>
    <p class="small muted">Logging a slip resets the clock, not your progress. Your best run and every badge stay. What was going on?</p>
    <div class="row gap-s wrap mt">${SLIP_TRIGGERS.map(t => `<button class="chip-btn" data-act="slipTrigger" data-v="${t}">${t}</button>`).join('')}</div>
    <input class="inp mt" id="slipNote" placeholder="Note (optional) — what will you do differently?" data-noautofocus>
    <button class="btn danger wide mt" data-act="slipConfirm" data-id="${id}">Log slip & start again</button>
    <button class="btn ghost wide mt-s" data-act="openHabit" data-id="${id}">Cancel</button>`;
}

/* ---------- Editor ---------- */
function habitEditor() {
  const d = habitDraft, isNew = !d.id, locked = !!d.auto;
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(d[k]) === String(v) ? 'on' : ''}" data-act="hdSet" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return `<div class="row between center"><h3 class="sheet-title">${isNew ? 'New habit' : 'Edit habit'}</h3><button class="round-btn glass" data-act="closeSheet" aria-label="Close">${icon('x')}</button></div>
    ${isNew ? `<p class="tiny muted">Start from an idea or build your own.</p><div class="tmpl">${HABIT_TEMPLATES.map((t, i) => t.cat === 'faith' && !faithOn() ? '' : `<button class="chip-btn" data-act="hdTemplate" data-i="${i}">${icon(t.icon, 'xs')} ${esc(t.name)}${t.type === 'quit' && !can('quit') ? planTag('quit') : ''}</button>`).join('')}</div>` : ''}
    <label class="field mt"><span>Name</span><input class="inp" name="name" value="${esc(d.name)}" data-input="hdraft" placeholder="${faithOn() ? 'e.g. Read the Bible' : 'e.g. Read 10 pages'}"></label>
    ${locked ? '' : `<div class="field mt"><span>Type</span><div class="kinds">${Object.entries(HABIT_KINDS).map(([v, K]) => `<button class="kind glass-btn ${d.type === v ? 'on' : ''}" data-act="hdSet" data-k="type" data-v="${v}">${icon(K.icon, 'sm')}<b>${K.name}</b><span class="tiny muted">${K.sub}</span>${v === 'quit' ? lockTag('quit') : ''}</button>`).join('')}</div></div>`}
    ${d.type === 'count' && !locked ? `<div class="form-grid mt">
      <label class="field"><span>Daily goal</span><input class="inp" type="number" inputmode="decimal" name="target" value="${esc(d.target)}" data-input="hdraft"></label>
      <label class="field"><span>Unit</span><input class="inp" name="unit" value="${esc(d.unit)}" data-input="hdraft" placeholder="glasses, pages, min…"></label>
      <label class="field"><span>Tap adds</span><input class="inp" type="number" inputmode="decimal" name="step" value="${esc(d.step)}" data-input="hdraft"></label></div>
      <p class="tiny muted mt-s">Any amount keeps your streak. The whole goal earns the XP and the perfect day.</p>` : ''}
    ${d.type !== 'quit' && !locked ? `<div class="field mt"><span>Schedule</span>${seg('schedKind', [['daily', 'Every day'], ['days', 'Some days'], ['weekly', 'X per week']])}
      ${d.schedKind === 'days' ? `<div class="dows mt-s">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button class="${d.days.includes(i) ? 'on' : ''}" data-act="hdDay" data-v="${i}">${DOW3[i].slice(0, 2)}</button>`).join('')}</div>` : ''}
      ${d.schedKind === 'weekly' ? `<div class="row center gap mt-s"><button class="round-btn glass" data-act="hdTimes" data-d="-1">${icon('minus', 'sm')}</button><b class="big-num">${d.times}</b><span class="muted">times per week</span><button class="round-btn glass" data-act="hdTimes" data-d="1">${icon('plus', 'sm')}</button></div>` : ''}</div>` : ''}
    ${d.type !== 'quit' ? `<div class="field mt"><span>Time of day</span>${seg('tod', Object.entries(TODS))}</div>
      <label class="field mt"><span>Reminder <em>(optional — a notification at this time if it's not done yet)</em></span><input class="inp" type="time" name="remind" value="${esc(d.remind || '')}" data-input="hdraft"></label>` : ''}
    <div class="field mt"><span>Category</span>${seg('cat', Object.entries(HABIT_CATS).filter(([v]) => v !== 'faith' || faithOn() || d.cat === 'faith').map(([v, C]) => [v, C.name]))}</div>
    <div class="field mt"><span>Icon</span><div class="icons" style="--tc:${habitColor(d)}">${HABIT_ICONS.map(n => `<button class="${d.icon === n ? 'on' : ''}" data-act="hdSet" data-k="icon" data-v="${n}" aria-label="${n}">${icon(n, 'sm')}</button>`).join('')}</div></div>
    ${habitColorField(d)}
    <label class="field mt"><span>Why does it matter? <em>(optional)</em></span><input class="inp" name="why" value="${esc(d.why || '')}" data-input="hdraft" placeholder="${d.type === 'quit' ? 'e.g. To be free and present for my family' : 'e.g. To grow closer to God'}"></label>
    <button class="btn primary wide mt" data-act="hdSave">${isNew ? 'Create habit' : 'Save changes'}</button>
    ${isNew ? '' : `<div class="row gap mt-s"><button class="btn ghost grow" data-act="hdArchive">${icon('moon', 'sm')} Archive</button>${d.auto ? '' : `<button class="btn ghost grow danger-text" data-act="hdDelete">${icon('trash', 'sm')} Delete</button>`}</div>`}
    ${archivedList()}`;
}
/* Who decides the color: the song, the theme or the person */
const colorMode = c => !c ? (can('music') ? 'song' : 'theme') : c === THEME_COLOR ? 'theme' : 'own';
function habitColorField(d) {
  const c = d.color || '', mode = colorMode(c), own = Object.entries(HABIT_SWATCHES);
  if (mode === 'own' && !own.some(([, x]) => x === c)) own.unshift(['Color in use', c]);   // picked before v1.29, when swatches were theme roles
  return `<div class="field mt"><span>Color</span><div class="seg">${[['song', 'Song'], ['theme', 'Theme'], ['own', 'My color']].map(([v, l]) => `<button class="${mode === v ? 'on' : ''}" data-act="hdColor" data-v="${v}">${l}${v === 'song' ? ` ${lockTag('music')}` : ''}</button>`).join('')}</div>
    ${mode === 'own' ? `<div class="swatch-row mt-s">${own.map(([n, x]) => `<button class="${x === c ? 'on' : ''}" data-act="hdSet" data-k="color" data-v="${x}" style="background:${x}" aria-label="${n}"></button>`).join('')}</div>`
      : `<p class="tiny muted mt-s">${mode === 'theme' ? 'Always the color of your theme, also while music plays.' : Music.on() ? 'Changes with the song that is playing. Without music, the color of your theme.' : 'Music colors are off. Turn them on in Settings → Appearance.'}</p>`}</div>`;
}
function archivedList() {
  const a = S.habits.filter(h => h.archived && !habitAway(h));
  if (!a.length || (habitDraft && habitDraft.id)) return '';
  return `<details class="rest-list mt"><summary class="sec-h">${icon('moon', 'sm')} Archived · ${a.length}</summary><ul class="manage">${a.map(h => `<li>${icon(h.icon || 'check', 'sm')}<span class="grow">${esc(h.name)}</span><button class="btn soft xs" data-act="hdRestore" data-id="${h.id}">Restore</button></li>`).join('')}</ul></details>`;
}
function draftFrom(h) {
  return h ? { ...h, schedKind: h.sched.kind, days: [...h.sched.days], times: h.sched.times }
    : { name: '', type: 'check', target: 8, unit: 'times', step: 1, schedKind: 'daily', days: [1, 2, 3, 4, 5], times: 3, tod: 'any', cat: 'body', icon: 'check', color: '', why: '' };
}
function openEditor(h) { habitDraft = draftFrom(h); openSheet(habitEditor(), { cls: 'tall' }); }
function rerenderEditor() { const s = sheetEl(); if (s) morphHTML(s, '<div class="grabber"></div>' + habitEditor()); }
function rerenderHabitSheet(id) { const s = sheetEl(); if (s && s.querySelector('.hd')) morphHTML(s, '<div class="grabber"></div>' + habitSheet(id)); }

/* ---------- Actions (merged into ACT by app.js) ---------- */
let slipTrigger = '';
const HABIT_ACT = {
  habitOrder: () => openSheet(orderSheet()),
  ordPick: (d, el) => { const li = el.closest('.ord'), on = !li.classList.contains('on'); document.querySelectorAll('.ord.on').forEach(x => x.classList.remove('on')); li.classList.toggle('on', on); SFX.play('tap'); },
  ordMove: (d, el) => {
    const li = el.closest('.ord'), other = +d.d < 0 ? li.previousElementSibling : li.nextElementSibling; if (!other) return;
    li.parentNode.insertBefore(li, +d.d < 0 ? other : other.nextSibling); el.focus({ preventScroll: true });
    SFX.play('tap'); haptic(8); saveOrder();
  },
  ordReset: () => { S.settings.habitOrder = false; save(); closeSheet(); render(); },
  habitTod: d => { habitTod = d.v; render(); },
  habitDayPick: d => { habitDay = d.k; render(); },
  newHabit: () => { if (habitFits()) openEditor(null); },
  editHabit: d => openEditor(S.habits.find(h => h.id === d.id)),
  openHabit: d => { hzReset(); const h = S.habits.find(x => x.id === d.id); if (h) { openSheet(habitSheet(d.id), { cls: 'tall habit', tc: habitColor(h) }); hzDraw(); const on = document.querySelector('.hz-rail .on'); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2 + 22; } },
  habitMonth: d => {
    const [y, m] = habitMonth.split('-').map(Number), dt = new Date(y, m - 1 + +d.d, 1), next = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`;
    if (next > today().slice(0, 7)) return; habitMonth = next; HZ.day = ''; rerenderHabitSheet(d.id); hzDraw();
  },
  toggleHabit: d => {
    const h = S.habits.find(x => x.id === d.id), k = route === 'habits' ? habitDay : today(), on = !habitDone(h, k);
    toggleHabit(d.id, undefined, k);
    SFX.play(on ? 'toggleOn' : 'toggleOff'); if (on) fx(`[data-hid="${d.id}"]`, 'pop'); haptic(on ? 18 : 8); refresh();
  },
  habitCheck: (d, el) => {
    const h = S.habits.find(x => x.id === d.id), k = habitDay, was = habitDone(h, k);
    if (d.undo && !was) return;
    toggleHabit(d.id, !was ? true : undefined, k);
    if (!was) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 24); SFX.play('check'); } else SFX.play('toggleOff');
    haptic(20); refresh(); rerenderHabitSheet(d.id);
  },
  habitInc: (d, el) => {
    const h = S.habits.find(x => x.id === d.id), k = route === 'habits' || d.sheet ? habitDay : today(), was = habitDone(h, k);
    const delta = d.n ? +d.n : (h.step || 1) * (+d.d || 1);
    setHabitValue(h, habitValue(h, k) + delta, k);
    const now = habitDone(h, k);
    SFX.play(now && !was ? 'check' : delta > 0 ? 'tap' : 'toggleOff');
    if (now && !was) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 20); fx(`[data-hid="${h.id}"]`, 'pop'); }
    haptic(now && !was ? 20 : 8); refresh(); if (d.sheet) rerenderHabitSheet(h.id);
  },
  habitAdd: d => {
    const inp = document.getElementById('habitAmt'), n = parseFloat(String(inp && inp.value).replace(',', '.'));
    if (!(n > 0)) return; const el = document.querySelector('[data-act=habitAdd]'); HABIT_ACT.habitInc({ id: d.id, n, sheet: 1 }, el || document.body);
  },
  urge: (d, el) => {
    const h = S.habits.find(x => x.id === d.id), k = today(), n = (h.urges[k] || 0) + 1;
    h.urges[k] = n; if (n <= 5) addXP(`urge:${k}:${h.id}:${n}`, 5, 'Urge resisted');
    SFX.play('toggleOn'); const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 12); haptic(15);
    if (n === 1) toast(`${icon('shield', 'xs')} Strong. Every “no” makes the next one easier.`);
    refresh(); if (d.sheet) rerenderHabitSheet(h.id);
  },
  slip: d => { slipTrigger = ''; openSheet(slipSheet(d.id), { tc: 'var(--danger)' }); },
  slipTrigger: (d, el) => { slipTrigger = slipTrigger === d.v ? '' : d.v; el.parentElement.querySelectorAll('.chip-btn').forEach(b => b.classList.toggle('on', b.dataset.v === slipTrigger)); },
  slipConfirm: d => {
    const h = S.habits.find(x => x.id === d.id), note = (document.getElementById('slipNote').value || '').trim();
    h.slips.push({ t: Date.now(), trigger: slipTrigger, note });
    SFX.play('toggleOff'); haptic(30); refresh();
    openSheet(`<div class="levelup"><p class="eyebrow">New run</p><div class="lu-num" style="font-size:64px">${icon('refresh')}</div><h2>The clock starts again — and so do you.</h2>
      ${faithOn() ? '<p class="verse-text">“It is of the LORD\'s mercies that we are not consumed, because his compassions fail not. They are new every morning.”</p><p class="muted small">Lamentations 3:22–23</p>' : '<p class="quote">You\'re not starting over. You\'re starting stronger.</p>'}
      <button class="btn primary wide mt" data-act="openHabit" data-id="${h.id}">Keep going</button></div>`, { cls: 'center' });
  },
  hdSet: d => { if (d.k === 'type' && d.v === 'quit' && !requirePlan('quit')) return; habitDraft[d.k] = d.v; if (d.k === 'type' && d.v === 'quit' && habitDraft.icon === 'check') habitDraft.icon = 'ban'; SFX.play('tap'); rerenderEditor(); },
  hdColor: d => {
    if (d.v === 'song' && !requirePlan('music')) return;
    const x = habitDraft, was = colorMode(x.color);
    if (was === 'own') x.ownColor = x.color;   // coming back to My color finds the same one
    x.color = d.v === 'song' ? '' : d.v === 'theme' ? THEME_COLOR : was === 'own' ? x.color : x.ownColor || HABIT_SWATCHES.Blue;
    SFX.play('tap'); rerenderEditor();
  },
  hdDay: d => { const v = +d.v, a = habitDraft.days; habitDraft.days = a.includes(v) ? a.filter(x => x !== v) : [...a, v]; rerenderEditor(); },
  hdTimes: d => { habitDraft.times = clamp(habitDraft.times + +d.d, 1, 7); rerenderEditor(); },
  hdTemplate: d => { const t = HABIT_TEMPLATES[+d.i]; if (t.type === 'quit' && !requirePlan('quit')) return; habitDraft = { ...draftFrom(null), ...t, color: '' }; SFX.play('tap'); rerenderEditor(); },
  hdSave: () => {
    const d = habitDraft, name = (d.name || '').trim();
    if (!name) return toast('Give your habit a name');
    if (d.schedKind === 'days' && !d.days.length) return toast('Pick at least one day');
    const base = d.id ? S.habits.find(h => h.id === d.id) : { id: 'h_' + uid(), created: today() };
    if ((!d.id && !habitFits()) || (d.type === 'quit' && base.type !== 'quit' && !requirePlan('quit'))) return;   // the real limit: whatever opened the editor
    Object.assign(base, { name, icon: d.icon, cat: d.cat, color: d.color || '', why: (d.why || '').trim(), tod: d.type === 'quit' ? 'any' : d.tod, remind: d.type === 'quit' ? '' : (d.remind || '') });
    if (base.remind) {   // a time on one habit is a yes to habit reminders, not to workout and verse ones too
      const n = S.settings.notif;
      if (!n.enabled) { n.enabled = true; n.workout.on = false; n.verse.on = false; askNotifPermission(); }
      n.habits = true;
    }
    if (!d.auto) {
      if (base.type !== d.type) { delete base.quitStart; }
      base.type = d.type;
      base.sched = { kind: d.schedKind, days: [...d.days].sort(), times: d.times };
      if (d.type === 'count') { base.target = Math.max(0.1, +d.target || 1); base.unit = (d.unit || 'times').trim(); base.step = Math.max(0.1, +d.step || 1); }
    }
    normHabit(base);
    if (!d.id) S.habits.push(base);
    closeSheet(); SFX.play('badge'); toast(`${icon('check', 'xs')} ${d.id ? 'Saved' : 'Habit created'}: ${esc(name)}`);
    if (!d.id) addXP(`newhabit:${today()}`, 15, 'New habit');   // once a day: deleting and creating habits again earned 15 each time
    refresh();
  },
  hdArchive: () => { const h = S.habits.find(x => x.id === habitDraft.id); h.archived = true; closeSheet(); toast('Archived — restore it any time from New habit'); refresh(); },
  hdRestore: d => { const h = S.habits.find(x => x.id === d.id); if (!h || !habitFits()) return; h.archived = false; save(); rerenderEditor(); render(); },
  hdDelete: () => askConfirm('Delete habit?', 'Its history and streaks will be removed. Archive it instead if you might want it back.', 'Delete', () => {
    S.habits = S.habits.filter(h => h.id !== habitDraft.id); refresh();
  }),
};
const HABIT_INP = { hdraft: el => { habitDraft[el.name] = el.value; } };
