/* GALEO — the welcome and the sign-in (v1.48.0): one helmet, live widgets, and the person's own words.

   Every screen is the helmet plus one live widget (live.js) that fills the page and does something real: they build the Habits widget
   they will have, check off their first habit, lift the first rep, choose the days of their week. In between, Galeo answers: a chart
   of what they said stopped them, that they can change with one tap.
     1 who do you want to become · 2 what stopped you, and the other ending · 3 your widget and 66 days of it · 4 your training
     5 what a look tells you · 6 the armor · 7 your first 90 days · 8 GALEO, the sign-in

   One stage stays on screen the whole time: the moving helmet (helm.js). A "camera" (CSS, data-cam) moves it with transform only. Its
   two rings are training (blue) and habits (green). The name GALEO opens and closes the story, always the same drawing (galeoMark).

   Made-up data says "Example" or "A sketch of your words". What comes from the answers is worked out with the app's own rules (goalTarget,
   levelFromXP) and says "estimate". Studies are named where they are used. Never asks about money.

   It is a full-screen layer (#intro) on top of #app while S.onboarded is false: render() calls Intro.show(), and
   Intro.hide() once onboarded (also after signing in brings back a cloud copy). Styles: "The welcome" in styles.css.
   Saved when it finishes: S.profile / S.levels / S.goal / S.habits (finishOnboarding in app.js) plus S.intro:
   { trainStyle, struggles[], firstGoal, goalWeeks, ageRange, account, secondsToFinish, at }. */

/* [id, who they want to become, icon, color, our answer] */
const OB_GOALS = [
  ['muscle', 'Someone with more muscle', 'dumbbell', '#0a84ff', 'Muscle is built a little every week. We keep the count.'],
  ['strong', 'Someone who masters their body', 'skill', '#7d7aff', 'Strength is a skill, and every skill has steps.'],
  ['fat', 'Someone with less fat', 'scale', '#ff7a59', 'Slow is what lasts. We watch the trend, not the day.'],
  ['endure', 'Someone who doesn\'t tire', 'bolt', '#ffd60a', 'One more rep than last time. That is the whole secret.'],
  ['fit', 'Someone healthier', 'heart', '#ff6ad5', 'You don\'t need the perfect plan. You need one that fits you.'],
  ['habits', 'Someone with discipline', 'shield', '#30d158', 'Discipline is a promise you keep in small pieces.'],
];
/* [id, what they say, icon, color, our answer] */
const OB_WALLS = [
  ['quit', 'I start strong, then quit', 'refresh', '#ff7a59', 'You don\'t need more willpower. You need a smaller first step.'],
  ['plan', 'I never know what to train', 'target', '#0a84ff', 'Then that part is ours. You open Galeo and the workout is there.'],
  ['stuck', 'My numbers stopped moving', 'chart', '#7d7aff', 'Stuck often means nobody moved the target. We will.'],
  ['motiv', 'My motivation comes and goes', 'flame', '#ff9f0a', 'Good to know. We won\'t build this on motivation.'],
  ['time', 'I never have enough time', 'timer', '#64d2ff', 'Then we start with what fits. Short still counts.'],
  ['blind', 'I can\'t see my progress', 'search', '#ff6ad5', 'Most progress is invisible until someone draws it.'],
];
/* What each of those looks like over twelve weeks, and the other ending: [title, what happened, the shape, the new title, what changes] */
const OB_STORIES = {
  quit: ['Big starts burn out.', 'All in for three weeks. Then life, then nothing. It wasn\'t a lack of character.', [90, 96, 88, 62, 34, 14, 4, 0, 0, 0, 0, 0], 'So start smaller.', 'Less on day one, still there in week twelve. Any amount keeps the streak.'],
  plan: ['Guessing is tiring.', 'Some days a lot, some days nothing, and nobody to say what comes next.', [52, 12, 64, 0, 30, 72, 10, 42, 0, 54, 12, 24], 'So stop guessing.', 'Every session follows the last one. You only have to show up.'],
  stuck: ['Same target, same result.', 'It climbed at the start. Then the same weights gave the same numbers.', [30, 42, 52, 56, 56, 55, 56, 55, 56, 56, 55, 56], 'So move the target.', 'A little more when you are ready, a little less when you are not.'],
  motiv: ['Motivation comes in waves.', 'Great weeks, then quiet ones. It happens to everyone who trains.', [22, 72, 95, 48, 12, 30, 82, 60, 12, 20, 76, 24], 'So let habits carry you.', 'They fill the quiet weeks, on the days you don\'t feel like it.'],
  time: ['Full days leave gaps.', 'One week yes, two weeks no. Not for lack of wanting to.', [60, 0, 48, 0, 0, 62, 0, 40, 0, 0, 54, 0], 'So make it fit.', 'Shorter sessions go between the gaps. Short still counts.'],
  blind: ['You were moving.', 'It was happening all along. Nobody was drawing it for you.', [20, 25, 30, 35, 42, 48, 54, 60, 66, 72, 80, 88], 'So let\'s light it up.', 'Every set and every habit leaves a mark you can see.'],
};
const OB_BETTER = [24, 30, 36, 34, 42, 48, 40, 52, 58, 64, 70, 78];
/* The first habits. id: one of DEFAULT_HABITS; the others are new ones. The Free plan has room for these four and the workout */
const OB_HABITS = [
  { key: 'water', id: 'water', name: 'Drink water', icon: 'drop', c: '#64d2ff' },
  { key: 'sleep', id: 'sleep', name: 'Slept 7+ hours', icon: 'moon', c: '#7d7aff' },
  { key: 'walk', name: 'Walk', icon: 'mountain', c: '#c3e64b', make: { type: 'count', target: 8000, unit: 'steps', step: 1000, cat: 'body', tod: 'any' } },
  { key: 'read', name: 'Read a book', icon: 'book', c: '#3ee6b0', make: { type: 'count', target: 10, unit: 'pages', step: 5, cat: 'mind', tod: 'evening' } },
  { key: 'stretch', id: 'stretch', name: 'Stretch / mobility 10 min', icon: 'leaf', c: '#30d158' },
  { key: 'grateful', id: 'grateful', name: 'Gratitude: 3 things', icon: 'heart', c: '#ff8fab' },
  { key: 'journal', name: 'Journal', icon: 'edit', c: '#d2a679', make: { type: 'check', cat: 'mind', tod: 'evening' } },
  { key: 'phone', name: 'Phone away at night', icon: 'phone', c: '#bf5af2', make: { type: 'check', cat: 'mind', tod: 'evening' } },
];
const OB_HABITS_MAX = FREE_HABITS - 1;
const OB_BLUE = '#0a84ff', OB_GREEN = '#30d158', OB_LIGHT = '#8d8f9c';
const obHabit = k => OB_HABITS.find(h => h.key === k);
const OB_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';

const Intro = {
  el: null, cur: null, step: 0, a: null, bag: [], hi: -1, returning: false, guard: false, auraN: 0,

  fresh() {
    return { name: S.profile.name || '', goal: '', walls: [], style: '', pullups: 0, pushups: 0, dips: 0, experience: 'beginner', kit: 'gym', bars: 'both',
      week: [1, 3, 5], sessionMin: 45, sex: 'm', age: '', height: '', weight: '', limits: [], habits: ['water', 'sleep'], done: [], weeks: 13, startedAt: Date.now() };
  },
  show() {
    if (this.el) {   // signed in from "I already have an account", and that account has nothing saved yet: start from here
      if (this.returning && Cloud.user && Cloud.status === 'synced') { this.returning = false; if (!this.a.name) this.a.name = S.profile.name || ''; this.go('goal'); }
      return;
    }
    if (!this.a) this.a = this.fresh();
    const el = this.el = document.createElement('div');
    el.id = 'intro';
    el.innerHTML = `<div class="ob-aura" aria-hidden="true"><i></i><i></i></div>
      <div class="ob-in">
        <div class="ob-mark">${galeoMark()}</div>
        <div class="ob-cam"><svg class="ob-rings" viewBox="0 0 200 200" aria-hidden="true">${[['t', 96], ['h', 87]].map(([k, r]) => `<circle class="tr" cx="100" cy="100" r="${r}"/><circle class="v ${k}" cx="100" cy="100" r="${r}" pathLength="100"/>`).join('')}</svg><div class="ob-helm"></div></div>
        <div class="ob-top"><button class="ob-pill" data-z="back" aria-label="Back">${OB_BACK}</button><div class="ob-bar" aria-hidden="true"><i></i></div><button class="ob-skip" data-z="skip">Skip</button></div>
        <div class="ob-stage"></div>
        <div class="ob-foot"><button class="ob-btn" data-z="next"></button><button class="ob-link" data-z="link"></button></div>
      </div>`;
    document.body.appendChild(el);
    el.addEventListener('click', e => this.click(e));
    el.addEventListener('input', e => { const x = e.target; if (x.name === 'name') this.a.name = x.value.replace(/^\s+/, ''); else if (x.name) this.number(x); this.check(); });
    el.addEventListener('focusout', e => { const x = e.target, L = BODY_LIMITS[x.name]; if (L && x.value && +x.value < L[0]) this.limit(x, `min ${L[0]}`); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const b = this.btn(); if (!b.disabled) b.click(); else e.target.blur(); } });
    el.addEventListener('contextmenu', e => { if (!e.target.matches('input')) e.preventDefault(); });   // holding the button is part of the story
    this.onPop = () => { if (!this.guard) return; this.guard = false; if (this.step > 0) { this.back(); if (this.step > 0) this.hold(); } };
    addEventListener('popstate', this.onPop);
    this.helmet(0);
    this.paint();
  },
  hide() {
    if (!this.el) return;
    const el = this.el; this.el = null; this.clear();
    removeEventListener('popstate', this.onPop);
    if (this.guard) { this.guard = false; history.back(); }
    el.classList.add('ob-leave'); setTimeout(() => el.remove(), 520);
  },
  reset() { this.hide(); this.a = null; this.step = 0; this.hi = -1; this.returning = false; },
  hold() { if (!this.guard) { this.guard = true; history.pushState({ ob: 1 }, ''); } },   // Android's back button goes one screen back instead of closing the app

  /* ---------- Plumbing ---------- */
  later(fn, ms) { const id = setTimeout(fn, ms); this.bag.push(() => clearTimeout(id)); return id; },
  clear() { this.bag.forEach(f => f()); this.bag = []; },
  /* Runs f(seconds since the last frame) until it returns false or the screen changes */
  frames(f) {
    let id = 0, last = 0, off = false;
    const loop = t => { if (off) return; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; if (f(dt) !== false) id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    const stop = () => { off = true; cancelAnimationFrame(id); };
    this.bag.push(stop); return stop;
  },
  q(s) { return this.cur.querySelector(s); },
  btn() { return this.el.querySelector('.ob-btn'); },
  sc() { return OB[this.step]; },
  /* A sentence with the person's name in front, or without it if they didn't say it */
  hi_(rest, alone) { const n = (this.a.name || '').trim(); return n ? `${esc(n)}, ${rest}` : alone; },
  go(id) { this.step = OB.findIndex(x => x.id === id); this.paint(); },

  paint(back = false) {
    this.clear();
    const sc = this.sc(), el = this.el, stage = el.querySelector('.ob-stage');
    if (this.step > 0) this.hold();
    const old = this.cur;
    if (old) { old.classList.add('out'); old.inert = true; setTimeout(() => old.remove(), 260); }
    el.dataset.cam = typeof sc.cam === 'function' ? sc.cam.call(this) : sc.cam;
    el.dataset.at = sc.id;
    const s = document.createElement('section');
    s.className = 'ob-screen' + (back ? ' back' : ''); s.innerHTML = sc.html.call(this);
    stage.appendChild(s); this.cur = s;
    const h = s.querySelector('h1, h2');
    if (h) { obWords(h); h.tabIndex = -1; if (old) h.focus({ preventScroll: true }); }
    const n = OB.findIndex(x => x.id === 'sign');
    el.querySelector('.ob-top').classList.toggle('hide', this.step === 0);
    el.querySelector('.ob-skip').classList.toggle('hide', sc.skip === false);
    el.querySelector('.ob-bar i').style.transform = `scaleX(${this.returning ? 0 : Math.min(1, this.step / n)})`;
    this.aura(typeof sc.aura === 'function' ? sc.aura.call(this) : sc.aura || OB_LIGHT);
    this.rings(sc.rings ? sc.rings.call(this) : [0, 0]);
    if (!sc.helm && this.hi !== 0) this.helmet(0);
    this.foot(); this.check();
    if (sc.mount) sc.mount.call(this);
    if (old) Helm.turn(back ? -5 : 5);
  },
  /* The white button is always the same one, in the same place: only its words change */
  foot(label, act) {
    const sc = this.sc(), b = this.btn(), l = this.el.querySelector('.ob-link'), txt = label || (typeof sc.btn === 'function' ? sc.btn.call(this) : sc.btn) || 'Continue';
    b.dataset.z = act || sc.act || 'next'; b.removeAttribute('aria-busy');
    if (b.dataset.t !== txt) { b.dataset.t = txt; b.innerHTML = `<span>${txt}</span>`; }
    const link = typeof sc.link === 'function' ? sc.link.call(this) : sc.link || '';
    l.innerHTML = link; l.classList.toggle('hide', !link); l.disabled = !link;
  },
  check() { const sc = this.sc(), b = this.btn(); b.disabled = !!(sc.ok && !sc.ok.call(this)); },
  say(txt, sel = '.ob-say') {
    const p = this.q(sel); if (!p || p.dataset.t === txt) return;
    p.dataset.t = txt; p.innerHTML = txt; p.classList.remove('swap'); void p.offsetWidth; p.classList.add('swap');
  },
  aura(c) {   // two lights take turns, so the color changes with opacity alone
    const two = this.el.querySelectorAll('.ob-aura i'), on = two[this.auraN]; if (on.dataset.c === c) return;
    this.auraN ^= 1; const next = two[this.auraN];
    next.dataset.c = c; next.style.setProperty('--c', c); next.classList.add('on'); on.classList.remove('on');
  },
  /* 0–1 each. calm: follows the finger, without the slow transition */
  rings([t, h], live = false) {
    const r = this.el.querySelector('.ob-rings'); r.classList.toggle('live', live); r.classList.toggle('on', t > 0 || h > 0);
    [['.t', t], ['.h', h]].forEach(([k, v]) => { const c = r.querySelector(k); c.style.strokeDashoffset = 100 * (1 - Math.min(1, v)); c.style.opacity = v > 0 ? 1 : 0; });
  },
  /* Changes the helmet on the stage. pic: only the picture, for the moments when many go by in a second */
  helmet(i, pic = false, place = 'welcome') {
    if (i === this.hi && !pic && this.hpic === false) return;
    const box = this.el.querySelector('.ob-helm');
    if (pic && this.hpic) { const im = box.querySelector('img'); im.dataset.pic = i; im.src = `icons/helmets/${i}.webp`; if (i > this.hi) { im.classList.remove('pop'); void im.offsetWidth; im.classList.add('pop'); } }
    else box.innerHTML = pic ? `<div class="helm-stage">${Helm.img(i, 256).replace('loading="lazy"', '')}</div>` : Helm.stage(i, place, HELMETS[i].name);
    this.hi = i; this.hpic = pic;
    if (!pic) Helm.sync();
  },

  /* ---------- What the person does ---------- */
  next() {
    if (this.step >= OB.length - 1) return;
    haptic(8); SFX.play('move'); this.step++; this.paint();
  },
  back() {
    haptic(8); SFX.play('close');
    if (this.returning) { this.returning = false; this.step = 0; } else { this.step = Math.max(0, this.step - 1); if (this.sc().id === 'story' && !this.a.walls.length) this.step--; }
    this.paint(true);
  },
  click(e) {
    const b = e.target.closest('button, [data-z]'); if (!b || b.disabled || !this.el) return;
    const z = b.dataset.z, a = this.a, sc = this.sc(), v = b.dataset.v, k = b.dataset.k;
    if (z === 'back') return this.back();
    if (z === 'skip') { if (sc.skipped) sc.skipped.call(this); return this.next(); }
    if (z === 'next') { if (sc.id === 'name') { const i = this.q('input'); if (i) i.blur(); } return this.next(); }
    if (z === 'link') return sc.onLink && sc.onLink.call(this);
    if (z === 'lang') { if (v !== LANG) setLang(v); return; }
    if (z === 'sound') { S.settings.sound = S.settings.sound === false; b.innerHTML = icon(S.settings.sound ? 'sound' : 'mute'); b.setAttribute('aria-pressed', S.settings.sound); SFX.play('pick'); return; }
    if (z === 'pick') {   // one of several
      a[k] = v; SFX.play('pick'); haptic(8);
      b.parentElement.querySelectorAll('[data-z=pick]').forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
      if (sc.picked) sc.picked.call(this, v, b); this.check(); return;
    }
    if (z === 'multi') {
      const list = a[k], i = list.indexOf(v), max = +b.dataset.max || 99;
      if (i < 0 && list.length >= max) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); haptic(20); return; }
      i < 0 ? list.push(v) : list.splice(i, 1);
      b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); SFX.play(i < 0 ? 'pick' : 'unpick'); haptic(8);
      if (sc.picked) sc.picked.call(this, v, b, i < 0); this.check(); return;
    }
    if (z === 'seg') {
      a[k] = k === 'sessionMin' || k === 'weeks' ? +v : v; SFX.play('pick'); haptic(6);
      b.parentElement.querySelectorAll('button').forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
      if (sc.picked) sc.picked.call(this, v, b); return;
    }
    if (z === 'day') {
      const d = +v, i = a.week.indexOf(d); i < 0 ? a.week.push(d) : a.week.splice(i, 1);
      b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); SFX.play(i < 0 ? 'pick' : 'unpick'); haptic(8); sc.picked.call(this); this.check(); return;
    }
    if (z === 'num') {
      const inp = this.q(`input[name=${k}]`); a[k] = Math.max(0, Math.min(99, (+inp.value || 0) + +b.dataset.d)); inp.value = a[k]; SFX.play('tick', a[k]); haptic(5); return;
    }
    if (sc.do) sc.do.call(this, z, b);
  },

  /* A number being typed: only digits (weight takes one decimal), and never past the limit. The key that would pass it does nothing,
     and the unit under the number says the limit for a moment */
  number(x) {
    const k = x.name, most = (BODY_LIMITS[k] || [0, 99])[1], raw = x.value.replace(',', '.');
    let v = (k === 'weight' ? (raw.replace(/[^\d.]/g, '').match(/^\d*\.?\d?/) || [''])[0] : raw.replace(/\D/g, '')).replace(/^0+(?=\d)/, '');
    const over = +v > most; if (over) v = String(this.a[k] ?? '');
    if (x.value !== v) x.value = v;
    this.a[k] = v;
    if (over) this.limit(x, `max ${most}`); else this.limit(x, '');
  },
  limit(x, say) {
    const box = x.closest('label'), em = box && box.querySelector('em');
    if (say) { const n = box || x; n.classList.remove('no'); void n.offsetWidth; n.classList.add('no'); haptic(20); }
    if (!em) return;
    clearTimeout(em._t); box.classList.toggle('bad', !!say); setText(em, tr(`${say ? say + ' ' : ''}${em.dataset.u}`));
    if (say.startsWith('max')) em._t = setTimeout(() => this.limit(x, ''), 1800);
  },

  /* ---------- What the answers turn into ---------- */
  gym() { return this.a.style === 'gym'; },
  noBar() { return !this.gym() && this.a.bars === 'none'; },
  schedule() { return [...this.a.week].sort((x, y) => x - y); },
  kg() { return inBody('weight', this.a.weight) ? +this.a.weight : 0; },
  level() { const pu = +this.a.pullups || 0; return this.gym() ? this.a.experience : pu >= 15 ? 'advanced' : pu >= 5 ? 'intermediate' : 'beginner'; },
  /* The first Main Quest: one they can climb today with what they have, on the Free plan */
  quest() {
    const g = this.a.goal, id = g === 'muscle' && this.kg() ? 'g_mass' : this.gym() && ['muscle', 'strong'].includes(g) ? 'g_bench' : this.noBar() ? 'g_pushups' : ['muscle', 'strong', 'fat'].includes(g) || this.gym() ? 'g_pullups' : 'g_pushups';
    return GOAL_PRESETS.find(x => x.id === id);
  },
  /* Where it starts and what it can realistically reach, worked out by the app's own rules as if these answers were saved */
  reach(weeks = this.a.weeks) {
    const a = this.a, keep = S, p = this.quest(), kg = this.kg();
    S = { ...S, workouts: [], bodyweight: kg ? [{ date: today(), kg }] : [], placement: { pullup: +a.pullups || 0, pushup: +a.pushups || 0, dip: +a.dips || 0 },
      profile: { ...S.profile, experience: this.level(), sex: a.sex, bodyGoal: a.goal === 'fat' ? 'cut' : 'gain' } };
    try { return { p, from: goalStart(p) || (p.type === 'lift' ? goalTarget(p, 0) : 0), to: goalTarget(p, weeks) }; } finally { S = keep; }
  },
  /* About how much XP a day, with the app's real rules: 10 per habit, 30 for a full day, about 95 per workout.
     Counting 7 good days in 10, because nobody does all of them */
  pace() { return .7 * (10 * this.a.habits.length + 30) + .8 * 95 * this.a.week.length / 7; },
  finish(account) {
    const a = this.a, gym = this.gym(), age = inBody('age', a.age) ? +a.age : 0, d = { name: a.name.trim(), height: inBody('height', a.height) ? a.height : '', weight: this.kg(), age: inBody('age', a.age) ? a.age : '', sex: a.sex,
      pullups: a.pullups, pushups: a.pushups, dips: a.dips, pistol: 'no', trainDays: a.week.length, schedule: this.schedule(),
      bodyGoal: a.goal === 'muscle' ? 'gain' : a.goal === 'fat' ? 'cut' : 'maintain',
      goal: this.quest().id, target: this.reach().to, weeks: a.weeks, why: '', discipline: gym ? 'gym' : 'cal',
      experience: this.level(), focus: { muscle: 'hypertrophy', strong: 'strength', endure: 'endurance' }[a.goal] || 'general',
      kit: gym ? a.kit : '', bars: { both: ['pullbar', 'dipbars'], bar: ['pullbar'], none: [] }[a.bars].concat(a.style === 'both' ? 'dumbbell' : []), sessionMin: a.sessionMin,
      limits: a.limits.filter(x => x !== 'careful'), careful: a.limits.includes('careful'), habits: a.habits.map(obHabit), checked: a.done.filter(k => a.habits.includes(k)) };
    S.intro = { trainStyle: a.style, struggles: [...a.walls], firstGoal: a.goal, goalWeeks: a.weeks, ageRange: !age ? '' : age < 18 ? 'u18' : age < 25 ? '18-24' : age < 35 ? '25-34' : age < 45 ? '35-44' : '45+',
      account, secondsToFinish: Math.round((Date.now() - a.startedAt) / 1000), at: new Date().toISOString() };
    SFX.play('reveal');
    finishOnboarding(d);
    if (account === 'google') Cloud.signIn();
  },
  /* Someone who already has an account. Android opens a Chrome tab and comes back by itself; the web waits for the window to close */
  async restore(b) {
    b.setAttribute('aria-busy', 'true'); this.say('Opening Google…', '.ob-note');
    await Cloud.signIn();
    if (this.el && this.returning) this.later(() => { b.removeAttribute('aria-busy'); this.say(OB_PRIVATE, '.ob-note'); }, Native.isApp ? 4000 : 600);
  },
};
const OB_PRIVATE = 'Private to you. Delete it any time from your account.';

/* ---------- Small pieces ---------- */
/* Splits a title into words that rise one after the other. The screen reader gets the whole sentence */
function obWords(h) {
  const txt = h.textContent.trim(); h.setAttribute('aria-label', txt); h.textContent = '';
  txt.split(/\s+/).forEach((w, i) => { const s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i); s.textContent = w; h.append(s, ' '); });
}
/* A choice as wide as the page. The answer opens inside it, so nobody has to look somewhere else */
const obRow = (z, k, [v, label, ic, c, back], on, extra = '') => `<button class="ob-row ${on ? 'on' : ''}" data-z="${z}" data-k="${k}" data-v="${v}" aria-pressed="${on}" style="--tc:${c}" ${extra}><i class="ob-ric">${icon(ic)}</i><span class="ob-rt"><b>${label}</b><span class="ob-back"><span>${back}</span></span></span><i class="ob-tick">${icon('check', 'xs')}</i></button>`;
const obSeg = (k, opts, cur, label) => `<div class="ob-seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-z="seg" data-k="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
const obField = (label, body) => `<div class="ob-field"><span>${label}</span>${body}</div>`;
const obCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- The screens ----------
   cam: where the stage stands (styles.css) · aura: the light · rings: [training, habits] 0–1 · ok(): may they go on ·
   helm: this screen puts its own helmet · act: what the white button does (next, unless it says so) */
const OB = [
  { id: 'hello', cam: 'hero', aura: OB_LIGHT, skip: false, btn: 'Begin', html() {
      return `<div class="ob-corner"><div class="ob-lang" role="group" aria-label="Language">${[['en', 'EN'], ['es', 'ES']].map(([v, l]) => `<button class="${LANG === v ? 'on' : ''}" data-z="lang" data-v="${v}" aria-pressed="${LANG === v}">${l}</button>`).join('')}</div>
        <button class="ob-pill" data-z="sound" aria-label="Sound" aria-pressed="${S.settings.sound !== false}">${icon(S.settings.sound === false ? 'mute' : 'sound')}</button></div>
      <div class="ob-low">${obPair([1, 3, 5, 6], ['water', 'sleep', 'read'], 'Training', 'Habits')}<h1>Become who you said you would.</h1><p class="ob-say">Your training and your habits, in one place.</p></div>`; },
    mount() { obPairFill(this, 2300); },
    link: () => Cloud.enabled() ? 'I already have an account' : '',
    onLink() { haptic(8); SFX.play('move'); this.returning = true; this.go('sign'); } },

  { id: 'goal', cam: 'corner', aura() { const g = OB_GOALS.find(x => x[0] === this.a.goal); return g ? g[3] : OB_LIGHT; }, ok() { return !!this.a.goal; }, btn() { return this.a.goal ? 'That\'s who I want to be' : 'Choose one'; }, skipped() { this.a.goal = this.a.goal || 'fit'; },
    html() { return `<h2>Who do you want to become?</h2><div class="ob-rows">${OB_GOALS.map(g => obRow('pick', 'goal', g, this.a.goal === g[0])).join('')}</div>`; },
    picked() { this.aura(this.sc().aura.call(this)); this.foot(); Helm.cheer(); } },

  { id: 'wall', cam: 'corner', aura: OB_LIGHT, ok() { return this.a.walls.length > 0; }, btn() { return this.a.walls.length ? 'That\'s me' : 'Choose what fits'; }, skipped() { this.a.walls = []; this.step++; },   // nothing to answer: the next screen draws it
    html() { return `<h2>What has stopped you before?</h2><div class="ob-rows">${OB_WALLS.map(w => obRow('multi', 'walls', w, this.a.walls.includes(w[0]), 'data-max="3"')).join('')}</div>`; },
    picked(v, b, on) { this.foot(); Helm.turn(on ? 7 : -7); } },

  /* Their words, drawn. One tap and the same twelve weeks end another way */
  { id: 'story', cam: 'corner', act: 'change', btn: 'Change the ending', aura() { return OB_WALLS.find(w => w[0] === (this.a.walls[0] || 'motiv'))[3]; }, html() {
      const s = OB_STORIES[this.a.walls[0] || 'motiv'], c = OB_WALLS.find(w => w[0] === (this.a.walls[0] || 'motiv'));
      return `<h2>${s[0]}</h2><p class="ob-say">${s[1]}</p>
      <div class="lv ob-story ${this.a.walls[0] === 'blind' ? 'ghost' : ''}" style="--tc:${c[3]}"><header><p>${icon(c[2], 'xs')} <span>${c[1]}</span></p><b class="ob-n">12<small> weeks</small></b></header>
        <div class="lv-caps big">${s[2].map((v, i) => lvCap({ v: v / 100, c: 'var(--tc)', label: i % 3 ? '&nbsp;' : String(i + 1) })).join('')}</div><footer><span>A sketch of your words, not your data</span></footer></div>`; },
    mount() { const caps = [...this.cur.querySelectorAll('.lv-c')], v = OB_STORIES[this.a.walls[0] || 'motiv'][2]; obRise(this, caps, v); },
    do(z) {
      if (z !== 'change') return; const s = OB_STORIES[this.a.walls[0] || 'motiv'], box = this.q('.ob-story'), h = this.q('h2');
      box.classList.remove('ghost'); box.style.setProperty('--tc', OB_GREEN); this.aura(OB_GREEN); SFX.play('reveal'); haptic(16); Helm.cheer();
      [...this.cur.querySelectorAll('.lv-c')].forEach((c, i) => this.later(() => { lvCapSet(c, (this.a.walls[0] === 'blind' ? s[2] : OB_BETTER)[i] / 100, 'var(--tc)'); if (i % 2) SFX.play('tick', i); }, i * 55));
      h.textContent = tr(s[3]); obWords(h); this.say(s[4]); this.foot('Continue', 'next');
    } },

  { id: 'name', cam: 'story', aura: OB_LIGHT, ok() { return !!this.a.name.trim(); }, html() {
      return `<h2>Whose helmet is this?</h2><p class="ob-say">Everyone starts with a straw hat. This one is yours.</p>
      <input class="ob-name" name="name" maxlength="24" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" aria-label="Your name" value="${esc(this.a.name)}">`; },
    mount() {
      if (matchMedia('(pointer:fine)').matches) this.later(() => this.q('input').focus({ preventScroll: true }), 500);
      // The first drawing of the exercise figures costs the graphics card a moment: it happens here, where nothing is moving
      this.later(() => { this.cur.insertAdjacentHTML('beforeend', `<div class="ob-warm" aria-hidden="true">${OB_STYLES.map(s => figureSVG(s[3], 40)).join('')}</div>`); }, 1300);
    } },

  /* They build the widget they will have, and can already check something off: it counts for real */
  { id: 'habits', cam: 'corner', aura: OB_GREEN, rings() { return [0, this.a.habits.length / OB_HABITS_MAX]; }, ok() { return this.a.habits.length > 0; }, btn() { return this.a.habits.length ? 'This is my widget' : 'Add at least one'; },
    skipped() { if (!this.a.habits.length) this.a.habits = ['water']; }, html() {
      return `<h2>${this.hi_('build your day.', 'Build your day.')}</h2><p class="ob-say">Up to four, small enough for a bad day. Already did one? Check it: it counts.</p>
      <div class="lv ink ob-wg"></div><div class="ob-add"></div>`; },
    mount() { this.sc().draw.call(this); },
    draw(fresh) {
      const a = this.a, n = a.habits.filter(k => a.done.includes(k)).length;
      this.q('.ob-wg').innerHTML = `<header><p><b>${n}/${a.habits.length}</b> <span>habits done</span></p><p class="ob-dow">${Array.from({ length: 7 }, (_, i) => `<i>${DOW1[parseDay(addDays(today(), i - 6)).getDay()]}</i>`).join('')}</p></header>
        ${a.habits.map(k => { const h = obHabit(k), ok = a.done.includes(k); return lvRow({ key: k, name: h.name, sub: ok ? 'Day 1 of your streak' : 'Starts today', icon: h.icon, c: h.c, days: [0, 0, 0, 0, 0, 0, 'now'], done: ok, act: `data-z="check" data-v="${k}"` }).replace('class="lv-row"', `class="lv-row ${k === fresh ? 'fresh' : ''}"`); }).join('')}
        ${a.habits.length < OB_HABITS_MAX ? '<p class="ob-slot">Add the next one below</p>' : ''}`;
      this.q('.ob-add').innerHTML = OB_HABITS.map(h => `<button class="${a.habits.includes(h.key) ? 'on' : ''}" style="--tc:${h.c}" data-z="multi" data-k="habits" data-v="${h.key}" data-max="${OB_HABITS_MAX}" aria-pressed="${a.habits.includes(h.key)}">${icon(h.icon, 'sm')}<span>${h.name}</span></button>`).join('');
    },
    picked(v, b, on) { this.a.done = this.a.done.filter(k => this.a.habits.includes(k)); const x = this.q('.ob-add').scrollLeft; this.sc().draw.call(this, on ? v : ''); this.q('.ob-add').scrollLeft = x; this.rings(this.sc().rings.call(this)); this.foot(); },
    do(z, b) {
      if (z !== 'check') return; const v = b.dataset.v, a = this.a, i = a.done.indexOf(v), on = i < 0; on ? a.done.push(v) : a.done.splice(i, 1);
      this.sc().draw.call(this); SFX.play(on ? 'check' : 'unpick'); haptic(on ? 18 : 8);
      const k = this.cur.querySelector(`[data-key="${v}"] .lv-ck`); if (on) { k.classList.add('pop'); Helm.cheer(); } k.focus({ preventScroll: true });
    } },

  /* The widget of one habit, 66 days later */
  { id: 'days', cam: 'story', helm: true, aura() { return obHabit(this.a.habits[0] || 'water').c; }, btn: 'Hold to let days pass', act: 'run', html() {
      const h = obHabit(this.a.habits[0] || 'water');
      return `<h2>One day is small. Repeat it.</h2><p class="ob-say">Hold the button and watch what it becomes.</p>
      <div class="lv ob-heat" style="--tc:${h.c}"><header><p>${icon(h.icon)}<b>${h.name}</b></p><span class="lv-pill">${flame()}<b class="ob-st">0</b></span></header>
        ${lvHeat(Array(84).fill(-2))}<footer><b class="ob-n">Day 1</b><span class="ob-tag">Example</span></footer></div>`; },
    mount: obDays },

  { id: 'style', cam: 'corner', aura: OB_BLUE, rings: () => [0, 1], ok() { return !!this.a.style; }, btn() { return this.a.style ? 'Continue' : 'Choose one'; }, skipped() { this.a.style = this.a.style || 'new'; }, html() {
      return `<h2>Now, your training.</h2><p class="ob-say">How do you like to move?</p>
      <div class="ob-cards">${OB_STYLES.map(([v, l, s, fig]) => `<button class="${this.a.style === v ? 'on' : ''}" data-z="pick" data-k="style" data-v="${v}" aria-pressed="${this.a.style === v}"><span class="ob-fig">${figureSVG(fig, 120, { anim: this.a.style === v })}</span><b>${l}</b><span>${s}</span></button>`).join('')}</div>`; },
    picked(v, b) { this.cur.querySelectorAll('.ob-cards > button').forEach(t => { t.querySelector('.ob-fig').innerHTML = figureSVG(OB_STYLES.find(x => x[0] === t.dataset.v)[3], 120, { anim: t === b }); }); this.foot(); } },

  { id: 'rep', cam: 'corner', aura: OB_BLUE, rings: () => [0, 1], btn: 'Do a rep', act: 'rep', html() {
      const nums = this.liftNums();
      return `<h2>Lift it with your finger.</h2><p class="ob-say">Up and down. Three reps.</p>
      <div class="lv ob-train" style="--tc:${OB_BLUE}"><header><p>${icon('train')}<b>${esc(getEx(this.liftEx()).name)}</b></p><b class="ob-big ob-count">0<small>/3</small></b></header>
        <div class="ob-lift" aria-hidden="true">${figureLive(this.liftEx())}</div>
        <div class="ob-next"><div class="ob-steps">${nums.map((n, i) => `<div class="${i === 3 ? 'new' : ''}"><b>${n}</b><i style="--h:${.4 + i * .2}"></i><span>${i === 3 ? 'Next' : `Wk ${i + 1}`}</span></div>`).join('')}</div></div></div>
      <p class="ob-cite">Adding reps or adding weight: in an 8-week study both built muscle and strength. Plotkin et al., 2022</p>`; },
    mount: obLift, do(z) { if (z === 'rep' && this.lift) this.lift(); } },

  /* The week as seven capsules: a tap raises a training day, the minutes give it its height */
  { id: 'week', cam: 'corner', aura: OB_BLUE, rings() { return [this.a.week.length / 7, 1]; }, ok() { return this.a.week.length > 1; }, btn() { return this.a.week.length > 1 ? 'I can keep this' : 'Pick at least two days'; },
    skipped() { if (this.a.week.length < 2) this.a.week = [1, 3, 5]; }, html() {
      const mon = new Date(2024, 0, 1), day = (d, o) => { const x = new Date(mon); x.setDate(d || 7); return x.toLocaleDateString(LOCALE, o); };
      return `<h2>Which days can you keep?</h2><p class="ob-say">Not your best week. A normal one.</p>
      <div class="lv ob-wk" style="--tc:${OB_BLUE}"><header><p class="ob-big"><b></b></p><p class="ob-of"></p></header>
        <div class="lv-caps huge">${[1, 2, 3, 4, 5, 6, 0].map(d => lvCap({ v: 0, c: 'var(--tc)', label: day(d, { weekday: 'narrow' }).toUpperCase(), act: `data-z="day" data-v="${d}" aria-pressed="${this.a.week.includes(d)}" aria-label="${day(d, { weekday: 'long' })}"` })).join('')}</div></div>
      ${obField('Minutes per workout', obSeg('sessionMin', [30, 45, 60, 90].map(n => [n, n]), this.a.sessionMin, 'Minutes per workout'))}`; },
    mount() { this.later(() => this.sc().picked.call(this), 350); this.sc().words.call(this); },
    words() {
      const m = this.a.week.length * this.a.sessionMin, h = Math.floor(m / 60), r = m % 60, pct = m / 10080 * 100;
      this.q('.ob-big b').textContent = [h ? h + ' h' : '', r ? r + ' min' : ''].filter(Boolean).join(' ') || '0 min';
      this.q('.ob-of').innerHTML = `${pct.toLocaleString(LOCALE, { maximumFractionDigits: 1 })}% of your week`;
    },
    picked() {
      const a = this.a; this.cur.querySelectorAll('.lv-c').forEach(c => { const on = a.week.includes(+c.dataset.v); lvCapSet(c, on ? { 30: .5, 45: .66, 60: .82, 90: 1 }[a.sessionMin] : 0, 'var(--tc)'); c.classList.toggle('on', on); });
      this.sc().words.call(this); this.rings([a.week.length / 7, 1]); this.foot();
    } },

  { id: 'start', cam: 'corner', aura: OB_BLUE, rings() { return [this.a.week.length / 7, 1]; }, html() {
      const a = this.a, num = (k, l, fig) => `<div class="ob-num"><span class="ob-fig">${figureSVG(fig, 60)}</span><span class="grow">${l}</span><button data-z="num" data-k="${k}" data-d="-1" aria-label="Less">${icon('minus', 'sm')}</button><input name="${k}" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${esc(a[k])}" aria-label="${l}"><button data-z="num" data-k="${k}" data-d="1" aria-label="More">${icon('plus', 'sm')}</button></div>`;
      if (this.gym()) return `<h2>Where are you today?</h2><p class="ob-say">It sets your first weights. The log corrects them fast.</p>
        <div class="lv ink ob-form">${obField('Experience', obSeg('experience', [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']], a.experience, 'Experience'))}
        ${obField('Where do you train?', obSeg('kit', [['gym', 'Full gym'], ['home', 'Home gym'], ['db', 'Dumbbells']], a.kit, 'Where do you train?'))}</div>`;
      return `<h2>Where are you today?</h2><p class="ob-say">Your best set of each. Zero is a fine place to start.</p>
        <div class="lv ink ob-form">${num('pullups', 'Pull-ups', 'pullup')}${num('pushups', 'Push-ups', 'pushup')}${num('dips', 'Dips', 'dip')}
        ${obField('What can you use?', obSeg('bars', [['both', 'Pull-up & dip bars'], ['bar', 'Pull-up bar'], ['none', 'Nothing yet']], a.bars, 'What can you use?'))}</div>`; } },

  { id: 'body', cam: 'corner', aura: OB_BLUE, rings() { return [this.a.week.length / 7, 1]; }, ok() { return ['age', 'height', 'weight'].every(k => inBody(k, this.a[k])); }, html() {
      const a = this.a, f = (k, l, ph, u) => `<label><span>${l}</span><input name="${k}" type="text" inputmode="${k === 'weight' ? 'decimal' : 'numeric'}" maxlength="${k === 'age' ? 3 : k === 'height' ? 4 : 6}" autocomplete="off" value="${esc(a[k])}" placeholder="${ph}"><em data-u="${u}" aria-live="polite">${u}</em></label>`;
      return `<h2>So it fits your body.</h2><p class="ob-say">They set your first weights and what to leave out.</p>
      <div class="lv ink ob-form"><div class="ob-three">${f('age', 'Age', '22', 'yrs')}${f('height', 'Height', '171', 'cm')}${f('weight', 'Weight', '61', 'kg')}</div>
      ${obSeg('sex', [['m', 'Male'], ['f', 'Female']], a.sex, 'Sex')}
      ${obField('Anything to work around?', `<div class="ob-chips">${[...Object.entries(LIMITS).map(([k, L]) => [k, L.name]), ['careful', 'My doctor says take it easy']].map(([v, l]) => `<button class="${a.limits.includes(v) ? 'on' : ''}" data-z="multi" data-k="limits" data-v="${v}" aria-pressed="${a.limits.includes(v)}">${l}</button>`).join('')}</div>`)}</div>
      <p class="ob-cite">Chest pain, dizziness or a recent injury? See a doctor before you start. Galeo isn't medical advice.</p>`; } },

  /* Two weeks to read with a finger: the capsules choose the day, the gauges answer */
  { id: 'look', cam: 'corner', aura: '#7d7aff', rings: () => [1, 1], html() {
      const list = this.lookList();
      return `<h2>One look, and you know.</h2><p class="ob-say"></p>
      <div class="lv ink ob-look"><header><p class="ob-day"></p><b class="lv-pct"></b></header>
        <div class="lv-gs">${list.map(h => lvGauge({ v: 0, icon: h.icon, c: h.c })).join('')}</div>
        <div class="lv-caps big ob-touch" role="slider" tabindex="0">${Array.from({ length: 14 }, (_, i) => lvCap({ v: 0, label: DOW1[(i + 1) % 7] })).join('')}</div>
        <footer><span>Slide across the days</span><span class="ob-tag">Example</span></footer></div>
      <p class="ob-cite">Keeping track of your progress makes reaching a goal more likely, across 138 studies. Harkin et al., 2016</p>`; },
    mount: obLook },

  /* The armor: what training and habits feed */
  { id: 'armor', cam: 'story', helm: true, rings: () => [1, 1], btn: 'I want to earn it', aura() { return HELM_THEMES[OB_ARMOR][0]; }, html() {
      return `<h2 class="ob-hname">${HELMETS[OB_ARMOR].name}</h2><p class="ob-say"></p>
      <div class="lv ink ob-arc"><div class="ob-orbs" role="slider" tabindex="0"></div><footer><b class="ob-n"></b><span class="ob-when"></span></footer></div>
      <p class="ob-cite">An estimate at your pace, if you keep about 7 days in 10. Every helmet is earned. None can be bought.</p>`; },
    mount: obArmor },

  { id: 'plan', cam: 'corner', aura: OB_LIGHT, rings: () => [1, 1], skip: false, btn: 'This is my plan', html() {
      const p = this.reach().p, w = OB_WALLS.find(x => x[0] === this.a.walls[0]), g = OB_GOALS.find(x => x[0] === (this.a.goal || 'fit'));
      const back = { quit: 'A small start, and any amount keeps the streak.', plan: 'Today\'s workout, ready every time you open Galeo.', stuck: 'A target for every set. When you reach it, it moves.', motiv: 'A streak to protect on the days motivation doesn\'t come.', time: 'If a day gets short, Caleb trims the workout.', blind: 'A helmet, a streak and a chart that show it.' };
      return `<h2>${this.hi_('this is where it goes.', 'This is where it goes.')}</h2><p class="ob-say">${g[1]}</p>
      <div class="lv ob-plan" style="--tc:${g[3]}"><header><p>${icon(g[2])}<b>${p.type === 'weight' ? 'Body weight' : esc(getEx(p.ex).name.replace(/^Barbell /, ''))}</b></p><span class="ob-date"></span></header>
        <div class="ob-big ob-goal"><b></b></div><div class="ob-line"></div>
        ${obSeg('weeks', HORIZONS, this.a.weeks, 'By when?')}<div class="ob-facts"></div></div>
      ${w ? `<div class="ob-heard"><q>${w[1]}</q><p>${back[w[0]]}</p></div>` : ''}
      <p class="ob-cite">An estimate from your answers, not a promise. Your real log will replace it.</p>`; },
    mount() { this.sc().picked.call(this); }, picked: obPlan },

  /* GALEO, and both sides of it */
  { id: 'sign', cam: 'sign', skip: false, aura: OB_LIGHT, html() {
      const back = this.returning, a = this.a, wk = a.week, hs = back ? ['water', 'sleep', 'read'] : a.habits;
      return `<h2>${back ? 'Welcome back.' : this.hi_('keep it with you.', 'Keep it with you.')}</h2>
      <p class="ob-say">${back ? 'Sign in and everything returns, right where you left it.' : 'One free account keeps your training and your habits, on any phone.'}</p>
      ${obPair(wk, hs, back ? 'Workouts and records' : `${wk.length} days a week`, back ? 'Streaks and goals' : hs.length === 1 ? '1 every day' : `${hs.length} every day`)}
      <p class="ob-note">${OB_PRIVATE}</p>`; },
    mount() { obPairFill(this, 600); },
    btn() { return Cloud.enabled() && !Cloud.user ? `${GOOGLE_G} Continue with Google` : 'Enter Galeo'; }, act: 'google',
    link() { return this.returning ? 'I\'m new here' : Cloud.enabled() && !Cloud.user ? 'Continue without an account' : ''; },
    onLink() { if (this.returning) { this.returning = false; SFX.play('move'); this.go('goal'); } else this.finish('local'); },
    do(z, b) { if (z !== 'google') return; haptic(12); if (this.returning) return this.restore(b); b.disabled = true; this.finish(Cloud.enabled() && !Cloud.user ? 'google' : 'local'); } },
];
/* Both sides of Galeo, side by side: a week of training and a day of habits. The first and the last screen */
function obPair(week, habits, a, b) {
  return `<div class="ob-pair"><div class="lv" style="--tc:${OB_BLUE}">${a === 'Training' ? '' : `<header><p>${icon('train')}<b>Training</b></p></header>`}<div class="lv-caps">${[1, 2, 3, 4, 5, 6, 0].map(d => lvCap({ v: 0, c: 'var(--tc)', cls: week.includes(d) ? 'on' : '' })).join('')}</div><footer>${a}</footer></div>
    <div class="lv" style="--tc:${OB_GREEN}">${b === 'Habits' ? '' : `<header><p>${icon('habits')}<b>Habits</b></p></header>`}<div class="lv-gs n${habits.length}">${habits.map(k => lvGauge({ v: 0, icon: obHabit(k).icon, c: obHabit(k).c })).join('')}</div><footer>${b}</footer></div></div>`;
}
function obPairFill(I, wait) { I.later(() => { I.cur.querySelectorAll('.lv-c.on').forEach((c, i) => I.later(() => lvCapSet(c, [.7, .9, .8, 1, .75, .9, .8][i], 'var(--tc)'), i * 90)); I.cur.querySelectorAll('.lv-g').forEach((g, i) => I.later(() => lvGaugeSet(g, 1, ''), 200 + i * 120)); }, wait); }
/* Capsules that rise one after the other */
function obRise(I, caps, v, gap = 45) { caps.forEach((c, i) => { lvCapSet(c, 0, 'var(--tc)'); I.later(() => lvCapSet(c, v[i] / 100, 'var(--tc)'), 380 + i * gap); }); }

/* ---------- The days ----------
   They pass while the button is held (a short tap lets them run alone), and one is missed on purpose. The helmet on each day is the
   real one: three habits a day are 60 XP by the app's rules (10 each, 30 for the full day). */
const OB_DAYS = 66, OB_MISS = 23, OB_DAY_XP = 60;
function obDays() {
  const cells = [...this.cur.querySelectorAll('.lv-heat rect')], n = this.q('.ob-n'), st = this.q('.ob-st'), b = this.btn(), root = this.el;
  let day = 0, shown = 0, run1 = 0, on = false, held = false, done = false, stop = null, t0 = 0;
  this.helmet(0); new Image().src = 'icons/helmets/7.webp';
  const show = d => {
    while (shown < d) {
      shown++; const miss = shown === OB_MISS, c = cells[shown - 1]; run1 = miss ? 0 : run1 + 1;
      c.style.opacity = miss ? .12 : .6 + .1 * Math.min(4, run1 - 1); c.setAttribute('class', miss ? 'miss' : 'on born');
      if (shown % 3 === 0) SFX.play('tick', shown / 3); if (shown % 6 === 0) haptic(4);
      if (miss) { this.say('One day missed. Look: everything before it is still there.'); haptic(18); }
    }
    st.textContent = run1; n.innerHTML = `Day ${Math.max(1, d)}`; this.rings([0, d / OB_DAYS], true);
    const i = helmIndex(levelFromXP((d - (d >= OB_MISS ? 1 : 0)) * OB_DAY_XP)); if (i !== this.hi) this.helmet(i, true);
  };
  const end = () => {
    done = true; on = false; if (stop) stop(); show(OB_DAYS); this.helmet(this.hi, false, 'days'); this.later(() => Helm.cheer(), 300); SFX.play('reveal'); haptic(24);
    this.say('66 days is about how long a habit takes to feel automatic. For some it was 18, for others 254.'); n.innerHTML = 'Lally et al., 2010'; b.dataset.z = 'wait';
    if (held) addEventListener('pointerup', () => setTimeout(() => { if (this.el && this.sc().id === 'days') this.foot('Continue', 'next'); }, 80), { once: true }); else this.foot('Continue', 'next');   // letting go is not a tap on Continue
  };
  const run = () => { if (obCalm()) return end(); if (stop) return; stop = this.frames(dt => { if (!on) { stop = null; return false; } day += dt * (Math.abs(day - OB_MISS) < 1.2 ? 1.6 : 13); if (day >= OB_DAYS) { end(); return false; } show(Math.floor(day)); }); };
  const down = e => { if (done || !e.target.closest('.ob-btn')) return; on = held = true; t0 = performance.now(); run(); };
  const up = () => { held = false; if (on && !done && performance.now() - t0 > 350) on = false; };   // a quick tap: it goes on alone
  const key = e => { if (!done && e.detail === 0 && e.target.closest('.ob-btn')) { on = true; run(); } };   // keyboard or screen reader
  b.classList.add('hold'); root.addEventListener('pointerdown', down); root.addEventListener('click', key); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  this.bag.push(() => { b.classList.remove('hold'); root.removeEventListener('pointerdown', down); root.removeEventListener('click', key); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); });
}

/* ---------- The rep ---------- */
const OB_STYLES = [
  ['cal', 'Calisthenics', 'Bars, floor and skills', 'pullup'],
  ['gym', 'Gym / weights', 'Barbells and machines', 'g_ohp'],
  ['both', 'A bit of both', 'Your body plus dumbbells', 'dip'],
  ['new', 'I\'m just starting', 'Short and simple', 'pushup'],
];
const OB_REPS = 3;
Intro.liftEx = function () { return this.gym() ? 'g_ohp' : this.a.style === 'new' ? 'pushup' : 'pullup'; };
Intro.liftNums = function () { return this.gym() ? [30, 32.5, 35, 37.5].map(k => k.toLocaleString(LOCALE) + ' kg') : this.a.style === 'new' ? [5, 6, 7, 8] : [6, 7, 8, 9]; };
function obLift() {
  const box = this.q('.ob-lift'), svg = box.querySelector('svg'), ex = this.liftEx(), flip = ex === 'pushup', num = this.q('.ob-count');   // the push-up starts up: pulling the finger down lowers it
  const pose = figurePoser(svg, ex);
  let k = 0, reps = 0, up = false, y0 = 0, k0 = 0, held = false, busy = null, again = false;   // again: a tap during a rep asks for the next one
  const set = v => {
    k = Math.max(0, Math.min(1, v)); pose(k);
    if (!up && k > .9) { up = true; haptic(10); SFX.play('tick', 8 + reps * 4); }
    if (up && k < .1) { up = false; count(); }
    this.rings([Math.min(1, (reps + (up ? 1 - k / 2 : k / 2)) / OB_REPS), 1], true);
  };
  const count = () => {
    reps++; haptic(16); SFX.play('set'); if (reps > OB_REPS) return;
    num.firstChild.data = reps; num.classList.remove('hit'); void num.offsetWidth; num.classList.add('hit');
    if (reps < OB_REPS) return this.say(reps === 1 ? 'One. Two more.' : 'Two. Last one.');
    this.say('That is a set. Galeo remembers it, and next week it asks for a little more.'); this.q('.ob-train').classList.add('done'); SFX.play('reveal'); this.foot('Continue', 'next'); Helm.cheer();
  };
  const alone = () => {   // the button does the rep: a tap, a keyboard or a screen reader is enough
    if (busy) { again = true; return; } if (obCalm()) { set(1); set(0); return; }
    let t = 0; busy = this.frames(dt => { t += dt / 1.5; if (held) { busy = null; return false; } set(t < .5 ? easeLift(t / .5) : 1 - easeLower((t - .5) / .5)); if (t >= 1) { set(0); busy = null; if (again && reps < OB_REPS) alone(); again = false; return false; } });
  };
  this.lift = alone;
  const span = () => box.clientHeight * .42;
  box.addEventListener('pointerdown', e => { held = true; y0 = e.clientY; k0 = k; try { box.setPointerCapture(e.pointerId); } catch (x) { } });
  box.addEventListener('pointermove', e => { if (held) set(k0 + (flip ? e.clientY - y0 : y0 - e.clientY) / span()); });
  const drop = () => { if (!held) return; held = false; let v = 0; if (obCalm()) return set(0); this.frames(dt => { if (held || busy) return false; v += (-60 * k - 13 * v) * dt; const n = k + v * dt; set(n); return k > .003; }); };   // let go: it comes back down by itself
  box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  set(0);
}

/* ---------- One look ----------
   Fourteen example days of their own habits, in quarters of each goal. The workout is the last gauge */
const OB_LOOK = [[2, 0, 4, 4, 4], [4, 2, 0, 0, 0], [1, 4, 4, 0, 4], [0, 4, 0, 4, 0], [4, 4, 2, 0, 4], [2, 0, 0, 0, 0], [4, 4, 4, 0, 0], [4, 2, 4, 4, 4], [2, 4, 4, 0, 0], [4, 4, 4, 4, 4], [1, 0, 0, 0, 0], [4, 4, 2, 4, 4], [4, 4, 4, 2, 0], [4, 4, 4, 4, 4]];
Intro.lookList = function () { return [...(this.a.habits.length ? this.a.habits : ['water']).map(obHabit), { icon: 'train', c: OB_BLUE }]; };
function obLook() {
  const list = this.lookList(), n = list.length - 1, box = this.q('.ob-touch'), caps = [...box.children], gs = [...this.cur.querySelectorAll('.lv-g')], pct = this.q('.lv-pct'), when = this.q('.ob-day');
  const day = i => [...OB_LOOK[i].slice(0, n), OB_LOOK[i][4]].map(v => v / 4), share = i => { const d = day(i); return d[n] ? sum(d) / d.length : sum(d.slice(0, n)) / n; };   // a rest day doesn't ask for the workout
  let cur = -1, down = false, auto = true;
  box.setAttribute('aria-label', tr('Days')); box.setAttribute('aria-valuemin', 1); box.setAttribute('aria-valuemax', 14);
  const set = (i, quiet) => {
    i = Math.max(0, Math.min(13, i)); if (i === cur) return; cur = i; const d = day(i), s = share(i);
    gs.forEach((g, j) => lvGaugeSet(g, d[j], j === n ? d[j] ? 'Done' : 'Rest' : d[j] >= 1 ? 'Done' : goalPct(d[j]) + '%'));
    caps.forEach((c, j) => c.classList.toggle('sel', j === i)); pct.innerHTML = `${goalPct(s)}<small>%</small>`;
    when.textContent = new Date(2024, 0, 1 + i).toLocaleDateString(LOCALE, { weekday: 'long' });
    if (!quiet || i === 13) this.say(s >= 1 ? 'Everything done. A full day.' : s >= .6 ? 'Not perfect, and it counts just the same.' : s >= .3 ? 'Half a day is still a day.' : 'A hard day. One small thing kept the streak alive.');
    if (!quiet) { SFX.play('tick', i); haptic(4); }
    box.setAttribute('aria-valuenow', i + 1); box.setAttribute('aria-valuetext', goalPct(s) + '%');
  };
  caps.forEach((c, i) => this.later(() => { lvCapSet(c, share(i)); if (auto) set(i, true); }, obCalm() ? 0 : 450 + i * 95));
  const aim = e => { const r = box.getBoundingClientRect(); auto = false; set(Math.floor((e.clientX - r.left) / r.width * 14)); };
  box.addEventListener('pointerdown', e => { down = true; try { box.setPointerCapture(e.pointerId); } catch (x) { } aim(e); });
  box.addEventListener('pointermove', e => { if (down) aim(e); });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { down = false; });
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); auto = false; set(cur + d); } });
  set(0, true);
}

/* ---------- The armor: thirty helmets on an arc ---------- */
const OB_ARMOR = 10;   // the one that is waiting when the screen opens: the Samurai
function obWhen(days) { return days < 1 ? 'Today' : days < 14 ? `In about ${Math.max(2, Math.round(days))} days` : days < 63 ? `In about ${Math.round(days / 7)} weeks` : days < 700 ? `In about ${Math.round(days / 30.4)} months` : `In about ${Math.round(days / 365)} years`; }
function obArmor() {
  const name = this.q('.ob-hname'), box = this.q('.ob-orbs'), pace = this.pace(), N = HELMETS.length; let settle = 0, cur = -1, pos = OB_ARMOR, to = OB_ARMOR, held = false, x0 = 0, p0 = 0, vx = 0, lx = 0, lt = 0, moving = null, moved = 0;
  box.innerHTML = HELMETS.map((h, i) => `<span>${Helm.img(i, 64).replace('loading="lazy"', '')}</span>`).join('');
  box.setAttribute('aria-label', tr('Helmets')); box.setAttribute('aria-valuemin', 1); box.setAttribute('aria-valuemax', N);
  const orbs = [...box.children], was = orbs.map(() => '');
  const STEP = 76;
  const show = (i, first) => {
    if (i === cur) return; cur = i; const h = HELMETS[i], t = tr(h.name);
    if (!first) { name.textContent = t; name.setAttribute('aria-label', t); SFX.play('tick', i * .8); haptic(5); }
    this.q('.ob-say').innerHTML = h.does; this.q('.ob-n').innerHTML = `Level ${h.lvl}`; this.q('.ob-when').innerHTML = obWhen(xpForLevel(h.lvl) / pace);
    box.setAttribute('aria-valuenow', i + 1); box.setAttribute('aria-valuetext', t);
    clearTimeout(settle); this.helmet(i, true); if (first) this.aura(HELM_THEMES[i][0]);
    settle = this.later(() => { this.aura(HELM_THEMES[i][0]); this.helmet(i, false, 'armor'); this.later(() => Helm.cheer(), 220); }, first ? 1000 : 260);   // the screen has settled, or the finger rests: the picture comes alive
  };
  const place = () => {
    orbs.forEach((o, i) => { const d = i - pos, a = Math.abs(d), s = a > 4.2 ? '' : `translate3d(${(d * STEP).toFixed(1)}px,${(a * a * 6).toFixed(1)}px,0) scale(${(Math.max(.5, 1.12 - a * .2)).toFixed(3)})`; if (s === was[i]) return; was[i] = s; o.style.visibility = s ? 'visible' : 'hidden'; if (s) { o.style.transform = s; o.style.opacity = Math.max(.14, 1 - a * .26).toFixed(2); } });
    show(Math.max(0, Math.min(N - 1, Math.round(pos))));
  };
  const glide = () => { if (obCalm()) { pos = to; place(); return; } if (moving) return; let v = vx; moving = this.frames(dt => { if (held) { moving = null; return false; } v += ((to - pos) * 170 - v * 24) * dt; pos += v * dt; if (Math.abs(to - pos) < .002 && Math.abs(v) < .02) { pos = to; place(); moving = null; return false; } place(); }); };
  box.addEventListener('pointerdown', e => { held = true; moved = 0; x0 = lx = e.clientX; p0 = pos; vx = 0; lt = e.timeStamp; try { box.setPointerCapture(e.pointerId); } catch (x) { } });
  box.addEventListener('pointermove', e => {
    if (!held) return; const dt = (e.timeStamp - lt) / 1000; if (dt > .004) { vx = .6 * vx + .4 * (lx - e.clientX) / STEP / dt; lx = e.clientX; lt = e.timeStamp; }
    moved = Math.max(moved, Math.abs(e.clientX - x0)); pos = Math.max(-.4, Math.min(N - .6, p0 + (x0 - e.clientX) / STEP)); place();
  });
  const drop = e => {
    if (!held) return; held = false; moving = null; const r = box.getBoundingClientRect();
    if (e.timeStamp - lt > 80) vx = 0;   // the finger had stopped
    to = moved < 6 && e.type === 'pointerup' ? Math.round(pos + (e.clientX - r.left - r.width / 2) / STEP) : Math.round(pos + vx * .16); to = Math.max(0, Math.min(N - 1, to)); glide();
  };
  box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); vx = 0; to = Math.max(0, Math.min(N - 1, to + d)); glide(); } });
  show(OB_ARMOR, true); place();
}

/* ---------- The plan: from today to the goal ---------- */
function obPlan() {
  const { p, from, to } = this.reach(), w = this.a.weeks, unit = p.type === 'reps' ? '' : ' kg', num = v => v.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
  const when = new Date(); when.setDate(when.getDate() + w * 7);
  this.q('.ob-goal b').textContent = `${num(from)} → ${num(to)}${unit}`;
  this.q('.ob-date').textContent = when.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' });
  const W = 320, H = 110, x = k => 8 + k * (W - 16), e = k => 1 - (1 - k) ** 1.6, down = to < from, y = k => down ? 12 + e(k) * (H - 30) : H - 18 - e(k) * (H - 30);
  let d = ''; for (let i = 0; i <= 32; i++) d += `${i ? 'L' : 'M'}${x(i / 32).toFixed(1)} ${y(i / 32).toFixed(1)}`;
  this.q('.ob-line').innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="obl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--tc)" stop-opacity=".45"/><stop offset="1" stop-color="var(--tc)" stop-opacity="0"/></linearGradient></defs><path class="fl" d="${d}V${H}H8Z" fill="url(#obl)"/><path class="ln" d="${d}" pathLength="100"/>${[0, .25, .5, .75, 1].map((k, i) => `<circle class="${i === 4 ? 'end' : ''}" cx="${x(k)}" cy="${y(k).toFixed(1)}" r="${i === 4 ? 7 : i ? 3 : 5}" style="--i:${i}"/>`).join('')}</svg>`;
  const hi = helmIndex(levelFromXP(this.pace() * w * 7));
  this.q('.ob-facts').innerHTML = `<div><b>${fmtN(this.a.week.length * w)}</b><span>workouts</span></div><div><b>${this.a.habits.length}</b><span>${this.a.habits.length === 1 ? 'habit a day' : 'habits a day'}</span></div><div>${Helm.img(hi, 40)}<span>${esc(HELMETS[hi].name)}</span></div>`;
}
