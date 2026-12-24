/* GALEO — what the Android home-screen widgets show (v1.31.0). native.js sends it; android-native/java/Widgets.java and
   WidgetArt.java draw it.

   A widget can't run this code, and it lives for days without the app being opened. So each habit travels with its days
   already counted, one character per day: the widget knows by itself which one is today, counts the streak and lets you
   check a habit. What was checked out there comes back as notes ("ticks") and is counted here, once, with its XP.
     4 done · 1–3 part of it · 0 open or missed · 5 a slip · x it doesn't count that day
   For one habit, part of it is enough to keep the streak (habitKept), here and in Widgets.java (Habit.kept). The
   "% in 30 days" counts the part of the goal: `pt` has it for the last 36 days, in thousandths, from the day `p0` on
   (36: the 30 days and the whole week the first of them is in). */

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
const wgKept = c => c >= '1' && c <= '4';
function wgBefore(h, lv, at) {
  if (h.type === 'quit') return 0;
  let n = 0;
  if (h.sched.kind === 'weekly') {
    const done = w => [...lv.slice(w * 7, Math.min(w * 7 + 7, at + 1))].filter(wgKept).length;
    let w = Math.floor(at / 7); if (done(w) < h.sched.times) w--;
    for (; w >= 0; w--, n++) if (done(w) < h.sched.times) return 0;
  } else for (let i = wgKept(lv[at]) || lv[at] === 'x' ? at : at - 1; i >= 0; i--) { if (wgKept(lv[i])) n++; else if (lv[i] !== 'x') return 0; }
  return Math.max(0, habitStreak(h) - n);
}

function widgetData() {
  // Without the plan nothing of the person's goes out: the widget says where it belongs, and a tap opens the plans
  if (!can('widgets')) return { day: today(), locked: tr(`Part of ${PLAN_NAMES[FEATURES.widgets.need]}. Tap to see it.`) };
  const k = today(), from = addDays(weekKey(), -7 * 29), at = daysBetween(from, k);
  const mine = themeColors(false), own = (themeNow().colors || {}).workout, li = levelInfo();
  const days = (past, ahead) => past.map(l => l === -1 ? 'x' : l < 0 ? '0' : l).join('') + Array.from({ length: WG_AHEAD }, (_, i) => ahead(addDays(k, i + 1))).join('');
  const color = h => !h.color ? 'song' : h.color[0] === '#' ? h.color : mine[h.color.slice(6, -1)] && h.color !== THEME_COLOR ? mine[h.color.slice(6, -1)] : 'theme';
  const part = Native.widgetsV >= 5;   // older Android apps count a streak only on full days: for them a past day with part of the goal goes as done
  const rateOk = part || !activeHabits().some(h => hzIsCount(h) && hzLevels(h.id, addDays(k, -29), 29).some(l => l > 0 && l < 4));   // …and their "% in 30 days" would be wrong with those days: it isn't shown
  const habits = activeHabits().map(h => {
    const lv = days(hzLevels(h.id, from, at + 1).map((l, i) => !part && i < at && l > 0 && l < 4 ? 4 : l), d => h.type === 'quit' ? '4' : isDue(h, d) ? '0' : 'x');
    const kind = h.type === 'quit' ? 'quit' : h.auto ? 'open' : h.type === 'count' ? 'count' : 'check';
    return { id: h.id, name: tr(h.name), ic: iconPath(h.icon || 'check'), c: color(h), kind, to: h.auto === 'train' ? 'train' : 'habits', lv, pre: wgBefore(h, lv, at),
      ...(h.type === 'quit' ? { quit: quitRunStart(h) } : { week: h.sched.kind === 'weekly' ? h.sched.times : 0 }),
      ...(hzIsCount(h) ? { v: habitValue(h, k), goal: habitTarget(h), step: h.step || 1, p0: at - 35, pt: Array.from({ length: 36 }, (_, i) => Math.round(habitPart(h, addDays(k, i - 35)) * 1000)) } : {}) };
  });
  habits.push({ id: '', name: tr('All habits'), ic: iconPath('habits'), c: 'song', kind: 'open', to: 'habits', lv: days(hzLevels('', from, at + 1), () => '0') });

  const tpl = nextTemplate(), T = tplInfo(tpl), w = S.active || buildWorkout(tpl);
  const train = { ic: iconPath(T.icon || 'train'), name: tr(T.name), title: S.active ? tr(S.active.name) : '', live: !!S.active, goal: S.profile.trainDays,
    sub: tr(`${w.entries.length} exercises · ~${workoutMinutes(w)} min`),
    lv: days(Array.from({ length: at + 1 }, (_, i) => { const d = addDays(from, i); return workoutsOn(d).length ? 4 : isTrainingDay(d) && d >= S.created ? 0 : -1; }), d => isTrainingDay(d) ? '0' : 'x') };

  return { day: k, from, dow: DOW1, habits, train, look: widgetLook(),
    song: Music.on() && Music.src() === 'phone',   // habits that follow the song do it out there too, also with the app closed
    c: { accent: mine.accent, workout: mine.workout, ownWorkout: !!own, lvl: mine.xp },
    helm: { i: helmIndex(li.lvl), rank: tr(li.title), level: tr(`Level ${li.lvl}`), pct: li.pct, togo: tr(`${fmtN(li.need - li.into)} XP to level ${li.lvl + 1}`) },
    t: { perfect: tr('Perfect day'), habits: tr('habits done'), day1: tr('1-day streak'), days: tr('{}-day streak'), week1: tr('1-week streak'), weeks: tr('{}-week streak'), d: 'd', w: LANG === 'es' ? 's' : 'w', rate: rateOk ? tr('{}% in 30 days') : '',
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
  else if (h.type === 'count' && !h.auto) setHabitValue(h, habitValue(h, k) + add, k);
  syncDailyXP(k);
}

/* ---------- Settings → Widgets (Android app) ---------- */
const WIDGETS = [
  ['habits', 'Habits', 'Today\'s list with the last days of each one. Check them off without opening Galeo.'],
  ['habit', 'One habit', 'The heat map of the habit you choose. Add as many as you like.'],
  ['deck', 'Habit deck', 'Every habit on its own card, with its color and heat map. Swipe down for the next one, up for the one before.'],
  ['train', 'Train', 'Your next workout and your week.'],
  ['helmet', 'Helmet', 'Your helmet, your rank and the way to the next level.'],
];
/* ---------- How the two habit widgets look (S.settings.widgets) ----------
   The first one of each list is the standard look. WidgetArt.Look reads the same names. */
const WG_LOOK = { glass: ['color', 'black', 'light', 'auto'], clear: ['soft', 'clear', 'solid'], shape: ['squares', 'dots'], ink: ['color', 'mono'], glow: true, streak: true, rate: true, letters: true };
function widgetLook() {
  const mine = isObj(S.settings.widgets) ? S.settings.widgets : {};
  return Object.fromEntries(Object.entries(WG_LOOK).map(([k, v]) => [k, Array.isArray(v) ? (v.includes(mine[k]) ? mine[k] : v[0]) : typeof mine[k] === 'boolean' ? mine[k] : v]));
}
const WG = { tab: 'add', kind: 'habit', pic: '', wall: [], sig: '' };   // the tab that is open, and the preview on it

/* The preview is the real widget: Android draws it (WidgetArt) with your habits, and here it stands on the colors of your wallpaper */
function wgPaint() {
  const box = document.querySelector('.wg-stage');
  if (!box || !Native.isApp) return;
  const width = box.clientWidth - 32, ask = { kind: WG.kind, width, height: Math.round(width * .49), w: widgetData() }, sig = JSON.stringify(ask);
  if (sig === WG.sig) return;
  WG.sig = sig;
  Native.p.ledger.widgetPreview(ask).then(r => {
    if (WG.sig !== sig) return;   // another choice was made meanwhile
    WG.pic = r.pic; WG.wall = (r.wall || []).filter(c => /^#[0-9a-f]{6}$/i.test(c));
    render();
  }).catch(e => { console.warn('preview', e); if (WG.sig === sig) WG.sig = ''; });
}
function widgetCustomize() {
  if (Native.widgetsV && Native.widgetsV < 3) return wgUpdate('Customizing comes with the newest Galeo app. Install it over this one; your progress stays.');
  const L = widgetLook(), [a, b = a, c = b] = WG.wall;
  setTimeout(wgPaint);
  const pick = (k, name, list, say = '') => `<div class="field"><span>${name}</span><div class="seg" role="group" aria-label="${name}">${list.map(([v, l]) => `<button class="${L[k] === v ? 'on' : ''}" data-act="wgLook" data-k="${k}" data-v="${v}" aria-pressed="${L[k] === v}">${l}</button>`).join('')}</div>${say ? `<p class="tiny muted mt-s">${say}</p>` : ''}</div>`;
  const flip = (k, name, say = '') => `<div class="nrow"><div class="grow"><b class="small">${name}</b>${say ? `<span class="tiny muted">${say}</span>` : ''}</div><button class="switch ${L[k] ? 'on' : ''}" data-act="wgLook" data-k="${k}" role="switch" aria-checked="${L[k]}" aria-label="${name}"><i></i></button></div>`;
  return `<div class="wg-top"><div class="wg-stage"${a ? ` style="--w1:${a};--w2:${b};--w3:${c}"` : ''}>${WG.pic ? `<img src="${esc(WG.pic)}" alt="Your widget, as it will look">` : ''}</div>
      <div class="seg sm">${[['habit', 'One habit'], ['habits', 'Habits']].map(([v, l]) => `<button class="${WG.kind === v ? 'on' : ''}" data-act="wgKind" data-v="${v}">${l}</button>`).join('')}</div></div>
    ${card(`${cardHead('Glass')}
      ${pick('glass', 'Tone', [['color', 'Color'], ['black', 'Black'], ['light', 'Light'], ['auto', 'Auto']], { auto: Native.widgetsV && Native.widgetsV < 6 ? 'Auto comes with the newest Galeo app. Until you install it, your widgets stay in color.' : 'Light glass by day, black glass when your phone is in dark mode.', color: WG.kind === 'habit' ? 'The glass takes the color of the habit.' : 'The glass takes the color of your theme, or of the song.', black: 'Black and gray glass. The days keep their color.', light: 'Pale glass with dark words.' }[L.glass])}
      ${pick('clear', 'See-through', [['clear', 'Clear'], ['soft', 'Medium'], ['solid', 'Solid']], { clear: 'Best on a calm wallpaper.', soft: 'Easy to read on any photo.', solid: 'Nothing shows through.' }[L.clear])}`, 'wg-set')}
    ${card(`${cardHead('Days')}
      ${pick('shape', 'Shape', [['squares', 'Squares'], ['dots', 'Circles']])}
      ${pick('ink', 'Color', [['color', 'Habit'], ['mono', 'Black and white']])}
      ${flip('glow', 'Brighter with your streak', 'A streak starts soft and reaches full color on the fifth day in a row.')}`, 'wg-set')}
    ${card(`${cardHead('Show')}
      ${flip('streak', 'Streak')}${flip('letters', 'Days of the week')}${WG.kind === 'habit' ? flip('rate', 'Last 30 days', 'How often you did it. It hides when there is no room.') : ''}`, 'wg-set')}
    ${isObj(S.settings.widgets) ? `<button class="btn ghost wide mt" data-act="wgReset">${icon('refresh', 'sm')} Back to the standard look</button>` : ''}
    <p class="small muted center-t mt">Habits, One habit and Habit deck share this look. The ones on your home screen change by themselves.</p>`;
}
const wgUpdate = say => card(`<p class="small">${say}</p>
      ${Native.store ? '' : `<a class="btn soft wide mt" href="${APK_URL}" target="_blank" rel="noopener">${icon('download', 'sm')} Get the newest Galeo app</a>`}`);
const widgetsCard = () => `<div class="seg tabs wg-tabs">${[['add', 'plus', 'Add'], ['look', 'palette', 'Customize']].map(([v, ic, l]) => `<button class="${WG.tab === v ? 'on' : ''}" data-act="wgTab" data-v="${v}">${icon(ic, 'sm')} ${l}</button>`).join('')}</div>
    ${WG.tab === 'look' ? planView('widgets', widgetCustomize) : widgetGallery()}`;
function widgetGallery() {
  const old = Native.widgetsV === 1;   // an app from before the glass widgets answers without a version
  return `${lockedRows('widgets')}${old ? wgUpdate('These widgets come with the newest Galeo app. Install it over this one; your progress stays.') : ''}
    ${WIDGETS.map(([id, name, say]) => card(`<img class="wg-pic ${id}" src="icons/widgets/${LANG === 'es' ? 'es/' : ''}${id}.webp" alt="" loading="lazy" decoding="async">
      <div class="row center gap mt"><div class="grow"><b>${name}</b><p class="small muted">${say}</p>${id === 'deck' && Native.widgetsV > 1 && Native.widgetsV < 4 ? '<p class="small mt-s">Comes with the newest Galeo app.</p>' : ''}</div>${old || (id === 'deck' && Native.widgetsV && Native.widgetsV < 4) ? '' : `<button class="btn soft" data-act="addWidget" data-kind="${id}" aria-label="Add this widget">${icon('plus', 'sm')}</button>`}</div>`, 'wg-card')).join('')}
    ${activeHabits().length > 1 ? `<button class="btn soft wide mt" data-act="habitOrder">${icon('order', 'sm')} Change the order of your habits</button>` : ''}
    <p class="small muted center-t mt">Each habit keeps its color: the song that is playing, your theme or its own. To resize a widget, hold it.</p>`;
}
/* Which habit the new One habit widget shows ('' = all of them together) */
const widgetHabitSheet = () => `<h3 class="sheet-title">Which habit?</h3>
  <div class="wg-pick">${[...activeHabits(), { id: '', name: 'All habits', icon: 'habits' }].map(h => `<button class="choice glass-btn" data-act="addWidget" data-kind="habit" data-habit="${esc(h.id)}" style="--tc:${habitColor(h)}">${icon(h.icon || 'check')}<b>${esc(h.name)}</b></button>`).join('')}</div>`;
const WIDGET_ACT = {
  wgTab: d => { WG.tab = d.v; render(); },
  wgKind: d => { WG.kind = d.v; render(); },
  wgLook: d => { const L = widgetLook(); S.settings.widgets = { ...L, [d.k]: d.v === undefined ? !L[d.k] : d.v }; save(); render(); },
  wgReset: () => { delete S.settings.widgets; save(); render(); },
  addWidget: async d => {
    if (d.kind === 'habit' && d.habit === undefined) return openSheet(widgetHabitSheet());
    closeSheet(true);
    const r = await Native.p.ledger.addWidget(d.habit === undefined ? { kind: d.kind } : { kind: d.kind, habit: d.habit }).catch(() => null);
    if (!r || !r.ok) toast('Hold an empty spot on your home screen, tap Widgets and look for Galeo');
  },
};
