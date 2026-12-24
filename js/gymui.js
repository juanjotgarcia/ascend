/* GALEO — Train screen pieces shared by both disciplines: discipline switch, gym plan & weekly
   schedule, routine editor, exercise library & detail, personal records, the coach tab and the
   training setup sheet. Views return HTML strings; actions live in TRAIN_ACT / TRAIN_CHG / TRAIN_INP. */

let libQ = '', libGroup = '', libKit = '', libMech = '', libFav = false, recFilter = 'all';
let rtDraft = null, rtPicking = false, rtPickQ = '', rtPickGroup = '';
let setupDraft = null;
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0].map(n => [n, new Date(2024, 0, 7 + n).toLocaleDateString(LOCALE, { weekday: 'narrow' })]);   // 7 January 2024 was a Sunday
const dots = n => `<span class="lv-dots" title="${LEVELS[n] || ''}">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const groupChip = g => GROUPS[g] ? `<span class="chip xs" style="--gc:${col(GROUPS[g].color)}"><i class="gdot"></i>${GROUPS[g].name}</span>` : '';
function prText(p) {
  if (p.kind === 'kg') return getEx(p.ex)?.gym ? `${p.v} kg${p.reps ? ` × ${p.reps}` : ''}` : `+${p.v} kg`;
  if (p.kind === 'e1rm') return `est. max ${p.v} kg${p.set ? ` (${p.set})` : ''}`;
  return `${p.v}${p.kind === 'hold' ? 's' : ' reps'}`;
}

/* ---------- What to do and why: the same words everywhere a recommendation shows ---------- */
/* rec: the sentences of the engine, each in its own span so each one finds its translation (old saves: one text) */
const recText = rec => Array.isArray(rec) ? rec.map(x => `<span>${esc(x)}</span>`).join(' ') : esc(rec || '');
const REC_ICON = { levelup: 'up', load: 'plus', deload: 'moon', recover: 'moon', stall: 'moon' };
const recHTML = (status, rec, cls = '') => `<p class="rec ${status} ${cls}">${icon(REC_ICON[status] || 'target', 'xs')} <span class="grow">${recText(rec)}</span></p>`;
const whyHTML = why => why && why.length ? `<details class="whyd"><summary class="tiny">Why this target?</summary><ul>${why.map(w => `<li class="tiny muted">${esc(w)}</li>`).join('')}</ul></details>` : '';
/* One exercise of a workout that hasn't started: what, how much, how long to rest, and the reason */
function dayRow(e) {
  const ex = getEx(e.ex), kg = e.sets[0].kg, say = e.rec || [], fact = say.length > 1 && /^(Last time|First time)/.test(say[0]) ? say[0] : '';
  const u = ex.kind === 'hold' ? ' s' : ' reps';
  return `<li><button class="fig-tile xs" data-act="exGuide" data-ex="${e.ex}" ${e.grip ? `data-g="${e.grip}" data-w="${e.width}"` : ''} aria-label="How to do ${esc(ex.name)}">${figureSVG(e.ex, 40, e)}</button>
    <div class="grow"><p class="small"><b>${esc(entryName(e))}</b></p>
      <p class="day-n"><b>${setsTxt(e.sets.map(s => s.t))}</b><span>${u}</span>${kg ? ` <b>${kgLabel(ex, kg)}</b>` : ''} <span class="muted">· Rest ${restTxt(e.rest)}</span></p>
      <p class="tiny muted">${recText(fact ? say.slice(1, 2) : say.slice(0, 1))}</p>
      <details class="whyd"><summary class="tiny">Why?</summary><ul>${[fact, ...(fact ? say.slice(2) : say.slice(1)), ...(e.why || [])].filter(Boolean).map(w => `<li class="tiny muted">${esc(w)}</li>`).join('')}</ul></details></div></li>`;
}
/* Today's workout, ready before pressing Start (the button is in the hero: one white button per screen) */
const plannedWorkout = memoState(() => buildWorkout(nextTemplate()));
function todayCard() {
  const now = !workoutsOn(today()).length && isTrainingDay();
  return foldable('plan', now ? "Today's workout" : 'Next workout', 'target', () => todayOpen(now), 'span2');
}
function todayOpen(now) {
  const w = plannedWorkout();
  const tired = now && !dayRested(w.entries.map(e => e.ex));
  return card(`${cardHead(now ? "Today's workout" : 'Next workout', `<span class="tiny muted">~${workoutMinutes(w)} min</span>${foldBtn('plan')}`, 'target')}
    <p class="day-aim">${esc(w.aim)}</p>
    ${tired ? '<p class="tiny orange-t mt-s">These muscles worked hard yesterday. A rest day would help more than another session.</p>' : ''}
    <ul class="next-list day-list">${w.entries.map(dayRow).join('')}</ul>
    ${S.flags.care ? '' : `<div class="day-ask"><p class="small">Does anything hurt, or is there something you can't use? Galeo changes the exercises.</p><button class="btn soft sm" data-act="trainSetup">Tell Galeo</button></div>`}`, 'span2');
}

/* ---------- Hero with the discipline switch ---------- */
function trainHero() {
  const gym = gymMode(), rec = nextTemplate(), T = tplInfo(rec);
  const wk = weekKey(), weekN = S.workouts.filter(w => w.date >= wk).length, doneToday = workoutsOn(today()).length;
  return `<section class="hero train-hero glass">
    <div class="row between center wrap gap-s"><p class="eyebrow">${isDeload() ? 'Deload week' : isTrainingDay() ? 'Training day' : 'Rest day — optional'}</p>
      <div class="seg sm disc-seg" role="tablist" aria-label="Training discipline">
        <button class="${gym ? '' : 'on'}" data-act="setDisc" data-v="cal">${icon('train', 'xs')} Calisthenics</button>
        <button class="${gym ? 'on' : ''}" data-act="setDisc" data-v="gym">${icon('dumbbell', 'xs')} Gym</button></div></div>
    <div class="row center gap mt-s">
      ${ring({ pct: weekN / S.profile.trainDays, size: 96, sw: 9, color: 'var(--accent)', inner: `<b class="big">${weekN}<small>/${S.profile.trainDays}</small></b><span class="tiny muted">this week</span>` })}
      <div class="grow"><h1 class="hero-title">${doneToday ? 'Trained today' : esc(T.name)}</h1><p class="muted small">${doneToday ? (gym ? 'Recover well — protein, water, sleep.' : 'Recover well — or add a skill session.') : esc(T.desc) + ' · next in your rotation'}</p>
        <div class="row gap-s mt-s wrap">${doneToday ? '' : `<button class="btn primary" data-act="start" data-tpl="${rec}">${icon('play', 'sm')} Start</button>`}
        <button class="btn soft icon" data-act="trainSetup" aria-label="Training setup">${icon('settings', 'sm')}</button></div></div>
    </div>
  </section>`;
}
function trainTabs() {
  // Four questions, four tabs (audit H5): what now, am I improving, which skill, how is it done. Gym has no Skills.
  // The old Coach and Records tabs live in Progress; a link that still says 'coach' or 'records' lands there.
  const gym = gymMode();
  if (trainTab === 'coach' || trainTab === 'records') trainTab = 'progress';
  const tabs = [['workouts', 'train', 'Workouts'], ['progress', 'chart', 'Progress'], ...(gym ? [] : [['skills', 'star', 'Skills']]), ['library', 'book', 'Library']];
  if (!tabs.some(t => t[0] === trainTab)) trainTab = 'workouts';
  return `<div class="seg tabs train-tabs mt" role="tablist">${tabs.map(([id, ic, l]) => `<button class="${trainTab === id ? 'on' : ''}" role="tab" aria-selected="${trainTab === id}" data-act="trainTab" data-v="${id}"><span data-i18n="trainTab">${l}</span>${id === 'skills' && !can(id) ? planTag(id) : ''}</button>`).join('')}</div>`;
}

/* ---------- Gym workouts tab ---------- */
function deloadBanner() {
  if (!isDeload()) return '';
  return card(`<div class="row center gap"><span class="m-ic">${icon('moon')}</span><div class="grow"><b>Deload week</b><p class="tiny muted">Until ${fmtDate(S.deload.until)} · targets ~10% lighter, one set fewer.</p></div><button class="btn ghost sm" data-act="coachEndDeload">End</button></div>`, 'span2 deload-card');
}
/* This week, Monday → Sunday: done sessions, planned sessions (next routines in order), rest days */
const trainWeekStrip = () => foldable('strip', 'This week', 'calendar', weekOpen, 'span2');
function weekOpen() {
  const wk = weekKey(), t = today(), gym = gymMode();
  let queue = [];
  if (gym) { const days = planRoutines(), nx = nextRoutine(); if (nx) queue = [nx, ...days.filter(r => r !== nx).sort((a, b) => lastOfRoutine(a) - lastOfRoutine(b))]; }
  let qi = 0;
  const cells = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(wk, i), done = workoutsOn(d), train = isTrainingDay(d), isT = d === t;
    let label = '', cls = '';
    if (done.length) { label = done[done.length - 1].name; cls = 'done'; }
    else if (d >= t && train) { if (gym && queue.length) { label = queue[qi % queue.length].name; qi++; } else label = d === t ? tplInfo(nextTemplate()).name : 'Train'; cls = 'plan'; }
    else if (d < t && train && d >= (S.created || d)) { label = 'Missed'; cls = 'miss'; }
    else { label = 'Rest'; cls = 'rest'; }
    return `<div class="wday ${cls} ${isT ? 'today' : ''}"><span class="tiny">${fmtDate(d, { weekday: 'short' }).slice(0, 2)}</span><b>${cls === 'done' ? icon('check', 'xs') : parseDay(d).getDate()}</b><span class="wl">${esc(label)}</span></div>`;
  }).join('');
  return card(`${cardHead('This week', `<button class="btn ghost xs" data-act="trainSetup">${icon('calendar', 'xs')} Schedule</button>${foldBtn('strip')}`, 'calendar')}<div class="week-strip">${cells}</div>`, 'span2');
}
function routineRow(r, next) {
  const groups = [...new Set(r.items.flatMap(it => Object.entries(exGroups(it.ex)).filter(([, f]) => f === 1).map(([g]) => g)))].slice(0, 4);
  const open = can('routines');   // plan days always start; editing one, or starting a routine of your own, needs the plan
  return `<li class="rt-row ${next ? 'next' : ''}">
    <span class="tpl-ic">${icon(r.icon || 'train')}</span>
    <div class="grow"><p class="h-title">${esc(r.name)} ${next ? '<span class="chip blue xs">Next</span>' : ''}</p>
      <p class="tiny muted">${r.items.length} exercises · ~${routineMinutes(r)} min</p>
      <div class="row gap-s wrap mt-xs">${groups.map(groupChip).join('')}</div></div>
    <div class="col gap-s"><button class="btn soft sm" data-act="start" data-tpl="r:${r.id}">${icon(open || r.plan ? 'play' : 'lock', 'xs')} Start</button>
      <button class="btn ghost sm" data-act="editRoutine" data-id="${r.id}">${open ? icon('edit', 'xs') : ''} Edit ${open ? '' : planTag('routines')}</button></div></li>`;
}
function planCard() {
  const days = planRoutines(), nx = nextRoutine(), sp = S.plan.split;
  return card(`${cardHead(`Your plan · ${esc(SPLITS[sp] ? SPLITS[sp].name : 'Custom')}`, `<button class="btn ghost xs" data-act="rebuildPlan">${can('plan') ? icon('refresh', 'xs') : ''} Rebuild ${lockTag('plan')}</button>`, 'dumbbell')}
    <p class="tiny muted">${SPLITS[sp] ? esc(SPLITS[sp].blurb) : 'Your own rotation.'} ${S.profile.trainDays} days/week · ${(FOCUS[S.profile.focus] || FOCUS.hypertrophy).name} · ${esc(S.profile.experience)}.</p>
    <ul class="rt-list">${days.map(r => routineRow(r, nx && r.id === nx.id)).join('')}</ul>`, 'span2');
}
const routinesCard = () => foldable('routines', 'My routines', 'edit', routinesOpen);
function routinesOpen() {
  const mine = (S.routines || []).filter(r => !r.plan);
  return card(`${cardHead('My routines', lockTag('routines') + foldBtn('routines'), 'edit')}
    ${mine.length ? `<ul class="rt-list">${mine.map(r => routineRow(r, false)).join('')}</ul>` : '<p class="tiny muted">Build your own workout — pick exercises, sets, reps and rest. Gym and bodyweight moves can be mixed.</p>'}
    <div class="row gap mt-s wrap"><button class="btn soft" data-act="newRoutine">${icon('plus', 'sm')} New routine</button><button class="btn ghost" data-act="start" data-tpl="custom">${icon('play', 'sm')} Empty workout</button></div>`);
}
let histAll = false;   // "See all" on the history card; the screen shows the last 3 until then (H5)
const historyCard = () => foldable('recent', 'Recent', 'calendar', historyOpen);
function historyOpen() {
  const hist = [...S.workouts].reverse().slice(0, histAll ? 25 : 3);
  return card(`${cardHead('Recent', `<span class="tiny muted">${S.workouts.length} total</span>${foldBtn('recent')}`, 'calendar')}
    ${hist.length ? `<ul class="history">${hist.map(w => {
      const vol = workoutVolume(w);
      return `<li><details><summary><div class="grow"><p class="h-title">${esc(w.name)} ${(w.prs || []).length ? `<span class="chip gold xs">${w.prs.length} PR</span>` : ''}</p><p class="tiny muted">${relDay(w.date)} · ${w.mins} min · ${sum(w.entries.map(e => doneSets(e).length))} sets · ${vol.kg ? `${fmtN(vol.kg)} kg lifted` : `${vol.reps} reps`}${vol.secs ? ` · ${vol.secs}s holds` : ''}</p></div><span class="xp-tag">+${w.xp}</span></summary>
        <ul class="h-sets">${w.entries.map(e => { const ex = getEx(e.ex); return `<li><span>${esc(ex ? entryName(e) : e.ex)}${e.effort ? ` <i class="tiny muted">· ${isGym(ex) ? RIR[e.effort] : EFFORT[e.effort]}</i>` : ''}</span><span class="muted">${doneSets(e).map(s => setLabel(ex, s)).join(' · ')}</span></li>`; }).join('')}</ul>
        <button class="btn ghost sm danger-text mt-s" data-act="delWorkout" data-id="${w.id}">${icon('trash', 'xs')} Delete</button></details></li>`;
    }).join('')}</ul>${!histAll && S.workouts.length > 3 ? `<button class="btn ghost sm mt-s" data-act="histAll">See all ${icon('right', 'xs')}</button>` : ''}` : '<p class="muted">No workouts yet. Your first one is the most important.</p>'}`);
}
/* ---------- Progress tab (H5): this week, readiness and Caleb's reading, the ladders, records ----------
   It joins what were three places (Weekly coach and Progressions on Workouts, the Coach and Records tabs). Each part keeps
   its own plan: what's locked shows as a row with the plan's name, never an empty screen. */
function progressTab() {
  const gym = gymMode();
  return `<div class="grid mt">
    ${weeklyCoachCard()}
    ${can('coach') ? coachCards() : ''}
    ${gym ? '' : progressionsCard()}
    ${can('records') ? recordsCards() : ''}
    ${lockedRows(...(gym ? [] : ['progressions']), 'weekly', 'coach', 'records')}
    ${!S.workouts.length ? card('<p class="muted">Your progress shows up here after your first workout.</p>') : ''}
  </div>`;
}
function gymWorkoutsTab() {
  ensurePlan();
  const top = can('coach') ? coachFocus()[0] : null;
  return `<div class="grid mt">
    ${deloadBanner()}
    ${todayCard()}
    ${top ? card(`<div class="row center gap"><span class="m-ic ${top.kind}">${icon(top.icon)}</span><div class="grow"><p class="tiny muted">Coach Caleb</p><b class="small">${esc(top.title)}</b></div><button class="btn ghost sm" data-act="trainTab" data-v="progress">Why ${icon('right', 'xs')}</button></div>`, 'span2 coach-peek') : ''}
    ${trainWeekStrip()}
    ${planCard()}
    ${routinesCard()}
    ${historyCard()}
  </div>`;
}

/* ---------- Coach tab ---------- */
function coachCards() {
  const R = coachReport(), kinds = { alert: 'red', warn: 'orange', good: 'green', info: 'blue' };
  const load = R.acwr === null ? '—' : R.acwr >= 1.5 ? 'Spiking' : R.acwr >= 1.2 ? 'Rising' : R.acwr >= .8 ? 'Steady' : 'Low';
  const maxSets = Math.max(...R.groups.map(x => Math.max(x.sets, x.hi)), 1);
  return `
    ${card(`${cardHead('Readiness', '<span class="tiny muted">From your log</span>', 'shield')}
      <div class="wk-stats">
        <div><b>${R.last7}</b><span class="tiny muted">sessions / 7 d</span></div>
        <div><b>${load}</b><span class="tiny muted">training load${R.acwr !== null ? ` · ${(Math.round(R.acwr * 10) / 10)}×` : ''}</span></div>
        <div><b>${R.adherence === null ? '—' : Math.round(Math.min(1, R.adherence) * 100) + '%'}</b><span class="tiny muted">of planned</span></div>
        <div><b>${R.consec}</b><span class="tiny muted">days in a row</span></div>
      </div>
      ${coachFocus(R).length ? `<p class="small mt-s"><b>Focus next:</b> ${coachFocus(R).map(i => esc(i.title)).join(' · ')}</p>` : ''}`, 'span2')}
    ${card(`${cardHead('Insights', `<span class="tiny muted">${R.insights.length}</span>`, 'chat')}
      <ul class="insights">${R.insights.map(i => `<li class="ins ${i.kind}">
        <span class="m-ic ${i.kind}">${icon(i.icon)}</span>
        <div class="grow"><p class="ins-t">${esc(i.title)}</p><p class="small muted">${esc(i.body)}</p>
          <details class="whyd"><summary class="tiny">Why?</summary><ul>${i.why.map(w => `<li class="tiny muted">${esc(w)}</li>`).join('')}</ul></details>
          ${i.act ? `<button class="btn soft sm mt-s" data-act="${i.act.act}" ${i.act.v != null ? `data-v="${i.act.v}"` : ''} ${i.act.g ? `data-g="${i.act.g}"` : ''} ${i.act.ex ? `data-ex="${i.act.ex}"` : ''}>${esc(i.act.label)}</button>` : ''}</div></li>`).join('')}</ul>`, 'span2')}
    ${card(`${cardHead('Sets per muscle · 7 days', '<span class="tiny muted">shaded = target</span>', 'target')}
      <ul class="mvol">${R.groups.map(x => `<li><span class="small">${esc(GROUPS[x.g].name)}</span>
        <span class="mbar"><i class="band" style="left:${(x.lo / maxSets * 100).toFixed(1)}%;width:${((x.hi - x.lo) / maxSets * 100).toFixed(1)}%"></i><i class="fill ${x.sets < x.lo * .75 ? 'low' : x.sets > x.hi * 1.4 ? 'high' : ''}" style="width:${(Math.min(x.sets, maxSets) / maxSets * 100).toFixed(1)}%"></i></span>
        <span class="tiny muted nowrap">${x.sets} / ${x.lo}–${x.hi}</span></li>`).join('')}</ul>
      <p class="tiny muted mt-s">Main muscle = 1 set, helper muscle = ½. Push ${R.push} : pull ${R.pull} sets in 14 days.</p>`)}
    ${card(`${cardHead('How Caleb decides', '', 'info')}
      <p class="tiny muted">No guesses and no randomness — only your logged sets, reps, weights, effort ratings and bodyweight, run through these rules:</p>
      <dl class="rules">${COACH_RULES.map(([t, d]) => `<dt class="small">${esc(t)}</dt><dd class="tiny muted">${esc(d)}</dd>`).join('')}</dl>`)}`;
}

/* ---------- Library ---------- */
function libraryMatches() {
  const q = libQ.trim().toLowerCase();
  return libraryIds().map(getEx).filter(ex => ex && !ex.skill
    && (!libGroup || ex.group === libGroup || exMuscles(ex.id).prim.some(m => groupOf(m) === libGroup))
    && (!libKit || ex.kit === libKit) && (!libMech || ex.mech === libMech) && (!libFav || isFav(ex.id))
    && (!q || ex.name.toLowerCase().includes(q) || (GROUPS[ex.group] && GROUPS[ex.group].name.toLowerCase().includes(q)) || exMuscles(ex.id).prim.some(m => MUSCLES[m][0].toLowerCase().includes(q))));
}
function libraryListHTML() {
  const list = libraryMatches();
  return list.length ? list.map(ex => `<button class="lib-card glass-btn ${hasKit(ex) ? '' : 'nokit'}" data-act="exInfo" data-ex="${ex.id}">
      <span class="fig-tile">${figureSVG(ex.id, 64)}</span>
      <span class="lib-txt"><b>${esc(ex.name)}</b><span class="tiny muted">${esc(GROUPS[ex.group] ? GROUPS[ex.group].name : '')} · ${KIT[ex.kit] || 'Bodyweight'}</span>
      <span class="row center gap-s">${dots(ex.lvl || 1)}<span class="tiny muted">${ex.mech === 'C' ? 'Compound' : 'Isolation'}</span>${isFav(ex.id) ? `<span class="fav-on">${icon('star', 'xs')}</span>` : ''}${isAvoid(ex.id) ? `<span class="tiny red-t">avoided</span>` : ''}</span></span></button>`).join('')
    : '<p class="muted small">No exercises match. Clear a filter.</p>';
}
function libraryTab() {
  const chips = (v, cur, act, label) => `<button class="chip-btn sm ${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`;
  return `<div class="mt">${card(`
    <label class="search-box">${icon('search', 'sm')}<input class="inp" type="search" placeholder="Search ${libraryIds().length} exercises, muscles…" value="${esc(libQ)}" data-input="libSearch" id="libSearch" data-noautofocus></label>
    <div class="chip-row mt-s">${chips('', libGroup, 'libGroup', 'All muscles')}${Object.entries(GROUPS).map(([g, G]) => chips(g, libGroup, 'libGroup', G.name)).join('')}</div>
    <div class="chip-row mt-s">${chips('', libKit, 'libKit', 'All equipment')}${Object.entries(KIT).map(([k, n]) => chips(k, libKit, 'libKit', n)).join('')}</div>
    <div class="chip-row mt-s">${chips('', libMech, 'libMech', 'All types')}${chips('C', libMech, 'libMech', 'Compound')}${chips('I', libMech, 'libMech', 'Isolation')}
      <button class="chip-btn sm ${libFav ? 'on' : ''}" data-act="libFav">${icon('star', 'xs')} Favorites</button></div>`)}
    <div class="lib-grid mt" id="libList">${libraryListHTML()}</div>
    <p class="tiny muted mt center-t">Faded figure = start · solid = finish. Open an exercise to watch it move.</p></div>`;
}

/* ---------- Exercise detail (library, workouts, history) ---------- */
function exGuideSheet(exId, grip, width, entry) {
  const ex = getEx(exId); if (!ex) return '';
  grip = grip || 'over'; width = width || 'medium';
  const key = keyOf(exId, grip, width), gym = isGym(ex), u = unitOf(ex);
  const r = entry && entry.rec ? { say: entry.rec, status: entry.status, why: entry.why, kg: entry.sets[0] && entry.sets[0].kg, rest: restOf(entry), targets: entry.sets, lo: entry.lo, hi: entry.hi } : recommend(key);
  const hist = sessionsOf(key, null, 6), best = can('records') ? bestEver(key) : null, m = exMuscles(exId);   // best sets and the 1-rep max chart are Records
  const F = ex.fam ? FAMILIES[ex.fam] : null;
  const tips = ex.vary ? [ex.vary.includes('grip') ? `<li><b>${GRIPS[grip]} grip:</b> ${GRIP_TIPS[grip]}</li>` : '', `<li><b>${WIDTHS[width]} width:</b> ${WIDTH_TIPS[width]}</li>`].join('') : '';
  const rg = r.lo ? { lo: r.lo, hi: r.hi } : rangeOf(ex), sets = r.targets.length, rest = r.rest || restBase(ex);
  const series = gym && ex.kind !== 'hold' ? e1Series(key).map(p => ({ x: fmtDate(p.date, { month: 'short', day: 'numeric' }), y: Math.round(p.v * 2) / 2 })) : [];
  const subs = ex.skill ? [] : substitutes(exId, 5);
  const steps = ex.how || (ex.cue ? [ex.cue] : []);
  return `<div class="guide">
    <div class="guide-art">${figureSVG(exId, 200, { cls: 'big', grip, width, anim: true })}<span class="tiny muted">${figSpec(exId).A.top ? 'Seen from above · ' : ''}${figSpec(exId).A.a ? 'Lift, squeeze, lower slowly' : 'Hold this position'}</span></div>
    <div class="row gap-s wrap mt">${ex.group ? groupChip(ex.group) : ''}<span class="chip xs">${KIT[ex.kit] || 'Bodyweight'}</span><span class="chip xs">${ex.mech === 'C' ? 'Compound' : 'Isolation'}</span><span class="chip xs">${dots(ex.lvl || 1)} ${LEVELS[ex.lvl || 1]}</span>${F ? `<span class="chip xs">${esc(F.name)} · step ${ex.step + 1}/${F.ladder.length}</span>` : ''}</div>
    <h3 class="sheet-title mt-s">${esc(variantName(exId, grip, width))}</h3>
    <div class="musc mt-s"><p class="tiny"><b>Primary:</b> ${m.prim.map(x => esc(MUSCLES[x] ? MUSCLES[x][0] : x)).join(', ') || '—'}</p>${m.sec.length ? `<p class="tiny muted"><b>Secondary:</b> ${m.sec.map(x => esc(MUSCLES[x] ? MUSCLES[x][0] : x)).join(', ')}</p>` : ''}
      ${(ex.needs || []).length ? `<p class="tiny muted"><b>Equipment:</b> ${ex.needs.map(n => EQUIP[n]).join(', ')}${hasKit(ex) ? '' : ' <span class="red-t">· not in your equipment</span>'}</p>` : ''}</div>
    ${steps.length ? `<h4 class="mt">How to do it</h4><ol class="how">${steps.map(s => `<li class="small">${esc(s)}</li>`).join('')}</ol>` : ''}
    ${ex.how && ex.cue ? `<p class="small cue mt-s">💡 <span>${esc(ex.cue)}</span></p>` : ''}
    ${tips ? `<ul class="guide-tips mt-s">${tips}</ul>` : ''}
    ${rg.lo ? `<div class="presc mt"><div><b>${sets}</b><span class="tiny muted">sets</span></div><div><b>${rg.lo}–${rg.hi}</b><span class="tiny muted">${ex.kind === 'hold' ? 'seconds' : 'reps'}</span></div><div><b>${restTxt(rest)}</b><span class="tiny muted">rest</span></div><div><b>${r.kg ? kgLabel(ex, r.kg) : gym ? '—' : 'BW'}</b><span class="tiny muted">${gym ? 'weight' : 'load'}</span></div></div>
      <p class="tiny muted mt-s">For your goal (${(FOCUS[S.profile.focus] || FOCUS.hypertrophy).name}) and level.${ex.load && !gym ? ' Add weight with a backpack once the top of the range is easy.' : ''}</p>` : ''}
    ${r.say && r.say.length ? recHTML(r.status, r.say, 'mt') : ''}
    ${whyHTML(r.why)}
    ${series.length < 2 ? '' : can('records') ? `<h4 class="mt">Estimated 1-rep max</h4>${lineChart(series, { unit: ' kg', h: 120, color: 'var(--accent)' })}` : `<div class="mt">${lockRow('records')}</div>`}
    ${hist.length ? `<h4 class="mt">Recent sessions${best ? ` <span class="tiny muted">· best ${gym && best.kg ? `${best.kg} kg × ${best.v}` : `${best.v}${u}${best.kg ? ` @ +${best.kg} kg` : ''}`}</span>` : ''}</h4>
      <ul class="h-sets">${hist.map(h => `<li><span>${relDay(h.date)}${h.effort ? ` <i class="tiny muted">· ${gym ? RIR[h.effort] : EFFORT[h.effort]}</i>` : ''}${entryRests(h.w, h.e).length ? ` <i class="tiny muted">· Rest ${restTxt(Math.round(median(entryRests(h.w, h.e)) / 5) * 5)}</i>` : ''}</span><span class="muted">${h.sets.map(s => setLabel(ex, s)).join(' · ')}</span></li>`).join('')}</ul>` : '<p class="tiny muted mt">Not logged yet.</p>'}
    ${subs.length ? `<h4 class="mt">${icon('swap', 'xs')} Substitutes</h4><div class="chip-row mt-s">${subs.map(id => `<button class="chip-btn sm" data-act="exInfo" data-ex="${id}">${esc(getEx(id).name)}</button>`).join('')}</div>` : ''}
    ${ex.skill ? '' : `<div class="row gap mt wrap"><button class="btn ${isFav(exId) ? 'primary' : 'soft'} sm" data-act="exFav" data-ex="${exId}">${icon('star', 'xs')} ${isFav(exId) ? 'Favorite' : 'Add to favorites'}</button>
      <button class="btn ${isAvoid(exId) ? 'danger' : 'ghost'} sm" data-act="exAvoid" data-ex="${exId}">${icon('ban', 'xs')} ${isAvoid(exId) ? 'Avoided' : 'Avoid'}</button>
      ${(S.routines || []).length && !can('routines') ? `<button class="btn ghost sm" data-act="openPlans" data-f="routines">Add to routine ${lockTag('routines')}</button>` : (S.routines || []).length ? `<label class="btn ghost sm add-to">${icon('plus', 'xs')} Add to routine<select data-change="exToRoutine" data-ex="${exId}"><option value="">Choose…</option>${S.routines.map(rt => `<option value="${rt.id}">${esc(rt.name)}${rt.plan ? ' (plan)' : ''}</option>`).join('')}</select></label>` : ''}</div>`}
    <button class="btn ghost wide mt" data-act="closeSheet">Close</button></div>`;
}

/* ---------- Records ---------- */
function recordsCards(open = false) {
  const all = exRecords().filter(r => recFilter === 'all' || (recFilter === 'gym' ? isGym(getEx(r.ex)) : !isGym(getEx(r.ex))));
  const prs = S.workouts.slice().reverse().flatMap(w => (w.prs || []).map(p => ({ ...p, date: w.date }))).slice(0, 5);
  const tonnage = totalTonnage();
  return `
    <div class="stats span2"><div class="stat glass"><b>${sum(S.workouts.map(w => (w.prs || []).length))}</b><span>PRs total</span></div><div class="stat glass"><b>${exRecords().length}</b><span>Exercises</span></div>
      <div class="stat glass"><b>${fmtN(tonnage)}</b><span>kg lifted</span></div><div class="stat glass"><b>${fmtN(totalReps())}</b><span>Total reps</span></div></div>
    ${card(`${cardHead('Recent records', '', 'trophy')}${prs.length ? `<ul class="pr-list">${prs.map(p => `<li><span>${esc(p.name || getEx(p.ex)?.name || p.ex)} <span class="tiny muted">· ${relDay(p.date)}</span></span><b>${esc(prText(p))}</b></li>`).join('')}</ul>` : '<p class="tiny muted">Beat a previous best and it lands here.</p>'}`)}
    ${card(`${cardHead('Best per exercise', `<div class="seg sm">${[['all', 'All'], ['gym', 'Gym'], ['bw', 'Bodyweight']].map(([v, l]) => `<button class="${recFilter === v ? 'on' : ''}" data-act="recFilter" data-v="${v}">${l}</button>`).join('')}</div>`, 'chart')}
      ${all.length ? `<details class="more" ${open ? 'open' : ''}><summary class="small">${icon('down', 'xs')} <span>Show ${all.length} exercises</span></summary><ul class="rec-list">${all.map(r => { const ex = getEx(r.ex), gym = isGym(ex) && ex.kind !== 'hold', kp = parseKey(r.key);
        return `<li><button class="fig-tile xs" data-act="exGuide" data-ex="${kp.ex}" data-g="${kp.grip}" data-w="${kp.width}" aria-label="${esc(keyName(r.key))}">${figureSVG(kp.ex, 40, kp)}</button>
          <div class="grow"><p class="small"><b>${esc(keyName(r.key))}</b></p><p class="tiny muted">${r.sessions} session${r.sessions > 1 ? 's' : ''} · last ${relDay(r.last)}</p></div>
          <div class="right-t"><p class="small"><b>${gym ? `${r.best.kg} kg × ${r.best.v}` : `${r.best.v}${unitOf(ex)}${r.best.kg ? ` +${r.best.kg}kg` : ''}`}</b></p>${gym && r.e1 ? `<p class="tiny muted">est. max ${Math.round(r.e1 * 2) / 2} kg</p>` : r.kg && !gym ? `<p class="tiny muted">max load +${r.kg} kg</p>` : ''}</div></li>`; }).join('')}</ul></details>` : '<p class="tiny muted">No records yet.</p>'}`, 'span2')}`;
}

/* ---------- Routine editor ---------- */
function routineEditorHTML() {
  const d = rtDraft;
  if (rtPicking) {
    const q = rtPickQ.toLowerCase(), list = libraryIds(d.items.some(it => getEx(it.ex)?.cal) && !d.items.some(it => getEx(it.ex)?.gym) ? 'cal' : 'gym').map(getEx)
      .filter(ex => ex && !ex.skill && (!rtPickGroup || ex.group === rtPickGroup) && (!q || ex.name.toLowerCase().includes(q)));
    return `<div class="row between center"><h3 class="sheet-title">Add exercise</h3><button class="btn ghost sm" data-act="rtPickClose">Done</button></div>
      <input class="inp" type="search" placeholder="Search…" value="${esc(rtPickQ)}" data-input="rtPickSearch" id="rtPickSearch" data-noautofocus>
      <div class="chip-row mt-s">${[['', 'All'], ...Object.entries(GROUPS).map(([g, G]) => [g, G.name])].map(([v, l]) => `<button class="chip-btn sm ${rtPickGroup === v ? 'on' : ''}" data-act="rtPickGroup" data-v="${v}">${l}</button>`).join('')}</div>
      <ul class="food-pick" id="rtPickList">${list.map(ex => `<li><button data-act="rtPick" data-ex="${ex.id}"><span class="fig-tile xs">${figureSVG(ex.id, 40)}</span><div class="grow"><p>${esc(ex.name)}</p><p class="tiny muted">${esc(GROUPS[ex.group] ? GROUPS[ex.group].name : '')} · ${KIT[ex.kit] || 'Bodyweight'}${hasKit(ex) ? '' : ' · not in your equipment'}</p></div><span class="add-ic">${d.items.some(it => it.ex === ex.id) ? icon('check', 'sm') : icon('plus', 'sm')}</span></button></li>`).join('')}</ul>`;
  }
  const rests = [30, 45, 60, 75, 90, 120, 150, 180, 240];
  return `<div class="row between center"><h3 class="sheet-title">${d.isNew ? 'New routine' : 'Edit routine'}</h3><button class="round-btn glass" data-act="rtCancel" aria-label="Close">${icon('x')}</button></div>
    <label class="field"><span>Name</span><input class="inp" value="${esc(d.name)}" data-input="rtName" placeholder="e.g. Push day"></label>
    ${d.plan ? '<p class="tiny muted mt-s">Part of your plan rotation. Rebuilding the plan replaces it.</p>' : `<label class="row center gap-s mt-s small"><input type="checkbox" ${d.inPlan ? 'checked' : ''} data-change="rtInPlan"> Include in my plan rotation</label>`}
    <ul class="rt-items mt">${d.items.map((it, i) => { const ex = getEx(it.ex); if (!ex) return ''; const subs = ex.skill ? [] : substitutes(it.ex, 6);
      return `<li class="rt-item glass">
        <div class="row center gap-s"><span class="fig-tile xs">${figureSVG(it.ex, 40)}</span>
          <label class="ex-swap grow">${icon('swap', 'xs')}<select data-change="rtSwap" data-i="${i}" aria-label="Swap exercise"><option value="${it.ex}" selected>${esc(ex.name)}</option>${subs.length ? `<optgroup label="Substitutes">${subs.map(id => `<option value="${id}">${esc(getEx(id).name)}</option>`).join('')}</optgroup>` : ''}</select><span class="ex-name small">${esc(ex.name)}</span></label>
          <button class="icon-btn" data-act="rtMove" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${icon('up', 'xs')}</button>
          <button class="icon-btn" data-act="rtDel" data-i="${i}" aria-label="Remove">${icon('trash', 'xs')}</button></div>
        <div class="rt-cfg mt-s">
          <label><span class="tiny muted">Sets</span><span class="num-step sm"><button data-act="rtSets" data-i="${i}" data-d="-1">${icon('minus', 'xs')}</button><b>${it.sets}</b><button data-act="rtSets" data-i="${i}" data-d="1">${icon('plus', 'xs')}</button></span></label>
          <label><span class="tiny muted">${ex.kind === 'hold' ? 'Seconds' : 'Reps'}</span><span class="row center gap-s"><input class="inp xs" type="number" inputmode="numeric" value="${it.lo}" data-change="rtRange" data-i="${i}" data-k="lo" aria-label="Lowest reps">–<input class="inp xs" type="number" inputmode="numeric" value="${it.hi}" data-change="rtRange" data-i="${i}" data-k="hi" aria-label="Highest reps"></span></label>
          <label><span class="tiny muted">Rest</span><select data-change="rtRest" data-i="${i}">${rests.map(s => `<option value="${s}" ${+it.rest === s ? 'selected' : ''}>${s >= 60 ? `${Math.floor(s / 60)}:${pad(s % 60)}` : s + 's'}</option>`).join('')}</select></label>
        </div></li>`; }).join('')}</ul>
    <button class="btn soft wide mt-s" data-act="rtAdd">${icon('plus', 'sm')} Add exercise</button>
    <p class="tiny muted mt-s">~${routineMinutes(d)} min with your rest times.</p>
    <div class="row gap mt">${d.isNew ? '' : `<button class="btn ghost danger-text" data-act="rtDelete">${icon('trash', 'sm')}</button>`}<button class="btn ghost grow" data-act="rtCancel">Cancel</button><button class="btn primary grow" data-act="rtSave">Save</button></div>
    ${d.items.length ? `<button class="btn soft wide mt-s" data-act="rtStart">${icon('play', 'sm')} Save & start</button>` : ''}`;
}
function rerenderRt() { const s = sheetEl(); if (s) { const st = s.scrollTop; s.innerHTML = '<div class="grabber"></div>' + routineEditorHTML(); s.scrollTop = rtPicking ? 0 : st; } }
function itemFor(id) { const ex = getEx(id), rg = ex.gym ? gymRange(ex) : { lo: ex.lo, hi: ex.hi }; return { ex: id, sets: ex.gym ? gymSets(ex) : 3, lo: rg.lo, hi: rg.hi, rest: ex.gym ? gymRest(ex) : S.settings.restSec }; }
function openRoutine(r) {
  rtDraft = r ? { ...JSON.parse(JSON.stringify(r)), inPlan: !!(S.plan && S.plan.days.includes(r.id)) } : { id: 'r' + uid(), name: '', items: [], plan: false, icon: 'edit', isNew: true, inPlan: false };
  rtPicking = false; rtPickQ = ''; rtPickGroup = '';
  openSheet(routineEditorHTML(), { cls: 'tall' });
}
function saveRoutine() {
  const d = rtDraft; if (!d) return null;
  d.name = (d.name || '').trim() || (d.items.length ? `${GROUPS[getEx(d.items[0].ex)?.group]?.name || 'My'} workout` : 'My routine');
  const { isNew, inPlan, ...r } = d; r.edited = true;
  if (!r.plan || !r.desc) r.desc = `${r.items.length} exercises · ~${routineMinutes(r)} min`;
  S.routines = (S.routines || []).filter(x => x.id !== r.id); S.routines.push(r);
  if (!r.plan && S.plan) { const has = S.plan.days.includes(r.id); if (inPlan && !has) { S.plan.days.push(r.id); S.plan.split = 'custom'; } if (!inPlan && has) { S.plan.days = S.plan.days.filter(x => x !== r.id); S.plan.split = 'custom'; } }
  if (!r.plan && inPlan && !S.plan) S.plan = { split: 'custom', built: today(), days: [r.id] };
  rtDraft = null; save(); return r;
}

/* ---------- Training setup (personalization) ---------- */
function setupHTML() {
  const d = setupDraft, gym = d.discipline === 'gym';
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(d[k]) === String(v) ? 'on' : ''}" data-act="setupSet" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const auto = autoSplit(d.schedule.length);
  return `<div class="row between center"><h3 class="sheet-title">Training setup</h3><button class="round-btn glass" data-act="closeSheet" aria-label="Close">${icon('x')}</button></div>
    <p class="small muted">Galeo shapes your plan, rep ranges, rest times and coaching around these answers. Change them any time.</p>
    <div class="setup">
      <label class="field"><span>Discipline</span>${seg('discipline', [['cal', 'Calisthenics'], ['gym', 'Gym / weights']])}</label>
      <div class="field"><span>Goal</span><div class="choice-list sm">${Object.entries(FOCUS).map(([v, F]) => `<button class="choice glass-btn ${d.focus === v ? 'on' : ''}" data-act="setupSet" data-k="focus" data-v="${v}"><b>${F.name}</b><span class="tiny muted">${F.blurb}</span></button>`).join('')}</div></div>
      <label class="field"><span>Experience</span>${seg('experience', [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']])}</label>
      <p class="tiny muted">Beginner: under ~1 year of steady training. Advanced: several years, progress now comes slowly.</p>
      <div class="field"><span>Training days <em>${d.schedule.length}/week</em></span><div class="days-pick">${WEEKDAYS.map(([n, l]) => `<button class="${d.schedule.includes(n) ? 'on' : ''}" data-act="setupDay" data-v="${n}" aria-label="${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][n]}">${l}</button>`).join('')}</div></div>
      <div class="field"><span>Anything to work around?</span><div class="kit-pick">${Object.entries(LIMITS).map(([k, L]) => `<button class="${d.limits.includes(k) ? 'on' : ''}" data-act="setupLimit" data-v="${k}">${d.limits.includes(k) ? icon('check', 'xs') : ''}${L.name}</button>`).join('')}<button class="${d.careful ? 'on' : ''}" data-act="setupCareful">${d.careful ? icon('check', 'xs') : ''}My doctor says take it easy</button></div></div>
      <p class="tiny muted">Galeo leaves out the moves that load those joints. Sharp pain, chest pain or dizziness: stop and see a doctor. This isn't medical advice.</p>
      <label class="field"><span>Session length</span>${seg('sessionMin', [[30, '30'], [45, '45'], [60, '60'], [75, '75'], [90, '90 min']])}</label>
      ${gym ? `<div class="field"><span>Split</span><div class="choice-list sm">${[['auto', { name: `Automatic — ${SPLITS[auto].name}`, blurb: `Best match for ${d.schedule.length} days a week.` }], ...Object.entries(SPLITS)].map(([v, Sp]) => `<button class="choice glass-btn ${d.split === v ? 'on' : ''}" data-act="setupSet" data-k="split" data-v="${v}"><b>${Sp.name}</b><span class="tiny muted">${Sp.blurb}</span></button>`).join('')}</div></div>
      <div class="field"><span>Equipment you have</span><div class="chip-row">${Object.entries(EQUIP_PRESETS).map(([k, P]) => `<button class="chip-btn sm" data-act="setupKitPreset" data-v="${k}">${P.name}</button>`).join('')}</div>
        <div class="kit-pick mt-s">${Object.entries(EQUIP).map(([k, n]) => `<button class="${d.equipment.includes(k) ? 'on' : ''}" data-act="setupKit" data-v="${k}">${d.equipment.includes(k) ? icon('check', 'xs') : ''}${n}</button>`).join('')}</div></div>
      ` : `<div class="field"><span>Equipment you have</span><div class="kit-pick">${['pullbar', 'dipbars', 'dumbbell'].map(k => { const on = k === 'dumbbell' ? d.mix : d.equipment.includes(k); return `<button class="${on ? 'on' : ''}" data-act="setupKit" data-v="${k}">${on ? icon('check', 'xs') : ''}${EQUIP[k]}</button>`; }).join('')}</div></div>
      <p class="tiny muted">With dumbbells, pull, push and full body days get one exercise with weights.</p>`}
      ${!gym ? `<p class="tiny muted">${(S.profile.avoid || []).length} avoided exercises. Open any exercise in the Library and tap Avoid to leave it out.</p>` : `<p class="tiny muted">${(S.profile.prefer || []).length} favorite and ${(S.profile.avoid || []).length} avoided exercises — set them from the Library. Favorites are picked first; avoided ones never appear.</p>`}
    </div>
    <button class="btn primary wide mt" data-act="setupSave">${gym ? 'Save & build my plan' : 'Save'}</button>`;
}
function openSetup() {
  const p = S.profile;
  setupDraft = { discipline: p.discipline, focus: p.focus || 'hypertrophy', experience: p.experience || 'intermediate', schedule: [...trainWeekdays()], sessionMin: p.sessionMin || 60, split: p.split || 'auto', equipment: [...(p.equipment || [])],
    limits: [...(p.limits || [])], careful: !!p.careful, mix: !!p.mix };
  if (!S.flags.care) { S.flags.care = true; save(); }   // asked once; the answer lives here
  if (setupDraft.discipline === 'gym' && !setupDraft.equipment.some(k => ['barbell', 'dumbbell', 'cable', 'machine'].includes(k))) setupDraft.equipment = [...EQUIP_PRESETS.gym.list];
  openSheet(setupHTML(), { cls: 'tall' });
}
function rerenderSetup() { const s = sheetEl(); if (s) { const st = s.scrollTop; s.innerHTML = '<div class="grabber"></div>' + setupHTML(); s.scrollTop = st; } }

/* ---------- Active workout helpers ---------- */
function exOptionsHTML(sel = '', forEntry = null) {
  let o = '';
  if (forEntry) { const subs = substitutes(forEntry, 8); if (subs.length) o += `<optgroup label="Suggested substitutes">${subs.map(id => `<option value="${id}">${esc(getEx(id).name)}</option>`).join('')}</optgroup>`; }
  const gymOpts = () => Object.entries(GROUPS).map(([g, G]) => { const xs = Object.values(GX).filter(x => x.group === g); return xs.length ? `<optgroup label="Gym · ${esc(G.name)}">${xs.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>` : ''; }).join('');
  const calOpts = () => { let c = ''; for (const [, F] of Object.entries(FAMILIES)) c += `<optgroup label="${esc(F.name)}">${F.ladder.map(e => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>`;
    if (can('skills')) for (const [sk, K] of Object.entries(SKILLS)) c += `<optgroup label="Skill · ${esc(K.name)}">${K.steps.map((s, i) => `<option value="sk:${sk}:${i}" ${`sk:${sk}:${i}` === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`; return c; };
  return o + (gymMode() ? gymOpts() + calOpts() : calOpts() + gymOpts());
}
function warmupTip(e, ei) {
  const ex = getEx(e.ex); if (!isGym(ex) || ex.kit !== 'barbell' || ex.mech !== 'C') return '';
  const kg = e.sets[0] && e.sets[0].kg; if (!kg || kg < 40) return '';
  const first = S.active.entries.findIndex(x => { const y = getEx(x.ex); return isGym(y) && y.kit === 'barbell' && y.mech === 'C'; });
  if (first !== ei) return '';
  const w = p => roundLoad(ex, kg * p);
  return `<p class="tiny muted mt-s">${icon('timer', 'xs')} Warm-up: bar × 10 · ${w(.5)} kg × 5 · ${w(.7)} kg × 3 · ${w(.85)} kg × 1</p>`;
}

/* ---------- Actions ---------- */
const TRAIN_ACT = {
  setDisc: d => {
    if (S.profile.discipline === d.v) return;
    S.profile.discipline = d.v;
    if (d.v === 'gym') {
      if (!S.profile.equipment.some(k => ['barbell', 'dumbbell', 'cable', 'machine'].includes(k))) S.profile.equipment = [...EQUIP_PRESETS.gym.list];
      ensurePlan();
      if (!S.flags.gymSetup) { S.flags.gymSetup = true; save(); render(); openSetup(); return; }
    }
    trainTab = 'workouts'; save(); render(); haptic();
  },
  trainSetup: () => openSetup(),
  setupSet: d => { setupDraft[d.k] = d.k === 'sessionMin' ? +d.v : d.v; rerenderSetup(); },
  setupDay: d => { const n = +d.v, s = setupDraft.schedule; setupDraft.schedule = s.includes(n) ? (s.length > 1 ? s.filter(x => x !== n) : s) : [...s, n].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); rerenderSetup(); },
  setupLimit: d => { const l = setupDraft.limits; setupDraft.limits = l.includes(d.v) ? l.filter(x => x !== d.v) : [...l, d.v]; rerenderSetup(); },
  setupCareful: () => { setupDraft.careful = !setupDraft.careful; rerenderSetup(); },
  setupKit: d => {
    if (d.v === 'dumbbell' && setupDraft.discipline !== 'gym') { setupDraft.mix = !setupDraft.mix; if (setupDraft.mix && !setupDraft.equipment.includes('dumbbell')) setupDraft.equipment.push('dumbbell'); rerenderSetup(); return; }
    const e = setupDraft.equipment; setupDraft.equipment = e.includes(d.v) ? e.filter(x => x !== d.v) : [...e, d.v]; rerenderSetup(); },
  setupKitPreset: d => { setupDraft.equipment = [...EQUIP_PRESETS[d.v].list]; rerenderSetup(); },
  setupSave: () => {
    const d = setupDraft, p = S.profile, gymChanged = ['focus', 'experience', 'sessionMin', 'split'].some(k => String(p[k]) !== String(d[k])) || p.schedule?.length !== d.schedule.length || ['equipment', 'limits'].some(k => d[k].join() !== (p[k] || []).join()) || d.careful !== !!p.careful;
    Object.assign(p, { discipline: d.discipline, focus: d.focus, experience: d.experience, schedule: d.schedule, trainDays: d.schedule.length, sessionMin: d.sessionMin, split: d.split, equipment: d.equipment, limits: d.limits, careful: d.careful, mix: d.mix });
    S.flags.gymSetup = true;
    const apply = () => { if (d.discipline === 'gym' && (gymChanged || !S.plan)) rebuildPlan(); closeSheet(); trainTab = 'workouts'; refresh(); toast(`${icon('check', 'xs')} ${d.discipline === 'gym' ? `Plan ready: ${esc(SPLITS[S.plan.split]?.name || 'Custom')}` : 'Saved'}`); };
    if (d.discipline === 'gym' && gymChanged && S.plan && planRoutines().some(r => r.edited)) askConfirm('Rebuild your plan?', 'You edited some plan days. Rebuilding with the new settings replaces them (your own routines stay).', 'Rebuild', apply, false);
    else apply();
  },
  rebuildPlan: () => askConfirm('Rebuild your plan?', 'Galeo picks fresh exercises for every plan day from your settings, equipment and favorites. Your own routines and history stay.', 'Rebuild', () => { rebuildPlan(); refresh(); toast(`${icon('refresh', 'xs')} Plan rebuilt`); }, false),

  /* Routines */
  newRoutine: () => openRoutine(null),
  editRoutine: d => openRoutine(routineById(d.id)),
  rtSets: d => { const it = rtDraft.items[d.i]; it.sets = clamp(it.sets + +d.d, 1, 10); rerenderRt(); },
  rtMove: d => { const i = +d.i, j = i + +d.d, a = rtDraft.items; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; rerenderRt(); },
  rtDel: d => { rtDraft.items.splice(+d.i, 1); rerenderRt(); },
  rtAdd: () => { rtPicking = true; rerenderRt(); },
  rtPickClose: () => { rtPicking = false; rerenderRt(); },
  rtPickGroup: d => { rtPickGroup = d.v; rerenderRt(); },
  rtPick: (d, el) => { if (!rtDraft.items.some(it => it.ex === d.ex)) { rtDraft.items.push(itemFor(d.ex)); SFX.play('toggleOn'); haptic(); } const a = el.querySelector('.add-ic'); if (a) a.innerHTML = icon('check', 'sm'); },
  rtCancel: () => { rtDraft = null; closeSheet(); },
  rtSave: () => { if (!rtDraft.items.length) return toast('Add at least one exercise'); const r = saveRoutine(); closeSheet(); refresh(); toast(`${icon('check', 'xs')} ${esc(r.name)} saved`); },
  rtStart: () => { if (!rtDraft.items.length) return; const r = saveRoutine(); closeSheet(true); startWorkout('r:' + r.id); },
  rtDelete: () => { const id = rtDraft.id; askConfirm('Delete routine?', 'Your workout history stays.', 'Delete', () => {
    S.routines = S.routines.filter(r => r.id !== id); if (S.plan) S.plan.days = S.plan.days.filter(x => x !== id); rtDraft = null; refresh(); }); },

  /* Library & exercise sheet */
  libGroup: d => { libGroup = d.v; render(); },
  libKit: d => { libKit = d.v; render(); },
  libMech: d => { libMech = d.v; render(); },
  libFav: () => { libFav = !libFav; render(); },
  recFilter: d => { recFilter = d.v; render(); },
  exInfo: d => openSheet(exGuideSheet(d.ex), { cls: 'tall' }),
  exFav: d => { const p = S.profile; p.prefer = isFav(d.ex) ? p.prefer.filter(x => x !== d.ex) : [...(p.prefer || []), d.ex]; p.avoid = (p.avoid || []).filter(x => x !== d.ex); save(); render(); sheetEl().innerHTML = '<div class="grabber"></div>' + exGuideSheet(d.ex); haptic(); },
  exAvoid: d => { const p = S.profile; p.avoid = isAvoid(d.ex) ? p.avoid.filter(x => x !== d.ex) : [...(p.avoid || []), d.ex]; p.prefer = (p.prefer || []).filter(x => x !== d.ex); save(); render(); sheetEl().innerHTML = '<div class="grabber"></div>' + exGuideSheet(d.ex); },

  /* Coach actions */
  coachDeload: () => askConfirm('Start a deload week?', 'For 7 days your targets drop about 10% in weight with one set fewer. Then normal progression resumes.', 'Start deload', () => { S.deload = { start: today(), until: addDays(today(), 6) }; refresh(); toast(`${icon('moon', 'xs')} Deload week started`); }, false),
  coachEndDeload: () => { S.deload = null; refresh(); toast('Deload ended — back to progression'); },
  coachDays: d => { const n = +d.v, pat = TRAIN_PATTERNS[n] || TRAIN_PATTERNS[3]; S.profile.trainDays = n; S.profile.schedule = [...pat]; if (gymMode()) { S.profile.split = 'auto'; rebuildPlan(); } refresh(); toast(`${icon('calendar', 'xs')} Planning ${n} days a week`); },
  coachSplit: d => { S.profile.split = d.v; rebuildPlan(d.v); refresh(); toast(`${icon('check', 'xs')} Switched to ${esc(SPLITS[d.v].name)}`); },
  coachAddVol: d => { const r = addVolumeToPlan(d.g); if (!r) return toast('No fitting exercise with your equipment'); refresh(); toast(`${icon('plus', 'xs')} ${r.addedSet ? `+1 set of ${esc(r.ex.name)}` : esc(r.ex.name)} → ${esc(r.routine.name)}`); },
  coachSwap: d => openSheet(exGuideSheet(d.ex), { cls: 'tall' }),
};
const TRAIN_CHG = {
  rtSwap: el => { const it = rtDraft.items[el.dataset.i], n = itemFor(el.value); rtDraft.items[el.dataset.i] = { ...n, sets: it.sets }; rerenderRt(); },
  rtRange: el => { const it = rtDraft.items[el.dataset.i]; it[el.dataset.k] = Math.max(1, +el.value || 1); if (it.lo > it.hi) [it.lo, it.hi] = [it.hi, it.lo]; rerenderRt(); },
  rtRest: el => { rtDraft.items[el.dataset.i].rest = +el.value; rerenderRt(); },
  rtInPlan: el => { rtDraft.inPlan = el.checked; },
  exToRoutine: el => {
    const r = routineById(el.value); if (!r) return;
    if (!r.items.some(it => it.ex === el.dataset.ex)) { r.items.push(itemFor(el.dataset.ex)); r.edited = true; }
    save(); toast(`${icon('check', 'xs')} Added to ${esc(r.name)}`); el.value = '';
  },
};
const TRAIN_INP = {
  libSearch: el => { libQ = el.value; const l = document.getElementById('libList'); if (l) l.innerHTML = libraryListHTML(); },
  rtName: el => { rtDraft.name = el.value; },
  rtPickSearch: el => { rtPickQ = el.value; const tmp = document.createElement('div'); tmp.innerHTML = routineEditorHTML(); document.getElementById('rtPickList').innerHTML = tmp.querySelector('#rtPickList').innerHTML; },
};
