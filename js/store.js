/* GALEO — state, persistence, dates, XP ledger. Data stays on this device (localStorage). */

const STORE_KEY = 'ledger.v1';
const OLD_KEYS = ['ascend.v1'];   // data saved before the app was renamed
let S = null;

/* ---------- Dates (local time) ---------- */
const pad = n => String(n).padStart(2, '0');
function dayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseDay(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }
function daysBetween(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); }
function weekKey(k = dayKey()) { const d = parseDay(k); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return dayKey(d); }
const today = () => dayKey();
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

/* ---------- State ---------- */
function defaultState() {
  return {
    v: 1,
    onboarded: false,
    created: today(),
    profile: { name: '', heightCm: 171, age: 22, sex: 'm', trainDays: 4, bodyGoal: 'gain', activity: 1.7,
      discipline: 'cal', focus: 'hypertrophy', experience: 'intermediate', equipment: ['pullbar', 'dipbars'], sessionMin: 60,
      split: 'auto', schedule: null, prefer: [], avoid: [],
      limits: [],          // what to work around: keys of LIMITS (dayplan.js)
      careful: false,      // told by a doctor to take care: slower progress, nothing very heavy
      mix: false },        // calisthenics with one dumbbell exercise on some days
    goal: null,            // { presetId, type, title, skill?, ex?, target, startValue, start, deadline, why }
    pastGoals: [],
    levels: {},            // family -> ladder index
    workouts: [],          // { id, date, tpl, name, mins, entries:[{ex, status, pk, rest, effort, sets:[{t, v, kg, done, at, go}]}], prs:[], xp } (at, go: seconds, progression.js)
    active: null,          // in-progress workout
    skills: {},            // skillId -> number of steps achieved
    skillLog: [],          // { date, skill, step, value }
    bodyweight: [],        // { date, kg }
    food: {},              // date -> { water: ml, items: [...] }: from the Fuel screen, which left in v1.46. Nothing writes it now;
    customFoods: [],       // it stays in the save (with the kcal/protein/water targets in settings) so the person's log isn't lost
    habits: DEFAULT_HABITS.filter(h => !h.faith).map(({ later, ...h }) => normHabit({ ...h, created: today(), ...(later ? { archived: true } : {}) })),   // Faith mode adds the rest
    habitLog: {},          // date -> [habitId] (yes/no habits)
    habitVals: {},         // date -> {habitId: amount} (amount habits)
    xpLog: {},             // key -> [amount, timestamp, reason]
    claimed: {},           // missionKey -> true
    badges: {},            // achievementId -> date
    chat: [],
    flags: {},
    variants: {},          // exId -> {grip, width} last used
    routines: [],          // { id, name, plan, day, icon, desc, items:[{ex, sets, lo, hi, rest}] }
    plan: null,            // gym plan: { split, built, days:[routineId] } — the rotation
    deload: null,          // { start, until } — a lighter recovery week
    reviews: {},           // id ('w:2026-11-23') -> review snapshot, schema v1 (insights.js)
    seenVersion: '',       // last release shown in What's new (whatsnew.js)
    founder: false,        // used the app before plans existed: Pro for life (plans.js)
    sub: null,             // subscription as Google Play / RevenueCat last reported it (plans.js)
    seenAt: 0,             // the latest time this progress was open (clockSeen): a phone clock behind it pauses XP
    seen: [],              // the days it was open, the last 400 (quit-habit milestones need real days, habits.js)
    settings: { folds: {},   // the cards the person closed: { id: true } (foldable, app.js)
      habitOrder: false,   // true: the person arranged their habits, and S.habits is in that order (habits.js)
      glassMl: 250, restSec: 90, sound: true, waterTarget: 0, kcalTarget: 0, proteinTarget: 0, faith: false,
      theme: { ...THEME_DEFAULTS, colors: {} },
      review: { day: 1, auto: true, week: true, month: true, quarter: true, year: true },   // weekly review day: 0 = Sunday
      music: { enabled: false, source: 'phone', lfUser: '', lfKey: '' },   // 'phone' = any player (Android app); the web uses Last.fm
      notif: { enabled: false, workout: { on: true, time: '17:00' }, water: { on: false, every: 2, from: '08:00', to: '20:00' }, verse: { on: true, time: '07:00' }, habits: true } },
  };
}

/* Copies of progress Galeo replaced or couldn't read. Settings → Your data offers them as a download. */
const RESCUE_KEY = 'ledger.rescue', PREV_KEY = 'ledger.prev';
let loadFailed = '';   // why the saved progress couldn't be opened at start-up (app.js tells the person)
function safetyCopy() { try { return localStorage.getItem(RESCUE_KEY) || localStorage.getItem(PREV_KEY); } catch (e) { return null; } }
function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
    if (!raw) {   // carry over progress from the old name, keep the old copy as a safety net
      for (const k of OLD_KEYS) { raw = localStorage.getItem(k); if (raw) { localStorage.setItem(STORE_KEY, raw); break; } }
    }
    S = raw ? migrate(JSON.parse(raw)) : defaultState();
  } catch (e) {
    console.error(e);
    // Never start over on top of saved progress: the next save would overwrite it. Keep the unreadable copy first.
    if (raw) { try { localStorage.setItem(RESCUE_KEY, raw); } catch (x) { } loadFailed = String((e && e.message) || e); }
    S = defaultState();
  }
}
/* State can come from this device, the cloud or a backup file. Wrong types (a list that isn't a list, a missing
   settings group) would otherwise crash migrate() or a screen, so each one falls back to its default. */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function sanitizeState(s, d) {
  if (!isObj(s)) throw new Error('Not a Galeo save');
  for (const k of Object.keys(d)) {
    if (s[k] === undefined) continue;
    if (Array.isArray(d[k])) s[k] = Array.isArray(s[k]) ? s[k] : d[k];
    else if (isObj(d[k])) s[k] = isObj(s[k]) ? s[k] : d[k];
    else if (d[k] === null && s[k] !== null && !isObj(s[k])) s[k] = null;
  }
  for (const k of ['habits', 'workouts', 'routines', 'bodyweight', 'skillLog', 'customFoods', 'pastGoals', 'chat']) if (Array.isArray(s[k])) s[k] = s[k].filter(isObj);
  if (s.seenAt !== undefined && !(Number.isFinite(s.seenAt) && s.seenAt >= 0)) s.seenAt = 0;
  if (Array.isArray(s.seen)) s.seen = s.seen.filter(x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x)).slice(-400);
  for (const w of s.workouts || []) {
    w.entries = Array.isArray(w.entries) ? w.entries.filter(isObj) : [];
    if (!Array.isArray(w.prs)) w.prs = [];
    for (const e of w.entries) e.sets = Array.isArray(e.sets) ? e.sets.filter(isObj) : [];
  }
  if (isObj(s.food)) for (const [k, f] of Object.entries(s.food)) {
    if (!isObj(f)) delete s.food[k];
    else if (!Array.isArray(f.items)) f.items = [];
  }
  if (isObj(s.settings)) for (const k of Object.keys(d.settings)) if (isObj(d.settings[k]) && s.settings[k] !== undefined && !isObj(s.settings[k])) s.settings[k] = d.settings[k];
  return s;
}
/* Plans (and the Founder status that came with them) started on 2026-11-24, v1.13. A save "started before" when its first
   XP or its first workout is older than that. Used for the Founder status of a copy that comes from outside (plans.js). */
const PLANS_SINCE = Date.parse('2026-11-25T00:00:00');
function earlyUser(s) {
  let first = Infinity;
  if (s && s.xpLog && typeof s.xpLog === 'object') for (const v of Object.values(s.xpLog)) if (Array.isArray(v) && v[1] > 0) first = Math.min(first, v[1]);
  if (s && Array.isArray(s.workouts)) for (const w of s.workouts) { const t = w && w.date ? Date.parse(w.date + 'T12:00:00') : NaN; if (t > 0) first = Math.min(first, t); }
  return first < PLANS_SINCE;
}
function migrate(s) {
  const d = defaultState();
  sanitizeState(s, d);
  // Faith mode came later (v1.12): anyone who already used the app keeps the faith content they had
  if (s.settings && s.settings.faith === undefined) s.settings.faith = !!s.onboarded;
  // Plans came in v1.13: everyone who already used the app is a Founder (Pro for life). Only a save that really started
  // before then: a backup with the field taken out (or a new save made to look old by deleting it) no longer becomes one.
  if (s.founder === undefined) s.founder = !!s.onboarded && earlyUser(s);
  // v1.37.3: the days the app was open start from the days that earned XP, so milestones already on their way aren't delayed
  const seedSeen = s.seen === undefined;
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  if (seedSeen && isObj(s.xpLog)) {
    const days = new Set(); let last = 0;
    for (const v of Object.values(s.xpLog)) if (Array.isArray(v) && v[1] > 0) { days.add(dayKey(new Date(v[1]))); last = Math.max(last, v[1]); }
    const t = dayKey(), isDay = k => /^\d{4}-\d\d-\d\d$/.test(k) && k <= t;   // and the days with habits, amounts or a workout logged
    for (const o of [s.habitLog, s.habitVals]) if (isObj(o)) for (const k of Object.keys(o)) if (isDay(k)) days.add(k);
    if (Array.isArray(s.workouts)) for (const w of s.workouts) if (w && isDay(w.date)) days.add(w.date);
    s.seen = [...days].sort().slice(-400); s.seenAt = Math.min(last, Date.now());
  }
  s.settings = { ...d.settings, ...s.settings };
  s.settings.theme = { ...d.settings.theme, ...(s.settings.theme || {}) };
  if (!THEMES[s.settings.theme.preset]) s.settings.theme.preset = THEME_DEFAULTS.preset;   // a palette that no longer exists (Focus and Quiet, removed in v1.19)
  s.profile = { ...d.profile, ...s.profile };
  for (const k of ['limits', 'prefer', 'avoid', 'equipment']) if (!Array.isArray(s.profile[k])) s.profile[k] = d.profile[k];
  s.habitVals = s.habitVals || {};
  for (const h of s.habits) {
    const def = DEFAULT_HABITS.find(x => x.id === h.id);
    if (!h.cat) h.cat = def ? def.cat : 'body';
    if (def && h.id === 'water' && h.name === 'Hit water goal') h.name = def.name;
  }
  S = s; waterFromFuel(s); s.habits.forEach(normHabit);   // types, schedules, time of day (habits.js)
  return s;
}
/* v1.46: "Drink water" used to fill in by itself from the Fuel screen. It becomes a normal amount habit in glasses, with the
   goal it had and its history. Runs once: afterwards the habit has no `auto`. */
function waterFromFuel(s) {
  const h = s.habits.find(x => x.auto === 'water'); if (!h) return;
  const st = s.settings, glass = st.glassMl >= 50 ? +st.glassMl : 250;
  const ml = +st.waterTarget > 0 ? +st.waterTarget : Math.round(((latestWeight() || 61) * 35 + 500) / 250) * 250;
  delete h.auto;
  Object.assign(h, { type: 'count', unit: 'glasses', step: 1, target: Math.max(1, Math.round(ml / glass)) });
  let logged = false;
  for (const [k, f] of Object.entries(s.food)) {
    if (!(f.water > 0) || !/^\d{4}-\d\d-\d\d$/.test(k)) continue;
    logged = true;
    const day = isObj(s.habitVals[k]) ? s.habitVals[k] : (s.habitVals[k] = {});
    if (day[h.id] === undefined) day[h.id] = Math.round(f.water / glass * 100) / 100;
  }
  if (!logged && !can('habits')) h.archived = true;   // Free never showed it: it doesn't take one of the five places now
}
let saveTimer = null;
/* Every save stamps the state; the cloud layer (if signed in) pushes it a few seconds later */
/* Always moves forward, even if another device's clock is ahead of this one */
const stampNow = () => Math.max(Date.now(), (S.updatedAt || 0) + 1);
function save() {
  S.updatedAt = stampNow();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
    catch (e) { console.error(e); toast('Could not save — device storage may be full'); }
  }, 120);
  if (typeof Cloud !== 'undefined') Cloud.schedulePush();
  if (typeof Native !== 'undefined') try { Native.sync(); } catch (e) { console.warn(e); }
}
/* bump=false is used when applying a copy from the cloud, so it isn't sent straight back */
function saveNow(bump = true) {
  if (bump) S.updatedAt = stampNow();
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { console.error(e); }
  if (bump && typeof Cloud !== 'undefined') Cloud.schedulePush();
}

/* ---------- XP & levels ---------- */
const xpForLevel = n => 50 * n * (n - 1);               // cumulative XP needed to reach level n
const levelFromXP = xp => Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * xp) / 50)) / 2));
function totalXP() { let t = 0; for (const v of Object.values(S.xpLog)) t += v[0]; return t; }
function levelInfo(xp = totalXP()) {
  const lvl = levelFromXP(xp), cur = xpForLevel(lvl), next = xpForLevel(lvl + 1);
  return { lvl, xp, into: xp - cur, need: next - cur, pct: (xp - cur) / (next - cur), title: titleFor(lvl) };
}
function titleFor(lvl) { let t = TITLES[0][1]; for (const [l, name] of TITLES) if (lvl >= l) t = name; return t; }

/* ---------- The phone's clock (v1.37.3) ----------
   XP is given by the phone's date, so moving the date forward and back used to earn the same kind of day again and
   again, and a "No sugar" habit could collect every milestone up to a year at once. Galeo remembers the latest time it
   was open (seenAt) and the days it was open (seen). A clock more than a day behind seenAt (travel stays inside that
   day) earns no XP until real time catches up; Today says so and offers "Use today's date" (clockReset, app.js). */
const CLOCK_SLACK = 864e5;
function clockSeen() {
  if (!S) return;
  const now = Date.now(), k = today();
  if (now > (S.seenAt || 0)) S.seenAt = now;
  if (now >= S.seenAt - CLOCK_SLACK && !S.seen.includes(k)) { S.seen.push(k); if (S.seen.length > 400) S.seen.splice(0, S.seen.length - 400); }
}
const clockBehind = () => !!S && Date.now() < (S.seenAt || 0) - CLOCK_SLACK;
const seenSince = t => { const k = dayKey(new Date(t)); let n = 0; for (const d of S.seen) if (d >= k) n++; return n; };

/* Returns XP actually gained (0 if this key was already rewarded, or the clock is behind). */
function addXP(key, amt, why) {
  if (S.xpLog[key]) return 0;
  clockSeen(); if (clockBehind()) return 0;
  const before = levelFromXP(totalXP());
  S.xpLog[key] = [amt, Date.now(), why];
  const after = levelFromXP(totalXP());
  if (typeof onXP === 'function') onXP(amt, why, after > before ? after : 0);
  return amt;
}
function removeXP(key) { if (S.xpLog[key]) { delete S.xpLog[key]; return true; } return false; }
function xpOnDay(k) { let t = 0; for (const v of Object.values(S.xpLog)) if (dayKey(new Date(v[1])) === k) t += v[0]; return t; }

/* ---------- Common selectors ---------- */
/* What a body can measure: [least, most]. The welcome, the profile and the weigh-in all read it */
const BODY_LIMITS = { age: [10, 99], height: [120, 250], weight: [30, 200] };
const inBody = (k, v) => +v >= BODY_LIMITS[k][0] && +v <= BODY_LIMITS[k][1];
function latestWeight() { const b = S.bodyweight; return b.length ? b[b.length - 1].kg : null; }
function workoutsOn(k) { return S.workouts.filter(w => w.date === k); }
function familyLevel(fam) {
  if (S.levels[fam] === undefined) S.levels[fam] = 0;
  return Math.min(S.levels[fam], FAMILIES[fam].ladder.length - 1);
}
function currentEx(fam) { return FAMILIES[fam].ladder[familyLevel(fam)]; }
