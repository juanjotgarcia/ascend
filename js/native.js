/* GALEO — Android app bridge (Capacitor). Everything here is a no-op on the web.
   • Live workout notification (native foreground service) mirrors the in-app island.
   • Buttons on that notification (+15s, Skip, Set done) are queued natively and applied here.
   • Reminders are scheduled as exact Android notifications for the next 3 days; opening Galeo clears the ones already shown.
   • Home-screen widgets get fresh data after every change (widgets.js), and habits checked on them are counted here.
   • Google sign-in opens Google's own account window (AccountPlugin.java). Apps without it, and Spotify, use a secure Chrome tab
     that comes back via ledger:// links.
   • Music colors from any player: LedgerPlugin.nowPlaying reads Android's media sessions (see music.js). */

/* Talk to a native plugin through Android's built-in bridge (no Capacitor JS library needed).
   Every method returns a Promise; addListener(event, callback) subscribes to plugin events. */
function nativePlugin(name) {
  const cap = window.Capacitor;
  if (cap && typeof cap.registerPlugin === 'function') return cap.registerPlugin(name);
  return new Proxy({}, {
    get(_, method) {
      if (method === 'then') return undefined;   // not a thenable
      if (method === 'addListener') return (event, cb) => Promise.resolve(cap.addListener(name, event, cb));
      return (options = {}) => cap.nativePromise(name, String(method), options);
    },
  });
}

const Native = {
  isApp: !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()),
  /* The Google Play build carries the web files inside the app (tools/android-build-web.js --store adds this tag);
     the sideloaded APK loads the live site instead. Both run at the same address, so saved data is shared. */
  store: !!document.querySelector('meta[name="ledger-build"][content="store"]'),
  p: {}, wsig: '', timer: null, renderMode: null,
  /* Exact reminder times (Android 12+ "Alarms & reminders"): 'granted' | 'denied' | 'na' (older app without the check).
     Opt-in: without it reminders still arrive, Android may just hold them a few minutes to save battery. */
  exact: null,
  widgetsV: 0,   // 0 not known yet, 1 an app with only the two first widgets, 2 the glass ones, 5 also draws days with part of an amount
  ticks: [], ticking: false,   // habits checked on a widget, until they are counted

  init() {
    if (!this.isApp) return;
    const reg = n => nativePlugin(n);
    this.p = { notif: reg('LocalNotifications'), app: reg('App'), browser: reg('Browser'), ledger: reg('Ledger'), account: reg('Account') };
    reg('SystemBars').setStyle({ style: 'DARK' }).catch(() => { });   // white clock and battery: with a phone in light mode they were black on our black
    document.documentElement.classList.add('native');
    this.p.app.addListener('appUrlOpen', e => this.onUrl(e.url));
    this.p.app.getLaunchUrl().then(r => { if (r && r.url) this.onUrl(r.url); }).catch(() => { });
    this.p.app.addListener('resume', () => { this.clearShade(); this.drain().then(() => this.checkExact()).then(() => this.sync(true)); });
    this.p.ledger.addListener('workoutAction', () => this.drain());
    this.p.ledger.addListener('nowPlayingChanged', () => Music.phoneEvent());   // a music app started, stopped or skipped
    this.p.notif.addListener('localNotificationActionPerformed', e => { const to = e && e.notification && e.notification.extra && e.notification.extra.to; if (to) go(to); });
    this.p.notif.createChannel({ id: 'reminders', name: 'Reminders', description: 'Habits and workouts', importance: 4, vibration: true, visibility: 1 }).catch(() => { });
    document.addEventListener('visibilitychange', () => {
      this.p.ledger.visible({ on: !document.hidden }).catch(() => { });
      if (document.hidden && this.timer) this.flush();   // going to the home screen: the widgets are about to be seen
    });
    try { this.ticks = JSON.parse(localStorage.getItem('ledger.ticks') || '[]'); } catch (e) { }   // the app closed before counting them
    this.drain();
    this.clearShade();
    this.checkExact();
    this.p.ledger.rendering({}).then(r => { this.renderMode = r.mode; if ((route === 'me' || route === 'settings')) render(); }).catch(() => { });
    setTimeout(() => this.sync(true), 1500);
  },

  /* ledger://auth?id_token=… · ledger://spotify?code=…&state=… · ledger://go/habits · ledger://habit/<id> · ledger://plans/widgets */
  async onUrl(url) {
    if (!url || !url.startsWith('ledger:')) return;
    this.p.browser.close().catch(() => { });
    const u = new URL(url), kind = u.host || u.pathname.replace(/^\/+/, '').split('/')[0];
    try {
      if (kind === 'auth') await Cloud.signInWithTokens(u.searchParams.get('id_token'), u.searchParams.get('access_token'), u.searchParams.get('state'));
      else if (kind === 'spotify') await Music.exchange(u.searchParams.get('code'), u.searchParams.get('state'));
      else if (kind === 'go') go(u.pathname.replace(/^\/+/, '') || 'today');
      else if (kind === 'plans') Paywall.open('widgets');   // a widget without its plan
      else if (kind === 'habit') { go('habits'); const id = decodeURIComponent(u.pathname.replace(/^\/+/, '')); setTimeout(() => ACT.openHabit({ id }), 250); }
    } catch (e) { toast(`Couldn't finish: ${esc(e.message || e)}`); }
  },
  openBrowser(url) { return this.p.browser.open({ url, toolbarColor: '#000000' }); },
  async ensurePermission() {
    try {
      const r = await this.p.notif.checkPermissions();
      if (r.display === 'granted') return true;
      const q = await this.p.notif.requestPermissions();
      return q.display === 'granted';
    } catch (e) { return false; }
  },
  async checkExact() {
    if (!this.isApp) return;
    const was = this.exact;
    try { const r = await this.p.notif.checkExactNotificationSetting(); this.exact = r && r.exact_alarm === 'granted' ? 'granted' : 'denied'; }
    catch (e) { this.exact = 'na'; }
    if (was !== null && was !== this.exact && (route === 'me' || route === 'settings')) render();
  },
  exactOn() { return this.exact === 'granted' || this.exact === 'na'; },
  /* Once Galeo is open, the reminders already shown have done their job: take them out of the shade so they don't pile up
     ("Galeo (4)" with yesterday's water). Only reminders (ids 100000–199999): the live workout and the rest alert stay. */
  async clearShade() {
    try {
      const r = await this.p.notif.getDeliveredNotifications();
      const ours = ((r && r.notifications) || []).filter(x => x.id >= 100000 && x.id < 200000).map(x => ({ id: x.id, tag: x.tag }));
      if (ours.length) await this.p.notif.removeDeliveredNotifications({ notifications: ours });
    } catch (e) { }   // an app without these calls: nothing to clear
  },
  /* Opens Android's "Alarms & reminders" switch for Galeo, then reschedules with whatever the user chose */
  async allowExact() {
    try { await this.p.notif.changeExactNotificationSetting(); } catch (e) { }
    await this.checkExact();
    this.sync(true);
    if ((route === 'me' || route === 'settings')) render();
    toast(this.exactOn() ? 'Reminders will arrive at the exact minute' : 'Exact times are off — reminders may arrive a few minutes late');
  },

  /* ---------- Live workout notification ---------- */
  workoutSync() {
    if (!this.isApp) return;
    if (!S.active) {
      if (this.wsig !== 'stop') { this.wsig = 'stop'; this.p.ledger.workout({ action: 'stop' }).catch(() => { }); }
      return;
    }
    const ns = nextSet();
    const next = ns && !ns.done ? `Set ${ns.n}/${ns.of} · ${ns.name}${ns.t ? ` · ${ns.t}${ns.u}` : ''}${ns.kg ? ` · ${ns.kgTxt}` : ''}` : 'All sets done — finish when ready';
    const done = sum(S.active.entries.map(e => doneSets(e).length));
    const data = { action: 'update', title: tr(S.active.name), next: tr(next), sub: tr(`${done} set${done === 1 ? '' : 's'} done`), startedAt: S.active.start,
      restEndsAt: rest ? Math.round(rest.end) : 0, restSec: (ns && ns.rest) || S.settings.restSec, accent: themeColors().accent,
      // Words the notification writes by itself (older APKs ignore them and stay in English)
      tOver: tr('Rest over — next set'), tRest: tr('Rest'), tReady: tr('Get ready for your next set'), tNext: tr('Next: {}'), tSkip: tr('Skip rest'), tGoing: tr('Workout in progress'), tDone: tr('Set done') + ' ✓' };
    const sig = JSON.stringify(data);
    if (sig === this.wsig) return;
    this.wsig = sig;
    this.p.ledger.workout(data).catch(e => console.warn('live notification', e));
  },
  async drain() {
    if (!this.isApp) return;
    try {
      const r = await this.p.ledger.pendingActions();
      for (const a of JSON.parse(r.actions || '[]')) if (a.a === 'habit') this.ticks.push(a); else this.apply(a);
    } catch (e) { console.warn('drain', e); }
    if (this.ticks.length) { try { localStorage.setItem('ledger.ticks', JSON.stringify(this.ticks)); } catch (e) { } this.countTicks(); }
  },
  /* Signed in: first let the sync look at the account. Counting a tick changes this phone's copy, and a newer copy from
     another device would then look like a conflict to choose between. */
  async countTicks() {
    if (this.ticking || !S.onboarded) return;
    this.ticking = true;
    const waiting = () => Cloud.enabled() && Cloud.meta().uid && navigator.onLine && (!Cloud.user || ['off', 'syncing'].includes(Cloud.status));
    for (let i = 0; i < 24 && waiting(); i++) await new Promise(r => setTimeout(r, 250));
    while (this.ticks.length) try { widgetTick(this.ticks.shift()); } catch (e) { console.warn('tick', e); }
    this.ticking = false;
    refresh(); saveNow();
    try { localStorage.removeItem('ledger.ticks'); } catch (e) { }
  },
  apply(a) {
    if (!S.active) return;
    if (a.a === 'skip') { stampGo(S.active, a.t); rest = null; }
    else if (a.a === 'rest+15') { if (rest) { rest.end += 15000; rest.total += 15; } }
    else if (a.a === 'setDone') {
      const e = S.active.entries.find(x => x.sets.some(s => !s.done)); if (!e) return;
      const when = a.t || Date.now(), rs = checkSet(S.active, e, e.sets.find(s => !s.done), when), end = when + rs * 1000;
      rest = end > Date.now() ? { end, total: rs } : null;
      save();
    }
    islandSig = ''; render(); tick();
  },

  /* ---------- Reminders + widgets (debounced after every save) ---------- */
  sync(now) {
    if (!this.isApp) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), now ? 0 : 2500);
  },
  flush() { clearTimeout(this.timer); this.timer = null; this.updateWidgets(); this.scheduleReminders(); },
  async scheduleReminders() {
    const P = this.p.notif, n = S.settings.notif;
    try {
      const pend = await P.getPending();
      const ours = (pend.notifications || []).filter(x => x.id >= 100000 && x.id < 200000).map(x => ({ id: x.id }));
      if (ours.length) await P.cancel({ notifications: ours });
    } catch (e) { }
    if (!S.onboarded || !n || !n.enabled) return;
    if (this.exact === null) await this.checkExact();
    // Ask for exact alarms only when the user allowed them: otherwise the plugin would open the
    // "Alarms & reminders" settings screen on every reschedule.
    const exact = this.exactOn();
    const list = [], ids = new Set();
    const back = comebackReminder();
    for (let d = 0; d < 5; d++) {   // three days of reminders, then one message on day 4 if the app was never opened
      const k = addDays(today(), d), [y, m, dd] = k.split('-').map(Number);
      for (const r of d < 3 ? remindersFor(k) : d === 4 && back ? [back] : []) {
        const at = new Date(y, m - 1, dd, Math.floor(r.at / 60), r.at % 60);
        if (at.getTime() <= Date.now() + 30000) continue;
        let id = 100000 + (hashStr(k + r.key) % 99990);
        while (ids.has(id)) id++;
        ids.add(id);
        list.push({ id, title: tr(r.title), body: tr(r.body), schedule: { at, allowWhileIdle: true }, isExactNotification: exact, channelId: 'reminders', smallIcon: 'ic_stat_ledger', iconColor: '#FFFFFF', extra: { to: r.to } });
      }
    }
    list.sort((a, b) => a.schedule.at - b.schedule.at);
    if (list.length) await P.schedule({ notifications: list.slice(0, 60) }).catch(e => console.warn('schedule', e));
  },
  updateWidgets() {
    if (!S.onboarded || this.ticks.length || this.ticking) return;   // the widget already shows its ticks: don't take them back
    const k = today(), due = buildDue(k), open = due.filter(h => !habitDone(h, k)), li = levelInfo(), c = themeColors();
    const v = faithOn() ? verseOfDay() : { text: quoteOfDay(), ref: '' };   // the daily-line widget: verse only in Faith mode
    const next = S.active ? `In progress: ${S.active.name}` : workoutsOn(k).length ? 'Trained today ✓' : isTrainingDay(k) ? `Next: ${tplInfo(nextTemplate()).name}` : 'Rest day — recover well';
    // The widget redraws itself every 30 minutes while the app is closed. With the next days in hand, a new day starts
    // at 0 instead of still showing yesterday's "Perfect day".
    const days = {};
    for (let i = 1; i <= 14; i++) { const n = addDays(k, i); days[n] = { due: buildDue(n).length, next: tr(isTrainingDay(n) ? 'Training day' : 'Rest day — recover well') }; }
    this.p.ledger.widgets({
      day: k, days, tHabits: tr('habits done'), tPerfect: tr('Perfect day'), tOpen: tr('Open Galeo to see today'), tStreak: streak() > 1 ? tr(`${streak()} days in a row`) : '',
      done: due.length - open.length, due: due.length, streak: streak(), rank: tr(`${li.title} · Lv ${li.lvl}`),
      accent: c.accent, faith: c.faith, next: tr(next), verse: tr(v.text), ref: tr(v.ref), quote: faithOn() ? tr(quoteOfDay()) : '',
      habits: [...open, ...due.filter(h => habitDone(h, k))].slice(0, 3).map(h => ({ name: tr(h.name), done: habitDone(h, k) })),
      w: widgetData(),   // the glass widgets; older apps ignore it
    }).then(r => {
      const first = !this.widgetsV;
      this.widgetsV = (r && r.v) || 1;
      if (first && this.widgetsV >= 5) return this.updateWidgets();   // the first data went out before knowing this app draws part days (widgetData)
      const pic = this.widgetsV > 1 && widgetHelmet(r.helm);
      if (pic) return this.p.ledger.widgetHelmet(pic);
    }).catch(e => console.warn('widgets', e));
  },
  async testNotification() {
    if (!(await this.ensurePermission())) return toast('Allow notifications for Galeo in Android settings');
    if (this.exact === null) await this.checkExact();
    await this.p.notif.schedule({ notifications: [{ id: 199999, title: tr('Galeo notifications are on'), body: tr('Reminders arrive even when Galeo is closed.'), schedule: { at: new Date(Date.now() + 2500), allowWhileIdle: true }, isExactNotification: this.exactOn(), channelId: 'reminders', smallIcon: 'ic_stat_ledger', iconColor: '#FFFFFF' }] });
    toast('Test notification in 2 seconds');
  },
};
