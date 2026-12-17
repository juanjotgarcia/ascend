/* GALEO — the workout of the day: which exercises, for whom and why (what to do on each one: js/progression.js).

   Which day: the one left the longest (rotation), unless its muscles worked hard yesterday and another day is ready.
   Which exercises: the day's movements at the person's step, changed for what they have (equipment), what they want to
   leave out (avoided), what hurts (profile.limits), how long they have (sessionMin) and what they are after (goal).
   Also here: what the whole workout is for (dayAim) and what a goal can realistically become (goalReach, milestones). */

/* ---------- What to work around ----------
   Not a diagnosis and not rehab: these movements simply stay out of the workouts Galeo builds. */
const LIMITS = {
  shoulder: { name: 'Shoulders',        pats: ['vpress', 'dip', 'ipress', 'fraise', 'raise'], ids: ['g_upright_row', 'archer_pullup', 'oap_neg'], skills: ['muscleup', 'handstand', 'planche', 'backlever', 'flag'] },
  elbow:    { name: 'Elbows or wrists', pats: ['dip', 'tri', 'forearm'], ids: ['archer_pushup', 'pp_pushup', 'diamond_pushup', 'oa_incline_pushup', 'archer_pullup', 'oap_neg', 'g_preacher', 'g_front_squat', 'wall_hspu', 'deficit_hspu', 'wall_hs_neg'], skills: ['muscleup', 'handstand', 'planche', 'frontlever', 'flag'] },
  knee:     { name: 'Knees',            pats: ['squat', 'lunge', 'kext'], ids: ['nordic', 'nordic_neg'], skills: ['pistol'] },
  back:     { name: 'Lower back',       pats: ['hinge', 'backext'], ids: ['g_bb_row', 'g_back_squat', 'g_front_squat', 'g_ohp', 'df_neg', 'dragon_flag', 'g_woodchop'], skills: [] },
};
const isRisky = ex => (S.profile.limits || []).some(l => LIMITS[l] && (ex.skill ? LIMITS[l].skills.includes(ex.skill) : LIMITS[l].pats.includes(ex.pat) || LIMITS[l].ids.includes(ex.id)));
const fitsMe = ex => !!ex && hasKit(ex) && !isAvoid(ex.id) && !isRisky(ex);

/* ---------- Which day ---------- */
/* Muscles with 6 or more sets today or yesterday: not ready for another hard day */
function tiredGroups() {
  const from = addDays(today(), -1), o = {};
  for (let i = S.workouts.length - 1; i >= 0 && S.workouts[i].date >= from; i--) for (const e of S.workouts[i].entries) {
    const n = doneSets(e).length; if (n) for (const [g, f] of Object.entries(exGroups(e.ex))) if (f === 1) o[g] = (o[g] || 0) + n;
  }
  return Object.keys(o).filter(g => o[g] >= 6);
}
/* Less than half of the day's main muscles are tired */
function dayRested(ids, tired = tiredGroups()) {
  if (!tired.length) return true;
  const g = [...new Set(ids.flatMap(id => Object.entries(exGroups(id)).filter(([, f]) => f === 1).map(([x]) => x)))];
  return g.filter(x => tired.includes(x)).length < g.length / 2;
}
/* Days in the order they were left (never done first, then the plan's own order), the first one that is ready */
function pickDay(days, lastOf, idsOf) {
  const order = [...days].sort((a, b) => lastOf(a) - lastOf(b)), tired = tiredGroups();
  return order.find(d => dayRested(idsOf(d), tired)) || order[0] || null;
}

/* ---------- Which exercises (calisthenics; the gym plan is built in gym.js) ---------- */
const GOAL_SUPPORT = { muscleup: ['vpull', 'dip'], handstand: ['vpush', 'core'], frontlever: ['hrow', 'core'], planche: ['hpush', 'dip'], lsit: ['core', 'dip'], pistol: ['squat', 'hinge'], backlever: ['hrow', 'core'], flag: ['vpull', 'core'] };
const MIX_EXTRA = { pull: 'curl', push: 'raise', full: 'curl' };       // "a bit of both": one dumbbell exercise on these days
const lastOfEx = id => S.workouts.findLastIndex(w => w.entries.some(e => e.ex === id && doneSets(e).length));
/* A movement's exercise for this person: their step, else the nearest easier one that fits, else one step up */
function famEx(fam) {
  const L = FAMILIES[fam].ladder.map(x => EX[x.id]), lv = familyLevel(fam);
  for (let i = lv; i >= 0; i--) if (fitsMe(L[i])) return L[i];
  return fitsMe(L[lv + 1]) ? L[lv + 1] : null;
}
const itemMinutes = (sets, rest) => sets * (rest + 40) / 60 + 1.5;
/* [{ ex, sets? }] for a template. `sets` only when the session is too long and the exercise has to be shorter. */
function calDay(tpl) {
  const T = TEMPLATES[tpl], out = [], add = (ex, front) => { if (ex && !out.some(x => x.ex === ex.id)) out[front ? 'unshift' : 'push']({ ex: ex.id }); };
  const g = S.goal, aim = g && g.type === 'reps' ? EX[g.ex] : null;
  for (const fam of T.fams) {
    let ex = famEx(fam);
    // The goal is 20 pull-ups and the person already trains a harder kind: take turns, so the goal keeps moving
    if (aim && ex && aim.fam === fam && aim.step < ex.step && fitsMe(aim) && lastOfEx(aim.id) <= lastOfEx(ex.id)) ex = aim;
    add(ex);
  }
  if (out.length < 3) for (const fam of ['hpush', 'hrow', 'squat', 'core', 'hinge']) if (out.length < 3) add(famEx(fam));
  if (S.profile.mix && MIX_EXTRA[tpl]) add(pickFor(MIX_EXTRA[tpl]));
  // A skill goal gets its drill first, while fresh, on the days that help it and at most every second day
  const sk = goalSkill();
  if (sk && can('skills') && GOAL_SUPPORT[sk].some(f => T.fams.includes(f))) {
    const st = S.skills[sk] || 0, drill = SKILLS[sk].steps[st] ? getEx(`sk:${sk}:${st}`) : null;
    const recent = S.workouts.some(w => w.date >= addDays(today(), -1) && w.entries.some(e => e.ex.startsWith(`sk:${sk}:`)));
    if (drill && !recent && !isRisky(drill)) add(drill, true);
  }
  // Fit the time: first fewer sets of the small exercises, then the last exercise goes
  const mins = S.profile.sessionMin || 60, total = () => 6 + sum(out.map(x => itemMinutes(x.sets || 3, restBase(getEx(x.ex)))));
  while (total() > mins + 5) {
    const small = out.findLast(x => !x.sets && getEx(x.ex).mech === 'I');
    if (small) small.sets = 2; else if (out.length > 3) out.pop(); else { const x = out.findLast(y => !y.sets); if (!x) break; x.sets = 2; }
  }
  return out;
}

/* ---------- What today is for ---------- */
const FOCUS_AIM = { strength: 'Get stronger', hypertrophy: 'Build muscle', endurance: 'Last longer', general: 'Get fitter' };
function dayAim(w) {
  const E = w.entries.filter(e => getEx(e.ex)); if (!E.length) return '';
  const of = (...st) => E.filter(e => st.includes(e.status)), names = l => entryName(l[0]);   // one name: the first exercise, the one that matters most
  if (of('deload').length) return 'A light week. Move well and recover.';
  if (of('return').length * 2 >= E.length) return 'Ease back in. A bit less than before your break, with clean reps.';
  if (of('new').length === E.length) return 'Find your starting point. Stop every set with 2 reps left and rate it.';
  if (of('recover').length) return `Recover on ${names(of('recover'))} and keep the rest going.`;
  if (of('even').length) return `Even sets on ${names(of('even'))}: start slower and finish strong.`;
  if (of('load', 'levelup').length) return `A harder step on ${names(of('load', 'levelup'))}.`;
  const grow = of('progress', 'build', 'top');
  if (grow.length) return `${FOCUS_AIM[S.profile.focus] || FOCUS_AIM.general}: a little more work on ${names(grow)}.`;
  return 'Repeat your last numbers and own every rep.';
}

/* ---------- Time, as this person really takes it ---------- */
const workoutEst = w => 6 + sum(w.entries.map(e => itemMinutes(e.sets.length, e.rest || S.settings.restSec)));
function paceFactor() {
  const r = S.workouts.slice(-8).filter(w => w.mins >= 10 && w.entries.length >= 2).map(w => w.mins / workoutEst(w));
  return r.length >= 3 ? clamp(median(r), .7, 1.5) : 1;
}

/* ---------- Goals: what is realistic by a date ---------- */
const HORIZONS = [[8, '8 weeks'], [13, '90 days'], [26, '6 months'], [52, '12 months']];
/* Where a goal can get in that many weeks. Cautious averages that slow down with experience and with time. */
function goalReach(type, ex, start, weeks) {
  const lv = expLv(), w = weeks <= 13 ? weeks : 13 + (weeks - 13) * .65;
  if (type === 'reps') return Math.max(start + 2, Math.round(start + w * Math.max(.4, start * .03) * { 1: 1, 2: .65, 3: .4 }[lv]));
  if (type === 'lift') { const from = start || e1rm(startGuess(getEx(ex)), 8) || 20; return Math.round(from * (1 + w * { 1: .02, 2: .008, 3: .004 }[lv]) / 2.5) * 2.5; }
  return start;
}
/* Body weight: about 0.2 kg a week up, 0.4 kg a week down */
const weightReach = (kg, goal, weeks) => Math.round(goal === 'cut' ? Math.max(kg * .85, kg - .4 * weeks) : Math.min(kg * 1.12, kg + .2 * weeks));
/* Four points between the start and the goal: [{ v, date }] */
function goalMilestones(g = S.goal) {
  if (!g || !g.deadline || g.target === g.startValue) return [];
  const days = daysBetween(g.start, g.deadline), span = g.target - g.startValue, step = g.type === 'weight' ? 10 : 1;
  const n = g.type === 'skill' ? Math.abs(span) : Math.min(4, Math.max(1, Math.floor(Math.abs(span) * step)));
  return Array.from({ length: n }, (_, i) => ({ v: Math.round((g.startValue + span * (i + 1) / n) * step) / step, date: addDays(g.start, Math.round(days * (i + 1) / n)) }));
}
function goalNext(g = S.goal) {
  const gp = goalProgress(g); if (!gp || gp.pct >= 1) return null;
  const up = g.target >= g.startValue;
  return goalMilestones(g).find(m => up ? m.v > gp.cur : m.v < gp.cur) || null;
}
