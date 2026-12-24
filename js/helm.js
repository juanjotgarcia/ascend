/* GALEO — shows the helmets (v1.27.0): pictures everywhere, and one that moves where you are looking. Shapes: helmets.js.
   Also the streak's fire (Fire, below), which shares the same clock.

   Light on every phone, on purpose:
   - Only one helmet moves at a time, on one canvas that travels to the screen (or the sheet) that needs it. All the others
     are small pictures (icons/helmets/N.webp) that load when they come into view.
   - It draws at the speed of the screen (120 Hz too) while you use the app, at 60 after a while without a touch, and not at
     all when it can't be seen. A phone that can't keep up gets fewer pixels, then fewer frames (pace). */
const Helm = (() => {
  const H = Helm3D, { add, sub, mul, norm, qMul, qRot, qAx, qEul, ID } = H, C = HelmetKit.C, TAU = Math.PI * 2, { sin, cos, min, max } = Math;
  const FOV = .44, TILT = .13, KEY = norm([-.45, .65, .6]), FIRST = .9, BLUE = '#0a84ff';   // FIRST: the moment of the pictures, so a picture and the first moving frame are the same
  const linear = hex => H.rgb(hex).map(v => v ** 2.2), ease = k => 1 - (1 - k) ** 3;

  /* ---------- One frame ----------
     yaw: turned by the finger · grow: 0…1, the entrance of a new helmet. A wide place shows it a little bigger (.level in
     styles.css gives the picture the same size) */
  function draw(R, i, t, { w, h, acc, yaw = 0, hop = 0, grow = 1 }) {
    let m = R.built && R.built.get(i);
    if (!m) { m = HelmetKit.make[i](); R.upload(i, m.g); m.g = null; (R.built || (R.built = new Map())).set(i, m); for (const k of R.built.keys()) if (R.built.size > 3 && k !== i) { R.drop(k); R.built.delete(k); } }
    const k = ease(grow), S = .3 + .7 * k + .1 * sin(grow * Math.PI), beat = t * (m.fly ? 3.4 * (m.slow || 1) : 1.7);
    const turn = qMul(qEul(0, yaw + m.sway * sin(t * .55) + (1 - k) * TAU, m.fly ? .06 * sin(t * .7) : 0), qEul(m.fly ? .05 * sin(t * 1.1) : 0)), shift = [m.fly ? .03 * sin(t * .7) : 0, m.bob * sin(beat + (m.fly ? 1.6 : 0)) + hop, 0];
    const place = p => add(add(C, qRot(turn, mul(sub(p, C), S))), shift);
    m.parts.forEach(({ pivot, move }, n) => { const a = move(t), q = qMul(turn, a.q || ID); R.setRow(n, q, sub(place(a.p ? add(pivot, a.p) : pivot), qRot(q, pivot)), a.s ? mul(a.s, S) : [S, S, S], pivot); });
    const d = m.dist * (w < h ? h / w : 1 / Math.sqrt(min(1.24, w / h))), target = [0, m.y, 0];
    R.draw({ key: i, w, h, fov: FOV, eye: [0, m.y + d * sin(TILT), d * cos(TILT)], target, light: KEY, keyC: [1.85, 1.72, 1.58], sky: [.5, .55, .66], ground: [.16, .14, .13], rim: [.75, .8, .95], acc,
      halos: (m.lights ? m.lights(t) : []).map(l => ({ p: place(l.p), r: max(0, l.r * S), c: l.c })) });
  }

  /* ---------- Pictures ----------
     The files have the default blue. These few wear the person's color: with another palette they are drawn again here, one
     at a time when the phone is free. tools/helmets.html?save makes the files. */
  const TINTED = [0, 5, 10, 11, 14];
  let accent = BLUE, drawn = {}, queue = [], drawing = false, still = null, stillT = 0;
  function shot(i, { w = 256, h = 256, t = FIRST, color = BLUE, type = 'image/webp', ...more } = {}) {
    if (!still) { const c = document.createElement('canvas'); still = { c, R: new H.Renderer(c, 1024) }; }
    clearTimeout(stillT); stillT = setTimeout(() => { if (still) still.R.free(); still = null; }, 4000);
    const { c, R } = still; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    draw(R, i, t, { w, h, acc: linear(color), ...more }); return c.toDataURL(type, .86);
  }
  const src = i => drawn[i] || `icons/helmets/${i}.webp`;
  function drawNext() {
    const i = queue.shift(), was = accent; if (i === undefined) { drawing = false; return; }
    try { const url = shot(i, { color: accent }); if (was === accent) { drawn[i] = url; document.querySelectorAll(`img[data-pic="${i}"]`).forEach(x => { x.src = url; }); } } catch (e) { queue = []; }
    setTimeout(drawNext, 40);
  }
  function hydrate() {
    if (accent === BLUE || dead) return;
    for (const x of document.querySelectorAll('img[data-pic]')) { const i = +x.dataset.pic; if (TINTED.includes(i) && !drawn[i] && !queue.includes(i)) queue.push(i); }
    if (queue.length && !drawing) { drawing = true; idle(drawNext, 900); }
  }
  const idle = (f, timeout) => window.requestIdleCallback ? requestIdleCallback(f, { timeout }) : setTimeout(f, 200);

  /* ---------- The one that moves ---------- */
  let canvas = null, R = null, host = null, dead = false, waiting = false, lost = false, seen = false, io = null, ro = null;
  let css = [0, 0], at = 0, clock = FIRST, raf = 0, last = 0, lastFire = 0, touched = 0, yaw = 0, spin = 0, drag = null, react = -9, born = -9, size = [0, 0], acc = linear(BLUE), accTo = acc;
  const held = new WeakSet();   // the places that already listen to the finger
  let slow = 0, gaps = [], best = 99, calmSig = '';
  const mode = () => { try { return localStorage.getItem('ledger.helm') || 'live'; } catch (e) { return 'live'; } };   // per device, like the graphics setting
  const software = () => typeof Native !== 'undefined' && Native.renderMode === 'software';
  const calm = () => mode() === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const weak = (navigator.deviceMemory || 8) <= 2;   // a phone with 2 GB or less starts light, instead of finding out with slow frames
  const level = () => max(slow, Gfx.lite() || weak ? 2 : 0);
  const sheet = () => { const s = document.querySelectorAll('.sheet-wrap'); return s[s.length - 1] || null; };
  const covered = el => { const s = sheet(); if (s) return !s.contains(el) && !s.classList.contains('see-through'); const top = document.querySelector('.paywall, #intro, .sc-page'); return !!top && !top.contains(el); };   // the welcome's own straw hat (M3) is inside #intro
  const awake = () => !!(R && host && host.isConnected && seen && size[0] && !hid(host) && !covered(host));
  const hid = el => !!el.closest('.pane.off');   // on a tab that isn't open
  const wanted = () => [...document.querySelectorAll('[data-helm]')].filter(x => !hid(x)).pop() || null;

  function makeCanvas() {
    canvas = document.createElement('canvas'); canvas.className = 'helm-canvas'; canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; R = null; canvas.classList.remove('on'); if (host) host.classList.remove('live'); });   // the phone took the graphics memory back: the picture returns
    canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); });
    ro = new ResizeObserver(es => { const r = es[es.length - 1].contentRect; resize(r.width, r.height); });
    io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; wake(); });
  }
  function build() {
    if (R || dead || lost) return;
    try { R = new H.Renderer(canvas, level() > 1 ? 512 : 1024); }
    catch (e) { dead = true; canvas.remove(); if (!/WebGL 2/.test(e.message)) ErrLog.add(e, 'helmet'); return; }   // no WebGL 2 is not a fault: the picture stays
    calmSig = ''; wake();
  }
  function resize(w, h) {
    if (!w || !h) return; css = [w, h];
    const k = min(devicePixelRatio || 1, [3, 2, 1.5, 1.25][level()], Math.sqrt(1.3e6 / (w * h))); size = [Math.round(w * k), Math.round(h * k)]; calmSig = '';
    if (R && host && host.classList.contains('live')) frame(0); wake();
  }
  /* Called after every render, and when a sheet opens: puts the canvas where it is wanted */
  function sync() {
    const el = wanted();
    hydrate();
    if (!el && host && host.isConnected) return;   // it waits on its tab, with its canvas: coming back starts nothing again
    if (!el || dead || software()) { if (el !== host) { host = el; seen = false; } wake(); return; }
    if (!canvas) makeCanvas();
    if (el !== host || canvas.parentNode !== el) {
      const was = at, same = host && host.dataset.place === el.dataset.place; if (host) host.classList.remove('live');
      ro.disconnect(); io.disconnect(); canvas.classList.remove('on'); host = el; at = +el.dataset.helm; el.appendChild(canvas); ro.observe(el); io.observe(el);
      if (!held.has(el)) { held.add(el); el.addEventListener('pointerdown', grab); }
      seen = true; clock = FIRST; yaw = spin = 0; react = -9; calmSig = ''; touched = performance.now(); born = (same && at > was) || el.dataset.place === 'new' ? FIRST : -9;
    }
    if (!R && !waiting) { waiting = true; idle(() => { waiting = false; build(); }, 900); }   // the shaders take a moment: after the screen is up, never before
    wake();
  }
  function grab(e) {
    if (!R || calm()) return;
    const d = drag = { x: e.clientX, y: e.clientY, yaw, moved: 0, t: performance.now() };
    const move = ev => { const dx = ev.clientX - d.x; d.moved = max(d.moved, Math.abs(dx), Math.abs(ev.clientY - d.y)); if (Math.abs(dx) > 6) { const y = d.yaw + dx * .011; spin = (y - yaw) * 30; yaw = y; } };
    const up = ev => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); drag = null; if (ev.type === 'pointerup' && d.moved < 8 && performance.now() - d.t < 500) { if (typeof SFX !== 'undefined') SFX.play('tap'); cheer(); } };
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  addEventListener('pointerdown', () => { touched = performance.now(); }, { passive: true, capture: true });
  let scrolled = 0; addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });   // on a light phone the scroll has the graphics card for itself

  /* ---------- The clock ---------- */
  function wake() {
    if (document.hidden || raf) return;
    if (calm()) { picture(); Fire.still(); return; }
    if (awake() || Fire.seen(seen)) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  function loop(now) {
    raf = 0; const on = awake(), fire = Fire.seen(seen); if (document.hidden || calm() || (!on && !fire)) return;   // tick() starts it again
    const gap = now - last, lv = level(), want = lv > 1 && now - scrolled < 160 ? 1e9 : lv > 2 ? 31 : lv > 1 || now - touched > 20000 ? 14 : 0;
    if (gap >= want) {
      last = now; if (Swipe.on) { raf = requestAnimationFrame(loop); return; }   // the graphics card is for the finger
      const dt = min(.1, gap / 1000); clock += dt; if (on) { frame(dt); pace(gap, want); }
      if (fire && now - lastFire >= 14) { lastFire = now; Fire.paint(fire, clock); }
    }
    raf = requestAnimationFrame(loop);
  }
  /* Compares this phone with itself: if a third of the frames arrive late, the helmet gets lighter */
  function pace(gap, want) {
    if (want || slow > 2 || clock < FIRST + 2) return; if (gap > 250) { gaps = []; return; }
    gaps.push(gap); if (gaps.length < 90) return;
    gaps.sort((a, b) => a - b); best = min(best, gaps[20]); if (gaps[60] > best * 1.5 || gaps[45] > 21) { slow++; resize(host.clientWidth, host.clientHeight); } gaps = [];
  }
  function frame(dt) {
    if (!R || !size[0]) return; if (canvas.width !== size[0] || canvas.height !== size[1]) { canvas.width = size[0]; canvas.height = size[1]; }
    if (!drag) { spin *= Math.exp(-dt * 3.2); yaw += spin * dt; if (Math.abs(spin) < .4) { const home = Math.round(yaw / TAU) * TAU; yaw += (home - yaw) * (1 - Math.exp(-dt * 1.6)); } }
    acc = dt ? acc.map((v, i) => v + (accTo[i] - v) * (1 - Math.exp(-dt / .22))) : accTo;
    const r = min(1, (clock - react) / 1.1), g = min(1, max(0, (clock - born) / .95));
    draw(R, at, clock, { w: size[0], h: size[1], acc, yaw: yaw + (r < 1 ? TAU * ease(r) : 0), hop: r < 1 ? .045 * sin(r * Math.PI) : 0, grow: born < 0 ? 1 : max(.02, g) });
    if (!host.classList.contains('live')) { canvas.classList.add('on'); host.classList.add('live'); }
    if (calm()) HelmFx.clear(); else if (dt) HelmFx.paint(host, clock, dt, css);   // the theme's particles (helmthemes.js) live and stop with the helmet
  }
  /* Reduce motion, or "Still picture": one sharp frame, drawn again only when something changes */
  function picture() {
    if (!awake()) return; const sig = [at, accTo.join(), size.join()].join('|'); if (sig === calmSig && canvas.classList.contains('on')) return;
    calmSig = sig; clock = FIRST; yaw = 0; born = react = -9; frame(0);
  }
  /* A push, like a head that turns towards something. It comes back by itself */
  function turn(v) { if (R && !calm() && !drag) { spin = v; touched = performance.now(); wake(); } }
  function cheer() { if (R && !calm() && clock - react > 1.2) { react = clock; touched = performance.now(); wake(); } }

  return {
    mode, sync, cheer, turn, shot, TINTED,
    setMode(v) { try { localStorage.setItem('ledger.helm', v); } catch (e) { } calmSig = ''; wake(); },
    /* A picture. size: in pixels (it is square) */
    img: (i, size, cls = '') => `<img class="helm-img ${cls}" data-pic="${i}" src="${src(i)}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`,
    /* A place where the helmet moves. The picture is there from the first frame. data-live: ours, morphHTML leaves it alone */
    stage: (i, place, label) => `<div class="helm-stage" data-helm="${i}" data-place="${place}" data-key="helm-${place}-${i}" data-live role="img" aria-label="${esc(label)}"><img class="helm-img" data-pic="${i}" src="${src(i)}" alt="" decoding="async"></div>`,
    tick() { const el = wanted(); if (el && el !== host) sync(); else wake(); },
    theme(hex) { if (hex !== accent) { accent = hex; drawn = {}; queue = []; } accTo = linear(hex); wake(); },
    get info() { return { at, slow, best, size, level: level(), dead, live: !!raf }; },
  };
})();

/* ---------- The fire of the streak ----------
   Small on day 1, a little bigger and a little further along the colors every day: yellow, orange, red, purple, blue, green
   and on. After a year it goes through all of them without end. Drawn on a small canvas (paths, no filters). */
const Fire = (() => {
  const { sin, cos, min, max, PI, exp } = Math, TAU = PI * 2;
  /* [first day, name, edge, middle, heart]: the days between two of them are a mix of both */
  const COLORS = [[1, 'Yellow', '#e09a00', '#ffd21f', '#fff6b8'], [12, 'Orange', '#d9480f', '#ff8a14', '#ffe28a'], [30, 'Red', '#b80d18', '#ff2d2d', '#ffc09a'], [60, 'Purple', '#6a1ed0', '#a83bff', '#f0ccff'], [100, 'Blue', '#1546e0', '#1f8bff', '#c6ecff'],
    [150, 'Green', '#0a9450', '#1fd672', '#dcffe2'], [200, 'Turquoise', '#0a9aa3', '#1fe0d8', '#dcfffb'], [250, 'Silver', '#8592b3', '#dfe8ff', '#ffffff'], [300, 'Rose', '#d1307f', '#ff6fae', '#ffe3ef'], [340, 'Gold', '#c77d08', '#ffc83d', '#fff7d6']];
  const FOREVER = 365, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const at = day => { let i = 0; while (i < COLORS.length - 1 && day >= COLORS[i + 1][0]) i++; return i; };
  /* [edge, middle, heart] of a day, each [r, g, b]. t: the moment, for the days that keep changing */
  function colors(day, t = 0) {
    if (day >= FOREVER) { const h = t * 42 % 360, hsl = (a, l) => { const f = n => { const k = (n + ((h + a) % 360) / 30) % 12; return 255 * (l - min(l, 1 - l) * max(-1, min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; }; return [hsl(-50, .5), hsl(0, .6), hsl(45, .88), hsl(90, .6)]; }   // the last one is the tip
    const i = at(day), a = COLORS[i], b = COLORS[i + 1] || a, k = b === a ? 0 : (day - a[0]) / (b[0] - a[0]); return [2, 3, 4].map(n => { const x = rgb(a[n]), y = rgb(b[n]); return x.map((v, j) => v + (y[j] - v) * k); });
  }
  const css = (c, a = 1) => `rgba(${c.map(v => Math.round(v)).join()},${a})`, size = day => .5 + .5 * (1 - exp(-(day - 1) / 30));

  /* One tongue of fire, for a canvas or for an SVG path: round below, with a tip that dances */
  function tongue(pen, x, base, w, h, t, phase) {
    const lean = sin(t * 3.3 + phase) * w * .34 + sin(t * 7.1 + phase * 2) * w * .14, y = h * (1 + .07 * sin(t * 6.2 + phase * 3) + .04 * sin(t * 11 + phase));
    pen.moveTo(x, base);
    pen.bezierCurveTo(x - w * 1.18, base, x - w * 1.12, base - y * .4, x - w * .28 + lean * .4, base - y * .64);
    pen.bezierCurveTo(x - w * .02 + lean * .2, base - y * .8, x + lean * 1.5, base - y * .84, x + lean, base - y);
    pen.bezierCurveTo(x + lean * .6 + w * .16, base - y * .75, x + w * .78, base - y * .62, x + w * .9, base - y * .42);
    pen.bezierCurveTo(x + w * 1.24, base - y * .1, x + w * .9, base, x, base);
  }
  const PARTS = [[1, 1, 0, 0, 0], [.66, .68, 1.7, .015, 1], [.36, .4, 3.9, .03, 2]];   // width, height, phase, lift, color

  function draw(ctx, day, t, born = 1) {
    const W = ctx.canvas.width, Y = ctx.canvas.height, big = W > 200, s = size(day) * (1 + .25 * sin(min(1, born) * PI)), c = colors(day, t), cx = W / 2, base = Y * .95, tall = Y * .84 * s, wide = W * .34 * (.35 + .65 * s), glow = .18 + .5 * (1 - exp(-day / 60));
    ctx.clearRect(0, 0, W, Y);
    const R = W * .5 * (.94 + .04 * sin(t * 5.3) + .02 * sin(t * 8.9)), gy = base - tall * .4, g = ctx.createRadialGradient(cx, gy, 0, cx, gy, R); g.addColorStop(0, css(c[1], .55 * glow)); g.addColorStop(.5, css(c[1], .18 * glow)); g.addColorStop(1, css(c[1], 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Y);
    const fill = (x, w, h, y, phase, stops) => { const l = ctx.createLinearGradient(0, y, 0, y - h); stops.forEach((v, i) => l.addColorStop(i / (stops.length - 1), v)); ctx.fillStyle = l; ctx.beginPath(); tongue(ctx, x, y, w, h, t, phase); ctx.fill(); };
    if (day >= 12) { const k = .4 + .6 * min(1, (day - 12) / 60); for (const d of [-1, 1]) fill(cx + d * wide * .62, wide * .42, tall * .6 * k, base - Y * .01, d * 2.1, [css(c[0], .9), css(c[1], .7), css(c[1], .1)]); }
    const tip = c[3] || c[0], look = [[css(c[0]), css(c[1]), css(tip, .85)], [css(c[1]), css(c[1]), css(c[2], .75)], [css(c[2]), css(c[2]), css(c[1], .6)]];
    for (const [w, h, phase, lift, n] of PARTS) fill(cx, wide * w, tall * h, base - Y * lift, phase, look[n]);
    if (day >= 3) {   // sparks
      for (let k = 0, n = min(big ? 16 : 5, 1 + Math.floor(day / 6)); k < n; k++) { const x = (t * (.35 + (k % 5) * .07) + k * .618) % 1; ctx.fillStyle = css(c[k % 3 ? 2 : 1], (1 - x) * .9); ctx.beginPath(); ctx.arc(cx + sin(k * 2.7 + x * 5) * wide * (.5 + x * .8), base - tall * .35 - x * (base - tall * .35), W * (big ? .009 : .02) * (1 - x * .6), 0, TAU); ctx.fill(); }
    }
  }
  /* The same fire as an SVG: what is there before the canvas, and without scripts (the opening) */
  function svg(day) {
    const s = size(day), c = colors(day), tall = 42 * s, wide = 13.6 * (.35 + .65 * s);
    return `<svg viewBox="0 0 40 50" aria-hidden="true">${PARTS.map(([w, h, phase, lift, n]) => { let d = ''; const pen = (k, ...v) => { d += k + v.map(x => x.toFixed(1)).join(' '); }; tongue({ moveTo: (...v) => pen('M', ...v), bezierCurveTo: (...v) => pen('C', ...v) }, 20, 47.5 - 50 * lift, wide * w, tall * h, .9, phase); return `<path fill="${css(c[n])}" d="${d}Z"/>`; }).join('')}</svg>`;
  }

  const born = new WeakMap(); let before = 0;
  function one(el, t) {
    let c = el.querySelector('canvas'); const day = +el.dataset.fire;
    if (!c) { c = document.createElement('canvas'); const k = min(devicePixelRatio || 1, Gfx.lite() ? 1.5 : 3); c.width = Math.round(el.clientWidth * k); c.height = Math.round(el.clientHeight * k); if (!c.width) return; el.appendChild(c); el.classList.add('live'); if (before && day > before) born.set(el, t); before = day; }   // a new day: it flares up once
    draw(c.getContext('2d'), day, t, born.has(el) ? (t - born.get(el)) / .7 : 1);
  }
  return {
    COLORS, FOREVER, at, colors, draw, css,
    html: (day, cls = '') => `<span class="fire ${cls}" data-fire="${day}" data-live data-key="fire${day}" aria-hidden="true">${svg(day)}</span>`,
    /* The ones on screen: in the open sheet, or on the page while its top is in view */
    seen(top) { const s = document.querySelectorAll('.sheet-wrap'), l = s.length ? s[s.length - 1].querySelectorAll('[data-fire]') : top && !document.querySelector('.paywall, #intro, .sc-page') ? document.querySelectorAll('#view .pane:not(.off) [data-fire]') : []; return l.length ? l : null; },
    paint(list, t) { list.forEach(el => one(el, t)); },
    still() { const l = this.seen(true); if (l) l.forEach(el => { if (!el.classList.contains('live')) one(el, .9); }); },
  };
})();
