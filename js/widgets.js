/* GALEO — what the Android home-screen widgets show (v1.31.0). native.js sends it; android-native/java/Widgets.java and
   WidgetArt.java draw it.

   A widget can't run this code, and it lives for days without the app being opened. So each habit travels with its days
   already counted, one character per day: the widget knows by itself which one is today, counts the streak and lets you
   check a habit. What was checked out there comes back as notes ("ticks") and is counted here, once, with its XP.
     4 done · 1–3 part of it · 0 open or missed · 5 a slip · x it doesn't count that day */

const WG_AHEAD = 21;   // days to come: enough to keep working three weeks without opening the app

/* An icon as one outline (Android reads paths, not circles and rectangles) */
function iconPath(n) {
  const svg = Object.hasOwn(ICONS, n) ? ICONS[n] : ICONS.star;
  return [...svg.matchAll(/<(path|circle|rect)\b[^>]*>/g)].map(([t, kind]) => {
    const v = k => +(t.match(new RegExp(` ${k}="([^"]+)"`)) || [])[1] || 0;
    if (kind === 'path') return t.match(/ d="([^"]+)"/)[1];
    if (kind === 'circle') { const r = v('r'); return `M${v('cx') - r} ${v('cy')}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`; }
    const r = v('rx'), w = v('width') - 2 * r, h = v('height') - 2 * r;
    return `M${v('x') + r} ${v('y')}h${w}a${r} ${r} 0 0 1 ${r} ${r}v${h}a${r} ${r} 0 0 1 ${-r} ${r}h${-w}a${r} ${r} 0 0 1 ${-r} ${-r}v${-h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  }).join('');
}

/* The streak that comes from before the first day we send. The widget counts the rest on the squares (Habit.streak) */
function wgBefore(h, lv, at) {
  if (h.type === 'quit') return 0;
  let n = 0;
  if (h.sched.kind === 'weekly') {
    const done = w => [...lv.slice(w * 7, Math.min(w * 7 + 7, at + 1))].filter(c => c === '4').length;
    let w = Math.floor(at / 7); if (done(w) < h.sched.times) w--;
    for (; w >= 0; w--, n++) if (done(w) < h.sched.times) return 0;
  } else for (let i = '4x'.includes(lv[at]) ? at : at - 1; i >= 0; i--) { if (lv[i] === '4') n++; else if (lv[i] !== 'x') return 0; }
  return Math.max(0, habitStreak(h) - n);
}

function widgetData() {
  // Without the plan nothing of the person's goes out: the widget says where it belongs, and a tap opens the plans
  if (!can('widgets')) return { day: today(), locked: tr(`Part of ${PLAN_NAMES[FEATURES.widgets.need]}. Tap to see it.`) };
  const k = today(), from = addDays(weekKey(), -7 * 29), at = daysBetween(from, k);
  const mine = themeColors(false), own = (themeNow().colors || {}).workout, li = levelInfo();
  const days = (past, ahead) => past.map(l => l === -1 ? 'x' : l < 0 ? '0' : l).join('') + Array.from({ length: WG_AHEAD }, (_, i) => ahead(addDays(k, i + 1))).join('');
  const color = h => !h.color ? 'song' : h.color[0] === '#' ? h.color : mine[h.color.slice(6, -1)] && h.color !== THEME_COLOR ? mine[h.color.slice(6, -1)] : 'theme';
  const habits = activeHabits().map(h => {
    const lv = days(hzLevels(h.id, from, at + 1), d => h.type === 'quit' ? '4' : isDue(h, d) ? '0' : 'x');
    const kind = h.type === 'quit' ? 'quit' : h.auto === 'water' || (h.type === 'count' && !h.auto) ? 'count' : h.auto ? 'open' : 'check';
    return { id: h.id, name: tr(h.name), ic: iconPath(h.icon || 'check'), c: color(h), kind, to: { train: 'train', protein: 'fuel' }[h.auto] || 'habits', lv, pre: wgBefore(h, lv, at),
      ...(h.type === 'quit' ? { quit: quitRunStart(h) } : { week: h.sched.kind === 'weekly' ? h.sched.times : 0 }),
      ...(hzIsCount(h) ? { v: habitValue(h, k), goal: h.auto === 'water' ? targets(k).water / S.settings.glassMl : habitTarget(h, k), step: h.auto ? 1 : h.step || 1 } : {}) };
  });
  habits.push({ id: '', name: tr('All habits'), ic: iconPath('habits'), c: 'song', kind: 'open', to: 'habits', lv: days(hzLevels('', from, at + 1), () => '0') });

  const tpl = nextTemplate(), T = tplInfo(tpl), w = S.active || buildWorkout(tpl);
  const train = { ic: iconPath(T.icon || 'train'), name: tr(T.name), title: S.active ? tr(S.active.name) : '', live: !!S.active, goal: S.profile.trainDays,
    sub: tr(`${w.entries.length} exercises · ~${workoutMinutes(w)} min`),
    lv: days(Array.from({ length: at + 1 }, (_, i) => { const d = addDays(from, i); return workoutsOn(d).length ? 4 : isTrainingDay(d) && d >= S.created ? 0 : -1; }), d => isTrainingDay(d) ? '0' : 'x') };

  return { day: k, from, dow: DOW1, habits, train,
    song: Music.on() && Music.src() === 'phone',   // habits that follow the song do it out there too, also with the app closed
    c: { accent: mine.accent, workout: mine.workout, ownWorkout: !!own, lvl: mine.xp },
    helm: { i: helmIndex(li.lvl), rank: tr(li.title), level: tr(`Level ${li.lvl}`), pct: li.pct, togo: tr(`${fmtN(li.need - li.into)} XP to level ${li.lvl + 1}`) },
    t: { perfect: tr('Perfect day'), habits: tr('habits done'), day1: tr('1-day streak'), days: tr('{}-day streak'), week1: tr('1-week streak'), weeks: tr('{}-week streak'), d: 'd', w: LANG === 'es' ? 's' : 'w',
      none: tr('No habits yet. Add one in Galeo.'), gone: tr('This habit is gone. Tap to choose another one.'), pick: tr('Which habit?'),
      day: tr('Training day'), rest: tr('Rest day'), live: tr('In progress'), trained: tr('Trained today'), recover: tr('Recover well'), week: tr('this week'), next: tr('Next: {}') } };
}

/* The helmet as a sharp picture, in the person's color. Drawn only when the helmet or the color changed (saved: the one the widget has) */
let wgHelmTried = '';
function widgetHelmet(saved) {
  if (!can('widgets')) return null;
  const i = helmIndex(levelInfo().lvl), color = themeColors(false).accent, sig = `${i}|${Helm.TINTED.includes(i) ? color : ''}|1`;
  if (sig === saved || sig === wgHelmTried) return null;
  wgHelmTried = sig;
  try { return { sig, pic: Helm.shot(i, { w: 480, h: 480, color }) }; } catch (e) { return null; }   // no WebGL: the widget uses the small picture of the app
}

/* A habit checked on a widget: { id, k: day, on: checked or not } or { id, k, add: amount } */
function widgetTick({ id, k, on, add }) {
  const h = S.habits.find(x => x.id === id);
  if (!h || h.archived || !/^\d{4}-\d\d-\d\d$/.test(k) || k > today()) return;
  if (typeof on === 'boolean') { if (h.type === 'check' && !h.auto && habitDone(h, k) !== on) toggleHabit(id, undefined, k); }
  else if (!(add > 0)) return;
  else if (h.auto === 'water') { if (can('nutrition')) addWater(Math.round(add * S.settings.glassMl), k); }
  else if (h.type === 'count' && !h.auto) setHabitValue(h, habitValue(h, k) + add, k);
  syncDailyXP(k);
}

/* ---------- Settings → Widgets (Android app) ---------- */
const WIDGETS = [
  ['habits', 'Habits', 'Today\'s list with the last days of each one. Check them off without opening Galeo.'],
  ['habit', 'One habit', 'The heat map of the habit you choose. Add as many as you like.'],
  ['train', 'Train', 'Your next workout and your week.'],
  ['helmet', 'Helmet', 'Your helmet, your rank and the way to the next level.'],
];
function widgetsCard() {
  const old = Native.widgetsV === 1;   // an app from before the glass widgets answers without a version
  return `${lockedRows('widgets')}${old ? card(`<p class="small">These widgets come with the newest Galeo app. Install it over this one; your progress stays.</p>
      ${Native.store ? '' : `<a class="btn soft wide mt" href="${APK_URL}" target="_blank" rel="noopener">${icon('download', 'sm')} Get the newest Galeo app</a>`}`) : ''}
    ${WIDGETS.map(([id, name, say]) => card(`<img class="wg-pic ${id}" src="icons/widgets/${LANG === 'es' ? 'es/' : ''}${id}.webp" alt="" loading="lazy" decoding="async">
      <div class="row center gap mt"><div class="grow"><b>${name}</b><p class="small muted">${say}</p></div>${old ? '' : `<button class="btn soft" data-act="addWidget" data-kind="${id}" aria-label="Add this widget">${icon('plus', 'sm')}</button>`}</div>`, 'wg-card')).join('')}
    <p class="small muted center-t mt">Each habit keeps its color: the song that is playing, your theme or its own. To resize a widget, hold it.</p>`;
}
/* Which habit the new One habit widget shows ('' = all of them together) */
const widgetHabitSheet = () => `<h3 class="sheet-title">Which habit?</h3>
  <div class="wg-pick">${[...activeHabits(), { id: '', name: 'All habits', icon: 'habits' }].map(h => `<button class="choice glass-btn" data-act="addWidget" data-kind="habit" data-habit="${esc(h.id)}" style="--tc:${habitColor(h)}">${icon(h.icon || 'check')}<b>${esc(h.name)}</b></button>`).join('')}</div>`;
const WIDGET_ACT = {
  addWidget: async d => {
    if (d.kind === 'habit' && d.habit === undefined) return openSheet(widgetHabitSheet());
    closeSheet(true);
    const r = await Native.p.ledger.addWidget(d.habit === undefined ? { kind: d.kind } : { kind: d.kind, habit: d.habit }).catch(() => null);
    if (!r || !r.ok) toast('Hold an empty spot on your home screen, tap Widgets and look for Galeo');
  },
};
