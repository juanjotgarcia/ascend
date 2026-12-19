/* GALEO — full plan comparison: every paid feature as a small live screen you can touch (v1.20.0).

   Nothing here is a drawing or an image. Each preview calls the app's own screen code (viewFuel, missionsCard,
   coachTab…) with an example person's data, so it always matches the real screen: same parts, colors and language,
   in every future version too. That example person lives only in memory:
   - demoBase() builds about ten weeks of training, habits and meals, as data, once a day.
   - Showcase.run() swaps S (and the few globals the screens read) for the example, calls the screen code and puts
     everything back, all in one go. Nothing of the example can reach the person's save, XP, reminders or the cloud.
   - demoHTML() renames data-act to x-data-act, so a tap in a preview can't reach the app's real actions. Each scene
     answers its own taps (acts) by changing the example and drawing the screen again.

   A scene: { id, f: feature in FEATURES (its plan and label come from there), say: headline, hint, view(v) → HTML,
   ctrl(v) → controls above the screen, acts, skin(v) → colors, play: [[ms, 'tap' | 'to', selector] …] }. `play` runs
   once when the page settles, and stops at the first touch. Moving a feature to another plan moves its scene too.

   Speed: pages scroll with native scroll snapping; only the current page and its neighbors have content; what moves
   is transform and opacity, and nothing loops. */

/* ---------- The example person ---------- */
let demoDay = '', demoJSON = '', demoSeq = 0;
function demoBase() {
  if (demoDay !== today()) { demoJSON = JSON.stringify(demoState()); demoDay = today(); }
  return demoJSON;
}
function demoState() {
  const t = today(), ago = n => addDays(t, -n), now = Date.now(), luck = (s, pct) => hashStr(s) % 100 < pct;
  const D = { ...defaultState(), onboarded: true, founder: true, created: ago(90), updatedAt: -1 };
  Object.assign(D.profile, { name: S.profile.name || 'Alex', heightCm: 175, age: 24, trainDays: 4, schedule: [1, 2, 4, 5], activity: 1.5, equipment: Object.keys(EQUIP) });
  D.settings.faith = false; D.settings.music.enabled = true;

  // Habits: more of them than the Free plan holds
  const h = (id, name, icon, cat, tod, pct, more = {}) => ({ pct, h: normHabit({ id, name, icon, cat, tod, created: ago(90), ...more }) });
  const list = [h('sleep', 'Slept 7+ hours', 'moon', 'body', 'morning', 88), h('d_cold', 'Cold shower', 'drop', 'body', 'morning', 74),
    h('d_read', 'Read a book', 'book', 'mind', 'evening', 82, { type: 'count', target: 20, unit: 'pages', step: 5 }),
    h('train', 'Train or practice a skill', 'bolt', 'body', 'any', 0, { auto: 'train' }), h('stretch', 'Stretch / mobility 10 min', 'leaf', 'body', 'evening', 70),
    h('water', 'Drink water', 'drop', 'fuel', 'any', 0, { auto: 'water' }), h('d_journal', 'Journal', 'edit', 'mind', 'evening', 78),
    h('d_walk', 'Walk', 'mountain', 'body', 'any', 66, { type: 'count', target: 8000, unit: 'steps', step: 1000 }), h('grateful', 'Gratitude: 3 things', 'heart', 'mind', 'evening', 80)];
  D.habits = list.map(x => x.h);
  for (let n = 89; n >= 0; n--) for (const { h: x, pct } of list) {
    const k = ago(n), done = n && (n < 6 && pct > 75 || luck(x.id + n, pct));
    if (x.type === 'count' && !x.auto) (D.habitVals[k] = D.habitVals[k] || {})[x.id] = done ? x.target : Math.round(x.target / x.step * .5) * x.step;
    else if (!x.auto && (done || (!n && x.id === 'sleep'))) (D.habitLog[k] = D.habitLog[k] || []).push(x.id);
  }
  D.habits.push(normHabit({ id: 'd_quit', name: 'No sugar & sweets', type: 'quit', icon: 'ban', cat: 'fuel', created: ago(40), quitStart: now - 40 * 864e5,
    slips: [{ t: now - 23.4 * 864e5, trigger: 'Stress', note: '' }], urges: { [ago(3)]: 2, [ago(1)]: 1, [t]: 1 } }));

  // Food and water: about 2,700 kcal a day, part of today already logged
  const item = (id, qty, meal) => { const f = FOODS.find(x => x.id === id); return { id: id + meal, foodId: id, name: f.name, unit: f.unit, qty, kcal: f.kcal * qty, p: f.p * qty, meal }; };
  for (let n = 63; n > 0; n--) { const q = .88 + (hashStr('f' + n) % 25) / 100; D.food[ago(n)] = { water: 2000 + (hashStr('w' + n) % 6) * 250, items: [{ id: 'a', name: '', kcal: 780 * q, p: 38 * q, qty: 1, meal: 'Breakfast' }, { id: 'b', name: '', kcal: 1050 * q, p: 52 * q, qty: 1, meal: 'Lunch' }, { id: 'c', name: '', kcal: 870 * q, p: 40 * q, qty: 1, meal: 'Dinner' }] }; }
  D.food[t] = { water: 1250, items: [item('egg', 3, 'Breakfast'), item('arepa', 2, 'Breakfast'), item('milk', 1, 'Breakfast'), item('chicken', 1.5, 'Lunch'), item('rice', 1.5, 'Lunch'), item('beans', 1, 'Lunch')] };

  // Ten weeks of training that gets a little harder every week
  D.levels = { vpull: 3, hrow: 1, hpush: 3, dip: 2, vpush: 0, squat: 1, hinge: 1, core: 1, calves: 0 };
  const day = { 1: 'push', 2: 'pull', 4: 'legs', 5: 'full' }, lift = { push: ['g_bench_bb', 50], pull: ['g_deadlift', 80], legs: ['g_back_squat', 65] }, best = {};
  for (let n = 69; n >= 0; n--) {
    const k = ago(n), tpl = day[parseDay(k).getDay()], wk = Math.floor((69 - n) / 7);
    if (!tpl || (n > 8 && hashStr('skip' + n) % 9 === 0)) continue;
    const prs = [], entries = TEMPLATES[tpl].fams.map(f => {
      const ex = FAMILIES[f].ladder[D.levels[f]], v = Math.min(ex.hi, Math.round(ex.lo + (ex.hi - ex.lo) * (wk + 1) / 10));
      if (best[ex.id] && v > best[ex.id] && wk % 3 === 0) prs.push({ ex: ex.id, key: ex.id, name: ex.name, v, kind: ex.kind });
      best[ex.id] = Math.max(best[ex.id] || 0, v);
      return { ex: ex.id, effort: 2 + (hashStr(f + n) % 4 === 0 ? 1 : 0), sets: [v, v, wk > 8 ? v : v - 1].map(x => ({ t: x, v: x, kg: 0, done: true })), ...(ex.vary ? { grip: 'over', width: 'medium' } : {}) };
    });
    if (lift[tpl]) {
      const [ex, kg0] = lift[tpl], kg = kg0 + [0, 2.5, 2.5, 5, 7.5, 7.5, 10, 12.5, 12.5, 15][wk] * (tpl === 'push' ? 1 : 2);
      if (best[ex] && kg > best[ex]) prs.push({ ex, key: ex, name: getEx(ex).name, v: kg, reps: 8, kind: 'kg' });
      best[ex] = Math.max(best[ex] || 0, kg);
      entries.unshift({ ex, effort: 2, sets: [8, 8, 7].map(v => ({ t: 8, v, kg, done: true })) });
    }
    D.workouts.push({ id: 'd' + n, date: k, tpl, name: TEMPLATES[tpl].name, mins: 46 + hashStr('m' + n) % 18, xp: 110 + prs.length * 25, prs, entries });
  }

  // Skills, quest, weigh-ins and XP
  D.skills = { muscleup: 3, handstand: 3, lsit: 2, frontlever: 1, pistol: 2 };
  for (const [n, v] of [[20, 4], [13, 6], [6, 9], [2, 12]]) D.skillLog.push({ date: ago(n), skill: 'handstand', step: 3, value: v });
  D.goal = { presetId: 'g_handstand', type: 'skill', skill: 'handstand', title: 'Freestanding Handstand', start: ago(40), deadline: addDays(t, 44), why: '', tests: [], target: SKILLS.handstand.steps.length, startValue: 1 };
  for (let n = 63; n >= 0; n -= 7) D.bodyweight.push({ date: ago(n), kg: Math.round((66 + (63 - n) * .028) * 10) / 10 });
  for (let n = 60; n >= 0; n--) D.xpLog['water:' + ago(n)] = [n ? 70 + hashStr('x' + n) % 50 : 60, parseDay(ago(n)).getTime() + 9 * 36e5, 'Water goal reached'];
  delete D.xpLog['water:' + t]; D.xpLog['weigh:' + t] = [60, now, 'Weekly weigh-in'];
  return D;
}

/* The globals the screens read besides S. demoVars() returns them; demoVars(list) sets them. */
function demoVars(v) {
  if (v) { [habitMonth, habitDay, missionTab, insKind, insAt, insStripDone, recFilter, fuelDay, rtDraft, rtPicking] = v; Object.assign(HZ, v[10]); }
  return [habitMonth, habitDay, missionTab, insKind, insAt, insStripDone, recFilter, fuelDay, rtDraft, rtPicking, { ...HZ }];
}
function demoStart() {
  const t = today(), month = (parseDay(t).getDate() < 12 ? addDays(t.slice(0, 8) + '01', -1) : t).slice(0, 7);   // early in a month the last one says more
  const it = (ex, sets, lo, hi, rest) => ({ ex, sets, lo, hi, rest });
  return [month, t, 'daily', 'week', addDays(t, -7), true, 'all', t,
    { id: 'd_rt', name: LANG === 'es' ? 'Mi día de torso' : 'My upper body day', icon: 'edit', plan: false, inPlan: true, items: [it('pullup', 4, 5, 10, 120), it('g_bench_bb', 3, 6, 10, 120), it('dip', 3, 6, 12, 90), it('g_lateral', 3, 10, 15, 60)] }, false,
    { zoom: 'year', off: 0, day: '', allDay: '', allOff: 0, trend: 'w', pt: -1, allTrend: 'w', allPt: -1 }];
}
/* Taps and typing in a preview stay in the preview, and its ids never clash with the real screen behind it */
const demoHTML = html => html.replace(/ data-(act|go|change|input|enter|count|nowplaying|quit-clock)(?=[="\s>])/g, ' x-data-$1')
  .replace(/(<(?:div|span|input|section|ul|button|p|label|select|b)\b[^>]*?) id="[^"]*"/g, '$1');

/* ---------- Album covers for the music scene (made here, read by the same color code as real covers) ---------- */
const demoCovers = [['#ff5e3a', '#ffb347', '#3a0d2e'], ['#1fd1c1', '#2667ff', '#071a3a'], ['#c04bff', '#ff4b8b', '#1a0733']].map(([a, b, c]) => ({
  art: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="96" height="96" fill="${c}"/><circle cx="62" cy="36" r="30" fill="url(#g)"/><path d="M0 74 C24 54 46 92 96 62 V96 H0 Z" fill="${a}" opacity=".85"/></svg>`),
  pal: null,
}));
const demoPalette = n => demoCovers[n].pal ? Promise.resolve() : paletteFrom(demoCovers[n].art).then(p => { demoCovers[n].pal = p; }).catch(() => { demoCovers[n].pal = {}; });

/* ---------- Scenes ---------- */
const demoToggle = (list, id) => { const i = list.indexOf(id); i < 0 ? list.push(id) : list.splice(i, 1); return i < 0 ? 'toggleOn' : 'toggleOff'; };
const demoPop = (el, n = 16) => { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, n); };
const demoLog = {   // the habit buttons, shared by the habit scenes
  toggleHabit: (D, d) => demoToggle(D.habitLog[today()] || (D.habitLog[today()] = []), d.id),
  habitInc: (D, d) => { const h = D.habits.find(x => x.id === d.id); setHabitValue(h, habitValue(h) + (d.n ? +d.n : (h.step || 1) * (+d.d || 1)), today()); return 'tap'; },
  habitWater: D => { foodDay().water += D.settings.glassMl; return 'water'; },
};
const SHOW = [
  { id: 'habits', f: 'habits', say: 'Room for your whole routine', hint: 'Tap a circle to check it off', acts: demoLog,
    view: () => { const rows = buildDue().map((h, i) => habitRow(h, today(), i)); rows.splice(FREE_HABITS, 0, `<p class="sc-limit"><span>Free: up to ${FREE_HABITS}</span></p>`); return `<div class="hlist">${rows.join('')}</div>`; },
    play: [[700, 'tap', '[data-hid=d_cold] .hring'], [1700, 'tap', '[data-hid=d_read] .hring'], [2600, 'to', '[data-hid=d_walk]'], [3500, 'tap', '[data-hid=d_journal] .hring'], [4400, 'tap', '[data-hid=grateful] .hring']] },
  { id: 'habitStats', f: 'habitStats', say: 'Know which habits stick', hint: 'Switch to Month, or touch the line', start: { h: 'd_read' },
    view: v => habitSheet(v.h),
    acts: { ...demoLog, hzGo: (D, d, el, p) => { p.v.h = d.id; HZ.day = ''; HZ.pt = -1; }, hzZoom: (D, d) => { HZ.zoom = d.v; }, hzTrend: (D, d) => { HZ.trend = d.v; HZ.pt = -1; }, hzPt: (D, d) => { HZ.pt = +d.i; }, hzDay: (D, d) => { HZ.day = d.k; },
      habitMonth: (D, d) => { const [y, m] = habitMonth.split('-').map(Number), n = dayKey(new Date(y, m - 1 + +d.d, 1)).slice(0, 7); if (n <= today().slice(0, 7)) habitMonth = n; } },
    play: [[700, 'tap', '[aria-label=More], [aria-label=Más]'], [1800, 'to', '.hz-map'], [3200, 'to', '.hz-area'], [4200, 'tap', '[data-v=m]'], [5200, 'to', '.hz-week']] },
  { id: 'quit', f: 'quit', say: 'Every clean minute counts', hint: 'Tap “I resisted an urge”',
    view: () => quitSheet(S.habits.find(h => h.id === 'd_quit')),
    acts: { urge: D => { const u = D.habits.find(h => h.id === 'd_quit').urges; u[today()] = (u[today()] || 0) + 1; return 'toggleOn'; } },
    tick: p => { const h = p.state.habits.find(x => x.id === 'd_quit'); p.demo.querySelectorAll('[x-data-quit-clock]').forEach(el => setText(el, clockText(Date.now() - quitRunStart(h)))); },
    play: [[1600, 'to', '.hz-tiles'], [2600, 'tap', '[x-data-act=urge]']] },
  { id: 'missions', f: 'missions', say: 'Something to win every day', hint: 'Claim a mission, or open Weekly',
    view: () => missionsCard(),
    acts: { missionTab: (D, d) => { missionTab = d.v; }, manualMission: (D, d) => { D.claimed['done:' + d.key] = true; return 'check'; },
      claim: (D, d, el) => { D.xpLog[d.key] = [+d.xp, Date.now(), '']; demoPop(el); return 'coin'; } },
    play: [[900, 'tap', '[x-data-act=claim], [x-data-act=manualMission]'], [2100, 'tap', '[x-data-act=claim]'], [3400, 'tap', '[x-data-act=missionTab][data-v=weekly]'], [4500, 'tap', '[x-data-act=claim]']] },
  { id: 'nutrition', f: 'nutrition', say: 'Fuel that matches your training', hint: 'Add a glass of water or some food',
    view: () => viewFuel(),
    acts: { water: (D, d) => { const f = foodDay(); f.water = Math.max(0, f.water + +d.ml); return 'water'; },
      addFood: (D, d) => { const f = FOODS[(foodDay().items.length * 5 + 15) % FOODS.length]; foodDay().items.push({ id: 'n' + (++demoSeq), name: f.name, unit: f.unit, qty: 1, kcal: f.kcal, p: f.p, meal: d.meal }); return 'toggleOn'; },
      delFood: (D, d) => { const f = foodDay(); f.items = f.items.filter(i => i.id !== d.id); return 'toggleOff'; } },
    play: [[800, 'tap', '.btn.teal'], [1700, 'tap', '.btn.teal'], [2900, 'to', '[data-meal=Dinner]'], [4000, 'tap', '[data-meal=Dinner]'], [5000, 'tap', '[data-meal=Dinner]']] },
  { id: 'skills', f: 'skills', say: 'Learn the moves you admire', hint: 'Tap a skill to open its tree',
    ctrl: v => v.sk ? `<button class="chip-btn sm on" x-data-act="allSkills">${icon('left', 'xs')} All skills</button>` : '',
    view: v => v.sk ? skillSheet(v.sk) : skillsContent(),
    acts: { openSkill: (D, d, el, p) => { p.v.sk = d.skill; p.screen.scrollTop = 0; return 'open'; }, allSkills: (D, d, el, p) => { p.v.sk = ''; p.screen.scrollTop = 0; },
      achieveSkill: (D, d, el) => { const n = D.skills[d.skill] || 0; if (n < SKILLS[d.skill].steps.length) { D.skills[d.skill] = n + 1; demoPop(el, 22); } return 'badge'; }, undoSkill: (D, d) => { D.skills[d.skill]--; } },
    play: [[1300, 'tap', '[data-skill=handstand]'], [2300, 'to', '.step.cur'], [3700, 'tap', '[x-data-act=achieveSkill]']] },
  { id: 'progressions', f: 'progressions', say: 'Always know your next step', hint: 'Level up, or use the arrows',
    view: () => progressionsCard(),
    acts: { famLevel: (D, d, el) => { const n = FAMILIES[d.fam].ladder.length, lv = clamp((D.levels[d.fam] || 0) + +d.d, 0, n - 1); if (+d.d > 0 && !d.manual) demoPop(el, 18); D.levels[d.fam] = lv; return +d.d > 0 ? 'coin' : 'tap'; } },
    play: [[1000, 'tap', '.btn.claim'], [2400, 'tap', '.btn.claim'], [3500, 'to', '.prog:nth-child(6)']] },
  { id: 'routines', f: 'routines', say: 'Train it your way', hint: 'Change the sets, move or remove an exercise',
    view: () => routineEditorHTML(),
    acts: { rtSets: (D, d) => { const it = rtDraft.items[d.i]; it.sets = clamp(it.sets + +d.d, 1, 10); }, rtMove: (D, d) => { const i = +d.i, a = rtDraft.items, j = i + +d.d; if (j >= 0) [a[i], a[j]] = [a[j], a[i]]; }, rtDel: (D, d) => { if (rtDraft.items.length > 1) rtDraft.items.splice(+d.i, 1); return 'toggleOff'; } },
    play: [[900, 'tap', '[x-data-act=rtSets][data-i="0"][data-d="1"]'], [2000, 'tap', '[x-data-act=rtMove][data-i="1"]'], [3200, 'to', '.rt-item:nth-child(3)']] },
  { id: 'themes', f: 'themes', say: 'A look for every mood', hint: 'Pick a palette', start: { preset: 'midnight' },
    ctrl: v => Object.entries(THEMES).map(([id, T]) => `<button class="sc-dot ${v.preset === id ? 'on' : ''}" x-data-act="palette" data-v="${id}" aria-label="${T.name}"><i style="background:${swatchBG(T)}"></i></button>`).join(''),
    view: () => viewToday(), skin: v => ({ colors: THEMES[v.preset].colors, glow: .6 }),
    acts: { palette: (D, d, el, p) => { p.v.preset = d.v; }, ...demoLog },
    play: [[900, 'tap', '[data-v=ember]'], [2100, 'tap', '[data-v=forest]'], [3300, 'tap', '[data-v=royal]']] },

  { id: 'analytics', f: 'analytics', say: 'Your training in one score', hint: 'Tap a bar, or switch to Month',
    view: () => viewInsights(),
    acts: { insKind: (D, d) => { insKind = d.k; }, insShift: (D, d) => { const r = insRange(insKind, insAt), n = +d.d > 0 ? insNext(r) : insPrev(r); if (n.start <= today()) insAt = n.start; }, insDay: (D, d) => { insAt = d.k; }, insBar: (D, d, el) => { INSIGHTS_ACT.insBar(d, el); return false; } },
    play: [[1100, 'to', '.ia-chart'], [2100, 'tap', '.ia-bar:nth-of-type(2)'], [3100, 'tap', '.ia-bar:nth-of-type(5)'], [4300, 'to', '.ia-tabs'], [5000, 'tap', '[data-k=month]']] },
  { id: 'coach', f: 'coach', say: 'A coach who read every set', hint: 'Open a “Why?” to see the numbers',
    view: () => `<div class="grid mt">${coachCards()}</div>`,
    play: [[1300, 'to', '.insights'], [2500, 'open', '.insights .whyd'], [4300, 'to', '.mvol']] },
  { id: 'weekly', f: 'weekly', say: 'This week against the last', hint: 'Your next target for every exercise',
    view: () => weeklyCoachCard(), play: [[1800, 'to', '.wk-list li:last-child']] },
  { id: 'records', f: 'records', name: 'Personal records', desc: 'Your best set and heaviest weight for every exercise', say: 'Every best, remembered', hint: 'Filter by gym or bodyweight',
    view: () => `<div class="grid mt">${recordsCards(true)}</div>`, acts: { recFilter: (D, d) => { recFilter = d.v; } },
    play: [[1700, 'to', '.rec-list'], [2900, 'tap', '[x-data-act=recFilter][data-v=gym]']] },
  { id: 'strength', f: 'records', name: 'Strength charts', desc: 'Your estimated 1-rep max for every lift, session by session', icon: 'up', say: 'Watch your strength climb', hint: 'Switch the lift', start: { ex: 'g_bench_bb' }, at: '.chart',
    ctrl: v => ['g_bench_bb', 'g_back_squat', 'g_deadlift'].map(id => `<button class="chip-btn sm ${v.ex === id ? 'on' : ''}" x-data-act="lift" data-ex="${id}">${esc(getEx(id).name)}</button>`).join(''),
    view: v => exGuideSheet(v.ex), acts: { lift: (D, d, el, p) => { p.v.ex = d.ex; } },
    play: [[1600, 'tap', '[data-ex=g_back_squat]'], [3200, 'tap', '[data-ex=g_deadlift]']] },
  { id: 'colors', f: 'colors', say: 'Every color, exactly yours', hint: 'Tap a color to change it, slide the glow', start: { glow: .6, c: { accent: '#0a84ff', xp: '#ffd60a', glow1: '#3b2bd9' } },
    ctrl: v => `${[['accent', 'Accent'], ['xp', 'XP & rewards'], ['glow1', 'Background glow']].map(([k, n]) => `<label class="color-row sc-color"><input type="color" value="${v.c[k]}" x-data-input="color" data-k="${k}" aria-label="${n}"></label>`).join('')}<input class="sc-glowr" type="range" min="0" max="100" value="${Math.round(v.glow * 100)}" x-data-input="glow" aria-label="Background glow">`,
    view: () => viewToday(), skin: v => ({ colors: { ...THEMES.midnight.colors, ...v.c, accent2: v.c.accent, streak: v.c.xp, workout: v.c.accent }, glow: v.glow }),
    input: { color: (el, v) => { v.c = { ...v.c, [el.dataset.k]: el.value }; }, glow: (el, v) => { v.glow = +el.value / 100; } }, acts: demoLog,
    play: [[900, 'set', { glow: .75, c: { accent: '#ff5fa2', xp: '#ffb3d1', glow1: '#7a1550' } }], [2300, 'set', { glow: .7, c: { accent: '#2ee6a8', xp: '#b8f15a', glow1: '#0b5a45' } }], [3700, 'set', { glow: .65, c: { accent: '#ff8a3d', xp: '#ffd60a', glow1: '#6b2608' } }]] },
  { id: 'music', f: 'music', say: 'The app follows your song', hint: 'Pick a cover', start: { n: 0 },
    ctrl: v => demoCovers.map((c, i) => `<button class="sc-cover ${v.n === i ? 'on' : ''}" x-data-act="cover" data-n="${i}" aria-label="Cover ${i + 1}"><img src="${esc(c.art)}" alt=""></button>`).join(''),
    track: v => ({ id: 'd' + v.n, title: tr('The song you are playing'), artist: tr('Any music app'), app: '', album: '', art: demoCovers[v.n].art, playing: true }),
    view: () => viewToday(), skin: v => ({ colors: { ...THEMES.midnight.colors, ...demoCovers[v.n].pal }, glow: .6 }), before: v => demoPalette(v.n),
    acts: { cover: (D, d, el, p) => { p.v.n = +d.n; }, ...demoLog },
    play: [[1300, 'tap', '[data-n="1"]'], [2900, 'tap', '[data-n="2"]']] },
];

/* ---------- The comparison ---------- */
const Showcase = {
  root: null, pager: null, pages: [], i: -1, live: -1, moved: 0, timers: [], raf: 0, st: 0, beat: 0,
  has: f => SHOW.some(s => s.f === f),

  open(f = null) {
    this.pages = ['basic', 'pro'].flatMap(plan => SHOW.filter(s => FEATURES[s.f].need === plan).map(s => ({ s, plan, v: {}, state: null, g: null, up: false, used: false })));
    this.pages.push({ s: null, plan: 'pro' });   // the summary
    const firstPro = this.pages.findIndex(p => p.plan === 'pro'), at = f ? this.pages.findIndex(p => p.s && p.s.f === f) : Plan.current() === 'basic' ? firstPro : 0;
    const wrap = openSheet(this.html(), { cls: 'showcase', onClose: () => this.shut() });
    this.root = wrap.querySelector('.sc'); this.pager = this.root.querySelector('.sc-pager'); this.i = -1;
    this.root.querySelectorAll('.sc-page').forEach((el, i) => Object.assign(this.pages[i], { el, demo: el.querySelector('.demo'), ctrl: el.querySelector('.sc-ctrl'), screen: el.querySelector('.sc-screen') }));
    const start = Math.max(0, at);
    this.fill(this.pages[start]);
    this.pager.scrollLeft = start * this.pager.clientWidth; this.focus(start);
    this.st = setTimeout(() => this.settle(), 620);   // once the sheet has slid in
    this.pager.addEventListener('scroll', () => this.scrolled(), { passive: true });
    this.root.addEventListener('pointerdown', e => { if (e.target.closest('.sc-phone, .sc-ctrl')) this.stop(); }, { passive: true });
    this.root.addEventListener('click', e => this.click(e));
    this.root.addEventListener('input', e => this.input(e));
    this.root.addEventListener('keydown', e => { if (e.target.matches('input')) return; if (e.key === 'ArrowRight') this.go(this.i + 1); if (e.key === 'ArrowLeft') this.go(this.i - 1); });
    this.beat = setInterval(() => { const p = this.pages[this.i]; if (p && p.up && p.s.tick && !document.hidden) p.s.tick(p); }, 1000);
  },
  shut() { this.stop(); clearTimeout(this.st); clearInterval(this.beat); cancelAnimationFrame(this.raf); this.raf = 0; this.root = null; this.pages = []; },

  html() {
    const page = (p, i) => p.s ? `<section class="sc-page" data-i="${i}" aria-label="${esc(p.s.name || FEATURES[p.s.f].name)}">
        <div class="sc-text"><p class="sc-kick">${planTag(p.s.f)}<span>${esc(p.s.name || FEATURES[p.s.f].name)}</span></p><h2>${esc(p.s.say)}</h2><p class="small muted sc-desc">${esc(p.s.desc || FEATURES[p.s.f].desc)}.</p></div>
        <div class="sc-ctrl"></div>
        <div class="sc-phone"><div class="sc-screen skin"><div class="demo"></div></div></div>
        <p class="sc-hint tiny">${esc(p.s.hint)} <span>· Example data</span></p></section>`
      : `<section class="sc-page sc-sum" data-i="${i}" aria-label="Side by side"><div class="sc-text"><h2>Side by side</h2></div><div class="sc-table">${this.table()}</div></section>`;
    return `<div class="sc" data-plan="basic"><i class="sc-glow a"></i><i class="sc-glow b"></i>
      <header class="sc-top"><button class="round-btn glass" data-act="scBack" aria-label="Back to the plans">${icon('right', 'flip')}</button>
        <div class="seg sc-seg">${['basic', 'pro'].map(p => `<button data-act="scPlan" data-v="${p}">${PLAN_NAMES[p]}</button>`).join('')}</div>
        <button class="round-btn glass" data-act="closeSheet" aria-label="Close">${icon('x')}</button></header>
      <nav class="sc-rail" aria-label="Features">${this.pages.map((p, i) => `<button class="${p.plan}" data-act="scGo" data-i="${i}" aria-label="${p.s ? esc(p.s.name || FEATURES[p.s.f].name) : 'Side by side'}">${icon(p.s ? p.s.icon || FEATURES[p.s.f].icon : 'check', 'sm')}</button>`).join('')}</nav>
      <div class="sc-pager" tabindex="0">${this.pages.map(page).join('')}</div>
      <button class="round-btn glass sc-arrow l" data-act="scStep" data-d="-1" aria-label="Previous">${icon('left')}</button><button class="round-btn glass sc-arrow r" data-act="scStep" data-d="1" aria-label="Next">${icon('right')}</button>
      <footer class="sc-foot"></footer></div>`;
  },
  /* Everything in one table, straight from FEATURES */
  table() {
    const cell = v => v === true ? `<td class="y">${icon('check', 'sm')}</td>` : v ? `<td><b>${v}</b></td>` : '<td class="n">–</td>';
    const row = (name, ...v) => `<tr><th scope="row">${esc(name)}</th>${v.map(cell).join('')}</tr>`;
    const keys = Object.keys(FEATURES).filter(k => k !== 'habits').sort((a, b) => PLAN_RANK[FEATURES[a].need] - PLAN_RANK[FEATURES[b].need]);
    return `<table><thead><tr><td></td>${Object.values(PLAN_NAMES).map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>
      ${FREE_PERKS.filter(p => !p[2]).map(([n]) => row(n, true, true, true)).join('')}
      ${row('Habits', String(FREE_HABITS), ...['basic', 'pro'].map(p => PLAN_RANK[p] >= PLAN_RANK[FEATURES.habits.need] ? 'No limit' : String(FREE_HABITS)))}
      ${keys.map(k => row(FEATURES[k].name, ...['free', 'basic', 'pro'].map(p => PLAN_RANK[p] >= PLAN_RANK[FEATURES[k].need]))).join('')}</tbody></table>`;
  },

  /* ---------- Moving between pages ---------- */
  scrolled() {
    this.moved = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(() => {
      this.raf = 0; if (!this.root) return;
      const n = Math.round(this.pager.scrollLeft / Math.max(1, this.pager.clientWidth));
      if (n !== this.i) this.focus(n);
    });
    clearTimeout(this.st); this.st = setTimeout(() => this.settle(), 140);
  },
  focus(n) {
    const p = this.pages[n]; if (!p) return;
    this.stop(); this.i = n; this.live = -1;
    this.pages.forEach((x, i) => x.el.classList.toggle('on', i === n));
    this.root.dataset.plan = p.plan;
    this.root.querySelectorAll('.sc-seg button').forEach(b => b.classList.toggle('on', b.dataset.v === p.plan));
    const rail = this.root.querySelector('.sc-rail'), bs = rail.children;
    for (let i = 0; i < bs.length; i++) bs[i].classList.toggle('on', i === n);
    rail.scrollTo({ left: bs[n].offsetLeft - (rail.clientWidth - bs[n].offsetWidth) / 2, behavior: Motion.on() ? 'smooth' : 'auto' });
    const id = p.plan + '_annual', have = Plan.is(p.plan);
    morphHTML(this.root.querySelector('.sc-foot'), have ? `<p class="plan-owned">${icon('check', 'sm')} Included in your plan</p>`
      : `<div class="grow"><b>${PLAN_NAMES[p.plan]}</b><p class="tiny muted"><span>${esc(Billing.price(id))}</span><span>/year</span></p></div><button class="btn ${p.plan}" data-act="scChoose" data-v="${p.plan}">Choose ${PLAN_NAMES[p.plan]}</button>`);
  },
  /* The page has stopped: make sure it has its screen, get the neighbors ready, let go of the far ones, play */
  settle() {
    if (!this.root || this.live === this.i) return;   // a small wobble on the same page changes nothing
    const n = this.live = this.i, p = this.pages[n];
    if (p.s && p.used) p.up = false;                   // back on a page that was played with: start it over
    this.fill(p);
    this.pages.forEach((x, i) => { if (x.up && Math.abs(i - n) > 2) { x.up = false; x.state = null; for (const el of [x.demo, x.ctrl]) { el.replaceChildren(); el.__html = ''; } } });
    this.soon(() => this.fill(this.pages[n + 1]), 160); this.soon(() => this.fill(this.pages[n - 1]), 320);
    if (p.s && p.s.play && Motion.on()) for (const [ms, kind, what] of p.s.play) this.timers.push(setTimeout(() => this.step(p, kind, what), ms));
  },
  /* Building a screen takes a few frames on a slow phone: never while a finger is moving the pages */
  soon(fn, ms) { this.timers.push(setTimeout(() => performance.now() - this.moved < 200 ? this.soon(fn, 200) : fn(), ms)); },
  stop() { this.timers.forEach(clearTimeout); this.timers = []; if (this.root) this.root.querySelectorAll('.sc-tap').forEach(t => t.remove()); },
  go(n) {
    n = clamp(n, 0, this.pages.length - 1); if (n === this.i) return;
    const far = Math.abs(n - this.i) > 1 || !Motion.on();
    this.fill(this.pages[n]);
    this.pager.scrollTo({ left: n * this.pager.clientWidth, behavior: far ? 'instant' : 'smooth' });
    if (far && Motion.on()) this.pager.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  },

  /* ---------- Drawing a screen with the example person ---------- */
  run(p, fn) {
    const real = S, vars = demoVars(), ids = [figSeq, svgIdPrefix], track = Music.track;
    S = p.state; demoVars(p.g); figSeq = 0; svgIdPrefix = 'd' + this.pages.indexOf(p) + '_'; Music.track = p.s.track ? p.s.track(p.v) : null;
    try { return fn(p.state); }
    finally { p.g = demoVars(); S = real; demoVars(vars); [figSeq, svgIdPrefix] = ids; Music.track = track; Insights._rk = null; }
  },
  fill(p) {
    if (!p || !p.s || p.up) return;
    p.up = true; p.used = false; p.state = JSON.parse(demoBase()); p.g = demoStart(); p.v = JSON.parse(JSON.stringify(p.s.start || {}));
    this.paint(p);
    const to = p.s.at && p.demo.querySelector(p.s.at);
    p.screen.scrollTop = to ? p.screen.scrollTop + to.getBoundingClientRect().top - p.screen.getBoundingClientRect().top - 56 : 0;
  },
  paint(p) {
    p.state.updatedAt = -(++demoSeq);   // the remembered calculations (memoState) start over
    if (p.s.before && !demoCovers[p.v.n].pal) { p.s.before(p.v).then(() => { if (this.root && p.up) this.paint(p); }); }
    morphHTML(p.demo, demoHTML(this.run(p, () => p.s.view(p.v))));
    if (p.s.ctrl) morphHTML(p.ctrl, demoHTML(this.run(p, () => p.s.ctrl(p.v))));
    this.skin(p);
  },
  skin(p, live = false) {
    if (!p.s.skin) return;
    const { colors, glow } = p.s.skin(p.v), css = themeVars(colors).map(([k, v]) => `${k}:${v}`).join(';') + `;--glow-o:${glow}`;
    if (p.css === css) return;
    const first = !p.css; p.css = css; p.screen.style.cssText = css;
    if (!first && !live && Motion.on()) p.screen.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
  },

  /* ---------- Taps: the person's, and the ones the preview plays by itself ---------- */
  act(p, el) {
    const fn = p.s.acts && p.s.acts[el.getAttribute('x-data-act')]; if (!fn) return null;
    p.used = true;
    const out = this.run(p, D => fn(D, el.dataset, el, p));
    if (out !== false) this.paint(p);
    return out || 'tap';
  },
  click(e) {
    const el = e.target.closest('[x-data-act]'), p = this.pages[this.i]; if (!el || !p || !p.s || el.disabled) return;
    const snd = this.act(p, el); if (snd) { SFX.play(snd); haptic(8); }
  },
  input(e) {
    const el = e.target.closest('[x-data-input]'), p = this.pages[this.i]; if (!el || !p || !p.s || !p.s.input) return;
    p.used = true; p.s.input[el.getAttribute('x-data-input')](el, p.v);
    this.skin(p, true);   // only the colors: no redraw while the finger moves
  },
  step(p, kind, what) {
    if (!this.root || document.hidden || this.pages[this.i] !== p) return;
    p.used = true;
    if (kind === 'set') { Object.assign(p.v, what); return this.paint(p); }
    const el = p.demo.querySelector(what) || p.ctrl.querySelector(what); if (!el) return;
    const r = el.getBoundingClientRect(), s = p.screen.getBoundingClientRect();
    if (kind === 'to') return p.screen.scrollBy({ top: r.top - s.top - 28, behavior: 'smooth' });
    if (kind === 'open') { el.open = true; return; }
    const b = p.el.getBoundingClientRect(), dot = document.createElement('i');
    dot.className = 'sc-tap'; dot.style.left = `${r.left - b.left + r.width / 2}px`; dot.style.top = `${r.top - b.top + r.height / 2}px`;
    if (r.bottom > s.bottom && p.screen.contains(el)) return;   // out of sight on a short phone: skip it
    p.el.appendChild(dot); dot.addEventListener('animationend', () => dot.remove());
    this.timers.push(setTimeout(() => { if (el.isConnected) this.act(p, el); }, 230));
  },
};

/* A locked screen's example (audit M4, v1.40.0): the real screen drawn with the example person, dimmed and untouchable
   (demoHTML renames every action), under the card that says what unlocks it. fn draws the screen's body. */
function lockedPreview(fn) {
  const real = S, vars = demoVars(), ids = [figSeq, svgIdPrefix], track = Music.track;
  let html = '';
  try {
    S = JSON.parse(demoBase()); S.updatedAt = -(++demoSeq); demoVars(demoStart()); figSeq = 0; svgIdPrefix = 'lp_'; Music.track = null;
    html = demoHTML(fn());
  } catch (e) { html = ''; }
  finally { S = real; demoVars(vars); [figSeq, svgIdPrefix] = ids; Music.track = track; Insights._rk = null; }
  return html ? `<div class="lock-preview" aria-hidden="true" inert><p class="eyebrow">Example</p>${html.replace(/ id="/g, ' data-xid="')}</div>` : '';
}

const SHOWCASE_ACT = {
  showcase: d => Showcase.open(d && d.f || null),
  scGo: d => { SFX.play('tap'); Showcase.go(+d.i); },
  scStep: d => Showcase.go(Showcase.i + +d.d),
  scPlan: d => { SFX.play('tap'); const n = Showcase.pages.findIndex(p => p.plan === d.v); if (n >= 0) Showcase.go(n); },
  scBack: () => Paywall.open(payFeature, { daily: payDaily }),
  scChoose: d => Paywall.open(null, { daily: payDaily, at: d.v }),
};
document.addEventListener('visibilitychange', () => { if (document.hidden) Showcase.stop(); });
