/* GALEO — helmet themes (v1.44.0; since v1.44.1 the theme is always the one of the helmet you have now). Every helmet on
   the Path to King has its colors, its own particles around it and one small mark beside the rank on Today. Leveling up to
   a new helmet changes the theme by itself. Nobody picks one: not an old one, not one still to come (the owner's choice).
   What people choose is where the colors come from: their helmet (every plan), a palette (Basic) or their own colors (Pro).
   The song's colors (Pro) paint over any of them. Palettes and own colors never bring the particles or the mark.

   Stored: S.settings.theme.helm = true (the helmet's theme) or false (a palette or own colors). null = never chosen: the
   helmet's theme, unless they had already moved to a palette or a color. v1.44.0 stored a number: it counts as true.
   Particles: HelmFx, a 2D canvas inside the moving helmet's place, painted from the helmet's own loop (helm.js frame), so
   they stop with it: off screen, under a sheet, in the background, with Reduce motion, "Still picture" or no WebGL.
   On a level-up ('new') they are the new helmet's own. */

/* [accent, background light, particle kind, particle colors, mark] — in the order of HELMETS (ranks.js) */
const HELM_THEMES = [
  ['#e8b84a', '#6b4a10', 'butterfly', ['#ffd56b', '#fff1b8'], 'wheat'],          // Straw hat
  ['#e8605a', '#5a1a1a', 'snow', ['#ffffff', '#e9e2d8'], 'dot'],                  // Wool cap
  ['#c9935a', '#4a2c12', 'sprout', ['#7fd36a', '#b5e88a'], 'leaf'],               // Wooden bucket
  ['#9fb1c9', '#1c2638', 'mist', ['#c8d6ea', '#8aa0bd'], 'moon'],                 // Wolf hood
  ['#c98a52', '#3f2412', 'dust', ['#f2cf9a', '#e0b37a'], 'dot'],                  // Leather cap
  ['#4fc36a', '#0f3d1c', 'leaf', ['#5fd36f', '#2fa14a', '#a6e86a'], 'leaf'],      // Scout cap
  ['#ff9f2e', '#5a2a06', 'spark', ['#ffd56b', '#ff8a3d'], 'star'],                // Bell hat
  ['#7cc4ff', '#0d2f4f', 'snow', ['#ffffff', '#bfe3ff'], 'flake'],                // Viking helmet
  ['#d9a24a', '#4f2e08', 'sand', ['#e8c27a', '#c9984a'], 'leaf'],                 // Gladiator
  ['#c7ccd6', '#2a2f38', 'ember', ['#ffd08a', '#ffffff'], 'star'],                // Iron helm
  ['#ff5a6e', '#7a1424', 'petal', ['#ffc2d1', '#ff9ab3', '#ffe0e8'], 'moon'],    // Samurai
  ['#5b8cff', '#14286b', 'ribbon', ['#5b8cff', '#ffd35c'], 'cross'],              // Great helm
  ['#d6b38a', '#3f2c16', 'pebble', ['#a08a70', '#d6c2a4'], 'dot'],                // Ram
  ['#a07cff', '#1c1236', 'feather', ['#6a5f9c', '#46406b'], 'feather'],          // Raven
  ['#4fb8ff', '#0b2d4a', 'spray', ['#cfeeff', '#ffffff'], 'feather'],             // Captain
  ['#3fd17a', '#0d3a22', 'ember', ['#ff6a2a', '#ffb347'], 'flame'],               // Dragon
  ['#ffb52e', '#5a3806', 'dust', ['#ffd56b', '#ffc23d'], 'sun'],                  // Lion
  ['#dfe6f5', '#2c3550', 'feather', ['#ffffff', '#e6ecff'], 'feather'],          // Valkyrie
  ['#7fe6ff', '#0b3f55', 'crystal', ['#bff3ff', '#ffffff'], 'flake'],            // Ice
  ['#ff6a2a', '#5a1606', 'ember', ['#ff5a1f', '#ffb347', '#6a6a6a'], 'flame'],    // Lava
  ['#ffd35c', '#5a4206', 'jewel', ['#ffd35c', '#ff5a7a', '#5ac8ff'], 'gem'],      // Golden crown
  ['#9a8cff', '#1d1652', 'rain', ['#c9c3ff', '#ffffff'], 'bolt'],                 // Storm
  ['#2ee6c5', '#073f3a', 'bubble', ['#bff8ee', '#7fe6d6'], 'drop'],              // Tide
  ['#e0b060', '#3d2a0c', 'gear', ['#e0b060', '#b08040'], 'gear'],                // Clockwork
  ['#7ee06a', '#183f12', 'petal', ['#ffd1e8', '#fff2a8', '#ffffff'], 'leaf'],     // Forest
  ['#ff7a2a', '#5a1a06', 'flame', ['#ff5a1f', '#ffd35c', '#ff9a3d'], 'flame'],    // Phoenix
  ['#c9c3ff', '#1c1a3d', 'star', ['#ffffff', '#d9d4ff'], 'moon'],                 // Moon
  ['#ffcf3d', '#5a3a06', 'ray', ['#fff1b8', '#ffd35c'], 'sun'],                   // Sun crown
  ['#b46bff', '#1a0b3d', 'star', ['#ffffff', '#c9a6ff', '#7cc4ff'], 'star'],      // Galaxy
  ['#e8f2ff', '#2a3550', 'prism', ['#ff9ab3', '#7fe6ff', '#ffd35c', '#b2ff9a'], 'gem'],   // Diamond Seraph
];

/* The theme's palette. A colored accent goes through harmony() (palettes.js), so it reads on black and the colors with a
   meaning (XP, water, protein, done) step aside from it; a near-white one (iron, silver, diamond) keeps Graphite's grays.
   The background light is the theme's own. */
const helmColorMemo = {};
function helmThemeColors(i) {
  if (helmColorMemo[i]) return helmColorMemo[i];
  const [acc, glow] = HELM_THEMES[i], [, c, h] = oklchOf(acc);
  const base = c < .05 ? { ...THEMES.mono.colors, accent: acc, logo: '#ffffff' } : harmony(h);
  return (helmColorMemo[i] = { ...base, glow1: glow, glow2: oklch(.2, .05, c < .05 ? 260 : h + 40) });
}
/* The index of the helmet theme in use, or null when the colors come from a palette or are the person's own */
function helmThemeWorn(t = (S && S.settings && S.settings.theme) || {}) {
  if (!S) return null;
  const on = t.helm == null ? t.preset === THEME_DEFAULTS.preset && !Object.keys(t.colors || {}).length : t.helm !== false;
  return on ? helmIndex(levelInfo().lvl) : null;
}
/* Called by every render: a new helmet (or one lost by undoing XP) changes the theme at once */
let helmThemeSeen;
function helmThemeSync() {
  const i = helmThemeWorn(); if (i === helmThemeSeen) return;
  helmThemeSeen = i; applyTheme(); rerenderAppearance();
}

/* ---------- The mark: one small shape beside the rank on Today ---------- */
const HELM_MARKS = {
  wheat: 'M12 3v18M12 7c-3-1-4-3-4-4 2 0 4 1 4 4zm0 0c3-1 4-3 4-4-2 0-4 1-4 4zm0 5c-3-1-4-3-4-4 2 0 4 1 4 4zm0 0c3-1 4-3 4-4-2 0-4 1-4 4z',
  dot: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
  leaf: 'M4 20C4 10 10 4 20 4c0 10-6 16-16 16zm0 0l9-9',
  moon: 'M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3z',
  star: 'M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z',
  flake: 'M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7',
  cross: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  feather: 'M20 4C10 4 4 10 4 20c4-1 7-3 9-6l-4 0 6-2c3-3 5-6 5-8z',
  flame: 'M12 2c3 5 7 8 7 13a7 7 0 0 1-14 0c0-3 2-5 3-6 0 3 2 4 2 4 0-5 2-8 2-11z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  gem: 'M6 3h12l4 6-10 12L2 9z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  drop: 'M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 1h2l.5 3 2 .8 2.4-1.8 1.4 1.4-1.8 2.4.8 2 3 .5v2l-3 .5-.8 2 1.8 2.4-1.4 1.4-2.4-1.8-2 .8-.5 3h-2l-.5-3-2-.8-2.4 1.8-1.4-1.4 1.8-2.4-.8-2-3-.5v-2l3-.5.8-2-1.8-2.4 1.4-1.4 2.4 1.8 2-.8z',
};
const STROKED = ['wheat', 'flake', 'sun'];
function helmMark(i) {
  const k = HELM_THEMES[i][4], d = HELM_MARKS[k] || HELM_MARKS.dot, s = STROKED.includes(k);
  return `<svg class="lvl-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" ${s ? 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"' : 'fill="currentColor"'}/></svg>`;
}

/* ---------- Appearance: your helmet's theme, one card ---------- */
function helmThemesHTML() {
  const i = helmIndex(levelInfo().lvl), on = helmThemeWorn() != null, next = HELMETS[i + 1];
  return `<h4>${icon('crown', 'sm')} Your helmet's theme</h4>
    <button class="hth ${on ? 'on' : ''}" data-act="helmTheme" aria-pressed="${on}" style="--c:${HELM_THEMES[i][0]};--g:${HELM_THEMES[i][1]}">${Helm.img(i, 64)}
      <span class="grow"><b>${esc(HELMETS[i].name)}</b><span class="small">${on ? 'In use' : 'Tap to use it'}</span></span>${on ? icon('check', 'sm') : ''}</button>
    <p class="tiny muted">${next ? `It changes with your helmet. The next one comes at level ${next.lvl}.` : 'It changes with your helmet. You have the last one.'}</p>`;
}
const HELM_THEME_ACT = {
  helmTheme: () => {
    const t = S.settings.theme; closeLevelUp(); if (t.helm === true) return;
    t.helm = true; if (can('colors')) t.colors = {};   // the theme's colors replace your own
    helmThemeSeen = helmThemeWorn(); applyTheme(); save(); render(); rerenderAppearance(); haptic(12);
  },
};
const closeLevelUp = () => { if (document.querySelector('.sheet .levelup')) closeSheet(); };

/* ---------- The particles ----------
   A small world per theme: what falls, rises, drifts or circles around the helmet. At most 24, sized for a phone. */
const HelmFx = (() => {
  const SHAPES = {
    circle: (c, s) => { c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); },
    petal: (c, s) => { c.beginPath(); c.ellipse(0, 0, s * 1.4, s * .7, 0, 0, 7); c.fill(); },
    leaf: (c, s) => { c.beginPath(); c.moveTo(-s * 1.6, 0); c.quadraticCurveTo(0, -s * 1.1, s * 1.6, 0); c.quadraticCurveTo(0, s * 1.1, -s * 1.6, 0); c.fill(); },
    feather: (c, s) => { c.beginPath(); c.ellipse(0, 0, s * 2.2, s * .55, 0, 0, 7); c.fill(); },
    rect: (c, s) => c.fillRect(-s / 2, -s / 2, s, s),
    spark: (c, s) => { c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .35 : s * 1.4, a = i * Math.PI / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); },
    crystal: (c, s) => { c.beginPath(); c.moveTo(0, -s * 1.5); c.lineTo(s * .8, 0); c.lineTo(0, s * 1.5); c.lineTo(-s * .8, 0); c.closePath(); c.fill(); },
    bubble: (c, s) => { c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, s * 1.3, 0, 7); c.stroke(); },
    gear: (c, s) => { c.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? s * 1.1 : s * 1.45, a = i * Math.PI / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); },
    streak: (c, s) => { c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -s * 3); c.lineTo(-s * .6, s * 3); c.stroke(); },
    butterfly: (c, s, t) => { const f = .35 + .65 * Math.abs(Math.sin(t * 9)); c.beginPath(); c.ellipse(-s * f, 0, s * f, s * .9, .3, 0, 7); c.ellipse(s * f, 0, s * f, s * .9, -.3, 0, 7); c.fill(); },
  };
  /* shape, size, how many, vertical speed (− rises), sway, spin */
  const KIND = {
    butterfly: ['butterfly', 4, 5, -.25, 1.4, 0], snow: ['circle', 1.8, 20, .5, .6, 0], sprout: ['leaf', 3, 12, -.45, .4, .4],
    mist: ['circle', 9, 8, -.08, .3, 0], dust: ['circle', 1.4, 22, -.12, .5, 0], leaf: ['leaf', 4, 14, .45, 1.2, 1.2],
    spark: ['spark', 3, 14, -.2, .3, 1], sand: ['rect', 1.6, 24, .15, 2.2, 1], ember: ['circle', 1.6, 20, -.8, .5, 0],
    petal: ['petal', 3.2, 16, .5, 1.3, 1.5], ribbon: ['feather', 3.5, 9, .3, 1.6, .8], pebble: ['rect', 2.2, 10, .8, .2, 2],
    feather: ['feather', 3.4, 10, .45, 1.4, .9], spray: ['circle', 1.4, 20, -.5, 1, 0], crystal: ['crystal', 3, 10, 0, 0, .8],
    jewel: ['crystal', 3.4, 8, -.15, .6, .6], rain: ['streak', 2.6, 22, 2.6, .1, 0], bubble: ['bubble', 3, 12, -.55, .7, 0],
    gear: ['gear', 5, 7, -.12, .3, .6], flame: ['feather', 3, 14, -.7, .9, .6], star: ['spark', 2.2, 20, .02, .05, .2],
    ray: ['circle', 2, 18, -.18, .4, 0], prism: ['spark', 2.8, 16, -.15, .5, 1.2],
  };
  let cv = null, ctx = null, host = null, theme = -1, parts = [], w = 0, h = 0, flash = 0, struck = 0, worn = null;
  const pick = el => { const p = el.dataset.place; return p === 'new' ? +el.dataset.helm : p === 'today' ? worn : null; };
  function spawn(k, fresh) {
    const [, s, , vy] = k, cols = HELM_THEMES[theme][3];
    return { x: Math.random() * w, y: fresh ? Math.random() * h : vy < 0 ? h + 10 : vy > 0 ? -10 : Math.random() * h, s: s * (.6 + Math.random() * .8), ph: Math.random() * 6, rot: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)], a: .45 + Math.random() * .5 };
  }
  function clear() { if (cv) { cv.remove(); cv = null; } host = null; theme = -1; parts = []; w = h = 0; }
  /* Called by the helmet's loop after each frame it draws (helm.js): its clock and the time since the last frame in seconds,
     and the size of its place. Nothing here reads the layout. "Smooth graphics" chosen by the person turns them off; a phone
     that Galeo made lighter by itself gets half. */
  function paint(el, clock, dt, [ew, eh]) {
    const i = el && Gfx.pref() !== 'smooth' ? pick(el) : null, f = Math.min(3, dt * 60);   // same speed at 60 and 120 Hz
    if (i == null || i < 0 || i >= HELM_THEMES.length) { if (cv) clear(); return; }
    if (host !== el || !cv || !cv.isConnected) {
      clear(); host = el; cv = document.createElement('canvas'); cv.className = 'helm-fx'; cv.setAttribute('aria-hidden', 'true'); el.appendChild(cv); ctx = cv.getContext('2d');
    }
    const k = Math.min(devicePixelRatio || 1, Gfx.lite() ? 1.5 : 2);
    if (Math.round(ew) !== w || Math.round(eh) !== h) { w = Math.round(ew); h = Math.round(eh); cv.width = w * k; cv.height = h * k; ctx.setTransform(k, 0, 0, k, 0, 0); parts = []; }
    if (theme !== i || !parts.length) { theme = i; const K = KIND[HELM_THEMES[i][2]]; parts = Array.from({ length: Math.ceil(Math.min(24, K[2]) * (Gfx.lite() ? .5 : 1)) }, () => spawn(K, true)); }
    const K = KIND[HELM_THEMES[theme][2]], draw = SHAPES[K[0]], kind = HELM_THEMES[theme][2], orbit = kind === 'crystal';
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      if (orbit) { const a = clock * .5 + p.ph, R = w * .3 + p.s * 6; p.x = w / 2 + Math.cos(a) * R; p.y = h * .45 + Math.sin(a) * R * .3; }
      else { p.y += K[3] * (.6 + p.s / 6) * f; p.x += Math.sin(clock * 1.1 + p.ph) * K[4] * .5 * f; if (p.y > h + 20 || p.y < -20 || p.x < -20 || p.x > w + 20) Object.assign(p, spawn(K, false)); }
      p.rot += K[5] * .02 * f;
      const tw = kind === 'star' ? .4 + .6 * Math.abs(Math.sin(clock * 1.5 + p.ph)) : 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = p.a * tw; ctx.fillStyle = ctx.strokeStyle = p.c; draw(ctx, p.s, clock + p.ph); ctx.restore();
    }
    if (kind === 'rain') { if (clock - struck > 9 || clock < struck) { if (struck) flash = 1; struck = clock; }   // one soft light every 9 s, never a flicker
      if (flash > 0) { ctx.fillStyle = `rgba(220,215,255,${(flash * .2).toFixed(3)})`; ctx.fillRect(0, 0, w, h); flash -= .04 * f; } }
  }
  return { paint, clear, wear(i) { worn = i; } };
})();
