/* GALEO — the welcome (v1.47.0): one helmet, two rings, a short conversation. Replaces the questionnaire of v1.17–1.46.

   One stage stays on screen the whole time: the moving helmet (helm.js) inside two rings, blue for training and green for
   habits. Between screens nothing is rebuilt: a "camera" moves the stage (CSS classes cam-*, transform only), the light behind
   it changes color and the words come and go below. Questions and short stories take turns; every story is something you do with your
   finger (hold to let days pass, pull the figure up, read a week, try on the armor).

   What is an example says "Example" on screen. What comes from the person's answers is worked out with the app's own rules
   (goalTarget, levelFromXP) and says "estimate". Studies are named where they are used. Never asks about money.

   It is a full-screen layer (#intro) on top of #app while S.onboarded is false: render() calls Intro.show(), and
   Intro.hide() once onboarded (also after signing in brings back a cloud copy). Styles: "The welcome" in styles.css.
   Saved when it finishes: S.profile / S.levels / S.goal / S.habits (finishOnboarding in app.js) plus S.intro:
   { trainStyle, struggles[], firstGoal, goalWeeks, ageRange, account, secondsToFinish, at }. */

const OB_GOALS = [
  ['muscle', 'Build muscle', 'train', 'Muscle is built a little every week. We keep the count.'],
  ['strong', 'Get strong & learn skills', 'mountain', 'Strength is a skill, and every skill has steps.'],
  ['fat', 'Lose fat', 'scale', 'Slow is what lasts. We watch the trend, not the day.'],
  ['endure', 'Improve endurance', 'bolt', 'One more rep than last time. That is the whole secret.'],
  ['fit', 'Get fit overall', 'heart', 'You don\'t need the perfect plan. You need one that fits you.'],
  ['habits', 'Build discipline', 'shield', 'Discipline is a promise you keep in small pieces.'],
];
/* [id, what they say, icon, what we say back at once] */
const OB_WALLS = [
  ['quit', 'I start strong, then quit', 'refresh', 'You don\'t need more willpower. You need a smaller first step.'],
  ['plan', 'I never know what to train', 'target', 'Then that part is ours. You open Galeo and the workout is there.'],
  ['stuck', 'My numbers stopped moving', 'chart', 'Stuck often means nobody moved the target. We will.'],
  ['motiv', 'My motivation comes and goes', 'flame', 'Good to know. We won\'t build this on motivation.'],
  ['time', 'I never have enough time', 'timer', 'Then we start with what fits. Short still counts.'],
  ['blind', 'I can\'t see my progress', 'search', 'Most progress is invisible until someone draws it.'],
];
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
const OB_BLUE = '#0a84ff', OB_GREEN = '#30d158', OB_GOLD = '#e8b84a';
const OB_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';

const Intro = {
  el: null, cur: null, step: 0, a: null, bag: [], hi: -1, returning: false, guard: false, auraN: 0,

  fresh() {
    return { name: S.profile.name || '', goal: '', walls: [], style: '', pullups: 0, pushups: 0, dips: 0, experience: 'beginner', kit: 'gym', bars: 'both',
      week: [1, 3, 5], sessionMin: 45, sex: 'm', age: '', height: '', weight: '', limits: [], habits: ['water', 'sleep'], weeks: 13, startedAt: Date.now() };
  },
  show() {
    if (this.el) {   // signed in from "I already have an account", and that account has nothing saved yet: start from here
      if (this.returning && Cloud.user && Cloud.status === 'synced') { this.returning = false; if (!this.a.name) this.a.name = S.profile.name || ''; this.go('name'); }
      return;
    }
    if (!this.a) this.a = this.fresh();
    const el = this.el = document.createElement('div');
    el.id = 'intro';
    el.innerHTML = `<div class="ob-aura" aria-hidden="true"><i></i><i></i></div>
      <div class="ob-in">
        <div class="ob-cam"><svg class="ob-rings" viewBox="0 0 200 200" aria-hidden="true">${[['t', 96], ['h', 87]].map(([k, r]) => `<circle class="tr" cx="100" cy="100" r="${r}"/><circle class="v ${k}" cx="100" cy="100" r="${r}" pathLength="100"/>`).join('')}</svg><div class="ob-helm"></div></div>
        <div class="ob-top"><button class="ob-pill" data-z="back" aria-label="Back">${OB_BACK}</button><div class="ob-bar" aria-hidden="true"><i></i></div><button class="ob-skip" data-z="skip">Skip</button></div>
        <div class="ob-stage"></div>
        <div class="ob-foot"><button class="ob-btn" data-z="next"></button><button class="ob-link" data-z="link"></button></div>
      </div>`;
    document.body.appendChild(el);
    el.addEventListener('click', e => this.click(e));
    el.addEventListener('input', e => { const x = e.target; if (x.name) { this.a[x.name] = x.name === 'name' ? x.value.replace(/^\s+/, '') : x.value; this.check(); } });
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
    this.aura(typeof sc.aura === 'function' ? sc.aura.call(this) : sc.aura || OB_GOLD);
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
    if (this.returning) { this.returning = false; this.step = 0; } else this.step = Math.max(0, this.step - 1);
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

  /* ---------- What the answers turn into ---------- */
  gym() { return this.a.style === 'gym'; },
  noBar() { return !this.gym() && this.a.bars === 'none'; },
  schedule() { return [...this.a.week].sort((x, y) => x - y); },
  kg() { const w = +this.a.weight; return w >= 30 && w <= 300 ? w : 0; },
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
    const a = this.a, gym = this.gym(), age = +a.age, d = { name: a.name.trim(), height: a.height, weight: this.kg(), age: a.age, sex: a.sex,
      pullups: a.pullups, pushups: a.pushups, dips: a.dips, pistol: 'no', trainDays: a.week.length, schedule: this.schedule(),
      bodyGoal: a.goal === 'muscle' ? 'gain' : a.goal === 'fat' ? 'cut' : 'maintain',
      goal: this.quest().id, target: this.reach().to, weeks: a.weeks, why: '', discipline: gym ? 'gym' : 'cal',
      experience: this.level(), focus: { muscle: 'hypertrophy', strong: 'strength', endure: 'endurance' }[a.goal] || 'general',
      kit: gym ? a.kit : '', bars: { both: ['pullbar', 'dipbars'], bar: ['pullbar'], none: [] }[a.bars].concat(a.style === 'both' ? 'dumbbell' : []), sessionMin: a.sessionMin,
      limits: a.limits.filter(x => x !== 'careful'), careful: a.limits.includes('careful'), habits: a.habits.map(k => OB_HABITS.find(h => h.key === k)) };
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
const obTile = (z, k, v, label, art, on, extra = '') => `<button class="ob-tile ${on ? 'on' : ''}" data-z="${z}" data-k="${k}" data-v="${v}" aria-pressed="${on}" ${extra}>${art}<span>${label}</span><i class="ob-tick">${icon('check', 'xs')}</i></button>`;
const obSeg = (k, opts, cur, label) => `<div class="ob-seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-z="seg" data-k="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
const obField = (label, body) => `<div class="ob-field"><span>${label}</span>${body}</div>`;
const obCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* A row of bars you slide a finger over. The ones near the finger stand taller. on(i) runs when the bar changes */
function obScrub(box, { n, at, label, text, on }) {
  let cur = -1, down = false;
  box.innerHTML = '<i></i>'.repeat(n); box.setAttribute('role', 'slider'); box.tabIndex = 0;
  box.setAttribute('aria-label', tr(label)); box.setAttribute('aria-valuemin', 1); box.setAttribute('aria-valuemax', n);
  const bars = [...box.children];
  const set = (i, quiet) => {
    i = Math.max(0, Math.min(n - 1, i)); if (i === cur) return; cur = i;
    bars.forEach((b, j) => { const d = Math.abs(j - i); b.style.transform = `scaleY(${(.42 + .58 * Math.exp(-d * d / 7)).toFixed(3)})`; b.classList.toggle('on', j <= i); });
    box.setAttribute('aria-valuenow', i + 1); box.setAttribute('aria-valuetext', tr(text(i)));
    if (!quiet) { SFX.play('tick', i * 24 / n); haptic(4); }
    on(i, quiet);
  };
  const aim = e => { const r = box.getBoundingClientRect(); set(Math.floor((e.clientX - r.left) / r.width * n)); };
  box.addEventListener('pointerdown', e => { down = true; try { box.setPointerCapture(e.pointerId); } catch (x) { } aim(e); });
  box.addEventListener('pointermove', e => { if (down) aim(e); });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { down = false; });
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); set(cur + d); } });
  set(at, true); return set;
}

/* ---------- The screens ----------
   cam: where the stage stands (styles.css) · aura: the light · rings: [training, habits] 0–1 · ok(): may they go on ·
   helm: this screen puts its own helmet · act: what the white button does (next, unless it says so) */
const OB = [
  { id: 'hello', cam: 'hero', skip: false, btn: 'Begin', html() {
      return `<div class="ob-corner"><div class="ob-lang" role="group" aria-label="Language">${[['en', 'EN'], ['es', 'ES']].map(([v, l]) => `<button class="${LANG === v ? 'on' : ''}" data-z="lang" data-v="${v}" aria-pressed="${LANG === v}">${l}</button>`).join('')}</div>
        <b class="ob-word">Galeo</b><button class="ob-pill" data-z="sound" aria-label="Sound" aria-pressed="${S.settings.sound !== false}">${icon(S.settings.sound === false ? 'mute' : 'sound')}</button></div>
      <div class="ob-low"><h1>Everyone starts with a straw hat.</h1><p class="ob-say">Your training and your habits decide what comes next.</p></div>`; },
    link: () => Cloud.enabled() ? 'I already have an account' : '',
    onLink() { haptic(8); SFX.play('move'); this.returning = true; this.go('sign'); } },

  { id: 'name', cam: 'small', ok() { return !!this.a.name.trim(); }, html() {
      return `<h2>What should we call you?</h2><p class="ob-say">It stays on this phone, unless you sign in.</p>
      <input class="ob-name" name="name" maxlength="24" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" placeholder="Your name" aria-label="Your name" value="${esc(this.a.name)}">`; },
    mount() { if (matchMedia('(pointer:fine)').matches) this.later(() => this.q('input').focus({ preventScroll: true }), 500); } },

  { id: 'goal', cam: 'small', ok() { return !!this.a.goal; }, btn() { return this.a.goal ? 'That\'s what I want' : 'Choose one'; }, skipped() { this.a.goal = this.a.goal || 'fit'; }, html() {
      const g = OB_GOALS.find(x => x[0] === this.a.goal);
      return `<h2>${this.hi_('what are you here for?', 'What are you here for?')}</h2><p class="ob-say">${g ? g[3] : 'One is enough. The rest usually follows.'}</p>
      <div class="ob-tiles">${OB_GOALS.map(([v, l, ic]) => obTile('pick', 'goal', v, l, icon(ic), this.a.goal === v)).join('')}</div>`; },
    picked(v) { this.say(OB_GOALS.find(x => x[0] === v)[3]); this.foot(); Helm.cheer(); } },

  { id: 'wall', cam: 'small', aura: () => '#8a93a8', ok() { return this.a.walls.length > 0; }, btn() { return this.a.walls.length ? 'That\'s me' : 'Choose what fits'; }, skipped() { this.a.walls = []; }, html() {
      const w = OB_WALLS.find(x => x[0] === this.a.walls[0]);
      return `<h2>What usually gets in the way?</h2><p class="ob-say">${w ? w[3] : 'Up to three. The first one decides where we start.'}</p>
      <div class="ob-tiles">${OB_WALLS.map(([v, l, ic]) => obTile('multi', 'walls', v, l, icon(ic), this.a.walls.includes(v), 'data-max="3"')).join('')}</div>`; },
    picked(v, b, on) { const w = OB_WALLS.find(x => x[0] === (on ? v : this.a.walls[0])); this.say(w ? w[3] : 'Up to three. The first one decides where we start.'); this.foot(); Helm.turn(on ? 7 : -7); } },

  /* Story 1, habits: hold the button and the days go by. One is missed on purpose */
  { id: 'days', cam: 'story', helm: true, aura: OB_GREEN, btn: 'Hold to let days pass', act: 'run', html() {
      return `<h2>One day is small. Repeat it.</h2><p class="ob-say">Three habits a day. Hold the button and watch what they add up to.</p>
      <div class="ob-days" aria-hidden="true">${'<i></i>'.repeat(OB_DAYS)}</div>
      <p class="ob-meta"><b class="ob-n">Day 1</b><span class="ob-tag">Example</span></p>`; },
    mount: obDays },

  { id: 'style', cam: 'small', ok() { return !!this.a.style; }, skipped() { this.a.style = this.a.style || 'new'; }, html() {
      return `<h2>How do you like to train?</h2><p class="ob-say">Your exercises come from here. You can mix later.</p>
      <div class="ob-tiles figs">${OB_STYLES.map(([v, l, , fig]) => obTile('pick', 'style', v, l, `<span class="ob-fig">${figureSVG(fig, 84, { anim: this.a.style === v })}</span>`, this.a.style === v)).join('')}</div>`; },
    picked(v, b) {
      this.cur.querySelectorAll('.ob-tile').forEach(t => { const s = OB_STYLES.find(x => x[0] === t.dataset.v); t.querySelector('.ob-fig').innerHTML = figureSVG(s[3], 84, { anim: t === b }); });
      this.say(OB_STYLES.find(x => x[0] === v)[2]);
    } },

  /* Story 2, training: the finger lifts the figure */
  { id: 'rep', cam: 'corner', aura: OB_BLUE, rings: () => [0, 1], btn: 'Do a rep', act: 'rep', html() {
      return `<h2>Now, one rep.</h2><p class="ob-say">Slide your finger up and down on the figure.</p>
      <div class="ob-lift" aria-hidden="true">${figureLive(this.liftEx())}</div>
      <div class="ob-next"><div class="ob-steps">${this.liftNums().map((n, i) => `<div class="${i === 3 ? 'new' : ''}"><b>${n}</b><i style="--h:${.4 + i * .2}"></i></div>`).join('')}</div>
        <p class="ob-meta"><span>Each week, your next target.</span><span class="ob-tag">Example</span></p><p class="ob-cite">Adding reps or adding weight: in an 8-week study both built muscle and strength. Plotkin et al., 2022</p></div>`; },
    mount: obLift },

  { id: 'start', cam: 'small', aura: OB_BLUE, rings: () => [.2, 0], html() {
      const a = this.a, num = (k, l, fig) => `<div class="ob-num"><span class="ob-fig">${figureSVG(fig, 44)}</span><span class="grow">${l}</span><button data-z="num" data-k="${k}" data-d="-1" aria-label="Less">${icon('minus', 'sm')}</button><input name="${k}" type="number" inputmode="numeric" min="0" max="99" value="${esc(a[k])}" aria-label="${l}"><button data-z="num" data-k="${k}" data-d="1" aria-label="More">${icon('plus', 'sm')}</button></div>`;
      if (this.gym()) return `<h2>Where are you today?</h2><p class="ob-say">It sets your first weights. The log corrects them fast.</p>
        ${obField('Experience', obSeg('experience', [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']], a.experience, 'Experience'))}
        ${obField('Where do you train?', obSeg('kit', [['gym', 'Full gym'], ['home', 'Home gym'], ['db', 'Dumbbells']], a.kit, 'Where do you train?'))}`;
      return `<h2>Where are you today?</h2><p class="ob-say">Your best set of each. Zero is a fine place to start.</p>
        ${num('pullups', 'Pull-ups', 'pullup')}${num('pushups', 'Push-ups', 'pushup')}${num('dips', 'Dips', 'dip')}
        ${obField('What can you use?', obSeg('bars', [['both', 'Pull-up & dip bars'], ['bar', 'Pull-up bar'], ['none', 'Nothing yet']], a.bars, 'What can you use?'))}`; } },

  { id: 'week', cam: 'small', aura: OB_BLUE, rings() { return [this.a.week.length / 7, 0]; }, ok() { return this.a.week.length > 1; }, btn() { return this.a.week.length > 1 ? 'I can keep this' : 'Pick at least two days'; },
    skipped() { if (this.a.week.length < 2) this.a.week = [1, 3, 5]; }, html() {
      const mon = new Date(2024, 0, 1), day = (d, o) => { const x = new Date(mon); x.setDate(d || 7); return x.toLocaleDateString(LOCALE, o); };
      return `<h2>Which days can you keep?</h2><p class="ob-say">Not your best week. A normal one.</p>
      <div class="ob-week">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="${this.a.week.includes(d) ? 'on' : ''}" data-z="day" data-v="${d}" aria-pressed="${this.a.week.includes(d)}" aria-label="${day(d, { weekday: 'long' })}">${day(d, { weekday: 'narrow' }).toUpperCase()}</button>`).join('')}</div>
      ${obField('Minutes per workout', obSeg('sessionMin', [30, 45, 60, 90].map(n => [n, n]), this.a.sessionMin, 'Minutes per workout'))}
      <div class="ob-big"><b></b><span></span></div>`; },
    mount() { this.sc().picked.call(this); },
    picked() {
      const m = this.a.week.length * this.a.sessionMin, h = Math.floor(m / 60), r = m % 60, pct = m / 10080 * 100;
      this.q('.ob-big b').textContent = [h ? h + ' h' : '', r ? r + ' min' : ''].filter(Boolean).join(' ') || '0 min';
      this.q('.ob-big span').innerHTML = `${pct.toLocaleString(LOCALE, { maximumFractionDigits: 1 })}% of your week. The rest is still yours.`;
      this.rings([this.a.week.length / 7, 0]); this.foot();
    } },

  /* Story 3, the numbers: twelve weeks you can read with a finger */
  { id: 'read', cam: 'corner', aura: '#7d7aff', rings: () => [1, 1], html() {
      return `<h2>Then the numbers talk.</h2><p class="ob-say"></p>
      <div class="ob-read" role="slider" tabindex="0">${OB_WEEKS.map(([w, h]) => `<div><span>${'<i></i>'.repeat(w)}</span><b style="--h:${h / 100}"></b></div>`).join('')}</div>
      <p class="ob-meta"><span class="ob-key t">Workouts</span><span class="ob-key h">Habits</span><span class="ob-tag">Example</span></p>
      <p class="ob-cite">Keeping track of your progress makes reaching a goal more likely, across 138 studies. Harkin et al., 2016</p>`; },
    mount: obRead },

  { id: 'body', cam: 'small', aura: '#7d7aff', ok() { const a = this.a, w = this.kg(); return !!w && +a.height >= 120 && +a.height <= 230 && +a.age >= 10 && +a.age <= 100; }, html() {
      const a = this.a, f = (k, l, ph, u) => `<label><span>${l}</span><div><input name="${k}" type="number" inputmode="decimal" value="${esc(a[k])}" placeholder="${ph}"><em>${u}</em></div></label>`;
      return `<h2>So it fits your body.</h2><p class="ob-say">They set your first weights and what to leave out.</p>
      <div class="ob-three">${f('age', 'Age', '22', 'yrs')}${f('height', 'Height', '171', 'cm')}${f('weight', 'Weight', '61', 'kg')}</div>
      ${obSeg('sex', [['m', 'Male'], ['f', 'Female']], a.sex, 'Sex')}
      ${obField('Anything to work around?', `<div class="ob-chips">${[...Object.entries(LIMITS).map(([k, L]) => [k, L.name]), ['careful', 'My doctor says take it easy']].map(([v, l]) => `<button class="${a.limits.includes(v) ? 'on' : ''}" data-z="multi" data-k="limits" data-v="${v}" aria-pressed="${a.limits.includes(v)}">${l}</button>`).join('')}</div>`)}
      <p class="ob-cite">Chest pain, dizziness or a recent injury? See a doctor before you start. Galeo isn't medical advice.</p>`; } },

  { id: 'habits', cam: 'small', aura: OB_GREEN, rings() { return [this.a.week.length / 7, this.a.habits.length / OB_HABITS_MAX]; }, ok() { return this.a.habits.length > 0; }, btn() { const n = this.a.habits.length; return n ? n === 1 ? 'Start with this one' : `Start with these ${n}` : 'Pick at least one'; },
    skipped() { if (!this.a.habits.length) this.a.habits = ['water']; }, html() {
      return `<h2>Pick your first habits.</h2><p class="ob-say">Small enough for a bad day. Up to four.</p>
      <div class="ob-tiles slim">${OB_HABITS.map(h => obTile('multi', 'habits', h.key, h.name, icon(h.icon), this.a.habits.includes(h.key), `data-max="${OB_HABITS_MAX}" style="--tc:${h.c}"`)).join('')}</div>`; },
    picked() { this.rings(this.sc().rings.call(this)); this.foot(); } },

  /* Story 4, the armor: what the two rings feed */
  { id: 'armor', cam: 'story', helm: true, rings: () => [1, 1], btn: 'I want to earn it', aura() { return HELM_THEMES[OB_ARMOR][0]; }, html() {
      return `<h2 class="ob-hname">${HELMETS[OB_ARMOR].name}</h2><p class="ob-say"></p>
      <div class="ob-scrub"></div>
      <p class="ob-meta"><b class="ob-n"></b><span class="ob-when"></span></p>
      <p class="ob-cite">An estimate at your pace, if you keep about 7 days in 10. Every helmet is earned. None can be bought.</p>`; },
    mount: obArmor },

  { id: 'heard', cam: 'small', aura: OB_GOLD, rings() { return [1, 1]; }, btn: 'Show me where it goes', html() {
      const n = this.a.week.length, m = this.a.sessionMin, W = this.a.walls.length ? this.a.walls : ['plan', 'blind'];
      const back = { quit: `${n} days a week and small habits. Any amount keeps the streak.`, plan: 'Today\'s workout, ready every time you open Galeo.', stuck: 'A target for every set. When you reach it, it moves.',
        motiv: 'A streak to protect on the days motivation doesn\'t come.', time: `${m} minutes. And if a day gets short, Caleb trims the workout.`, blind: 'A helmet, a streak and a chart that show it.' };
      return `<h2>${this.hi_('we heard you.', 'We heard you.')}</h2><p class="ob-say">${this.a.walls.length ? 'You told us what gets in the way. This is our side of it.' : 'This is our side of it.'}</p>
      <div class="ob-heard">${W.map((w, i) => { const x = OB_WALLS.find(y => y[0] === w); return `<div style="--i:${i}">${this.a.walls.length ? `<q>${x[1]}</q>` : ''}<p>${icon(x[2], 'sm')}<span>${back[w]}</span></p></div>`; }).join('')}</div>`; } },

  { id: 'plan', cam: 'corner', aura: OB_GOLD, rings: () => [1, 1], skip: false, btn: 'This is my plan', html() {
      const p = this.reach().p;
      return `<h2>This is where it goes.</h2><p class="ob-say">${p.type === 'weight' ? 'Body weight' : esc(getEx(p.ex).name.replace(/^Barbell /, ''))}</p>
      <div class="ob-big ob-goal"><b></b><span></span></div>
      <div class="ob-line"></div>
      ${obSeg('weeks', HORIZONS, this.a.weeks, 'By when?')}
      <div class="ob-facts"></div>
      <p class="ob-cite">An estimate from your answers, not a promise. Your real log will replace it.</p>`; },
    mount() { this.sc().picked.call(this); }, picked: obPlan },

  { id: 'sign', cam: 'story', skip: false, aura: OB_GOLD, rings: () => [1, 1], html() {
      const back = this.returning, n = this.a.week.length, h = this.a.habits.length;
      return `<h2>${back ? 'Welcome back.' : 'Keep it with you.'}</h2>
      <p class="ob-say">${back ? 'Sign in and everything returns, right where you left it.' : 'A free account saves both sides of your progress, on any phone.'}</p>
      <div class="ob-both"><div class="t"><i></i><b>Training</b><span>${back ? 'Workouts, records and helmets' : `${n} days a week`}</span></div><div class="h"><i></i><b>Habits</b><span>${back ? 'Streaks, days and goals' : h === 1 ? '1 every day' : `${h} every day`}</span></div></div>
      <p class="ob-note">${OB_PRIVATE}</p>`; },
    btn() { return Cloud.enabled() && !Cloud.user ? `${GOOGLE_G} Continue with Google` : 'Enter Galeo'; }, act: 'google',
    link() { return this.returning ? 'I\'m new here' : Cloud.enabled() && !Cloud.user ? 'Continue without an account' : ''; },
    onLink() { if (this.returning) { this.returning = false; SFX.play('move'); this.go('name'); } else this.finish('local'); },
    do(z, b) { if (z !== 'google') return; haptic(12); if (this.returning) return this.restore(b); b.disabled = true; this.finish(Cloud.enabled() && !Cloud.user ? 'google' : 'local'); } },
];

/* ---------- Story 1: the days ----------
   Days are lived while the button is held (a short tap lets them run alone). The helmet on each day is the real one: three
   habits a day are 60 XP by the app's rules (10 each, 30 for the full day). */
const OB_DAYS = 66, OB_MISS = 23, OB_DAY_XP = 60;
function obDays() {
  const dots = [...this.cur.querySelectorAll('.ob-days i')], n = this.q('.ob-n'), b = this.btn(), root = this.el;
  let day = 0, shown = 0, on = false, held = false, done = false, stop = null, t0 = 0;
  this.helmet(0); [7].forEach(i => { new Image().src = `icons/helmets/${i}.webp`; });
  const show = d => {
    while (shown < d) {
      shown++; const miss = shown === OB_MISS; dots[shown - 1].className = miss ? 'miss' : 'on';
      if (shown % 3 === 0) SFX.play('tick', shown / 3); if (shown % 6 === 0) haptic(4);
      if (miss) { this.say('One day missed. It barely changes anything: the next one counts the same.'); haptic(18); }
    }
    n.innerHTML = `Day ${Math.max(1, d)}`; this.rings([0, d / OB_DAYS], true);
    const i = helmIndex(levelFromXP((d - (d >= OB_MISS ? 1 : 0)) * OB_DAY_XP)); if (i !== this.hi) this.helmet(i, true);
  };
  const end = () => {
    done = true; on = false; if (stop) stop(); show(OB_DAYS); this.helmet(this.hi, false, 'days'); this.later(() => Helm.cheer(), 300); SFX.play('reveal'); haptic(24);
    this.say('66 days: about how long a habit takes to feel automatic. For some people it was 18, for others 254.');
    n.innerHTML = 'Lally et al., 2010'; b.dataset.z = 'wait';
    if (held) addEventListener('pointerup', () => setTimeout(() => { if (this.el && this.sc().id === 'days') this.foot('Continue', 'next'); }, 80), { once: true }); else this.foot('Continue', 'next');   // letting go is not a tap on Continue
  };
  const run = () => { if (obCalm()) return end(); if (stop) return; stop = this.frames(dt => { if (!on) { stop = null; return false; } day += dt * (Math.abs(day - OB_MISS) < 1.2 ? 1.6 : 13); if (day >= OB_DAYS) { end(); return false; } show(Math.floor(day)); }); };
  const down = e => { if (done || !e.target.closest('.ob-btn')) return; on = held = true; t0 = performance.now(); run(); };
  const up = () => { held = false; if (on && !done && performance.now() - t0 > 350) on = false; };   // a quick tap: it goes on alone
  const key = e => { if (!done && e.detail === 0 && e.target.closest('.ob-btn')) { on = true; run(); } };   // keyboard or screen reader
  b.classList.add('hold'); root.addEventListener('pointerdown', down); root.addEventListener('click', key); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  this.bag.push(() => { b.classList.remove('hold'); root.removeEventListener('pointerdown', down); root.removeEventListener('click', key); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); });
}

/* ---------- Story 2: the rep ---------- */
const OB_STYLES = [
  ['cal', 'Calisthenics', 'Your body is the weight. Bars, floor and skills.', 'pullup'],
  ['gym', 'Gym / weights', 'Barbells, dumbbells and machines, with the weight worked out.', 'g_bench_bb'],
  ['both', 'A bit of both', 'Bodyweight first, with dumbbells on some days.', 'dip'],
  ['new', 'I\'m just starting', 'Then the first weeks are short and simple. Perfect.', 'pushup'],
];
const OB_REPS = 3;
Intro.liftEx = function () { return this.gym() ? 'g_ohp' : this.a.style === 'new' ? 'pushup' : 'pullup'; };
Intro.liftNums = function () { return this.gym() ? [30, 32.5, 35, 37.5].map(k => k.toLocaleString(LOCALE) + ' kg') : this.a.style === 'new' ? [5, 6, 7, 8] : [6, 7, 8, 9]; };
function obLift() {
  const box = this.q('.ob-lift'), svg = box.querySelector('svg'), ex = this.liftEx(), flip = ex === 'pushup';   // the push-up starts up: pulling the finger down lowers it
  const pose = figurePoser(svg, ex);
  let k = 0, reps = 0, up = false, y0 = 0, k0 = 0, held = false, busy = null, again = false;   // again: a tap during a rep asks for the next one
  const set = v => {
    k = Math.max(0, Math.min(1, v)); pose(k);
    if (!up && k > .9) { up = true; haptic(10); SFX.play('tick', 8 + reps * 4); }
    if (up && k < .1) { up = false; count(); }
    this.rings([Math.min(1, (reps + (up ? 1 - k / 2 : k / 2)) / OB_REPS), 1], true);
  };
  const count = () => {
    reps++; haptic(16); SFX.play('set');
    if (reps < OB_REPS) return this.say(reps === 1 ? 'One. Two more.' : 'Two. Last one.');
    if (reps > OB_REPS) return;
    this.say('That is a set. Galeo remembers it, and next week it asks for a little more.'); this.q('.ob-next').classList.add('on'); SFX.play('reveal'); this.foot('Continue', 'next'); Helm.cheer();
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
OB.find(x => x.id === 'rep').do = function (z) { if (z === 'rep' && this.lift) this.lift(); };

/* ---------- Story 3: twelve weeks to read ---------- */
const OB_WEEKS = [[1, 38], [2, 52], [1, 44], [2, 60], [3, 66], [1, 41], [2, 63], [3, 74], [3, 78], [2, 70], [3, 85], [4, 91]];   // [workouts, % of the habits]
function obRead() {
  const box = this.q('.ob-read'), cols = [...box.children]; let cur = -1, down = false;
  box.setAttribute('aria-label', tr('Weeks')); box.setAttribute('aria-valuemin', 1); box.setAttribute('aria-valuemax', cols.length);
  const words = i => i === 5 ? 'A hard week. It doesn\'t erase the ones before.' : i < 3 ? 'The first weeks are uneven. That is normal.' : i === 11 ? 'From 1 workout to 4, one week at a time.' : i > 6 ? 'Both sides go up together.' : 'Something is starting to hold.';
  const set = i => {
    i = Math.max(0, Math.min(cols.length - 1, i)); if (i === cur) return;
    if (cur >= 0) { SFX.play('tick', i * 2); haptic(4); }
    cur = i; const [w, h] = OB_WEEKS[i];
    cols.forEach((c, j) => c.classList.toggle('on', j === i));
    const head = `Week ${i + 1}: ${w} ${w === 1 ? 'workout' : 'workouts'}, ${h}% of the habits.`;
    this.q('.ob-say').innerHTML = `<b>${head}</b> <span>${words(i)}</span>`; box.setAttribute('aria-valuenow', i + 1); box.setAttribute('aria-valuetext', tr(head));
  };
  const aim = e => { const r = box.getBoundingClientRect(); set(Math.floor((e.clientX - r.left) / r.width * cols.length)); };
  box.addEventListener('pointerdown', e => { down = true; try { box.setPointerCapture(e.pointerId); } catch (x) { } aim(e); });
  box.addEventListener('pointermove', e => { if (down) aim(e); });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { down = false; });
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set(cur + d); } });
  set(5);
}

/* ---------- Story 4: the armor ---------- */
const OB_ARMOR = 10;   // the one that is waiting when the screen opens: the Samurai
/* "about 3 weeks from now", at this person's pace */
function obWhen(days) { return days < 1 ? 'Today' : days < 14 ? `In about ${Math.max(2, Math.round(days))} days` : days < 63 ? `In about ${Math.round(days / 7)} weeks` : days < 700 ? `In about ${Math.round(days / 30.4)} months` : `In about ${Math.round(days / 365)} years`; }
function obArmor() {
  const name = this.q('.ob-hname'), pace = this.pace(); let settle = 0;
  HELMETS.forEach((h, i) => { const im = new Image(); im.decoding = 'async'; im.src = `icons/helmets/${i}.webp`; });
  const show = (i, first) => {
    const h = HELMETS[i];
    if (!first) { const t = tr(h.name); name.textContent = t; name.setAttribute('aria-label', t); }
    this.q('.ob-say').innerHTML = h.does; this.q('.ob-n').innerHTML = `Level ${h.lvl}`; this.q('.ob-when').innerHTML = obWhen(xpForLevel(h.lvl) / pace);
    this.aura(HELM_THEMES[i][0]); clearTimeout(settle);
    if (first) return this.helmet(i);
    this.helmet(i, true); settle = this.later(() => { this.helmet(i, false, 'armor'); this.later(() => Helm.cheer(), 220); }, 260);   // the finger rests: the picture comes alive
  };
  obScrub(this.q('.ob-scrub'), { n: HELMETS.length, at: OB_ARMOR, label: 'Helmets', text: i => HELMETS[i].name, on: show });
}

/* ---------- The plan: from today to the goal ---------- */
function obPlan() {
  const { p, from, to } = this.reach(), w = this.a.weeks, unit = p.type === 'reps' ? '' : ' kg', num = v => v.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
  const when = new Date(); when.setDate(when.getDate() + w * 7);
  this.q('.ob-goal b').textContent = `${num(from)} → ${num(to)}${unit}`;
  this.q('.ob-goal span').textContent = when.toLocaleDateString(LOCALE, { month: 'long', day: 'numeric', year: 'numeric' });
  const W = 320, H = 96, x = k => 8 + k * (W - 16), e = k => 1 - (1 - k) ** 1.6, down = to < from, y = k => down ? 12 + e(k) * (H - 26) : H - 14 - e(k) * (H - 26);
  let d = ''; for (let i = 0; i <= 24; i++) d += `${i ? 'L' : 'M'}${x(i / 24).toFixed(1)} ${y(i / 24).toFixed(1)}`;
  const dots = [0, .25, .5, .75, 1].map((k, i) => `<circle class="${i === 4 ? 'end' : i ? '' : 'now'}" cx="${x(k)}" cy="${y(k).toFixed(1)}" r="${i === 4 ? 6 : i ? 3 : 5}" style="--i:${i}"/>`).join('');
  this.q('.ob-line').innerHTML = `<div class="ob-plot"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}"/>${dots}</svg></div><p><span>Today</span><span>${esc(HORIZONS.find(h => h[0] === w)[1])}</span></p>`;
  const lvl = levelFromXP(this.pace() * w * 7), hi = helmIndex(lvl);
  this.q('.ob-facts').innerHTML = `<div><b>${fmtN(this.a.week.length * w)}</b><span>workouts</span></div><div><b>${this.a.habits.length}</b><span>${this.a.habits.length === 1 ? 'habit a day' : 'habits a day'}</span></div><div>${Helm.img(hi, 40)}<span>${esc(HELMETS[hi].name)}</span></div>`;
}
