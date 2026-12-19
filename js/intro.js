/* GALEO — first-run welcome (v1.17.0). Replaces the old 7-step onboarding card.
   One question per screen, the person's name in the questions, a typed recap of their answers, a short lesson on
   progressive overload, how Galeo works, then their plan. Never asks about money (it scares people off).

   It is a full-screen layer (#intro) on top of #app while S.onboarded is false; render() calls Intro.show(), and
   Intro.hide() once onboarded (also after "Restore" brings back a cloud copy).
   Templates are English; in Spanish the innerHTML hook translates them through js/lang-es.js. The typed recap is
   written as text nodes (so half-typed words never hit the dictionary) and each piece goes through tr() first.

   Saved when it finishes: the usual S.profile / S.levels / S.goal (finishOnboarding in app.js) plus S.intro:
   { source, trainStyle, ageRange, lastWeekDays, progressScore, struggles[], firstGoal, goalWeeks, account, secondsToFinish, at }
   which syncs to Firestore with the rest of S when signed in. */

const Intro = {
  el: null, step: 0, how: 0, dir: 1, timers: [], picking: false, a: null,

  fresh() {
    return { name: S.profile.name || '', source: '', style: '', lastWeek: null, progress: 5, struggles: [], goal: '', weeks: 13, limits: [],
      sex: 'm', age: '', height: '', weight: '', pullups: 0, pushups: 0, dips: 0, pistol: 'no',
      experience: 'beginner', sessionMin: 0, kit: 'gym', bars: 'both', days: 0, startedAt: Date.now() };
  },
  show() {
    if (this.el) return;
    if (!this.a) this.a = this.fresh();
    this.el = document.createElement('div');
    this.el.id = 'intro';
    this.el.innerHTML = `<div class="z-top hide"><button class="z-back" data-z="back" aria-label="Back">${Z_IC.back}</button><div class="z-bar"><i></i></div></div><div class="z-stage"></div>`;
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('input', e => this.input(e));
    this.el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { const b = this.cur.querySelector('[data-z=next]'); if (b && !b.disabled) this.next(); } });
    this.paint();
  },
  hide() {
    if (!this.el) return;
    const el = this.el; this.el = null; this.clear();
    el.classList.add('z-leave'); setTimeout(() => el.remove(), 450);
  },
  reset() { this.hide(); this.a = null; this.step = 0; this.how = 0; },

  /* ---------- Plumbing ---------- */
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); },
  clear() { this.timers.forEach(x => typeof x === 'function' ? x() : clearTimeout(x)); this.timers = []; },
  q(s) { return this.cur.querySelector(s); },
  nm() { return esc((this.a.name || '').trim() || tr('friend')); },
  paint() {
    this.clear();
    const sc = Z_SCREENS[this.step], stage = this.el.querySelector('.z-stage');
    const old = stage.querySelector('.z-screen:not(.out)');
    if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 260); }
    const s = document.createElement('section');
    s.className = 'z-screen' + (this.dir < 0 ? ' z-from-left' : '');
    s.innerHTML = sc.html.call(this);
    stage.appendChild(s); this.cur = s;
    const first = Z_SCREENS.findIndex(x => x.id === 'name'), last = Z_SCREENS.findIndex(x => x.id === 'how');
    this.el.querySelector('.z-top').classList.toggle('hide', sc.bar === false);
    this.el.querySelector('.z-bar i').style.width = Math.max(4, Math.min(100, (this.step - first + (sc.id === 'how' ? this.how / 3 : 0)) / (last - first + 1) * 100)) + '%';
    if (sc.mount) sc.mount.call(this);
  },
  next() {
    haptic(8);
    if (this.step >= Z_SCREENS.length - 1) return;
    this.dir = 1; this.step++;
    if (Z_SCREENS[this.step].id === 'how') this.how = 0;
    SFX.play('tap'); this.paint();
  },
  back() {
    haptic(8); this.dir = -1;
    if (Z_SCREENS[this.step].id === 'how' && this.how > 0) { this.how--; this.paint(); return; }
    this.step = Math.max(0, this.step - 1);
    while (Z_SCREENS[this.step].auto && this.step > 0) this.step--;   // never land back on the typed recap or the builder
    this.paint();
  },
  click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const z = b.dataset.z, a = this.a;
    if (z === 'back') return this.back();
    if (z === 'lang') { if (b.dataset.v !== LANG) setLang(b.dataset.v); return; }
    if (z === 'restore') { Cloud.signIn(); return; }
    if (z === 'next') return this.next();
    if (z === 'pick') {
      if (this.picking) return;
      const k = b.dataset.k; a[k] = k === 'lastWeek' || k === 'weeks' ? +b.dataset.v : b.dataset.v;
      this.picking = true; haptic(8);
      b.parentElement.querySelectorAll('.z-opt').forEach(o => o.classList.toggle('on', o === b));
      setTimeout(() => { this.picking = false; this.next(); }, 320);   // single choice moves on by itself
      return;
    }
    if (z === 'multi') {
      const v = b.dataset.v, list = a[b.dataset.k || 'struggles'], i = list.indexOf(v);
      i < 0 ? list.push(v) : list.splice(i, 1);
      b.classList.toggle('on', i < 0); haptic(6);
      this.q('[data-z=next]').textContent = tr(list.length ? 'Continue' : 'None of these');
      return;
    }
    if (z === 'seg') {   // segmented choice that stays on the screen
      const k = b.dataset.k; a[k] = k === 'sessionMin' || k === 'days' ? +b.dataset.v : b.dataset.v; haptic(6);
      b.parentElement.querySelectorAll('button').forEach(o => o.classList.toggle('on', o === b));
      this.validate(); return;
    }
    if (z === 'step') {  // − / + next to a number
      const k = b.dataset.k, inp = this.q(`input[name=${k}]`);
      a[k] = Math.max(0, Math.min(99, (+inp.value || 0) + +b.dataset.d)); inp.value = a[k]; haptic(5); return;
    }
    if (z === 'how') { if (this.how < 2) { this.how++; this.dir = 1; SFX.play('tap'); this.paint(); } else this.next(); return; }
    if (z === 'finish') { b.disabled = true; this.finish(b.dataset.v); }
  },
  input(e) {
    const el = e.target; if (!el.name) return;
    if (el.name === 'name') { this.a.name = el.value.replace(/^\s+/, ''); }
    else this.a[el.name] = el.value;
    this.validate();
  },
  validate() {
    const b = this.cur && this.cur.querySelector('[data-z=next]'); if (!b) return;
    const a = this.a, id = Z_SCREENS[this.step].id;
    if (id === 'name') b.disabled = !a.name.trim();
    if (id === 'body') b.disabled = !(+a.weight >= 30 && +a.weight <= 300 && +a.height >= 120 && +a.height <= 230 && +a.age >= 10 && +a.age <= 100);
  },

  /* ---------- What the answers turn into ---------- */
  recDays() { if (this.a.days) return this.a.days; const d = this.a.lastWeek ?? 3; return d <= 1 ? 3 : d <= 3 ? d + 1 : d <= 5 ? d : 5; },
  gym() { return this.a.style === 'gym'; },
  questId() {
    const g = this.a.goal, gym = this.gym();
    // A skill quest needs the Skills plan, and new people start on Free: their strength quest is one they can climb today
    return g === 'muscle' ? 'g_mass' : g === 'strong' ? (gym ? 'g_bench' : can('skills') ? 'g_muscleup' : 'g_pullups') : g === 'fat' ? 'g_pullups' : (gym ? 'g_pullups' : 'g_pushups');   // endurance, fitness, discipline
  },
  /* Bodyweight level from the pull-ups; the gym asks for it */
  level() { const pu = +this.a.pullups || 0; return this.gym() ? this.a.experience : pu >= 15 ? 'advanced' : pu >= 5 ? 'intermediate' : 'beginner'; },
  minutes() { return this.a.sessionMin || (this.gym() ? 60 : 45); },
  /* What the quest can realistically reach by the date, worked out as if these answers were already saved */
  questTarget() {
    const a = this.a, keep = S;
    S = { ...S, workouts: [], bodyweight: [{ date: today(), kg: +a.weight }], placement: { pullup: +a.pullups || 0, pushup: +a.pushups || 0, dip: +a.dips || 0 },
      profile: { ...S.profile, experience: this.level(), sex: a.sex, bodyGoal: 'gain' } };
    try { return goalTarget(GOAL_PRESETS.find(g => g.id === this.questId()), a.weeks); } finally { S = keep; }
  },
  questTitle() {
    const p = GOAL_PRESETS.find(g => g.id === this.questId()), t = this.questTarget();
    return p.type === 'reps' ? p.title.replace(/^\d+/, t) : p.type === 'lift' ? `${getEx(p.ex).name.replace(/^Barbell /, '')} ${t} kg` : p.type === 'weight' ? `Build lean muscle → ${t} kg` : p.title;
  },
  ageRange() { const n = +this.a.age; return n < 18 ? 'u18' : n < 25 ? '18-24' : n < 35 ? '25-34' : n < 45 ? '35-44' : '45+'; },
  finish(account) {
    const a = this.a, gym = this.gym();
    const d = { name: a.name.trim(), height: a.height, weight: a.weight, age: a.age, sex: a.sex,
      pullups: a.pullups, pushups: a.pushups, dips: a.dips, pistol: a.pistol, trainDays: this.recDays(),
      bodyGoal: a.goal === 'muscle' ? 'gain' : a.goal === 'fat' ? 'cut' : 'maintain',
      goal: this.questId(), target: this.questTarget(), weeks: a.weeks, why: '', discipline: gym ? 'gym' : 'cal',
      experience: this.level(), focus: { muscle: 'hypertrophy', strong: 'strength', fat: 'general', endure: 'endurance', fit: 'general', habits: 'general' }[a.goal] || 'general',
      kit: gym ? a.kit : '', bars: { both: ['pullbar', 'dipbars'], bar: ['pullbar'], none: [] }[a.bars].concat(a.style === 'both' ? 'dumbbell' : []), sessionMin: this.minutes(),
      limits: a.limits.filter(x => x !== 'careful'), careful: a.limits.includes('careful') };
    S.intro = { source: a.source, trainStyle: a.style, ageRange: this.ageRange(), lastWeekDays: a.lastWeek, progressScore: a.progress,
      struggles: [...a.struggles], firstGoal: a.goal, goalWeeks: a.weeks, account, secondsToFinish: Math.round((Date.now() - a.startedAt) / 1000), at: new Date().toISOString() };
    finishOnboarding(d);
    if (account === 'google') Cloud.signIn();
  },
};

/* ---------- Icons used only here ---------- */
const Z_IC = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  chevrons: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l6 6-6 6M13 6l6 6-6 6"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24"><path fill="#25F4EE" d="M9.5 9.3v-1A7 7 0 0 0 8.6 8.3a6.6 6.6 0 0 0-3.8 12 6.6 6.6 0 0 1 4.7-11z"/><path fill="#FE2C55" d="M9.7 20.6a3 3 0 0 0 3-2.9V2.6h2.7a5 5 0 0 1-.1-1h-3.7v15.1a3 3 0 0 1-4.4 2.5 3 3 0 0 0 2.5 1.4zm11-13V6.6a5 5 0 0 1-2.8-.8 5 5 0 0 0 2.8 1.8z"/><path fill="#fff" d="M15.7 16.4V8.8a8.6 8.6 0 0 0 5 1.6V7.6a5 5 0 0 1-2.8-1.8 5 5 0 0 1-2.2-3.2h-2.9v15.1a3 3 0 0 1-5.5 1.6 3 3 0 0 1 1.4-5.7l.8.1v-3A6.6 6.6 0 0 0 4.8 20.3a6.6 6.6 0 0 0 10.9-3.9z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24"><defs><radialGradient id="zig" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#zig)"/><rect x="6.5" y="6.5" width="11" height="11" rx="5.5" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="17.3" cy="6.7" r="1.2" fill="#fff"/></svg>',
  youtube: '<svg viewBox="0 0 24 24"><rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="#FF0000"/><path fill="#fff" d="M10 8.8v6.4l5.5-3.2z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path fill="#00D7FE" d="M3.6 2.3 13.4 12l-9.8 9.7a1.6 1.6 0 0 1-.6-1.3V3.6c0-.5.2-1 .6-1.3z"/><path fill="#FFCE00" d="m16.7 15.3-3.3-3.3 3.3-3.3 3.9 2.2c1.1.6 1.1 1.6 0 2.2z"/><path fill="#FF3A44" d="M16.7 15.3 13.4 12l-9.8 9.7c.4.4 1 .4 1.7.1z"/><path fill="#00F076" d="M5.3 2.2c-.7-.4-1.3-.3-1.7.1l9.8 9.7 3.3-3.3z"/></svg>',
  friends: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.4"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 19c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6v.5h-13zM16 19.5V19c0-1.9-.6-3.4-1.7-4.5.8-.3 1.6-.4 2.7-.4 2.8 0 4.5 1.6 4.5 4.3v1.1z"/></svg>',
  other: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12h18M7 7v10M17 7v10M4.5 9v6M19.5 9v6"/></svg>',
  gym: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  both: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11l-3-3M20 17H9l3 3"/></svg>',
  new: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-8M12 13c0-4 3-7 8-7 0 4-3 7-8 7zM12 15c0-3-2.5-5.5-7-5.5 0 3 2.5 5.5 7 5.5z"/></svg>',
};

/* ---------- Words that build sentences (the recap and the plan) ---------- */
const Z_STRUGGLES = [['quit', 'I start strong, then quit after a few weeks'], ['plan', "I don't know what to train each day"], ['stuck', "I'm stuck. My numbers stopped going up"], ['food', "I don't know how much to eat"], ['motiv', 'My motivation comes and goes'], ['time', "I don't have much time"]];
const Z_GOALS = [['muscle', 'Build muscle'], ['strong', 'Get strong & learn skills'], ['fat', 'Lose fat'], ['endure', 'Improve endurance'], ['fit', 'Get fit overall'], ['habits', 'Build discipline']];
// What the first screen promises has to be in the Free plan (plans.js)
const Z_FIXES = { quit: 'Habits and streaks to keep you coming back', plan: "Today's workout, ready when you open the app", stuck: 'Targets that tell you when to add reps or weight', food: 'Weigh-ins that show if you are eating enough', motiv: 'XP, ranks and badges for every session', time: 'Short sessions that fit your day', none: 'A plan that adapts as you get stronger' };

/* The recap: paragraphs of [text, highlighted?] pieces, each translated on its own */
function zRecap(a) {
  const v = a.progress, d = a.lastWeek ?? 0, out = [];
  out.push([['You rate your progress a '], [String(v), 1], [v <= 4 ? ". Something isn't clicking yet." : v <= 7 ? ". You're moving, but is it the fastest way?" : ". Good. Now let's make it measurable."]]);
  const dd = `${d} ${d === 1 ? 'day' : 'days'}`;
  out.push(d === 0 ? [['Last week you trained '], [dd, 1], [". Starting is the hard part, and you're already here."]]
    : d <= 2 ? [['You trained '], [dd, 1], [' last week. Enough to start, not enough to see real change.']]
    : d <= 5 ? [['You trained '], [dd, 1], [' last week. The effort is there.']]
    : [['You trained '], [dd, 1], [" last week. That's serious, and recovery matters too."]]);
  const P = { quit: 'you start strong, then drop off after a few weeks', plan: "you don't always know what to train each day", stuck: 'your numbers have stopped going up', food: "you're not sure how much to eat", motiv: 'your motivation comes and goes', time: 'time is tight' };
  const s = a.struggles.slice(0, 2);
  if (s.length) out.push([['And '], [P[s[0]], 1], ...(s[1] ? [[', and '], [P[s[1]], 1]] : []), ['.']]);
  const G = { muscle: 'build muscle', strong: 'get strong and learn skills', fat: 'lose fat', endure: 'improve your endurance', fit: 'get fit overall', habits: 'build discipline' };
  out.push([['You want to '], [G[a.goal] || G.muscle, 1], [", but without a plan that adapts to you, it's guesswork."]]);
  out.push([["That's not a willpower problem. "], ["It's a plan problem.", 1]]);
  return out.map(p => p.map(([t, h]) => [tr(t), h]));
}

/* ---------- Screens ---------- */
const zOpt = (k, v, label, i, cur, extra = '') => `<button class="z-opt ${cur === v ? 'on' : ''}" style="--i:${i}" data-z="pick" data-k="${k}" data-v="${v}">${extra}<span>${label}</span></button>`;
const zSeg = (k, opts, cur) => `<div class="z-seg">${opts.map(([v, l]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-z="seg" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;

const Z_SCREENS = [
  { id: 'welcome', bar: false, html() {
      return `<div class="z-lang" role="group" aria-label="Language">${[['en', 'EN'], ['es', 'ES']].map(([v, l]) => `<button class="${LANG === v ? 'on' : ''}" data-z="lang" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="z-welcome"><div class="z-hat">${Helm.stage(0, 'welcome', HELMETS[0].name)}</div><div class="z-kicker">Welcome to</div><h1 class="z-brand">Galeo</h1><p class="z-tag">Train smarter. Every rep counts.</p></div>
      <div class="z-foot">
        <div class="z-slider idle"><div class="z-fill"></div><div class="z-label">Slide to begin</div><div class="z-pct">0%</div>
          <button class="z-thumb" aria-label="Slide to begin"><span class="z-go">${Z_IC.chevrons}</span><span class="z-ok">${Z_IC.check}</span></button></div>
        ${Cloud.enabled() ? `<button class="z-restore" data-z="restore">Already use Galeo? <b>Restore with Google</b></button>` : ''}
      </div>`; }, mount() { zSlider.call(this); Helm.sync(); } },   // the straw hat moves from the first screen (audit M3)

  { id: 'name', html() {
      return `<h2 class="z-q">What's your name?</h2>
      <div class="z-name-wrap"><input class="z-name" name="name" maxlength="24" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" value="${esc(this.a.name)}"></div>
      <div class="z-foot"><button class="z-btn white" data-z="next" ${this.a.name.trim() ? '' : 'disabled'}>Continue</button></div>`; },
    mount() { setTimeout(() => this.q('input') && this.q('input').focus(), 350); } },

  { id: 'style', html() {
      return `<div class="z-scroll"><h2 class="z-q">How do you like to train?</h2>
      <div class="z-opts">${[['cal', 'Calisthenics', 'Bodyweight: bars, floor, skills'], ['gym', 'Gym / weights', 'Barbells, dumbbells, machines'], ['both', 'A bit of both', 'It changes week to week'], ['new', "I'm just starting", 'No routine yet, and that’s fine']]
        .map(([v, l, s], i) => zOpt('style', v, `${l}<span class="z-sub">${s}</span>`, i, this.a.style, `<span class="z-ic">${Z_IC[v]}</span>`)).join('')}</div></div>`; } },

  { id: 'lastWeek', html() {
      return `<div class="z-scroll"><h2 class="z-q">${this.nm()}, how many days did you train last week?</h2><p class="z-hint">Be honest. There are no wrong answers.</p>
      <div class="z-days">${[0, 1, 2, 3, 4, 5, 6, 7].map((d, i) => `<button class="z-opt ${this.a.lastWeek === d ? 'on' : ''}" style="--i:${i}" data-z="pick" data-k="lastWeek" data-v="${d}"><b>${d}</b><small>${d === 1 ? 'day' : 'days'}</small></button>`).join('')}</div></div>`; } },

  { id: 'progress', html() {
      return `<h2 class="z-q">How happy are you with your progress, ${this.nm()}?</h2>
      <div class="z-big">${this.a.progress}</div>
      <input class="z-range" type="range" min="1" max="10" step="1" value="${this.a.progress}" aria-label="Progress score">
      <div class="z-range-l"><span>1: Not happy at all</span><span>10: Very happy</span></div>
      <div style="flex:1"></div>
      <div class="z-foot"><button class="z-btn white" data-z="next">Continue</button></div>`; },
    mount() {
      const r = this.q('.z-range'), n = this.q('.z-big');
      const paint = () => { const v = +r.value; n.textContent = v; n.style.color = `hsl(${Math.round((v - 1) / 9 * 130)} 92% 58%)`; r.style.setProperty('--p', ((v - 1) / 9 * 100) + '%'); };
      r.addEventListener('input', e => { e.stopPropagation(); this.a.progress = +r.value; paint(); n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); haptic(4); });
      paint();
    } },

  { id: 'struggles', html() {
      return `<div class="z-scroll"><h2 class="z-q">${this.nm()}, do you relate to any of these?</h2><p class="z-hint">Pick all that apply.</p>
      <div class="z-opts">${Z_STRUGGLES.map(([v, l], i) => `<button class="z-opt ${this.a.struggles.includes(v) ? 'on' : ''}" style="--i:${i}" data-z="multi" data-v="${v}"><span>${l}</span><span class="z-tick">${Z_IC.check}</span></button>`).join('')}</div></div>
      <div class="z-foot"><button class="z-btn white" data-z="next">${this.a.struggles.length ? 'Continue' : 'None of these'}</button></div>`; } },

  { id: 'goal', html() {
      return `<div class="z-scroll"><h2 class="z-q">What do you want to achieve first?</h2>
      <div class="z-opts">${Z_GOALS.map(([v, l], i) => zOpt('goal', v, l, i, this.a.goal)).join('')}</div></div>`; } },

  { id: 'weeks', html() {
      return `<div class="z-scroll"><h2 class="z-q">By when?</h2><p class="z-hint">Galeo turns it into small steps with a date. You can change it later.</p>
      <div class="z-opts">${[[13, '90 days', 'A first clear result'], [26, '6 months', 'A change people notice'], [52, '12 months', 'A different level']]
        .map(([v, l, s], i) => zOpt('weeks', v, `${l}<span class="z-sub">${s}</span>`, i, this.a.weeks)).join('')}</div></div>`; } },

  { id: 'body', html() {
      const a = this.a, f = (k, label, ph, unit) => `<label class="z-field"><span>${label}</span><div class="z-num"><input name="${k}" type="number" inputmode="decimal" value="${esc(a[k])}" placeholder="${ph}"><em>${unit}</em></div></label>`;
      return `<div class="z-scroll"><h2 class="z-q">A few numbers about you</h2><p class="z-hint">They set your starting point. Not sure of your weight? A best guess is fine.</p>
      <div class="z-form">${zSeg('sex', [['m', 'Male'], ['f', 'Female']], a.sex)}
        <div class="z-grid">${f('age', 'Age', '22', 'yrs')}${f('height', 'Height', '171', 'cm')}${f('weight', 'Weight', '61', 'kg')}</div></div></div>
      <div class="z-foot"><button class="z-btn white" data-z="next" disabled>Continue</button></div>`; },
    mount() { this.validate(); } },

  { id: 'care', html() {
      return `<div class="z-scroll"><h2 class="z-q">Anything to work around?</h2><p class="z-hint">Galeo leaves out the moves that load it. Pick all that apply.</p>
      <div class="z-opts">${[...Object.entries(LIMITS).map(([k, L]) => [k, L.name]), ['careful', `My doctor says take it easy<span class="z-sub">Smaller steps, nothing very heavy</span>`]]
        .map(([v, l], i) => `<button class="z-opt ${this.a.limits.includes(v) ? 'on' : ''}" style="--i:${i}" data-z="multi" data-k="limits" data-v="${v}"><span>${l}</span><span class="z-tick">${Z_IC.check}</span></button>`).join('')}</div>
      <p class="z-note">Chest pain, dizziness or a recent injury? See a doctor before you start. Galeo isn't medical advice.</p></div>
      <div class="z-foot"><button class="z-btn white" data-z="next">${this.a.limits.length ? 'Continue' : 'None of these'}</button></div>`; } },

  { id: 'level', html() {
      const a = this.a;
      if (this.gym()) return `<div class="z-scroll"><h2 class="z-q">Your gym setup</h2><p class="z-hint">This shapes your plan, rep ranges and how fast Galeo adds weight.</p>
        <div class="z-form">
          <div class="z-field"><span>Experience</span>${zSeg('experience', [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']], a.experience)}</div>
          <div class="z-field"><span>Where do you train?</span>${zSeg('kit', [['gym', 'Full gym'], ['home', 'Home gym'], ['db', 'Dumbbells']], a.kit)}</div>
        </div></div>
        <div class="z-foot"><button class="z-btn white" data-z="next">Continue</button></div>`;
      const st = (k, label) => `<div class="z-stepper"><span>${label}</span><button data-z="step" data-k="${k}" data-d="-1" aria-label="Less">−</button><input name="${k}" type="number" inputmode="numeric" value="${a[k]}"><button data-z="step" data-k="${k}" data-d="1" aria-label="More">+</button></div>`;
      return `<div class="z-scroll"><h2 class="z-q">Your starting level</h2><p class="z-hint">Max strict reps in one set. A best guess is fine; Galeo adjusts as you log.</p>
        <div class="z-form">${st('pullups', 'Pull-ups')}${st('pushups', 'Push-ups')}${st('dips', 'Dips')}
          <div class="z-field"><span>Pistol squat?</span>${zSeg('pistol', [['no', 'No'], ['assisted', 'Assisted'], ['yes', 'Yes']], a.pistol)}</div></div></div>
        <div class="z-foot"><button class="z-btn white" data-z="next">Continue</button></div>`; } },

  { id: 'time', html() {
      const a = this.a, gym = this.gym();
      return `<div class="z-scroll"><h2 class="z-q">Your week</h2><p class="z-hint">A plan you can keep beats a perfect one.</p>
        <div class="z-form">
          <div class="z-field"><span>Days a week</span>${zSeg('days', [2, 3, 4, 5, 6].map(n => [n, n]), this.recDays())}</div>
          <div class="z-field"><span>Minutes per workout</span>${zSeg('sessionMin', [30, 45, 60, 90].map(n => [n, n]), this.minutes())}</div>
          ${gym ? '' : `<div class="z-field"><span>What can you use?</span>${zSeg('bars', [['both', 'Pull-up & dip bars'], ['bar', 'Pull-up bar'], ['none', 'Nothing yet']], a.bars)}</div>`}
        </div></div>
        <div class="z-foot"><button class="z-btn white" data-z="next">Continue</button></div>`; } },

  { id: 'source', html() {
      return `<div class="z-scroll"><h2 class="z-q">Last one, ${this.nm()}: how did you hear about Galeo?</h2>
      <div class="z-opts">${[['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['play', 'Google Play'], ['friends', 'Friend or family'], ['other', 'Somewhere else']]
        .map(([v, l], i) => zOpt('source', v, l, i, this.a.source, `<span class="z-ic">${Z_IC[v]}</span>`)).join('')}</div></div>`; } },

  { id: 'recap', bar: false, auto: true, html() {
      return `<div class="z-recap"></div><p class="z-skip">Tap to skip</p>
      <div class="z-foot"><button class="z-btn white" data-z="next" style="visibility:hidden">Yes, that's me</button></div>`; }, mount: zRecapMount },

  { id: 'lesson', html() {
      return `<div class="z-scroll z-lesson"><h2>Progress isn't luck. It's overload.</h2><p class="z-lead">Muscles grow when the work goes up <b>a little, week after week</b>, not when you train harder at random.</p>
      ${zChart(this.gym())}<p class="z-punch">And overload can be measured. <em>Galeo measures it for you.</em></p></div>
      <div class="z-foot"><button class="z-btn white" data-z="next">Continue</button></div>`; } },

  /* How Galeo works, in one screen (M3): the road of helmets, then the plan and Caleb in one line each */
  { id: 'how', html() {
      const road = [0, 7, 14, 21, HELMETS.length - 1];
      return `<div class="z-scroll"><h2 class="z-q">From a straw hat to a crown</h2>
      <div class="z-road">${road.map((h, i) => `<div style="--i:${i}">${Helm.img(h, 60)}<span>${esc(HELMETS[h].name)}</span></div>`).join('')}</div>
      <div class="z-how-list"><p><b>${HELMETS.length} helmets.</b> Each one is earned by training, never bought.</p>
        <p><b>Your plan builds itself</b> from your level, your days and your equipment.</p>
        <p><b>Caleb reads your log</b> and tells you when to add weight.</p></div></div>
      <div class="z-foot"><button class="z-btn white" data-z="next">Continue</button></div>`; } },

  { id: 'building', bar: false, auto: true, html() {
      return `<div class="z-building">
      <div class="z-ring"><svg viewBox="0 0 100 100"><defs><linearGradient id="zrg"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="7"/>
        <circle class="z-arc" cx="50" cy="50" r="44" fill="none" stroke="url(#zrg)" stroke-width="7" stroke-linecap="round" stroke-dasharray="276.5" stroke-dashoffset="276.5"/></svg><div class="z-pctbig">0%</div></div>
      <h2>Building your plan, ${this.nm()}…</h2>
      <div class="z-steps">${['Reading your answers', 'Setting your starting level', `Planning ${this.recDays()} days a week`, 'Choosing your Main Quest'].map(s => `<div><i>${Z_IC.check}</i><span>${s}</span></div>`).join('')}</div></div>`; },
    mount: zBuildMount },

  { id: 'plan', bar: false, html() {
      const a = this.a, rd = this.recDays(), last = a.lastWeek ?? 3, st = a.style || 'cal';
      const fixes = (a.struggles.length ? [...a.struggles] : ['plan']).slice(0, 3);
      if (fixes.length < 3) fixes.push('none');
      return `<div class="z-scroll z-plan"><h2>${this.nm()}, your plan is ready</h2>
        <div class="z-card z-quest"><small>Your Main Quest</small><b>${esc(this.questTitle())}</b></div>
        <div class="z-stats">
          <div class="z-card z-stat" style="animation-delay:.2s"><small>Training days</small><b>${rd} days a week</b><span>${last <= 1 ? 'Easy to keep. Start here.' : rd > last ? 'One more than last week.' : rd < last ? 'Room to recover and grow.' : 'Same rhythm, smarter plan.'}</span></div>
          <div class="z-card z-stat" style="animation-delay:.3s"><small>Style</small><b>${{ cal: 'Calisthenics', gym: 'Gym', both: 'Calisthenics', new: 'Calisthenics' }[st]}</b><span>${{ cal: 'Bodyweight progressions', gym: 'Weights and machines', both: 'Add the gym any time in Train', new: a.bars === 'none' ? 'No equipment needed' : 'Bodyweight progressions' }[st]}</span></div>
        </div>
        <div class="z-built"><h4>Built for you</h4>${fixes.map((f, i) => `<div style="animation-delay:${.45 + i * .12}s"><i>${Z_IC.check}</i><span>${Z_FIXES[f]}</span></div>`).join('')}</div>
        <p class="z-note">You can change your Main Quest and training days any time.</p>
      </div>
      <div class="z-foot">${Cloud.enabled()
        ? `<p class="z-note">Save your plan with a free account</p><button class="z-btn white" data-z="finish" data-v="google">${GOOGLE_G}<span>Continue with Google</span></button><button class="z-btn link" data-z="finish" data-v="local">Continue without an account</button>`
        : `<button class="z-btn white" data-z="finish" data-v="local">Start training</button>`}</div>`; } },
];

/* ---------- Welcome: glass progress track, red with − at rest, fills green with + as you slide ---------- */
function zSlider() {
  const s = this.q('.z-slider'), th = s.querySelector('.z-thumb'), fill = s.querySelector('.z-fill'), pct = s.querySelector('.z-pct');
  let x0 = null, dx = 0, lastTick = 0;
  const max = () => s.clientWidth - th.offsetWidth - 10;
  const set = v => {
    dx = Math.max(0, Math.min(max(), v));
    const p = dx / max();
    th.style.transform = `translateX(${dx}px)`; fill.style.width = (dx + 62) + 'px';
    s.style.setProperty('--p', p.toFixed(3)); pct.textContent = Math.round(p * 100) + '%';
    const t = Math.floor(p * 10); if (t !== lastTick) { lastTick = t; haptic(4); }   // light tick every 10%
  };
  const go = () => { s.classList.remove('idle'); s.classList.add('snap', 'done'); set(max()); haptic(18); SFX.play('swoosh'); this.later(() => this.next(), 650); };
  th.addEventListener('pointerdown', e => { x0 = e.clientX - dx; s.classList.remove('snap', 'idle'); try { th.setPointerCapture(e.pointerId); } catch (err) { } });
  th.addEventListener('pointermove', e => { if (x0 !== null) set(e.clientX - x0); });
  const end = () => { if (x0 === null) return; x0 = null; if (dx > max() * .8) go(); else { s.classList.add('snap'); set(0); } };
  th.addEventListener('pointerup', end); th.addEventListener('pointercancel', end);
  th.addEventListener('click', () => { if (dx < 4 && !s.classList.contains('done')) go(); });   // tap or keyboard also starts
}

/* ---------- The recap types the person's answers back to them ---------- */
function zRecapMount() {
  const box = this.q('.z-recap'), yes = this.q('[data-z=next]'), skip = this.q('.z-skip'), paras = zRecap(this.a);
  let done = false;
  const para = (p, n, last) => {   // n = how many characters of this paragraph to show
    const el = document.createElement('p'); if (last) el.className = 'last';
    let left = n;
    for (const [t, h] of p) {
      if (left <= 0) break;
      const part = t.slice(0, left); left -= t.length;
      if (h) { const em = document.createElement('em'); em.textContent = part; el.appendChild(em); } else el.appendChild(document.createTextNode(part));
    }
    return el;
  };
  const len = p => p.reduce((n, [t]) => n + t.length, 0);
  const finish = () => {
    if (done) return; done = true; this.clear();
    box.replaceChildren(...paras.map((p, i) => { const el = para(p, Infinity, i === paras.length - 1); el.style.setProperty('--i', i); return el; }));
    skip.style.opacity = 0; yes.style.visibility = 'visible'; yes.classList.add('z-reveal');
  };
  box.addEventListener('click', finish); skip.addEventListener('click', finish);
  // No more typing (M3): it took about 17 seconds. Every line now comes in with a short fade, one after the other.
  box.classList.add('z-lines'); return finish();
  let pi = 0, ci = 0;   // eslint-disable-line no-unreachable (the typing, kept for reference)
  const tick = () => {
    if (pi >= paras.length) return finish();
    const p = paras[pi], total = len(p); ci++;
    const caret = document.createElement('span'); caret.className = 'z-caret';
    const cur = para(p, ci, pi === paras.length - 1); cur.appendChild(caret);
    box.replaceChildren(...paras.slice(0, pi).map(x => para(x, Infinity)), cur);
    const ch = p.map(([t]) => t).join('')[ci - 1];
    let wait = 24;
    if (ci >= total) { pi++; ci = 0; wait = 650; } else if ('.,?'.includes(ch)) wait = 220;
    this.later(tick, wait);
  };
  this.later(tick, 500);
}

/* ---------- Lesson chart: the work goes up a little every week ---------- */
function zChart(gym) {
  const vals = gym ? [40, 42.5, 45, 47.5, 50] : [6, 7, 8, 9, 10];
  const labels = gym ? vals.map(v => v + ' kg') : vals.map(v => `${v} reps`);
  const [ex, nextEx] = gym ? ['Bench press', '+2.5 kg'] : ['Pull-ups', 'Chest-to-bar'];
  const W = 340, H = 210, bw = 38, gap = 14, x0 = 8, base = 170, maxH = 120, lo = vals[0] * .55, hi = vals[vals.length - 1];
  let bars = '';
  vals.forEach((v, i) => {
    const h = 30 + (v - lo) / (hi - lo) * (maxH - 30), x = x0 + i * (bw + gap), d = .35 + i * .22;
    bars += `<rect class="z-b" x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="9" fill="url(#zcg)" style="animation-delay:${d}s"/>`
      + `<text class="z-lbl" x="${x + bw / 2}" y="${base - h - 8}" text-anchor="middle" font-size="11" font-weight="700" fill="#f5f5f7" style="animation-delay:${d + .35}s">${labels[i]}</text>`
      + `<text class="z-lbl" x="${x + bw / 2}" y="${base + 18}" text-anchor="middle" font-size="11" fill="rgba(235,235,245,.5)" style="animation-delay:${d}s">Wk ${i + 1}</text>`;
  });
  const lx = x0 + 5 * (bw + gap) + 4, ld = .35 + 5 * .22;
  return `<svg class="z-chart" viewBox="0 0 ${W} ${H + 10}" role="img" aria-label="Progressive overload">
    <defs><linearGradient id="zcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient></defs>
    <text x="${x0}" y="14" font-size="12" font-weight="700" fill="rgba(235,235,245,.6)">${ex}</text>
    <line x1="${x0}" y1="${base}" x2="${W - 4}" y2="${base}" stroke="rgba(255,255,255,.12)"/>${bars}
    <g class="z-lbl" style="animation-delay:${ld}s">
      <path d="M${lx + 6} ${base - 62} l12 -26 l12 26 z" fill="var(--success)"/>
      <rect x="${lx - 8}" y="${base - 58}" width="68" height="40" rx="10" fill="color-mix(in srgb, var(--success) 14%, transparent)" stroke="color-mix(in srgb, var(--success) 50%, transparent)"/>
      <text x="${lx + 26}" y="${base - 42}" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--success)" data-i18n="zchart">Level up</text>
      <text x="${lx + 26}" y="${base - 27}" text-anchor="middle" font-size="10" fill="#f5f5f7">${nextEx}</text>
    </g></svg>`;
}

/* ---------- How it works: three small pictures ---------- */
function zHowVisual(i) {
  if (i === 0) {
    const pat = { 3: [1, 0, 1, 0, 1, 0, 0], 4: [1, 1, 0, 1, 1, 0, 0], 5: [1, 1, 1, 0, 1, 1, 0] }[this.recDays()] || [1, 0, 1, 0, 1, 0, 0];
    const mon = new Date(2024, 0, 1);   // a Monday
    const names = Array.from({ length: 7 }, (_, k) => { const d = new Date(mon); d.setDate(1 + k); return d.toLocaleDateString(LOCALE, { weekday: 'narrow' }).toUpperCase(); });
    return `<div class="z-card z-week">${names.map((d, k) => `<div style="--i:${k}"><small>${d}</small><span class="${pat[k] ? 't' : ''}">${pat[k] ? '●' : '–'}</span></div>`).join('')}</div>`;
  }
  if (i === 1) return `<div class="z-card z-xp"><div class="z-row">${Helm.img(2, 84)}
      <div><b>${RANKS[1].title}</b><small>Level 3 · 720 / 1,000 XP</small></div></div>
      <div class="z-xpbar"><i></i></div>
      <div class="z-chips"><span class="gold" style="--i:0">+40 XP</span><span class="z-fire" style="--i:1">🔥 5-day streak</span><span style="--i:2">✓ Habit done</span></div></div>`;
  return `<div class="z-chat"><div class="z-bub me" style="animation-delay:.15s">What should I train today?</div>
    <div class="z-bub ai" style="animation-delay:.9s">Pull day, ${this.nm()}. Last time: 3 × 8. Today, go for 3 × 9.</div></div>`;
}

/* ---------- Building your plan ---------- */
function zBuildMount() {
  const arc = this.q('.z-arc'), pct = this.q('.z-pctbig'), rows = [...this.cur.querySelectorAll('.z-steps div')];
  const total = matchMedia('(prefers-reduced-motion: reduce)').matches ? 600 : 3600, t0 = performance.now();
  let raf;
  const frame = now => {
    const p = Math.min(1, (now - t0) / total), e = 1 - Math.pow(1 - p, 2.2);
    arc.style.strokeDashoffset = 276.5 * (1 - e);
    pct.textContent = Math.round(e * 100) + '%';
    rows.forEach((r, i) => { const on = e >= (i + 1) / rows.length - .02; if (on && !r.classList.contains('done')) haptic(6); r.classList.toggle('done', on); });
    if (p < 1) raf = requestAnimationFrame(frame); else { SFX.play('badge'); this.later(() => this.next(), 500); }
  };
  raf = requestAnimationFrame(frame);
  this.timers.push(() => cancelAnimationFrame(raf));
}
