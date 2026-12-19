/* GALEO — plans: Free, Basic, Pro (monthly or annual) and Lifetime (one payment, Pro forever).

   Free trains you: both disciplines, the overload engine, workout logging and history, the exercise library, the rest
   timer and live notification, up to 5 habits, XP and ranks, Coach Caleb's chat, reminders, the Today and Daily line
   widgets, cloud backup and Faith mode. Basic adds the daily system (habits without limits, missions, nutrition, skills, progressions, routines,
   palettes, the glass widgets). Pro adds the analysis (training analytics, Coach, Records) and colors of your own, picked or from music.

   How access works: one table, and no screen decides a plan by itself.
   1. FEATURES says which plan each feature needs, and can(feature) is the only question the app asks. A higher plan
      always includes the lower ones. To move a feature, change its `need`: labels, locks and this screen follow.
   2. PLAN_GATES lists the actions that belong to a paid feature. guardActions() wraps them once (end of ACT, CHG and
      INP in app.js), so a button, the Enter key, Coach Caleb and a direct call all meet the same check.
   3. Code that isn't an action asks can() itself: adding a habit (habitRoom, habits.js), starting a workout
      (startWorkout), the theme in use (themeNow, ui.js), music colors (Music.on), water reminders (remindersFor),
      the water and protein habits (activeHabits), reviews that open on their own (Insights.maybeShow).
   When a plan ends nothing is deleted: the data stays in the save and in backups, and comes back with the plan.

   Purchases go through Google Play Billing (required for digital goods sold in a Play app) via RevenueCat,
   which verifies them on its servers and keeps the subscription status.

   Who decides the plan (v1.38). The save (S) belongs to the person: it can be exported, edited and imported, and its
   cloud copy is theirs to write. So once plans are on sale (revenuecatAndroidKey set) the Android app trusts only
   RevenueCat: the answer it got in this session (Billing.verified) or, offline, the last one kept on this device for
   a few days (Billing.cached, not part of S, never in a backup or the cloud). S.sub is still written, for the website
   and the plan card, but the app never reads a plan from it. The website still reads S.sub (synced from the phone)
   until RevenueCat's Firebase extension writes the plan where the person can't (learnings.md → Security).
   A backup file never brings a plan; a cloud copy brings only a newer RevenueCat answer.

   People who used the app before plans existed are Founders: Pro for life, free (store.js migrate, earlyUser). Once
   plans are on sale the Founder status in the save counts only until BILLING_CONFIG.founderUntil; by then each
   Founder gets a lifetime Pro in RevenueCat itself. */

const PLAN_RANK = { free: 0, basic: 1, pro: 2 };
const PLAN_NAMES = { free: 'Free', basic: 'Basic', pro: 'Pro' };
const FREE_HABITS = 5;                                       // active habits on the Free plan (2 come switched on, see DEFAULT_HABITS)
const FREE_THEMES = ['midnight'];                            // palettes on the Free plan

const FEATURES = {
  habits:       { need: 'basic', name: 'Unlimited habits',  desc: `More than ${FREE_HABITS} active habits`, icon: 'habits' },
  habitStats:   { need: 'basic', name: 'Habit analytics',   desc: 'Completion rates, best streaks, charts and a calendar for every habit', icon: 'chart' },
  quit:         { need: 'basic', name: 'Quit habits',       desc: 'Break a habit with a live clean-time clock, milestones and slip tracking', icon: 'ban' },
  missions:     { need: 'basic', name: 'Daily missions',    desc: 'New missions every day, plus weekly ones, for bonus XP', icon: 'target' },
  nutrition:    { need: 'basic', name: 'Nutrition',         desc: 'Calories, protein and water: your targets, food log, own foods and reminders', icon: 'fuel' },
  skills:       { need: 'basic', name: 'Skills',            desc: '8 skill trees, from the muscle-up to the human flag, step by step', icon: 'star' },
  progressions: { need: 'basic', name: 'Progressions',      desc: 'The ladder of every movement, your step on it and when to level up', icon: 'mountain' },
  routines:     { need: 'basic', name: 'Custom routines',   desc: 'Build and edit your own routines: sets, rep ranges, rest, order', icon: 'edit' },
  plan:         { need: 'basic', name: 'Plan rebuilds',     desc: 'Rebuild your gym plan from your split, equipment and favorites any time', icon: 'refresh' },
  themes:       { need: 'basic', name: 'Palettes',          desc: 'Ten ready-made looks, from Ember and Aurora to Graphite', icon: 'palette' },
  widgets:      { need: 'basic', name: 'Glass widgets',     desc: 'Your habits, their heat maps, your next workout and your helmet on the home screen (Android)', icon: 'home' },
  analytics:    { need: 'pro',   name: 'Training analytics', desc: 'Your day, week, month and year: scores, charts, comparisons and reviews', icon: 'chart' },
  coach:        { need: 'pro',   name: 'Coach analysis',    desc: 'Stalls, weekly sets per muscle, balance, fatigue and deload timing', icon: 'chat' },
  weekly:       { need: 'pro',   name: 'Weekly coach',      desc: 'This week against the last one and the next move for each exercise', icon: 'calendar' },
  records:      { need: 'pro',   name: 'Records & strength charts', desc: 'Best sets, estimated 1-rep max and its chart for every exercise', icon: 'trophy' },
  colors:       { need: 'pro',   name: 'Your own colors',   desc: 'Pick any color for any part of the app, and set the background glow and glass blur', icon: 'sun' },
  music:        { need: 'pro',   name: 'Music colors',      desc: 'The app recolors itself with the album you are playing', icon: 'play' },
};
// What the plan cards list (in order)
const PLAN_PERKS = {
  basic: ['habits', 'habitStats', 'quit', 'missions', 'nutrition', 'skills', 'progressions', 'routines', 'plan', 'themes', 'widgets'],
  pro: ['analytics', 'coach', 'weekly', 'records', 'colors', 'music'],
};
const FREE_PERKS = [
  ['Workouts', 'Your plan, targets that grow with you, rest timer and live workout bar'],
  ['Training history', 'Every session you log, and your week at a glance'],
  ['Exercise library', 'How to do every exercise, with figures and substitutes'],
  [`Up to ${FREE_HABITS} habits`, 'Streaks, reminders and 12 weeks of consistency', 'limit'],   // 'limit': the comparison table has its own row for it
  ['Coach Caleb', 'Ask him about your training from the chat button'],
  ['XP, ranks and badges', 'Plus your Main Quest, bodyweight log and cloud backup'],
];
/* Every action that belongs to a paid feature. tools/check.js makes sure each name really exists. */
const PLAN_GATES = {
  act: {
    missions: ['missionTab', 'claim', 'manualMission'],
    nutrition: ['water', 'habitWater', 'fuelDay', 'addFood', 'servings', 'pickFood', 'customFood', 'delFood'],
    skills: ['openSkill', 'startSkill', 'logSkill', 'achieveSkill', 'undoSkill'],
    progressions: ['famLevel'],
    routines: ['newRoutine', 'editRoutine', 'rtSave', 'rtStart', 'rtDelete'],
    plan: ['rebuildPlan'],
    widgets: ['addWidget', 'wgLook', 'wgReset'],   // without the plan the ones already placed say so (widgetData)
    analytics: ['openInsights', 'openReview', 'reviewInsights', 'insKind', 'insShift', 'insDay', 'reviewAuto', 'reviewKind', 'exportInsights'],
    coach: ['coachDeload', 'coachDays', 'coachSplit', 'coachAddVol', 'coachSwap'],   // ending a deload stays open to everyone
    records: ['recFilter'],
    music: ['musicToggle', 'musicSource', 'musicAccess', 'spotifyOn', 'lastfmSave'],
  },
  change: { routines: ['exToRoutine'], analytics: ['reviewDay'], colors: ['themeColorDone'] },
  input: { colors: ['themeColor', 'themeHue', 'themeGlow', 'themeBlur'] },
};
// Shown only until Google Play's real, local prices load (or on the website)
const PRICE_HINT = { basic_monthly: 'US$2.99', basic_annual: 'US$19.99', pro_monthly: 'US$4.99', pro_annual: 'US$34.99', lifetime: 'US$69.99' };

/* ---------- Current plan ---------- */
const Plan = {
  GRACE: 3 * 864e5,   // keep a lapsed subscription for 3 days (offline phones, Play's own grace period)
  CACHE_DAYS: 7,      // offline, the Android app keeps RevenueCat's last answer this long
  live() { return !!BILLING_CONFIG.revenuecatAndroidKey; },   // plans on sale
  /* A RevenueCat answer, stored as { plan, lifetime, expires }: still good now? */
  valid(s) { return !!(s && PLAN_RANK[s.plan] && (s.lifetime || (s.expires && s.expires + this.GRACE > Date.now()))); },
  /* Founder status in the save: always before plans are on sale, until founderUntil after */
  founder() {
    if (!S || !S.founder) return false;
    const until = BILLING_CONFIG.founderUntil && Date.parse(BILLING_CONFIG.founderUntil);
    return !this.live() || !until || Date.now() < until;
  },
  current() {
    if (!S) return 'free';
    if (this.founder()) return 'pro';
    if (this.live() && Billing.native()) {   // the Android app with plans on sale: RevenueCat's own answer, never the save
      const v = Billing.verified || Billing.cached();
      return this.valid(v) ? v.plan : 'free';
    }
    const s = S.sub;
    if (s && (s.source !== 'test' || Billing.testOk) && (!this.live() || s.source === 'play') && this.valid(s)) return s.plan;
    return 'free';
  },
  is(p) { return PLAN_RANK[this.current()] >= PLAN_RANK[p]; },
  label() {
    const p = this.current(), s = S.sub;
    if (this.founder()) return 'Founder · Pro for life';
    if (p === 'free') return 'Free';
    if (s && s.lifetime) return 'Pro · Lifetime';
    return `${PLAN_NAMES[p]} · ${s && s.period === 'annual' ? 'Annual' : 'Monthly'}`;
  },
  /* Store what RevenueCat says (CustomerInfo) in the synced state */
  fromCustomerInfo(ci, source = 'play') {
    const act = (ci && ci.entitlements && ci.entitlements.active) || {};
    const e = act[BILLING_CONFIG.entitlements.pro] || act[BILLING_CONFIG.entitlements.basic];
    // `checked` changes on every look: saving for that alone would upload the whole save each time the app is opened
    const sig = () => JSON.stringify(S.sub ? { ...S.sub, checked: 0 } : null), before = sig();
    if (!e) { if (S.sub && S.sub.source === source) S.sub = { ...S.sub, plan: 'free', lifetime: false, expires: 0, checked: Date.now() }; }
    else {
      const pid = e.productIdentifier || '';
      S.sub = { plan: act[BILLING_CONFIG.entitlements.pro] ? 'pro' : 'basic', lifetime: !e.expirationDate,
        expires: e.expirationDate ? Date.parse(e.expirationDate) : 0, period: !e.expirationDate ? 'lifetime' : /annual|year/i.test(pid) ? 'annual' : 'monthly',
        willRenew: !!e.willRenew, trial: e.periodType === 'TRIAL', product: pid, source, checked: Date.now() };
    }
    if (source === 'play') Billing.remember(e ? S.sub : null);
    if (sig() !== before) { save(); render(); }
  },
  /* The plan belongs to the person, not to one copy of their progress. When a copy replaces another (cloud sync,
     "keep this device", a backup), Founder status and the most recently checked subscription come along from the
     other one. Returns true if that changed anything. */
  carry(other) {
    if (!isObj(other)) return false;
    const before = JSON.stringify([S.founder, S.sub || null]);
    if (other.founder === undefined ? other.onboarded && earlyUser(other) : other.founder) S.founder = true;   // no field = saved before plans existed
    if (isObj(other.sub) && (other.sub.checked || 0) > ((S.sub || {}).checked || 0)) S.sub = { ...other.sub };
    return JSON.stringify([S.founder, S.sub || null]) !== before;
  },
  /* A copy from outside just replaced S (S = migrate(copy)); before = what this device had.
     Backup file: it brings no plan at all; the device keeps its own (an older backup never takes one away either).
     Cloud copy: it may bring a newer RevenueCat answer (bought on the other phone), which carry() takes.
     Either way the copy's Founder status counts only if the copy really started before plans existed (earlyUser). */
  adopt(before, from) {
    const copyFounder = !!S.founder && earlyUser(S);
    if (from === 'backup') { S.founder = !!(before && before.founder) || copyFounder; S.sub = before && isObj(before.sub) ? { ...before.sub } : null; return; }
    const sub = S.sub;
    S.founder = copyFounder; S.sub = isObj(sub) && sub.source !== 'test' ? sub : null;
    return this.carry(before);
  },
  /* Runs with the app's clock (tick). When the plan changes for any reason (bought, ended, refunded, synced from
     another device) the colors, music, reminders and every lock on screen follow at once. */
  last: null,
  watch() {
    const p = this.current(); if (p === this.last) return;
    const start = this.last === null; this.last = p;
    if (start) return;
    applyTheme(); Music.start(); Native.sync(true); render(); rerenderAppearance(); Paywall.rerender();
  },
};
const can = f => Plan.is((FEATURES[f] || {}).need || 'free');
/* Use before a paid action: true if allowed, otherwise opens the plans and returns false */
function requirePlan(f) { if (can(f)) return true; Paywall.open(f); return false; }
/* Puts the check in front of every action in a PLAN_GATES list (used once, in app.js) */
function guardActions(table, gates) {
  for (const [f, names] of Object.entries(gates)) for (const n of names) {
    const run = table[n];
    table[n] = (...a) => requirePlan(f) ? run(...a) : undefined;
  }
}

/* ---------- Plan labels ----------
   planTag: "BASIC" or "PRO", always shown (palettes). lockTag: the same with a padlock, only while it's locked.
   lockRow / lockedRows: a slim row with the name, what it does and the plan, where the feature would be. */
const planTag = f => `<span class="plan-tag mini ${FEATURES[f].need}">${PLAN_NAMES[FEATURES[f].need]}</span>`;
const lockTag = f => can(f) ? '' : `<span class="plan-tag ${FEATURES[f].need}">${icon('lock', 'xs')} ${PLAN_NAMES[FEATURES[f].need]}</span>`;
const lockRow = f => `<button class="srow" data-act="openPlans" data-f="${f}"><span class="s-ic" style="--tc:${FEATURES[f].need === 'pro' ? 'var(--xp)' : 'var(--accent-hi)'}">${icon(FEATURES[f].icon, 'sm')}</span>
    <span class="grow"><b>${esc(FEATURES[f].name)}</b><span>${esc(FEATURES[f].desc)}</span></span>${lockTag(f)}</button>`;
function lockedRows(...fs) {
  const l = fs.filter(f => !can(f));
  return l.length ? `<div class="sgroup glass lock-rows">${l.map(lockRow).join('')}</div>` : '';
}

/* ---------- Google Play Billing (RevenueCat Capacitor plugin, called through the native bridge) ---------- */
const PREVIEW_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const Billing = {
  p: null, ready: false, checked: false, offering: null, busy: false, error: '',   // checked: Google Play has answered once since start-up
  /* Test purchases: buying just switches the plan. On a local preview always; on the real site with ?billing=test, but
     only until plans are on sale (revenuecatAndroidKey set). From then on test plans stop counting there, also the
     ones already saved or synced (testOk), or anyone could open Pro with a link. */
  testOk: PREVIEW_HOST || !BILLING_CONFIG.revenuecatAndroidKey,
  test: PREVIEW_HOST || (!BILLING_CONFIG.revenuecatAndroidKey && /[?&]billing=test\b/.test(location.search)),
  native() { return Native.isApp && !!BILLING_CONFIG.revenuecatAndroidKey && this.hasPlugin(); },
  /* An APK built before plans existed has no Purchases plugin: it shows the plans but can't sell them */
  hasPlugin() {
    const c = window.Capacitor; if (!c) return false;
    if (typeof c.isPluginAvailable === 'function') return c.isPluginAvailable('Purchases');
    return (c.PluginHeaders || []).some(h => h.name === 'Purchases');
  },
  canBuy() { return this.test || (this.native() && this.ready); },
  /* RevenueCat's answer in this session, and the copy kept on this device for when it's offline. The copy lives outside
     the save (KEY), so a backup or a cloud copy can't bring one. Not kept if the phone's clock is behind the last answer. */
  verified: null, KEY: 'ledger.planSeen',
  remember(sub) {
    this.verified = sub ? { plan: sub.plan, lifetime: !!sub.lifetime, expires: sub.expires || 0 } : { plan: 'free', lifetime: false, expires: 0 };
    this.seen = { ...this.verified, at: Date.now() };
    try { localStorage.setItem(this.KEY, JSON.stringify(this.seen)); } catch (e) { }
  },
  seen: undefined,   // the stored copy, read once (can() asks for the plan many times per screen)
  cached() {
    if (this.seen === undefined) { try { this.seen = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) { this.seen = null; } }
    const c = this.seen, now = Date.now();
    if (!isObj(c) || !(c.at > 0) || now < c.at - 10 * 60000 || now - c.at > Plan.CACHE_DAYS * 864e5) return null;
    return c;
  },
  async init() {
    if (!this.native()) return;
    try {
      this.p = nativePlugin('Purchases');
      const uid = (Cloud.user && Cloud.user.uid) || Cloud.meta().uid;
      await this.p.configure({ apiKey: BILLING_CONFIG.revenuecatAndroidKey, ...(uid ? { appUserID: uid } : {}) });
      this.ready = true;
      await this.refresh(); this.checked = true;
      this.loadOffering();
      Native.p.app.addListener('resume', () => this.refresh());
    } catch (e) { this.error = e.message || String(e); this.checked = true; console.warn('billing', e); }
  },
  async refresh() {
    if (!this.ready) return;
    try { const r = await this.p.getCustomerInfo(); Plan.fromCustomerInfo(r.customerInfo || r); } catch (e) { console.warn('billing refresh', e); }
  },
  async loadOffering() {
    if (!this.ready) return null;
    try {
      const o = await this.p.getOfferings();
      this.offering = (o.all && o.all[BILLING_CONFIG.offering]) || o.current || null;
      Paywall.rerender();
    } catch (e) { this.error = e.message || String(e); }
    return this.offering;
  },
  /* Same RevenueCat customer as the Google account, so the plan follows the person to a new phone and the web */
  async identify(uid) { if (this.ready && uid) { try { const r = await this.p.logIn({ appUserID: uid }); Plan.fromCustomerInfo(r.customerInfo); } catch (e) { console.warn('billing login', e); } } },
  pkg(id) { return this.offering && (this.offering.availablePackages || []).find(p => p.identifier === id); },
  price(id) { const p = this.pkg(id); return p ? p.product.priceString : PRICE_HINT[id]; },
  trialDays(id) {
    const p = this.pkg(id), ph = p && p.product && p.product.defaultOption && p.product.defaultOption.freePhase;
    if (ph && ph.billingPeriod) { const m = String(ph.billingPeriod.iso8601 || '').match(/P(\d+)([DW])/); if (m) return +m[1] * (m[2] === 'W' ? 7 : 1); }
    return id === 'pro_annual' && !p ? 7 : 0;
  },
  async buy(id) {
    const info = BILLING_CONFIG.packages[id]; if (!info || this.busy) return;
    if (this.test && !this.native()) {   // simulated purchase (local preview only)
      S.sub = { plan: info.plan, lifetime: info.period === 'lifetime', expires: info.period === 'lifetime' ? 0 : Date.now() + (info.period === 'annual' ? 365 : 30) * 864e5,
        period: info.period, willRenew: info.period !== 'lifetime', product: id, source: 'test', checked: Date.now() };
      save(); return this.done(info);
    }
    const p = this.pkg(id) || (await this.loadOffering(), this.pkg(id));
    if (!p) return toast('Google Play didn\'t load the plans. Check your connection and try again.');
    this.busy = true; Paywall.rerender();
    try {
      const r = await this.p.purchasePackage({ aPackage: p });
      Plan.fromCustomerInfo(r.customerInfo);
      // Cash and some card payments stay pending for a while: never say a plan is on before Google confirms it
      if (Plan.is(info.plan)) this.done(info);
      else { closeSheet(); toast('Google Play is still confirming your payment. Your plan turns on by itself when it\'s done.'); }
    } catch (e) {
      const cancelled = e && (String(e.code) === '1' || (e.data && e.data.userCancelled));
      if (!cancelled) toast(`Purchase didn't go through: ${esc(e.message || 'try again')}`);
    } finally { this.busy = false; Paywall.rerender(); }
  },
  done(info) {
    closeSheet(); render();
    burst(innerWidth / 2, innerHeight / 3, 40); SFX.play('levelUp'); haptic([30, 40, 60]);
    toast(`${icon('check', 'xs')} ${info.period === 'lifetime' ? 'Galeo Pro is yours for life' : `Welcome to Galeo ${PLAN_NAMES[info.plan]}`}`);
  },
  async restore() {
    if (this.test && !this.native()) return toast(S.sub ? 'Test plan restored' : 'No purchases on this device');
    if (!this.ready) return toast('Open the Galeo Android app to restore purchases');
    try { const r = await this.p.restorePurchases(); Plan.fromCustomerInfo(r.customerInfo); toast(Plan.current() === 'free' ? 'No purchases found for this Google account' : `${icon('check', 'xs')} ${Plan.label()} restored`); }
    catch (e) { toast(`Couldn't restore: ${esc(e.message || 'try again')}`); }
  },
  /* Google Play's own subscription page: cancel, change payment method, see renewal date */
  manage() {
    const url = `https://play.google.com/store/account/subscriptions?package=io.github.juanjotgarcia.ledger${S.sub && S.sub.product ? `&sku=${encodeURIComponent(S.sub.product)}` : ''}`;
    if (Native.isApp) location.href = url; else window.open(url, '_blank', 'noopener');
  },
};

/* ---------- Plans screen (paywall) ---------- */
let payPeriod = 'annual', payFeature = null, payDaily = false;
const Paywall = {
  /* feature: what the person tapped. daily: opened by itself (Promo). at: scroll to that plan's card. */
  open(feature = null, { daily = false, at = '' } = {}) {
    payFeature = feature; payDaily = daily; payPeriod = 'annual';
    const wrap = openSheet(paywallHTML(), { cls: 'tall paywall' }), cardEl = at && wrap.querySelector('.plan-card.' + at);
    if (cardEl) wrap.querySelector('.sheet').scrollTop = cardEl.offsetTop - 16;
    if (Billing.ready && !Billing.offering) Billing.loadOffering();
  },
  rerender() { const s = sheetEl(); if (s && s.classList.contains('paywall')) morphHTML(s, '<div class="grabber"></div>' + paywallHTML()); },
};
function paywallHTML() {
  const cur = Plan.current(), f = payFeature && FEATURES[payFeature], an = payPeriod === 'annual';
  const saving = (m, y) => { const pm = Billing.pkg(m), py = Billing.pkg(y); if (!pm || !py) return m === 'basic_monthly' ? 44 : 42; return Math.round((1 - py.product.price / (pm.product.price * 12)) * 100); };
  // A check means "you have it"; a plus means "this plan adds it"
  const perk = (name, desc, have, f = '') => { const inner = `${icon(have ? 'check' : 'plus', 'xs')} <span class="grow"><b>${esc(name)}</b> <span>${esc(desc)}</span></span>`;
    return `<li class="${have ? 'have' : ''}">${f && Showcase.has(f) ? `<button data-act="showcase" data-f="${f}">${inner}${icon('right', 'xs go')}</button>` : inner}</li>`; };
  const buyBtn = (id, label, primary) => !Billing.canBuy()
    ? (Native.isApp ? `<p class="tiny muted mt-s center-t">${Billing.error ? `Google Play: ${esc(Billing.error)}` : Billing.native() ? 'Loading Google Play…' : 'Purchases open when Galeo launches on Google Play.'}</p>`
      : `<a class="btn ${primary ? 'primary' : 'soft'} wide mt-s" href="${APK_URL}" target="_blank" rel="noopener">${icon('download', 'sm')} Get it in the Android app</a>`)
    : `<button class="btn ${primary ? 'primary' : 'soft'} wide mt-s" data-act="buyPlan" data-id="${id}" ${Billing.busy ? 'aria-busy="true"' : ''}>${Billing.busy ? 'Opening Google Play…' : label}</button>`;
  const planCard = (plan, title, sub) => {
    const id = `${plan}_${an ? 'annual' : 'monthly'}`, owned = cur === plan && !Plan.founder() && !(S.sub && S.sub.lifetime), trial = Billing.trialDays(id);
    return `<section class="plan-card ${plan} ${plan === 'pro' ? 'best' : ''}">
      ${plan === 'pro' ? '<span class="plan-flag">Everything included</span>' : ''}
      <div class="row between center"><div><h3>${title}</h3><p class="tiny muted">${sub}</p></div>
        <div class="plan-price"><b>${esc(Billing.price(id))}</b><span>/${an ? 'year' : 'month'}</span></div></div>
      ${an ? `<p class="tiny plan-save">Save ${saving(`${plan}_monthly`, id)}% vs monthly</p>` : ''}
      <ul class="perks"><li class="tiny muted">${plan === 'pro' ? 'Everything in Basic, plus:' : 'Everything in Free, plus:'}</li>${PLAN_PERKS[plan].map(k => perk(FEATURES[k].name, FEATURES[k].desc, can(k), k)).join('')}</ul>
      ${owned ? `<p class="small mt-s plan-owned">${icon('check', 'xs')} Your plan</p>` : PLAN_RANK[cur] > PLAN_RANK[plan] ? '' : buyBtn(id, trial ? `Start ${trial}-day free trial` : `Get ${PLAN_NAMES[plan]}`, plan === 'pro')}
      ${trial && !owned && PLAN_RANK[cur] < PLAN_RANK[plan] ? `<p class="tiny muted center-t mt-s">Then ${esc(Billing.price(id))}/${an ? 'year' : 'month'}. Cancel any time before the trial ends.</p>` : ''}
    </section>`;
  };
  const freeCard = `<section class="plan-card free">
      <div class="row between center"><div><h3>Free</h3><p class="tiny muted">No time limit and no card needed</p></div>${cur === 'free' ? `<p class="small plan-owned">${icon('check', 'xs')} Your plan</p>` : ''}</div>
      <ul class="perks">${FREE_PERKS.map(([n, d]) => perk(n, d, true)).join('')}</ul></section>`;
  const name = S.profile.name ? `, ${esc(S.profile.name)}` : '';
  const later = payDaily ? '<button class="btn ghost wide mt" data-act="closeSheet">Keep using Free</button>' : '';
  return `<button class="round-btn glass pay-x" data-act="closeSheet" aria-label="Close">${icon('x')}</button>
    <div class="pay-head"><div class="pay-logo">${logoSVG({ size: 64 })}</div>
      ${f ? (can(payFeature) ? '<p class="eyebrow mt">Included in your plan</p>' : `<p class="mt"><span class="plan-tag ${f.need}">${icon('lock', 'xs')} Requires ${PLAN_NAMES[f.need]}</span></p>`) : ''}<h2>${f ? esc(f.name) : payDaily ? `Go further${name}` : 'Galeo plans'}</h2>
      <p class="small muted">${f ? esc(f.desc) + '.' : 'Free trains you. Basic adds your daily system. Pro shows you what works.'}</p></div>
    <button class="pay-compare glass" data-act="showcase" data-f="${f && Showcase.has(payFeature) ? payFeature : ''}"><span class="pc-art">${['fuel', 'star', 'chart'].map(i => `<i>${icon(i, 'sm')}</i>`).join('')}</span>
      <span class="grow"><b>View full comparison</b><span>See every feature working before you choose</span></span>${icon('right', 'sm')}</button>
    ${Plan.founder() ? `<div class="plan-founder mt">${icon('crown', 'sm')} <span>You're a <b>Founder</b>: Pro is yours for life, on us. Thank you for being here first.</span></div>` : ''}
    <div class="seg mt" role="tablist">${[['monthly', 'Monthly'], ['annual', 'Annual']].map(([v, l]) => `<button class="${payPeriod === v ? 'on' : ''}" data-act="payPeriod" data-v="${v}">${l}${v === 'annual' ? ' · save ~40%' : ''}</button>`).join('')}</div>
    ${[['basic', 'Basic', 'Habits, missions, nutrition, skills and palettes'], ['pro', 'Pro', 'See what works: analytics, coach and records']]
      .sort((x, y) => f && f.need === 'pro' ? (x[0] === 'pro' ? -1 : 1) : 0).map(c => planCard(...c)).join('')}
    ${later}
    <section class="plan-card lifetime">
      <div class="row between center"><div><h3>Lifetime</h3><p class="tiny muted">Everything in Pro, forever. Pay once.</p></div>
        <div class="plan-price"><b>${esc(Billing.price('lifetime'))}</b><span>once</span></div></div>
      ${Plan.founder() || (cur === 'pro' && S.sub && S.sub.lifetime) ? `<p class="small mt-s plan-owned">${icon('check', 'xs')} You have it</p>` : buyBtn('lifetime', 'Buy Lifetime', false)}
    </section>
    ${freeCard}
    <div class="row gap mt wrap center-row">
      <button class="btn ghost sm" data-act="restorePlan">${icon('refresh', 'xs')} Restore purchases</button>
      ${S.sub && S.sub.source === 'play' && !S.sub.lifetime ? `<button class="btn ghost sm" data-act="managePlan">${icon('settings', 'xs')} Manage subscription</button>` : ''}
    </div>
    <p class="tiny muted mt pay-legal">Payment is charged to your Google Play account. Subscriptions renew automatically at the price shown until you cancel in Google Play → Payments &amp; subscriptions; cancel at least 24 hours before the period ends to avoid the next charge. Free trials convert to a paid plan when they end unless cancelled. Lifetime is a single payment.${Billing.test && !Billing.native() ? ' <b>Test mode:</b> purchases here only switch the plan on this device.' : ''}</p>`;
}
/* ---------- The plans window, once a day (people on Free) ----------
   When someone on Free opens the app for the first time on a new day, the plans window opens once. The day is written
   down before it shows, in this device's storage (PROMO_KEY), so closing the app, a restart or an update can't repeat it.
   It isn't part of the synced save on purpose: a save every morning would make the phone and the computer disagree
   about which progress is newest.
   Days are the person's local calendar days. Flying west can repeat a date: a day already written down, or the next
   one, never shows again. A day further ahead than that means the clock was wrong, so it starts over.
   It never gets in the way: not on the first day, not over a workout, a sheet, typing, a sign-in or a first sync, not
   right after an update (What's new has that turn), and only in the first seconds after opening. */
const PROMO_KEY = 'ledger.promoDay';
const Promo = {
  t: 0,
  due() {
    if (!BILLING_CONFIG.dailyPlans || !S.onboarded || Plan.current() !== 'free') return false;
    let seen; try { seen = localStorage.getItem(PROMO_KEY) || ''; } catch (e) { return false; }   // nowhere to remember it: don't risk repeating it
    const now = today();
    return !/^\d{4}-\d\d-\d\d$/.test(seen) || seen < now || daysBetween(now, seen) > 1;
  },
  mark() { try { localStorage.setItem(PROMO_KEY, today()); return localStorage.getItem(PROMO_KEY) === today(); } catch (e) { return false; } },
  /* The plan could still change in a moment: a sync or Google Play hasn't answered yet, or a sign-in is under way */
  settled() {
    if (Billing.native() && !Billing.checked) return false;
    if (Cloud.enabled() && Cloud.meta().uid && !['synced', 'pending', 'offline', 'error'].includes(Cloud.status)) return false;
    let auth = {}; try { auth = JSON.parse(localStorage.getItem('ledger.authState') || '{}') || {}; } catch (e) { }
    return Cloud.status !== 'syncing' && !(auth.at && Date.now() - auth.at < 15 * 60000);
  },
  calm() {
    const a = document.activeElement;
    return !document.hidden && !S.active && !rest && !Updater.pending && !Updater.going && !document.querySelector('.sheet-wrap, .handback')
      && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && Date.now() - (lastPointer.t || 0) > 1200;
  },
  /* Called when the app starts and each time it comes back to the front */
  opened() {
    clearTimeout(this.t);
    if (!this.due() || loadFailed || WhatsNew.unseen().length) return;
    const until = Date.now() + 14000;
    const look = () => {
      if (Date.now() > until || !this.due()) return;   // too late for today's opening: the next one tries again
      if (this.settled() && this.calm()) { if (this.mark()) Paywall.open(null, { daily: true }); return; }
      this.t = setTimeout(look, 600);
    };
    this.t = setTimeout(look, 1800);
  },
};

/* Once plans are on sale with a date for Founders: what the Founder has to do before it, shown on the plan card.
   Nothing to say before that date is set, or once RevenueCat already has their lifetime Pro. */
function founderAsk() {
  const until = Plan.live() && BILLING_CONFIG.founderUntil && Date.parse(BILLING_CONFIG.founderUntil);
  if (!until || (Billing.verified && Billing.verified.lifetime)) return '';
  const day = new Date(until).toLocaleDateString(LOCALE, { month: 'long', day: 'numeric' });
  return Cloud.user ? ` <b>It moves to your Google account by ${day}.</b>` : ` <b>Sign in with Google before ${day} so it stays yours.</b>`;
}
/* Me → Plan card */
function planCardHTML() {
  const p = Plan.current(), s = S.sub, renew = s && s.expires && !s.lifetime ? new Date(s.expires).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  return `${cardHead('Your plan', `<span class="plan-tag ${p}">${p === 'free' ? '' : icon('crown', 'xs')} ${esc(PLAN_NAMES[p])}</span>`, 'crown')}
    <h2>${esc(Plan.label())}</h2>
    <p class="small muted mt-s">${Plan.founder() ? `You were here before plans existed, so every Pro feature is yours for life.${founderAsk()}`
      : p === 'free' ? 'Basic adds nutrition, daily missions, skills, routines and unlimited habits. Pro adds training analytics, the Coach and Records.'
      : s && s.lifetime ? 'Paid once. Every Pro feature, forever.'
      : `${s && s.trial ? 'Free trial · ' : ''}${s && s.willRenew === false ? 'Ends' : 'Renews'} ${renew}${s && s.source === 'test' ? ' · test purchase' : ''}`}</p>
    <div class="row gap mt wrap">
      <button class="btn ${p === 'pro' ? 'soft' : 'primary'}" data-act="openPlans">${icon(p === 'pro' ? 'info' : 'crown', 'sm')} ${p === 'pro' ? 'See plans' : p === 'basic' ? 'Upgrade to Pro' : 'See plans'}</button>
      ${s && s.source === 'play' && !s.lifetime && p !== 'free' ? '<button class="btn ghost" data-act="managePlan">Manage</button>' : ''}
      ${s && s.source === 'test' ? '<button class="btn ghost" data-act="clearTestPlan">Clear test plan</button>' : ''}
    </div>`;
}
/* A locked tab or screen: what it does, and the way in */
function lockedHTML(f) {
  const F = FEATURES[f];
  return card(`<div class="locked"><span class="locked-ic ${F.need}">${icon(F.icon)}</span><h3>${esc(F.name)}</h3>
    <p class="small muted">${esc(F.desc)}.</p>
    <button class="btn primary mt" data-act="openPlans" data-f="${f}">${icon('lock', 'sm')} Unlock with ${PLAN_NAMES[F.need]}</button></div>`, 'locked-card');
}

/* A whole screen or tab that belongs to a plan: the real thing, or the card that says which plan opens it */
const planView = (f, view) => can(f) ? view() : lockedHTML(f);

const PLAN_ACT = {
  openPlans: d => Paywall.open(d && d.f || null),
  payPeriod: d => { payPeriod = d.v; SFX.play('tap'); Paywall.rerender(); },
  buyPlan: d => Billing.buy(d.id),
  restorePlan: () => Billing.restore(),
  managePlan: () => Billing.manage(),
  clearTestPlan: () => { if (S.sub && S.sub.source === 'test') { S.sub = null; save(); render(); toast('Test plan cleared'); } },
};
