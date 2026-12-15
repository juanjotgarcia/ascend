/* GALEO — the opening (v1.21.0): the hat appears, a band of light crosses it, and the Today screen is already there.

   index.html used to be drawn once before its scripts had loaded: default colors, an empty menu and the Coach button
   alone, for 1.7 s on a phone. So Galeo now keeps a small note of how Today looked (colors, screen, menu). The next
   opening shows that note in the first frame, and the real screen takes over in place when the scripts are ready.
     start()     from <head>, before anything is drawn: the person's colors
     show()      right after the page's markup: the hat, and the note if it is from today
     takeOver()  the first render, called by app.js
     save()      writes the note, when the app goes to the background
   Loaded before every other script, so start() and show() can't use anything from them. Styles: "The opening" in
   styles.css. Only opacity and transform move: the GPU can run them while the scripts load. */
const Entry = {
  KEY: 'ledger.entry', known: false, note: null, shown: false, ready: false, lang: '', held: null, hold: null,
  day() { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); },

  start() {
    const root = document.documentElement;
    try {
      this.known = !!localStorage.getItem('ledger.v1');   // someone new goes straight to the welcome, which has its own logo
      this.lang = (localStorage.getItem('ledger.lang') || 'auto') + ' ' + navigator.language;   // as it was when this page opened
      if (this.known) this.note = JSON.parse(localStorage.getItem(this.KEY));
      if (this.note) { for (const [k, v] of this.note.vars) root.style.setProperty(k, v); root.classList.toggle('gfx-lite', this.note.lite); }
    } catch (e) { this.note = null; }
    root.classList.add('entry', 'entry-wait');
  },
  show() {
    if (this.known) document.body.insertAdjacentHTML('beforeend', '<div class="entry-mark" aria-hidden="true"><i></i><b></b></div>');
    const n = this.note;
    // Not for yesterday's note, another language, or a link to another screen: then the hat plays and the screen follows when it's ready
    // and not a note from before the name changed (v1.30): it would show the old name and logo for a moment
    if (!n || n.app !== 'galeo' || n.day !== this.day() || n.lang !== this.lang || !/^#?(today)?$/.test(location.hash)) return;
    const nav = document.getElementById('nav');
    document.getElementById('view').innerHTML = n.view; nav.innerHTML = n.nav; nav.style.cssText = n.navStyle;
    this.shown = true;
    document.documentElement.classList.replace('entry-wait', 'entry-in');
    // A tap that lands before the scripts are ready is kept, and done as soon as they are
    this.hold = e => { this.held = e.target.closest('[data-act],[data-go]'); e.preventDefault(); e.stopPropagation(); };
    document.addEventListener('click', this.hold, true);
  },
  release() { if (this.hold) document.removeEventListener('click', this.hold, true); this.hold = null; },

  takeOver() {
    const root = document.documentElement, mark = document.querySelector('.entry-mark');
    this.release();
    if (this.shown && S.onboarded && route === 'today') {
      document.getElementById('view').dataset.route = route;
      render();   // patches only what changed (morphHTML): nothing flashes and no entry animation plays again
      if (this.held && this.held.isConnected) this.held.click();
    } else {
      if (!S.onboarded && mark) mark.remove();
      render(true);
      // Ready before the hat has finished: come in as it leaves. Ready later: come in right away.
      const a = S.onboarded && mark ? mark.getAnimations()[0] : null;   // runs for exactly those 0.52 s
      root.style.setProperty('--entry-d', (a ? Math.max(0, 520 - (a.currentTime || 0)) : 0) + 'ms');
      root.classList.remove('entry-wait'); root.classList.add('entry-in');
    }
    this.ready = true;
    setTimeout(() => { root.classList.remove('entry', 'entry-in'); root.style.removeProperty('--entry-d'); if (mark) mark.remove(); }, 1200);
    setTimeout(() => this.save(), 2500);
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  },
  save() {
    try {
      if (!S.onboarded) return localStorage.removeItem(this.KEY);   // after a reset nothing of the old progress stays behind
      if (route !== 'today') return;
      const nav = document.getElementById('nav'), root = document.documentElement, t = document.createElement('template');
      t.innerHTML = document.getElementById('view').innerHTML;
      const song = t.content.querySelector('[data-nowplaying]');
      if (song) song.textContent = '';   // the song will be another one, or none
      t.content.querySelectorAll('.helm-stage canvas, .fire canvas').forEach(n => n.remove());   // what moves can't be saved: its picture stays
      t.content.querySelectorAll('.helm-stage, .fire').forEach(n => n.classList.remove('live'));
      localStorage.setItem(this.KEY, JSON.stringify({ app: 'galeo', day: this.day(), lang: this.lang, lite: root.classList.contains('gfx-lite'),
        vars: [...themeVars(themeColors(false)), ...['--glow-o', '--blur-px'].map(k => [k, root.style.getPropertyValue(k)])],
        view: t.innerHTML, nav: nav.innerHTML, navStyle: nav.style.cssText }));
    } catch (e) { }   // storage full: the next opening simply has no note
  },
};
Entry.start();
