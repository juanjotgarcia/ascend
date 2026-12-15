/* GALEO — the thirty helmets of the Path to King (v1.27.0). Only shapes and movement: the engine is helm3d.js, and
   helm.js decides when and where they are drawn. Names, levels and texts are in ranks.js (HELMETS), in the same order.

   make[i]() builds a helmet as one mesh cut into parts. part(pivot, move) starts a part that moves by itself:
   move(t) → { q: rotation, p: shift, s: size }, all optional. What make returns besides the mesh:
     bob, sway   how much the whole helmet floats and turns · fly: it also drifts (slow: how fast it floats)
     dist, y     how far away and how high the camera looks
     lights(t)   soft lights that shine through: [{ p: where, r: radius, c: color }] */
const HelmetKit = (() => {
  const H = Helm3D, { add, sub, mul, mix, norm, cross, dot, qMul, qRot, qAx, qEul, ID, Geo } = H, PI = Math.PI, TAU = PI * 2;
  const { sin, cos, max, min, abs, floor, atan2, sqrt } = Math;
  Object.assign(H.MATS, {
    // cloth, fur, wood
    straw: ['#dcb35c', 0, .85], straw2: ['#b0813a', 0, .9], wool: ['#b8392f', 0, .95], wool2: ['#efe6d4', 0, .95], felt: ['#3d7a3f', 0, .9], felt2: ['#2a5a30', 0, .9], rope: ['#a5834f', 0, .9], cloth: ['#ffffff', 0, .86, 1], cloth2: ['#8a8a8a', 0, .86, 1],
    leather: ['#73492e', 0, .5], leather2: ['#46301f', 0, .46], wood: ['#a9713d', 0, .6], wood2: ['#83532b', 0, .65], bark: ['#5d4027', 0, .8], fur: ['#7f868f', 0, 1], fur2: ['#c9cdd2', 0, 1], hair: ['#d9a03c', 0, .7],
    bone: ['#efe4cc', 0, .45], horn: ['#8a6a4a', 0, .42], horn2: ['#3a2d25', 0, .4], black: ['#1b1c21', .2, .42], night: ['#232a3d', .7, .3],
    // metal
    iron: ['#8b929c', 1, .46], iron2: ['#4d535c', 1, .4], steel: ['#c3cbd5', 1, .28], steel2: ['#79838f', 1, .34], silver: ['#e9edf2', 1, .17], platinum: ['#f3f5f9', 1, .13], bronze: ['#c98f52', 1, .32], copper: ['#d9764a', 1, .3], gold: ['#f3c565', 1, .2], lacquer: ['#a3121c', .25, .16], lacquer2: ['#1d1a22', .3, .16],
    // living things
    scale: ['#1f9d63', .45, .28], scale2: ['#0f6a4a', .5, .3], raven: ['#2e3148', .5, .34], raven2: ['#5b62a0', .6, .3], leaf: ['#4fae4a', 0, .55], leaf2: ['#8ccf4d', 0, .55], petal: ['#ffb3cf', 0, .5, 0, .15], coral: ['#ff7d6b', 0, .5], shell: ['#8fe3dc', .35, .18], fish: ['#ffa53a', .3, .25], feather: ['#f7f5ee', 0, .62, 0, .07],
    // stone and gems
    rock: ['#3b3230', 0, .85], rock2: ['#51423c', 0, .85], ice: ['#cfeeff', .7, .06, 0, .16], ice2: ['#8fd0ff', .8, .06, 0, .12], ice3: ['#f2fbff', .6, .05, 0, .22], diamond: ['#e4f6ff', .92, .04, 0, .14], diamond2: ['#a9d6ff', .95, .05, 0, .08], diamond3: ['#e6d6ff', .92, .05, 0, .12], diamond4: ['#c8fff4', .95, .04, 0, .06],
    ruby: ['#ff2442', .25, .08, 0, .3], sapphire: ['#2f6dff', .25, .08, 0, .35], emerald: ['#1fd08a', .25, .08, 0, .3], amethyst: ['#a05cff', .25, .08, 0, .35],
    // light
    holy: ['#ffe7a3', 0, .5, 0, .85], lava: ['#ff5a12', 0, .5, 0, 1], flame: ['#ff8a1c', 0, .5, 0, .8], flame2: ['#ffd24a', 0, .5, 0, .9], flame3: ['#e62e1c', 0, .5, 0, .5], bolt: ['#bfe6ff', 0, .5, 0, 1], water: ['#39b6ff', .3, .1, 0, .3], star: ['#ffffff', 0, .5, 0, 1], violet: ['#b06bff', 0, .5, 0, .9], amber: ['#ffb02e', 0, .4, 0, .9],
    white: ['#f4f4f2', 0, .25, 0, .1], iris: ['#39b8ff', 0, .15, 0, .55], pupil: ['#05070c', 0, .1], space: ['#0b0a1c', .6, .18], cloud: ['#7f8aa6', 0, 1, 0, .22], moon: ['#e8e6da', 0, .7, 0, .35], mars: ['#d4603a', 0, .7], earth: ['#3a86d6', 0, .5],
  });

  const C = [0, .9, 0], at = (x, y, z) => add(C, [x, y, z]), o = (m, b, extra) => ({ m, b, ...extra });   // C: the middle of every helmet
  const onRing = (a, r, y = 0) => at(r * sin(a), y, r * cos(a)), each = (n, f) => { for (let i = 0; i < n; i++) f(i, i / n * TAU); }, both = f => { f(1); f(-1); };
  const front = a => abs(atan2(sin(a), cos(a)));   // how far an angle is from the face
  const ramp = (x, a, d) => { const k = min(1, max(0, (x - a) / d)); return k * k * (3 - 2 * k); }, pulse = (x, a, up, hold, down) => ramp(x, a, up) * (1 - ramp(x, a + up + hold, down));
  function start() {
    const g = new Geo(), parts = [];
    return { g, parts, part: (pivot = C, move = () => ({})) => { parts.push({ pivot, move }); return parts.length - 1; } };
  }

  /* ---------- Pieces that several helmets share ---------- */
  const FLAT = qAx(1, 0, 0, PI / 2);   // a ring that faces you
  /* More points along a profile, so a big helmet has a round outline (each piece passes through its points) */
  const round = pts => pts.flatMap((p, i) => {
    if (i === pts.length - 1) return [p]; const q = pts[i + 1], a = pts[max(0, i - 1)], z = pts[min(pts.length - 1, i + 2)];
    return [0, 1 / 3, 2 / 3].map(t => t ? [0, 1].map(k => .5 * (2 * p[k] + (q[k] - a[k]) * t + (2 * a[k] - 5 * p[k] + 4 * q[k] - z[k]) * t * t + (3 * p[k] - a[k] - 3 * q[k] + z[k]) * t ** 3)) : p);
  });
  /* A dome: a profile [[radius, height]] turned around. opening > 0 leaves the face free below y = cut */
  function dome(g, b, m, pts, { opening = 0, cut = 0, lining = 'black' } = {}) {
    const place = { at: C, seg: 48 }; pts = round(pts);
    if (!opening) { g.lathe(pts, o(m, b, place)); return; }
    const top = pts.filter(p => p[1] >= cut), low = [...pts.filter(p => p[1] < cut), top[0]];
    g.lathe(top, o(m, b, place)).lathe(low, o(m, b, { ...place, arc: [opening, TAU - opening] }));
    g.lathe(pts.map(p => [p[0] * .95, p[1] * .97]), o(lining, b, { ...place, arc: [PI * .5, PI * 1.5] }));
  }
  const inside = (g, b, m = 'black') => g.lathe([[.185, -.17], [.19, 0], [.17, .08], [.1, .15], [.001, .18]], o(m, b, { at: C, arc: [PI * .4, PI * 1.6] }));   // the dark behind an open face
  const band = (g, b, m, R, y, r, z = 1) => g.ring(R, r, o(m, b, { at: at(0, y, 0), s: [1, 1, z], seg: R > .3 ? 72 : 56 }));
  const studs = (g, b, m, R, y, n, r) => each(n, (i, a) => g.ball(r, o(m, b, { at: onRing(a, R, y), seg: 10, n: 6 })));
  /* A curved plate on the side of the head: angle a0…a1 around, from height y0 down to y1 */
  const plate = (g, b, m, R, a0, a1, y0, y1, taper = .5) => g.surf(10, 8, (u, v) => {
    const mid = (a0 + a1) / 2, a = mid + (u - .5) * (a1 - a0) * (1 - taper * v * v); return onRing(a, R * (1 - .08 * v * v), y0 + (y1 - y0) * v);
  }, o(m, b));
  /* A line over the top of a dome. side: false = front to back, true = ear to ear */
  const seam = (g, b, m, R, high, r, side) => g.ring(R, r, o(m, b, { at: C, q: qMul(qAx(0, 1, 0, side ? 0 : PI / 2), FLAT), s: [1, 1, high / R], arc: [PI / 2, PI * 1.5], seg: 48 }));
  const spike = (g, b, m, from, to, r, r2 = .002) => g.rod(from, to, r, o(m, b, { r2 }));
  /* A bent tube that gets thinner: horns, antlers, vines. path(u) → point, u from 0 to 1 */
  const tube = (g, b, m, path, r0, r1, nu = 22, nv = 9, ribs = 0) => g.surf(nu, nv, (u, v) => {
    const d = norm(sub(path(u + .01), path(u - .01))), side = norm(cross(d, abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), up = cross(side, d), r = (r0 + (r1 - r0) * u) * (ribs ? 1 + .12 * sin(u * ribs * TAU) : 1), a = v * TAU;
    return add(path(u), add(mul(side, r * cos(a)), mul(up, r * sin(a))));
  }, o(m, b));
  /* A thin pointed blade: feather, leaf, flame, petal. n: which way its flat side faces */
  function blade(g, b, m, from, dir, len, wide, n = [0, 0, 1], bend = .05, nu = 7) {
    const d = norm(dir), side = norm(cross(d, n)), f = norm(cross(side, d));
    return g.surf(nu, 4, (u, v) => add(add(add(from, mul(d, u * len)), mul(side, (v - .5) * wide * sin(PI * Math.pow(u, .7) * .96 + .04))), mul(f, .008 * sin(v * PI) - bend * u * u)), o(m, b));
  }
  /* Flat cut faces, like a gem: rows of points, neighbours joined by triangles */
  function facets(g, b, mats, rows, skip) {
    const tri = (a, c, d, k) => {
      const mid = mul(add(add(a, c), d), 1 / 3); if (skip && skip(sub(mid, C))) return;
      let n = norm(cross(sub(c, a), sub(d, a))); if (dot(n, sub(mid, at(0, .02, 0))) < 0) n = mul(n, -1);
      g.begin(o(mats[k % mats.length], b)); const i = [a, c, d].map(p => g.vert(p[0], p[1], p[2], n[0], n[1], n[2])); g.tri(i[0], i[1], i[2]);
    };
    for (let j = 0; j < rows.length - 1; j++) { const A = rows[j], B = rows[j + 1], n = A.length; for (let i = 0; i < n; i++) { tri(A[i], A[(i + 1) % n], B[i], i * 3 + j); tri(A[(i + 1) % n], B[(i + 1) % n], B[i], i * 5 + j * 2 + 1); } }
  }
  const ringRow = (n, r, y, k = 0) => Array.from({ length: n }, (_, i) => onRing((i + k * .5) / n * TAU, r, y));
  /* A crystal standing at p, pointing along d: w wide, h tall */
  function crystal(g, b, mats, p, w, h, d = [0, 1, 0], low = .5) {
    const q = H.qAim(norm(d), [0, 0, 1]), row = (r, y) => Array.from({ length: 5 }, (_, i) => add(p, qRot(q, [r * sin(i / 5 * TAU), y, r * cos(i / 5 * TAU)])));
    facets(g, b, mats, [row(.0005, -h * low), row(w, 0), row(w * .82, h * .55), row(.0005, h)]);
  }
  function crown(g, b, m, y, R, gems) {
    g.lathe([[R * .96, 0], [R * 1.02, .006], [R * 1.06, .034], [R, .04]], o(m, b, { at: at(0, y, 0), seg: 32 }));
    each(8, (i, a) => {
      const tip = onRing(a, R * 1.2, y + .035 + (i % 2 ? .045 : .085));
      g.rod(onRing(a, R * 1.03, y + .035), tip, .015, o(m, b, { r2: .004 })); g.ball(.011, o(gems[i % gems.length], b, { at: add(tip, [0, .008, 0]), seg: 12, n: 8 }));
      g.ball([.011, .014, .008], o(gems[(i + 1) % gems.length], b, { at: onRing(a + .39, R * 1.05, y + .02), q: qEul(0, a + .39), seg: 12, n: 8 }));
    });
  }
  /* Two eyes of light that blink */
  function eyes(M, m, x, y, z, size, tilt = .14, every = 4) {
    const b = M.part(at(0, y, 0), t => ({ s: [1, t % every > every - .17 ? .08 : 1, 1] }));
    both(k => M.g.ball(size, o(m, b, { at: at(k * x, y, z), q: qEul(0, k * .32, k * tilt), seg: 14, n: 8 })));
  }
  /* One wing. k: side · root [x, y, z] · arm: direction of the bone · from, to: directions of the first and last feather */
  function wing(g, b, k, root, w) {
    const dir = a => [k * cos(a), sin(a), 0], R = at(k * root[0], root[1], root[2]), wide = w.wide || .052;
    for (let j = 0; j < w.n; j++) {
      const f = j / (w.n - 1), on = add(R, mul(dir(w.arm), w.reach * f)), d = norm(add(dir(w.from + (w.to - w.from) * f), [0, 0, -.12])), L = w.f0 + (w.f1 - w.f0) * f;
      blade(g, b, w.m[j % w.m.length], add(on, [0, 0, j * .0012]), d, L, wide); blade(g, b, w.m2[j % w.m2.length], add(on, [0, 0, .016 + j * .0012]), d, L * .48, wide * .85, [0, 0, 1], .02);
      if (w.quill) g.rod(add(on, [0, 0, .022]), add(add(on, mul(d, L * .66)), [0, 0, .004]), .0035, o(w.quill, b, { r2: .001 }));
    }
    const end = add(R, mul(dir(w.arm), w.reach)); g.rod(add(R, [0, 0, .028]), add(end, [0, 0, .028]), .019, o(w.bone, b, { r2: .008 })); g.ball(.017, o(w.gem, b, { at: add(end, [0, 0, .036]) }));
  }
  const flap = (k, t, amp, speed = 3.4, late = 0) => qMul(qAx(0, 1, 0, k * amp * .55 * sin(t * speed - late - .7)), qAx(0, 0, 1, k * amp * sin(t * speed - late)));
  function gear(g, b, m, p, R, teeth, q, hub) {   // lies flat around y, turned by q
    const put = v => add(p, qRot(q, v)); g.ring(R, R * .16, o(m, b, { at: p, q, seg: 30, n: 6 })); g.ball([R * .24, R * .2, R * .24], o(hub, b, { at: p, q, seg: 12, n: 8 }));
    each(teeth, (i, a) => g.box(R * .2, R * .26, R * .26, R * .04, o(m, b, { at: put([R * 1.18 * sin(a), 0, R * 1.18 * cos(a)]), q: qMul(q, qAx(0, 1, 0, a)) })));
    each(4, (i, a) => g.rod(p, put([R * .95 * sin(a), 0, R * .95 * cos(a)]), R * .07, o(m, b)));
  }
  /* Sparks going round and up (or down): n of them, inside a radius, between two heights */
  const sparks = (t, n, R, y0, y1, r, colors, speed = .22) => Array.from({ length: n }, (_, i) => {
    const x = (t * speed + i * .618) % 1, a = i * 2.4 + t * .5, w = R * (.45 + .55 * ((i * .37) % 1)); return { p: at(w * sin(a), y0 + (y1 - y0) * x, w * cos(a)), r: r * sin(x * PI), c: colors[i % colors.length] };
  });
  const pair = f => [1, -1].map(f), size = k => [k, k, k];
  const FACE = [[.196, -.17], [.214, -.08], [.216, .03], [.2, .11], [.15, .178], [.08, .214], [.0001, .226]];   // covers the cheeks; the face stays open
  const faceR = y => y < .03 ? .206 + .06 * (y + .17) : .2165 * sqrt(max(.0004, 1 - ((y - .03) / .198) ** 2));   // its radius at a height

  /* =====================================================================
     1–8: straw, wool, wood, leather
     ===================================================================== */
  function strawHat() {
    const M = start(), { g, part } = M, core = part(), brim = (a, v) => -.008 - .05 * v * v + .016 * v * sin(a * 3 + 1) + .008 * v * sin(a * 7);
    g.lathe(round([[.168, -.01], [.166, .05], [.15, .11], [.1, .15], [.0001, .162]]), o('straw', core, { at: C, seg: 34 }));
    g.surf(44, 8, (u, v) => onRing(u * TAU, .165 + .2 * v, brim(u * TAU, v)), o('straw', core));
    for (let j = 0; j < 6; j++) { const v = .12 + j * .17; g.surf(44, 4, (u, w) => onRing(u * TAU, .165 + .2 * v + .004 * cos(w * TAU), .003 + brim(u * TAU, v) + .004 * sin(w * TAU)), o('straw2', core)); }
    [[.164, .07], [.142, .122], [.1, .151], [.05, .161]].forEach(([r, y]) => band(g, core, 'straw2', r, y, .0035));
    g.lathe([[.171, 0], [.173, .004], [.17, .042], [.166, .046]], o('cloth', core, { at: C, seg: 34 }));
    each(9, (i, a) => g.rod(onRing(a + .2, .355, brim(a + .2, .95)), onRing(a + .25, .395, -.075 + .02 * sin(i * 5)), .0028, o('straw2', core, { r2: .001 })));
    const ear = part(at(.14, .03, .1), t => ({ q: qMul(qAx(0, 0, 1, .12 * sin(t * 2.1)), qAx(1, 0, 0, .1 * sin(t * 1.6 + 1))) })), path = u => at(.14 + .1 * u, .03 + .2 * u - .05 * u * u, .1 + .03 * u);
    tube(g, ear, 'straw2', path, .004, .003, 10, 6);
    for (let i = 0; i < 6; i++) both(k => g.ball([.009, .018, .009], o('straw', ear, { at: add(path(.62 + i * .075), [k * .009, 0, 0]), q: qAx(0, 0, 1, -.5 - k * .5), seg: 9, n: 6 })));
    const way = t => [.34 * sin(t * .7), .17 + .05 * sin(t * 2.2), .34 * cos(t * .7)];   // a butterfly goes round it
    both(k => {
      const w = part(C, t => ({ p: way(t), q: qMul(qAx(0, 1, 0, t * .7 + PI / 2), qAx(0, 0, 1, k * (.25 + .85 * abs(sin(t * 9))))) }));
      g.ball([.026, .003, .022], o('petal', w, { at: at(k * .024, 0, .012), seg: 12, n: 6 })); g.ball([.018, .003, .015], o('cloth', w, { at: at(k * .018, 0, -.014), seg: 12, n: 6 }));
    });
    return { ...M, bob: .01, sway: .45, dist: 1.85, y: .94 };
  }
  function woolCap() {
    const M = start(), { g, part } = M, core = part();
    for (const [m, a, b] of [['wool', 0, .34], ['wool2', .34, .52], ['wool', .52, .7], ['wool2', .7, .78], ['wool', .78, 1]]) g.surf(96, 7, (u, v) => { const p = (a + (b - a) * v) * PI / 2; return onRing(u * TAU, max(.0005, .2 * cos(p) * (1 + .022 * cos(u * TAU * 22))), .03 + .2 * sin(p)); }, o(m, core));
    g.surf(96, 8, (u, v) => onRing(u * TAU, .204 + .02 * cos(v * TAU) + .005 * cos(u * TAU * 30), .01 + .042 * sin(v * TAU)), o('wool2', core));
    const top = at(0, .27, 0), pom = part(at(0, .22, 0), t => ({ q: qMul(qAx(0, 0, 1, .22 * sin(t * 3.1)), qAx(1, 0, 0, .16 * sin(t * 2.3 + 1))), s: [1, 1 + .05 * sin(t * 6.2), 1] }));
    g.ball(.045, o('wool2', pom, { at: top }));
    for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + .5) / 46, a = i * 2.4, r = sqrt(1 - y * y), d = [r * sin(a), y, r * cos(a)]; spike(g, pom, i % 3 ? 'wool2' : 'wool', add(top, mul(d, .03)), add(top, mul(d, .064)), .013, .004); }
    both(k => {
      const ear = part(at(k * .2, -.01, 0), t => ({ q: qAx(0, 0, 1, k * (.06 + .05 * sin(t * 1.9 + k))) })); plate(g, ear, 'wool', .203, k * 1.1, k * 2.05, -.01, -.14, .8);
      const braid = part(at(k * .19, -.13, 0), t => ({ q: qMul(qAx(0, 0, 1, k * .08 + .16 * sin(t * 2.6 + k * 1.4)), qAx(1, 0, 0, .12 * sin(t * 2.1 + k))) }));
      for (let i = 0; i < 6; i++) g.ball([.0135, .016, .0125], o(i % 2 ? 'wool2' : 'wool', braid, { at: at(k * .188 + (i % 2 ? .004 : -.004), -.145 - i * .021, .004), seg: 10, n: 6 }));
      for (let i = 0; i < 5; i++) spike(g, braid, 'wool2', at(k * .188, -.262, .004), at(k * .188 + (i - 2) * .009, -.31, .004 + (i % 2) * .01), .006);
    });
    return { ...M, bob: .012, sway: .5, dist: 1.88, y: .92 };
  }
  function bucket() {
    const M = start(), { g, part } = M, core = part(), peek = t => pulse(t % 5.2, 1.4, .3, 1.5, .25);
    g.lathe([[.172, -.2], [.18, 0], [.19, .17], [.001, .17]], o('black', core, { at: C, seg: 28 }));
    const board = (b, i, y0, y1) => g.surf(6, 6, (u, v) => { const y = y0 + (y1 - y0) * v, e = (u - .5) * 2; return onRing(i / 14 * TAU + e * .212, .186 + .05 * y + .012 * (1 - e ** 6), y); }, o(i % 3 ? 'wood' : 'wood2', b));
    const loose = [0, 1, 2].map(n => part(C, t => { const x = (t + n * .9) % 3.4; return { p: [0, .012 * sin(min(1, x * 3) * PI), 0], q: qAx(0, 1, 0, .015 * sin(x * 26) * max(0, 1 - x * 2.4)) }; }));
    for (let i = 0; i < 14; i++) if (i < 2 || i > 12) { board(core, i, -.2, -.045); board(core, i, .025, .17); } else board(loose[i % 3], i, -.2, .17);
    for (const [y, r] of [[-.15, .197], [.045, .204], [.135, .209]]) { g.lathe([[r - .004, y - .014], [r + .004, y - .013], [r + .005, y + .013], [r - .002, y + .014]], o('iron', core, { at: C, seg: 36 })); studs(g, core, 'steel', r + .006, y, 7, .007); }
    const lid = part(at(0, .17, -.18), t => ({ q: qAx(1, 0, 0, -.5 * peek(t)), p: [0, .01 * peek(t), 0] }));
    g.lathe([[.21, .172], [.214, .177], [.21, .192], [.0001, .196]], o('wood2', lid, { at: C, seg: 30 })); for (let i = -2; i < 3; i++) g.box(.005, .004, .36 - abs(i) * .06, .0015, o('leather2', lid, { at: at(i * .07, .195, 0) })); band(g, lid, 'iron', .212, .184, .009);
    const sprout = part(at(0, .16, 0), t => ({ p: [0, -.12 + .17 * peek(t - .12), 0], q: qAx(0, 0, 1, .16 * sin(t * 3.2)) }));
    tube(g, sprout, 'leaf', u => at(.01 * sin(u * 4), .12 + .1 * u, 0), .006, .004, 8, 6); both(k => blade(g, sprout, k > 0 ? 'leaf2' : 'leaf', at(0, .215, 0), [k, .6, .1], .06, .036, [0, .5, 1], .02));
    eyes(M, 'amber', .062, -.008, .182, [.022, .014, .01], 0, 3.1);
    const grip = part(at(0, -.15, 0), t => ({ q: qAx(1, 0, 0, -.5 + .3 * sin(t * 1.9)) })); g.ring(.215, .0065, o('iron', grip, { at: at(0, -.15, 0), q: FLAT, arc: [-PI / 2, PI / 2], seg: 30 })); g.rod(at(-.03, -.365, 0), at(.03, -.365, 0), .013, o('wood2', grip));
    return { ...M, bob: .008, sway: .5, dist: 2.25, y: .93 };
  }
  function wolfHood() {
    const M = start(), { g, part } = M, core = part(), growl = t => pulse(t % 5, 2, .35, .9, .4);
    dome(g, core, 'fur', FACE, { opening: .74, cut: .03 }); inside(g, core);
    for (let r = 0; r < 4; r++) each(22 - r * 3, (i, a) => { const b = a + r * .14, y = -.15 + r * .085, R = [.2, .216, .218, .19][r]; if (front(b) < .86 && y < .06) return; spike(g, core, (i + r) % 3 ? 'fur' : 'fur2', onRing(b, R - .012, y + .03), onRing(b + .06, R + .032, y - .058), .026); });
    g.surf(14, 10, (u, v) => { const a = (u - .5) * 2.5, w = .085 * (1 - .42 * v); return at(w * sin(a), .1 - .05 * v - .06 * (1 - cos(a)), .17 + .17 * v + .02 * cos(a)); }, o('fur2', core));   // the snout, over the forehead
    g.ball([.03, .022, .02], o('black', core, { at: at(0, .052, .362) })); both(k => { for (let i = 0; i < 3; i++) spike(g, core, 'bone', at(k * (.034 + i * .008), .012, .335 - i * .045), at(k * (.034 + i * .008), -.028 + i * .008, .34 - i * .045), .009); });
    both(k => { g.ball([.024, .014, .012], o('amber', core, { at: at(k * .1, .098, .188), q: qEul(-.3, k * .5, k * .35), seg: 14, n: 8 })); g.rod(at(k * .05, .105, .225), at(k * .135, .145, .175), .013, o('fur', core, { r2: .006 })); });
    const jaw = part(at(0, -.04, .12), t => ({ q: qAx(1, 0, 0, .28 * growl(t) + .02 * sin(t * 2)) }));
    g.surf(12, 8, (u, v) => { const a = (u - .5) * 2.4; return at(.075 * (1 - .4 * v) * sin(a), -.13 + .04 * v + .03 * (1 - cos(a)), .16 + .14 * v); }, o('fur', jaw)); both(k => { for (let i = 0; i < 2; i++) spike(g, jaw, 'bone', at(k * (.032 + i * .01), -.095, .29 - i * .04), at(k * (.032 + i * .01), -.06, .293 - i * .04), .008); });
    both(k => {
      const ear = part(at(k * .11, .17, 0), t => ({ q: qMul(qAx(0, 0, 1, -k * (.08 + .25 * pulse((t + k) % 3.3, 1, .08, .04, .14))), qAx(0, 1, 0, k * .15 * sin(t * 1.4))) }));
      g.surf(10, 6, (u, v) => { const a = (u - .5) * 3, w = .055 * (1 - v); return at(k * .115 + w * sin(a) + k * .03 * v, .15 + .15 * v, -.02 - .5 * w * cos(a) + .02 * v); }, o('fur', ear)); blade(g, ear, 'fur2', at(k * .115, .17, -.018), [k * .2, 1, .1], .1, .05, [0, 0, 1], 0);
    });
    return { ...M, bob: .012, sway: .6, dist: 1.75, y: .93, lights: t => pair(k => ({ p: at(k * .1, .098, .2), r: .06 + .05 * growl(t), c: [.6, .35, .05] })) };
  }
  function leatherCap() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'leather', [[.2, -.012], [.203, .04], [.188, .11], [.146, .17], [.082, .208], [.0001, .22]]);
    band(g, core, 'leather2', .202, .002, .016); studs(g, core, 'bronze', .217, .002, 14, .0085);
    seam(g, core, 'leather2', .2, .222, .0075, false); seam(g, core, 'leather2', .2, .222, .0075, true);
    each(30, (i, a) => g.rod(onRing(a - .03, .204, .034), onRing(a + .03, .204, .04), .0022, o('rope', core))); g.ball([.02, .014, .02], o('bronze', core, { at: at(0, .224, 0) }));
    both(k => {
      const ear = part(at(k * .2, 0, 0), t => ({ q: qAx(0, 0, 1, k * (.1 + .09 * sin(t * 2.2 + k))) }));
      plate(g, ear, 'leather', .203, k * 1.0, k * 2.15, -.008, -.17, .72);
      for (let i = 0; i < 5; i++) g.ball(.005, o('rope', ear, { at: onRing(k * (1.15 + i * .22), .2, -.035 - .02 * sin(i / 4 * PI)) }));
      const strap = part(at(k * .19, -.15, 0), t => ({ q: qMul(qAx(0, 0, 1, k * (.1 + .09 * sin(t * 2.2 + k)) + .13 * sin(t * 3.1 + k * 2)), qAx(1, 0, 0, .08 * sin(t * 2.4 + k))) }));
      g.rod(at(k * .19, -.15, .004), at(k * .17, -.285, .03), .0085, o('leather2', strap)); g.ring(.018, .0045, o('bronze', strap, { at: at(k * .17, -.3, .03), q: FLAT, seg: 16 }));
    });
    return { ...M, bob: .012, sway: .55, dist: 1.68, y: .88 };
  }
  function scoutCap() {
    const M = start(), { g, part } = M, core = part();
    g.surf(36, 12, (u, v) => { const a = u * TAU, p = v * PI / 2, r = .19 * cos(p); return at(r * sin(a), .01 + .2 * sin(p) - .05 * sin(p) * cos(a) * cos(p), r * cos(a) * 1.12 - .03 * sin(p)); }, o('felt', core));
    g.surf(48, 7, (u, v) => { const a = u * TAU, f = max(0, cos(a)), r = .19 + v * (.05 + .2 * f ** 3); return at(r * sin(a) * (1 - .25 * v * f), .004 + v * (.075 * (1 - f ** 2) + .05 * max(0, -cos(a)) - .012 * f), r * cos(a) * 1.12); }, o('felt2', core));
    g.surf(40, 4, (u, v) => { const a = u * TAU; return at(.196 * sin(a), .012 + .03 * v, .196 * cos(a) * 1.12); }, o('leather', core)); g.ring(.02, .005, o('gold', core, { at: at(.198, .03, .03), q: qMul(qAx(0, 1, 0, 1.4), FLAT), seg: 16 }));
    const path = u => at(.2 + .07 * sin(u * 2.4), .03 + .36 * u, .03 - .34 * u * u), f = part(at(.2, .03, .03), t => ({ q: qMul(qAx(1, 0, 0, .13 * sin(t * 2.6)), qAx(0, 0, 1, .11 * sin(t * 1.9))) }));
    tube(g, f, 'wool2', path, .006, .002, 16, 6);
    for (let i = 0; i < 22; i++) { const u = .16 + i * .038, p = path(u), d = norm(sub(path(u + .02), p)); both(k => blade(g, f, i > 17 ? 'cloth2' : 'cloth', p, add(mul(d, .8), [k * .55, 0, k * .1 - .1]), .085 * sin(.5 + u * 2.4), .024, [.2, .3, 1], .01, 5)); }
    const arrow = part(at(-.19, .03, .05), t => ({ q: qAx(0, 0, 1, .08 * sin(t * 24) * pulse(t % 4, 1, .05, .05, .6)) })); g.rod(at(-.2, .02, .17), at(-.205, .07, -.13), .005, o('wood', arrow)); crystal(g, arrow, ['steel'], at(-.2, .017, .185), .014, .035, [0, -.15, 1]); both(k => blade(g, arrow, 'wool', at(-.205, .062, -.085), [k * .5, .3, -1], .06, .026, [0, 1, 0], 0));
    return { ...M, bob: .012, sway: .75, dist: 1.85, y: 1.0 };
  }
  function bellHat() {
    const M = start(), { g, part } = M, core = part();
    g.lathe(round([[.33, -.075], [.325, -.066], [.25, -.018], [.2, .012], [.196, .03], [.182, .1], [.136, .16], [.07, .192], [.0001, .202]]), o('steel', core, { at: C, seg: 44 }));
    g.lathe([[.328, -.077], [.25, -.03], [.19, 0]], o('iron2', core, { at: C, seg: 44 })); band(g, core, 'bronze', .33, -.073, .009); band(g, core, 'bronze', .2, .022, .01); studs(g, core, 'bronze', .262, -.018, 16, .0065); seam(g, core, 'steel2', .192, .205, .009, false);
    g.rod(at(0, .2, 0), at(0, .235, 0), .012, o('bronze', core)); const ring = t => t < 0 ? 0 : Math.exp(-(t % 2.4) * 1.1);
    each(8, (i, a) => {   // the bells ring one after another
      const p = onRing(a + .39, .326, -.08), b = part(p, t => ({ q: qMul(qAx(0, 0, 1, .5 * ring(t - i * .06) * sin(t * 9 - i * .5)), qAx(1, 0, 0, .35 * ring(t - i * .06) * sin(t * 8 - i * .4))) }));
      g.rod(p, add(p, [0, -.02, 0]), .0025, o('bronze', b)); g.lathe([[.026, -.052], [.0235, -.044], [.0165, -.02], [.012, -.006], [.0001, 0]], o('gold', b, { at: add(p, [0, -.018, 0]), seg: 16 })); g.ball(.0065, o('iron2', b, { at: add(p, [0, -.072, 0]), seg: 8, n: 6 }));
    });
    const top = part(at(0, .235, 0), t => ({ q: qAx(0, 0, 1, .42 * ring(t) * sin(t * 8)) })); g.ring(.017, .0045, o('bronze', top, { at: at(0, .248, 0), q: FLAT, seg: 16 })); g.ball(.03, o('gold', top, { at: at(0, .288, 0) })); g.box(.05, .004, .01, .0015, o('iron2', top, { at: at(0, .28, .026) }));
    return { ...M, bob: .012, sway: .4, dist: 1.75, y: .97, lights: t => [{ p: at(0, .288, .02), r: .1 * ring(t), c: [1, .8, .35] }] };
  }
  function viking() {
    const M = start(), { g, part } = M, core = part(), turn = (path, u) => H.qAim(norm(sub(path(u + .02), path(u - .02))), [0, 0, 1]);
    dome(g, core, 'iron', [[.206, -.01], [.204, .05], [.186, .12], [.14, .182], [.074, .222], [.0001, .24]]); inside(g, core);
    band(g, core, 'bronze', .207, .004, .016); studs(g, core, 'gold', .223, .004, 18, .0075); seam(g, core, 'bronze', .204, .243, .012, false); seam(g, core, 'bronze', .204, .243, .012, true); spike(g, core, 'bronze', at(0, .235, 0), at(0, .3, 0), .016);
    g.box(.034, .13, .02, .008, o('bronze', core, { at: at(0, -.05, .214), q: qEul(.08) })); both(k => g.ring(.05, .009, o('bronze', core, { at: at(k * .075, -.03, .193), q: qMul(qAx(0, 1, 0, k * .34), FLAT), s: [1.15, 1, .8], seg: 22 })));
    both(k => {
      const horn = part(at(k * .19, .07, 0), t => ({ q: qAx(0, 0, 1, k * .035 * sin(t * 2)) })), path = u => at(k * (.18 + .17 * sin(u * 1.9)), .07 + .02 * u + .26 * u * u, .06 * sin(u * 2.6));
      tube(g, horn, 'bone', path, .05, .003, 26, 11); tube(g, horn, 'horn2', u => path(.82 + u * .2), .0125, .001, 8, 8); g.ring(.052, .011, o('bronze', horn, { at: path(.03), q: turn(path, .03), seg: 20 })); g.ring(.04, .006, o('gold', horn, { at: path(.27), q: turn(path, .27), seg: 18 }));
      const bend = (t, j) => .1 * (j + 1) * sin(t * 2.2 - j * .6 + k);
      for (let s = 0; s < 3; s++) {   // braids, in three pieces that follow each other
        const y = -.02 - s * .085, b = part(at(k * .185, y, .05), t => { let x = 0; for (let j = 0; j < s; j++) x += .085 * sin(bend(t, j)); return { p: [x, 0, 0], q: qAx(0, 0, 1, bend(t, s)) }; });
        for (let i = 0; i < 4; i++) g.ball([.022 - s * .003, .017, .02 - s * .003], o('hair', b, { at: at(k * .185 + (i % 2 ? .008 : -.008), y - .012 - i * .021, .05), q: qAx(0, 0, 1, i % 2 ? .5 : -.5), seg: 12, n: 7 }));
        if (s === 2) { g.ring(.013, .006, o('gold', b, { at: at(k * .185, y - .084, .05), seg: 12 })); for (let i = 0; i < 4; i++) spike(g, b, 'hair', at(k * .185, y - .088, .05), at(k * .185 + (i - 1.5) * .009, y - .135, .05), .008); }
      }
    });
    return { ...M, bob: .012, sway: .55, dist: 1.95, y: .93 };
  }

  /* =====================================================================
     9–18: bronze, iron, steel, silver
     ===================================================================== */
  function gladiator() {
    const M = start(), { g, part } = M, core = part(), open = t => pulse(t % 6, 2.6, .5, 1.6, .35);
    dome(g, core, 'bronze', [...FACE.slice(0, 2), [.215, -.02], ...FACE.slice(2)], { opening: 1.0, cut: -.02 }); inside(g, core);
    const rim = a => .313 * (1 + .084 * max(0, cos(a))); g.surf(48, 5, (u, v) => onRing(u * TAU, .208 + (rim(u * TAU) - .208) * v, -.012 - .03 * v * v - .03 * v * max(0, -cos(u * TAU))), o('bronze', core)); g.surf(48, 5, (u, v) => onRing(u * TAU, rim(u * TAU) + .007 * cos(v * TAU), -.042 - .03 * max(0, -cos(u * TAU)) + .007 * sin(v * TAU)), o('gold', core));
    const fin = (a, r) => at(0, r * cos(a) + .01, -r * sin(a) * .98 - .01); g.surf(26, 5, (u, v) => fin(-1.0 + u * 3.0, .205 + (.1 + .025 * sin(u * PI)) * v), o('wool', core)); tube(g, core, 'gold', u => fin(-1.0 + u * 3.0, .307 + .025 * sin(u * PI)), .011, .011, 26, 7); seam(g, core, 'gold', .212, .228, .014, false);
    for (let i = 0; i < 12; i++) { const a = -.9 + i * .25, p = fin(a, .32), tuft = i % 4 ? M.parts.length - 1 : part(p, t => ({ q: qMul(qAx(0, 0, 1, .12 * sin(t * 2.6 - i * .5)), qAx(1, 0, 0, .12 * sin(t * 3 - i * .5))) })); for (const dx of [-.02, 0, .02]) spike(g, tuft, dx ? 'wool' : 'flame3', p, add(fin(a + .1, .42), [dx, 0, 0]), .017, .004); }
    both(k => {   // two doors with a grille
      const door = part(onRing(k * 1.02, .208, 0), t => ({ q: qAx(0, 1, 0, k * 1.25 * open(t)) }));
      g.surf(12, 8, (u, v) => onRing(k * (.02 + u), .216 + .016 * sin(v * PI), -.02 - .165 * v - .02 * v * (1 - u)), o('bronze', door)); tube(g, door, 'gold', u => onRing(k * .02, .222 + .016 * sin(u * PI), -.02 - .185 * u), .008, .008, 10, 6); g.ball(.012, o('gold', door, { at: onRing(k * .98, .226, -.06) }));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.ball([.0115, .0115, .006], o('black', door, { at: onRing(k * (.2 + i * .15), .2335, -.052 - j * .027), q: qEul(0, k * (.2 + i * .15)), seg: 9, n: 5 }));
    });
    eyes(M, 'amber', .055, -.06, .168, [.02, .011, .01], .1, 3.4);
    return { ...M, bob: .012, sway: .6, dist: 1.95, y: .98, lights: t => [{ p: at(0, -.06, .17), r: .2 * open(t), c: [.5, .28, .06] }] };
  }
  const snap = t => { const x = t % 4.6, r = (a, d) => min(1, max(0, (x - a) / d)), down = r(1.2, .16), up = r(3.3, .55); return down * (1 - up * up * (3 - 2 * up)) - (x > 1.36 && x < 1.62 ? .1 * sin((x - 1.36) / .26 * PI) : 0); };
  function ironHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'iron', [[.212, -.02], [.206, .05], [.182, .125], [.132, .19], [.066, .235], [.0001, .262]], { opening: .001, cut: .03 });
    band(g, core, 'steel2', .212, .03, .017); studs(g, core, 'steel', .228, .03, 16, .008); seam(g, core, 'steel2', .208, .258, .015, false);
    g.lathe([[.262, -.2], [.232, -.13], [.213, -.04], [.212, -.02]], o('iron', core, { at: C, seg: 34, arc: [1.55, TAU - 1.55] }));
    g.box(.03, .17, .022, .009, o('steel', core, { at: at(0, -.05, .218) })); spike(g, core, 'steel', at(0, .255, 0), at(0, .33, 0), .016);
    both(k => { const cheek = part(at(k * .21, -.01, 0), t => ({ q: qAx(0, 0, 1, k * (.04 + .035 * sin(t * 1.8))) })); plate(g, cheek, 'iron', .215, k * .72, k * 1.72, -.015, -.19, .5); g.ball(.016, o('steel', cheek, { at: at(k * .214, -.035, .03) })); });
    const visor = part(C, t => ({ q: qAx(1, 0, 0, -.95 * (1 - snap(t))) }));
    g.surf(30, 8, (u, v) => { const a = (u - .5) * 2.5; return onRing(a, .232 + .03 * sin(v * PI) * max(0, cos(a * 1.3)), .025 - v * .12); }, o('steel', visor));
    both(k => {
      g.box(.085, .016, .012, .006, o('black', visor, { at: at(k * .075, -.018, .25), q: qEul(0, k * .3) })); g.ball(.019, o('bronze', visor, { at: at(k * .224, -.02, .075) }));
      for (let i = 0; i < 3; i++) g.box(.01, .038, .01, .004, o('black', visor, { at: at(k * (.035 + i * .033), -.062, .256 - i * .012), q: qEul(0, k * (.14 + i * .14)) }));
    });
    return { ...M, bob: .01, sway: .6, dist: 1.6, y: .94, lights: t => { const x = t % 4.6; return x > 1.34 && x < 1.9 ? [{ p: at(-.16 + (x - 1.34) * .6, 0, .3), r: .11 * sin((x - 1.34) / .56 * PI), c: [1, .96, .85] }] : []; } };
  }
  function samurai() {
    const M = start(), { g, part } = M, core = part();
    g.surf(64, 10, (u, v) => { const a = u * TAU, p = v * PI / 2; return onRing(a, max(.0005, .2 * cos(p) * (1 + .02 * abs(cos(a * 8)))), .02 + .2 * sin(p)); }, o('lacquer2', core));
    each(16, (i, a) => tube(g, core, 'gold', u => onRing(a, .205 * cos(u * 1.45), .02 + .203 * sin(u * 1.45)), .0032, .002, 12, 5)); g.lathe([[.03, .214], [.032, .222], [.012, .232], [.0001, .233]], o('gold', core, { at: C, seg: 18 }));
    g.surf(26, 4, (u, v) => { const a = (u - .5) * 2.3; return onRing(a, .2 + .085 * v * cos(a * .7), .022 - .03 * v); }, o('lacquer2', core)); band(g, core, 'gold', .203, .02, .008); inside(g, core);
    for (let j = 0; j < 4; j++) {   // the neck guard: four plates that breathe one after another
      const R = .208 + j * .026, y = -j * .045, b = part(at(0, .01 + y, -.05), t => ({ q: qAx(1, 0, 0, .025 * (j + 1) * sin(t * 1.9 - j * .6)), p: [0, -.004 * j * (1 + sin(t * 1.9 - j * .6)), 0] }));
      g.surf(34, 4, (u, v) => onRing(.95 + u * (TAU - 1.9), R + .03 * v, .014 + y - .05 * v), o(j % 2 ? 'lacquer2' : 'lacquer', b)); g.ring(R + .03, .006, o('gold', b, { at: at(0, -.036 + y, 0), arc: [.95, TAU - .95], seg: 36 })); for (let i = 0; i < 13; i++) { const a = 1.1 + i / 12 * (TAU - 2.2); g.rod(onRing(a, R + .008, .006 + y), onRing(a, R + .031, -.03 + y), .0045, o('cloth', b)); }
    }
    both(k => g.surf(8, 8, (u, v) => { const a = k * (.95 + .45 * v); return at((.215 + .06 * sin(v * 1.5) + .02 * u) * sin(a), .02 - .05 * u + .04 * v, (.215 + .05 * v) * cos(a) - .02 * v); }, o('lacquer', core)));
    const crest = part(at(0, .05, .21), t => ({ q: qAx(1, 0, 0, .05 * sin(t * 2)), p: [0, .006 * sin(t * 2), 0] }));
    both(k => tube(g, crest, 'gold', u => at(k * .17 * sin(u * 1.75), .09 + .3 * u * u, .225 - .04 * u), .017, .002, 22, 7)); g.ball([.032, .032, .014], o('gold', crest, { at: at(0, .085, .225) })); g.ball([.019, .019, .012], o('ruby', crest, { at: at(0, .085, .236) }));
    const mask = part(C, t => ({ q: qAx(1, 0, 0, .025 * sin(t * 1.3)) }));   // the face guard
    g.surf(24, 8, (u, v) => { const a = (u - .5) * 1.9; return onRing(a, .19 + .035 * sin(v * PI) * cos(a * 1.2) ** 2, -.075 - .11 * v * (1 - .12 * a * a)); }, o('lacquer', mask)); g.ball([.02, .03, .026], o('lacquer', mask, { at: at(0, -.075, .215) })); both(k => { tube(g, mask, 'bone', u => at(k * (.012 + .085 * u), -.105 + .012 * sin(u * PI) - .03 * u * u, .232 - .05 * u * u), .008, .001, 10, 6); spike(g, mask, 'bone', at(k * .04, -.138, .214), at(k * .042, -.112, .222), .007); });
    eyes(M, 'holy', .06, -.035, .175, [.026, .01, .01], .22, 3.8);
    return { ...M, bob: .012, sway: .55, dist: 2, y: .99 };
  }
  function greatHelm() {
    const M = start(), { g, part } = M, core = part(), Z = 1.06, around = (w, r, f) => (u, v) => { const a = (u - .5) * w; return at(r * sin(a), f(v), r * cos(a) * Z); };
    g.lathe([[.185, -.23], [.196, -.12], [.21, .02], [.208, .05], null, [.208, .05], [.194, .17], [.186, .184], null, [.186, .184], [.09, .2], [.0001, .205]], o('steel', core, { at: C, seg: 40, s: [1, 1, Z] }));
    g.surf(26, 3, around(1.75, .2135, v => .016 - v * .032), o('black', core));
    for (const [y, r] of [[.05, .212], [-.225, .188], [.18, .19]]) band(g, core, 'steel2', r, y, .009, Z); studs(g, core, 'steel2', .212, .075, 18, .006);
    g.box(.03, .33, .02, .006, o('gold', core, { at: at(0, -.055, .221), q: qEul(-.05) })); for (const y of [.034, -.036]) g.surf(26, 4, around(1.95, .219, v => y + (v - .5) * .02), o('gold', core));
    both(k => { for (const y of [.118, -.2]) crystal(g, core, ['gold'], at(0, y, .216), .012, .02, [k, 0, 0]); for (let i = 0; i < 12; i++) { const a = k * (.3 + (i % 4) * .15), y = -.085 - floor(i / 4) * .034, r = .2 + .1 * (y + .085); g.ball(.0075, o('black', core, { at: at(r * sin(a), y, r * cos(a) * Z), seg: 9, n: 5 })); } });
    const look = part(C, t => ({ p: [.028 * sin(t * .9), 0, 0], s: [1, t % 4.1 > 3.95 ? .1 : 1, 1] })); both(k => g.ball([.021, .009, .008], o('holy', look, { at: at(k * .062, 0, .221), q: qEul(0, k * .28), seg: 12, n: 7 })));
    g.ring(.062, .019, o('cloth', core, { at: at(0, .208, 0), seg: 24 })); each(8, (i, a) => g.ring(.02, .006, o('gold', core, { at: onRing(a, .062, .208), q: qMul(qAx(0, 1, 0, a), qAx(0, 0, 1, PI / 2)), seg: 12, n: 5 })));
    for (let i = 0; i < 5; i++) {   // ribbons of your color behind it
      const x = (i - 2) * .055, L = 1 - abs(i - 2) * .1, line = w => [.205 - .07 * w - .33 * w * w, -.06 - .36 * w * L + .015 * sin(w * 9 + i)], sw = (t, j) => .1 * sin(t * 2.5 - j * .8 - i * .5);
      for (let s = 0; s < 2; s++) { const [y0, z0] = line(s / 2), b = part(at(x, y0, z0), t => s ? { p: [0, .17 * sin(sw(t, 0)), 0], q: qAx(1, 0, 0, sw(t, 1) * 1.8) } : { q: qAx(1, 0, 0, sw(t, 0)) }); g.surf(5, 8, (u, v) => { const w = (v + s) / 2, [y, z] = line(w); return at(x * (1 + w * .7) + (u - .5) * .05, y - (s && v > .55 ? (v - .55) * .05 * abs(u - .5) : 0), z); }, o(i % 2 ? 'cloth2' : 'cloth', b)); }
    }
    return { ...M, bob: .01, sway: .85, dist: 1.85, y: .88, lights: t => [{ p: at(0, -.02, .24), r: .09 + .03 * sin(t * 1.6), c: [.35, .28, .12] }] };
  }
  function ramHelm() {
    const M = start(), { g, part } = M, butt = t => { const x = t % 4.4; return -.16 * pulse(x, 1.2, .5, .1, .1) + .34 * pulse(x, 1.82, .1, .06, .6); }, core = part(at(0, -.1, -.05), t => ({ q: qAx(1, 0, 0, butt(t)) }));
    dome(g, core, 'iron2', [[.188, -.19], [.206, -.1], [.213, .04], [.196, .12], [.14, .185], [.07, .212], [.0001, .22]], { opening: .42, cut: .04 }); inside(g, core);
    g.surf(22, 12, (u, v) => { const a = (u - .5) * 2.5; return at((.125 - .04 * v) * sin(a), .12 - .27 * v, .1 + .07 * sin(v * 2.2) + .1 * cos(a) + .03 * v); }, o('bronze', core)); g.ball([.04, .026, .02], o('iron2', core, { at: at(0, -.13, .272) })); both(k => g.ball([.011, .008, .008], o('black', core, { at: at(k * .02, -.13, .288), seg: 10, n: 6 }))); g.ring(.026, .006, o('gold', core, { at: at(0, -.168, .278), q: FLAT, seg: 18 }));
    for (let i = 0; i < 3; i++) g.surf(12, 3, (u, v) => at((u - .5) * (.17 - i * .025), .1 - i * .05 - .02 * cos((u - .5) * 3) - v * .012, .226 + .014 * i + .012 * cos((u - .5) * 4)), o('gold', core));
    both(k => {
      g.ball([.024, .011, .012], o('lava', core, { at: at(k * .105, 0, .208), q: qEul(0, k * .6, k * .3), seg: 12, n: 7 }));
const out = [k * .88, 0, -.42], path = u => { const a = .75 + u * 6.9, r = .145 * Math.pow(max(0, 1 - u), .75) + .022; return add(at(k * .265, .02, -.03 + .16 * u), add(mul(out, -r * cos(a)), [0, r * sin(a), 0])); };
      tube(g, core, 'horn', path, .06, .005, 70, 12, 12); for (const u of [.13, .42]) g.ring(.062 - u * .055, .009, o('gold', core, { at: path(u), q: H.qAim(norm(sub(path(u + .01), path(u - .01))), [0, 0, 1]), seg: 22 }));
    });
    return { ...M, bob: .01, sway: .75, dist: 1.85, y: .9, lights: t => { const x = t % 4.4, l = pair(k => ({ p: at(k * .105, 0, .22), r: .07, c: [.8, .25, .04] })), s = (x - 1.9) / 1.1; if (s > 0 && s < 1) both(k => { for (let i = 0; i < 3; i++) l.push({ p: at(k * (.03 + s * (.1 + i * .05)), -.14 - s * .05 + i * .02, .3 + s * .1), r: .05 + s * .07, c: mul([.35, .37, .4], 1 - s) }); }); return l; } };
  }
  function ravenHelm() {
    const M = start(), { g, part } = M, core = part(), caw = t => pulse(t % 5, 2.4, .12, .1, .16) + pulse(t % 5, 2.95, .12, .14, .2);
    dome(g, core, 'raven', FACE, { opening: .8, cut: .03 }); inside(g, core);
    for (let r = 0; r < 5; r++) each([22, 22, 20, 16, 11][r], (i, a) => { const b = a + r * .15, y = [-.07, 0, .07, .13, .18][r], out = [sin(b), 0, cos(b)]; if (front(b) < .85 && r < 2) return; blade(g, core, (i + r) % 4 ? 'raven' : 'raven2', onRing(b, [.212, .216, .205, .176, .12][r], y + .04), add(mul(out, .28 + r * .1), [0, -1, 0]), .1, .062, out, .02, 5); });
    g.surf(14, 12, (u, v) => { const a = (u - .5) * 2.7, w = .07 * Math.pow(1 - v, .7) + .002; return at(w * sin(a), .075 - .15 * v * v + .045 * cos(a) * (1 - v), .185 + .2 * v); }, o('lacquer2', core));
    const jaw = part(at(0, .01, .18), t => ({ q: qAx(1, 0, 0, .42 * caw(t)) })); g.surf(10, 8, (u, v) => { const a = (u - .5) * 2.4, w = .05 * (1 - v) + .002; return at(w * sin(a), .035 - .09 * v * v - .02 * cos(a) * (1 - v), .185 + .13 * v); }, o('black', jaw));
    both(k => { const q = qEul(-.1, k * .6); g.ball([.025, .025, .014], o('violet', core, { at: at(k * .105, .085, .182), q, seg: 14, n: 8 })); g.ball([.009, .015, .006], o('pupil', core, { at: at(k * .112, .085, .194), q, seg: 10, n: 6 })); g.ring(.028, .005, o('silver', core, { at: at(k * .105, .085, .184), q: qMul(q, FLAT), seg: 18 })); });
    both(k => { const b = part(at(k * .19, .03, -.06), t => ({ q: flap(k, t, .3, 2.6) })); wing(g, b, k, [.19, .03, -.06], { arm: .7, reach: .2, from: -.75, to: 1.0, f0: .13, f1: .3, n: 12, m: ['raven'], m2: ['raven2', 'raven'], bone: 'silver', gem: 'amethyst' }); });
    const tuft = part(at(0, .2, -.02), t => ({ q: qAx(1, 0, 0, .12 * sin(t * 1.8) - .2 * caw(t)) })); for (let i = 0; i < 5; i++) blade(g, tuft, i % 2 ? 'raven2' : 'raven', at((i - 2) * .025, .19, -.02), [(i - 2) * .22, 1, -.7], .17 - abs(i - 2) * .02, .045, [0, .6, 1], .04);
    return { ...M, bob: .02, sway: .5, dist: 2.2, y: .96, lights: t => [...pair(k => ({ p: at(k * .108, .085, .2), r: .075, c: [.4, .16, .7] })), ...sparks(t, 7, .45, .35, -.4, .022, [[.4, .2, .7], [.25, .25, .5]], .12)] };
  }
  function captainHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'steel', [[.188, -.19], [.206, -.1], [.214, .04], [.2, .12], [.14, .188], [.07, .216], [.0001, .224]]);
    g.surf(24, 3, (u, v) => onRing((u - .5) * 2.4, .217, .018 - v * .04), o('black', core));
    band(g, core, 'bronze', .214, .034, .011); band(g, core, 'bronze', .212, -.036, .011); band(g, core, 'bronze', .189, -.188, .013); studs(g, core, 'gold', .222, -.036, 18, .007); g.box(.036, .26, .014, .006, o('bronze', core, { at: at(0, -.075, .221) }));
    both(k => { for (let i = 0; i < 6; i++) g.ball(.0085, o('black', core, { at: at(k * (.05 + (i % 3) * .032), -.085 - floor(i / 3) * .038, .208 - (i % 3) * .016) })); });
    eyes(M, 'holy', .065, -.002, .2118, [.024, .01, .008], 0, 3.7);
    for (let i = 0; i < 9; i++) {   // the plume: nine tufts, each a little behind the one in front
      const phi = .75 - i * .31, base = at(0, .222 * cos(phi), .212 * sin(phi)), tuft = part(base, t => ({ q: qMul(qAx(1, 0, 0, .13 * sin(t * 3.4 - i * .65)), qAx(0, 0, 1, .11 * sin(t * 2.3 - i * .55))) }));
      g.ball(.022, o('bronze', tuft, { at: base })); const n = norm([0, cos(phi), sin(phi) - .75]), len = .15 + .06 * sin(i / 8 * PI) + (i > 6 ? .05 : 0);
      for (const [dx, k] of [[0, 1], [.022, .78], [-.022, .78], [.011, .9], [-.011, .9]]) g.rod(base, add(base, add(mul(n, len * k), [dx * 1.6, 0, -.03])), .02, o(dx ? 'cloth' : 'cloth2', tuft, { r2: .004 }));
    }
    both(k => {
      const b = part(at(k * .21, 0, -.01), t => ({ q: qAx(0, 0, 1, k * .14 * sin(t * 2.3)) }));
      for (let i = 0; i < 5; i++) { const a = .25 + i * .24, base = at(k * .212, -i * .004, -.01 - i * .012); g.rod(base, add(base, [k * cos(a) * (.19 - i * .02), sin(a) * (.19 - i * .02), -.04]), .014, o(i % 2 ? 'bronze' : 'silver', b, { r2: .003 })); }
      g.ball(.03, o('gold', b, { at: at(k * .214, 0, 0) })); g.ball(.014, o('sapphire', b, { at: at(k * .243, 0, 0) }));
    });
    return { ...M, bob: .012, sway: .75, dist: 1.85, y: .95 };
  }
  function dragonHelm() {
    const M = start(), { g, part } = M, roar = t => pulse(t % 6, 2.4, .4, 1.7, .5), core = part(at(0, -.05, -.05), t => ({ q: qAx(1, 0, 0, -.13 * roar(t)) }));
    dome(g, core, 'scale2', FACE, { opening: .8, cut: .03 }); inside(g, core);
    for (let r = 0; r < 7; r++) each([20, 20, 20, 19, 16, 12, 7][r], (i, a) => { const b = a + (r % 2) * .16, y = [-.13, -.075, -.02, .035, .09, .14, .185][r], flat = [sin(b), 0, cos(b)]; if (front(b) < .9 && r < 4) return; blade(g, core, (i + r) % 3 ? 'scale' : 'scale2', onRing(b, [.201, .21, .214, .213, .202, .17, .116][r], y + .03), add(mul(flat, .3), [0, -1, 0]), .082, .075, norm([flat[0], r * .12 - .3, flat[2]]), -.012, 5); });
    g.surf(16, 14, (u, v) => { const a = (u - .5) * 2.8; return at(.098 * (1 - .38 * v) * sin(a), .1 - .065 * v + .02 * sin(v * PI * 1.6) - .05 * (1 - cos(a)), .16 + .2 * v + .02 * cos(a)); }, o('scale', core));   // the snout
    both(k => {
      g.ball([.016, .013, .014], o('scale2', core, { at: at(k * .03, .062, .355) })); g.ball([.007, .006, .006], o('lava', core, { at: at(k * .032, .066, .368), seg: 8, n: 5 })); for (let i = 0; i < 4; i++) spike(g, core, 'bone', at(k * (.045 + i * .011), .008, .345 - i * .045), at(k * (.047 + i * .011), -.035 + i * .006, .35 - i * .045), .009);
      g.ball([.027, .015, .014], o('amber', core, { at: at(k * .098, .1, .192), q: qEul(-.1, k * .55, k * .4), seg: 14, n: 8 })); g.ball([.005, .014, .006], o('pupil', core, { at: at(k * .104, .101, .205), q: qEul(-.1, k * .55), seg: 8, n: 6 })); tube(g, core, 'scale2', u => at(k * (.04 + .11 * u), .112 + .05 * u, .24 - .09 * u), .015, .006, 8, 7);
      tube(g, core, 'horn2', u => at(k * (.1 + .12 * sin(u * 2.2)), .16 + .16 * u + .05 * u * u, .02 - .33 * u + .1 * u * u), .036, .002, 26, 10, 7); for (let i = 0; i < 3; i++) spike(g, core, 'horn2', at(k * .2, -.02 - i * .055, -i * .01), at(k * (.29 - i * .02), -.03 - i * .065, -.1), .018);
    });
    for (let i = 0; i < 6; i++) { const phi = .35 - i * .42; blade(g, core, 'flame3', at(0, .215 * cos(phi), .212 * sin(phi)), [0, cos(phi) + .1, sin(phi) - .5], .11 - i * .008, .075, [1, 0, 0], 0); }
    const jaw = part(at(0, -.05, .05), t => ({ q: qAx(1, 0, 0, .29 * roar(t) + .02 * sin(t * 2)) }));
    g.surf(14, 10, (u, v) => { const a = (u - .5) * 2.6; return at(.09 * (1 - .4 * v) * sin(a), -.15 + .05 * v + .045 * (1 - cos(a)), .13 + .19 * v); }, o('scale2', jaw)); both(k => { for (let i = 0; i < 3; i++) spike(g, jaw, 'bone', at(k * (.04 + i * .012), -.1, .31 - i * .045), at(k * (.04 + i * .012), -.062, .315 - i * .045), .008); }); blade(g, jaw, 'ruby', at(0, -.095, .15), [0, .08, 1], .15, .05, [0, 1, 0], -.03);
    return { ...M, bob: .014, sway: .65, dist: 2.0, y: .96, lights: t => { const r = roar(t), l = pair(k => ({ p: at(k * .1, .1, .21), r: .06, c: [.6, .35, .05] })); if (r > .05) for (let i = 0; i < 12; i++) { const x = (t * 1.9 + i / 12) % 1; l.push({ p: at(.05 * x * sin(i * 2.4), -.03 - .05 * x + .05 * x * cos(i * 3), .28 + .5 * x), r: (.045 + .13 * x) * r, c: mul(mix([1, .85, .35], [.9, .16, .02], x), (1 - x) * r) }); } return l; } };
  }
  function lionHelm() {
    const M = start(), { g, part } = M, roar = t => pulse(t % 6.4, 3, .45, 1.1, .6), core = part();
    dome(g, core, 'gold', FACE, { opening: .82, cut: .03 }); inside(g, core);
    for (let r = 0; r < 3; r++) {   // the mane: three rings that open when it roars
      const b = part(at(0, .02, -.02), t => { const k = 1 + .025 * sin(t * 1.7 - r * .8) + (.07 + r * .035) * roar(t); return { s: [k, k, 1], q: qAx(0, 0, 1, (r % 2 ? -1 : 1) * (.05 * sin(t * 1.1 + r) + .02 * sin(t * 30) * roar(t))) }; });
      each(24, (i, a) => { if (cos(a) < -.86) return; const d = [sin(a), cos(a), 0]; blade(g, b, ['gold', 'bronze', 'hair'][(i + r) % 3], add(at(0, .02, .06 - r * .075), mul(d, .165 + r * .018)), add(d, [.18 * cos(i * 2.1), 0, -.35]), .155 + .03 * (i % 2) + r * .012, .075, [0, 0, 1], .05, 6); });
    }
    g.surf(18, 12, (u, v) => { const a = (u - .5) * 2.4; return at((.12 - .03 * v) * sin(a), .165 - .13 * v - .03 * (1 - cos(a)), .135 + .085 * cos(a) + .075 * v * cos(a)); }, o('gold', core)); g.ball([.026, .018, .016], o('leather2', core, { at: at(0, .043, .292) }));
    both(k => {
      g.ball([.046, .032, .036], o('gold', core, { at: at(k * .036, .016, .262) })); tube(g, core, 'bronze', u => at(k * (.03 + .1 * u), .13 + .03 * sin(u * PI), .222 - .05 * u), .012, .005, 10, 7); for (let i = 0; i < 2; i++) spike(g, core, 'bone', at(k * (.032 + i * .026), -.002, .276 - i * .022), at(k * (.032 + i * .026), -.05 + i * .02, .28 - i * .022), .009);
      g.ball([.042, .045, .02], o('gold', core, { at: at(k * .115, .19, .06), q: qEul(0, 0, -k * .4) })); g.ball([.027, .03, .014], o('leather', core, { at: at(k * .115, .19, .072), q: qEul(0, 0, -k * .4) }));
    });
    eyes(M, 'emerald', .066, .094, .2, [.021, .014, .012], .3, 4.4);
    const jaw = part(at(0, -.04, .1), t => ({ q: qAx(1, 0, 0, .5 * roar(t) + .02 * sin(t * 1.7)) })); g.surf(14, 8, (u, v) => { const a = (u - .5) * 2.5; return at(.08 * (1 - .3 * v) * sin(a), -.115 + .035 * v + .04 * (1 - cos(a)), .13 + .11 * v); }, o('gold', jaw)); both(k => spike(g, jaw, 'bone', at(k * .035, -.085, .228), at(k * .035, -.045, .232), .008)); each(5, i => spike(g, jaw, i % 2 ? 'bronze' : 'hair', at((i - 2) * .02, -.1, .2), at((i - 2) * .03, -.2, .21), .018));
    return { ...M, bob: .012, sway: .5, dist: 2.1, y: .92, lights: t => { const r = roar(t), x = ((t % 6.4) - 3.3) / 1.4; return x > 0 && x < 1 ? [0, .25, .5].map(d => { const s = (x - d + 1) % 1; return { p: at(0, -.03, .3 + s * .2), r: .1 + s * .4, c: mul([.5, .36, .12], (1 - s) * r * .7) }; }) : []; } };
  }
  function valkyrie() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'silver', FACE, { opening: .78, cut: .03 }); inside(g, core); band(g, core, 'gold', .217, .038, .011); seam(g, core, 'gold', .212, .23, .009, false);
    both(k => { tube(g, core, 'gold', u => at(k * (.005 + .15 * u), .06 * u + .02 * sin(u * PI), .235 - .07 * u * u), .013, .006, 12, 7); plate(g, core, 'gold', .22, k * .72, k * .84, .02, -.165, .1); for (let i = 0; i < 3; i++) tube(g, core, 'gold', u => onRing(k * (1.2 + i * .35 + .15 * sin(u * 4)), .216 - .02 * u, .01 - .15 * u), .0045, .002, 10, 5); });
    crystal(g, core, ['sapphire'], at(0, .085, .212), .022, .05, [0, 1, -.25], .8); g.ball([.016, .05, .01], o('gold', core, { at: at(0, -.03, .22) }));
    both(k => [[.1, 1.05, .26, .3, 1.35, .3, 14, .15, 0], [.02, .6, .16, -.35, .65, .18, 10, .22, .5]].forEach(([y, arm, reach, from, to, f1, n, amp, late]) => {
      const b = part(at(k * .205, y, -.02), t => ({ q: flap(k, t, amp, 1.9, late) })); wing(g, b, k, [.205, y, -.02], { arm, reach, from, to, f0: .12, f1, n, m: ['silver', 'feather'], m2: ['feather', 'silver'], quill: 'gold', bone: 'gold', gem: 'sapphire' });
    }));
    for (let i = 0; i < 3; i++) both(k => { const y = -.12, z = -.1 - i * .03, b = part(at(k * .13, y, z), t => ({ q: qMul(qAx(0, 0, 1, .07 * sin(t * 1.9 + i + k)), qAx(1, 0, 0, .08 * sin(t * 1.6 + i))) })); tube(g, b, 'hair', u => at(k * (.185 - i * .02) + .015 * sin(u * 5 + i), y - .24 * u, z - .02 * sin(u * 3)), .026, .004, 12, 8, 3); });
    return { ...M, bob: .022, sway: .35, dist: 2.7, y: 1.02, fly: true, slow: .55, lights: t => [{ p: at(0, .05, -.25), r: .55, c: [.12, .14, .2] }, { p: at(0, .11, .24), r: .06 * max(0, sin(t * 1.7)), c: [.6, .8, 1] }] };
  }

  /* =====================================================================
     19–30: the elements, the sky, and beyond
     ===================================================================== */
  function iceHelm() {
    const M = start(), { g, part } = M, core = part();
    facets(g, core, ['ice', 'ice2', 'ice3', 'ice'], [ringRow(12, .168, -.18), ringRow(12, .213, -.1, 1), ringRow(12, .222, -.01), ringRow(12, .208, .08, 1), ringRow(12, .15, .165), ringRow(12, .004, .215, 1)], v => v[1] < .02 && abs(atan2(v[0], v[2])) < .72); inside(g, core, 'night');
    each(9, (i, a) => crystal(g, core, ['ice', 'ice2', 'ice3'], onRing(a, .165, .1), .028, (i % 2 ? .13 : .22) - .025 * (1 - cos(a)), [sin(a) * .42, 1, cos(a) * .42])); band(g, core, 'silver', .22, .03, .01);
    both(k => { for (let i = 0; i < 4; i++) { crystal(g, core, ['ice2', 'ice3'], at(k * .205, -.04 - i * .035, -.03 - i * .02), .018, .11 - i * .012, [k, .35 - i * .25, -.35]); crystal(g, core, ['ice3'], onRing(k * (.82 + i * .3), .2, -.165), .011, .07 - i * .008, [0, -1, 0]); } });
    eyes(M, 'bolt', .06, -.03, .172, [.026, .011, .01], .16, 4.6);
    for (let i = 0; i < 7; i++) { const b = part(C, t => ({ q: qAx(0, 1, 0, t * (.5 + .08 * (i % 3)) * (i % 2 ? -1 : 1) + i * 1.8), p: [0, .03 * sin(t * 1.6 + i * 2), 0] })); crystal(g, b, ['ice', 'ice3', 'ice2'], at(0, -.12 + .055 * i, .31 + .03 * (i % 3)), .015 + .004 * (i % 3), .05 + .012 * (i % 3), [.3 * sin(i), 1, 0], .9); }
    return { ...M, bob: .02, sway: .5, dist: 2.1, y: .97, lights: t => [{ p: at(0, .05, -.2), r: .5, c: [.06, .13, .2] }, ...sparks(t, 16, .48, .42, -.42, .02, [[.8, .95, 1], [.5, .75, 1]], .11)] };
  }
  function lavaHelm() {
    const M = start(), { g, part } = M, core = part(C, t => ({ s: size(1 + .012 * sin(t * 2.2)) })), breath = t => .5 + .5 * sin(t * 1.5), rad = y => y < .03 ? .2 + .07 * (y + .17) : .214 * sqrt(max(.01, 1 - ((y - .03) / .205) ** 2));
    const hot = [[.196, .035], [.18, .11], [.134, .168], [.07, .2], [.0001, .21]]; g.lathe([[.178, -.17], [.192, -.08], hot[0]], o('lava', core, { at: C, seg: 30, arc: [.7, TAU - .7] })).lathe(hot, o('lava', core, { at: C, seg: 30 })); inside(g, core);
    const moving = Array.from({ length: 9 }, (_, i) => part(C, t => { const a = .35 + i * .7, k = .004 + .024 * breath(t - i * .3); return { p: [sin(a) * k, .35 * k, cos(a) * k] }; }));
    [[-.175, -.085, 9, .75], [-.08, .015, 9, .75], [.02, .105, 9, 0], [.108, .18, 7, 0]].forEach(([y0, y1, n, gap], r) => each(n, i => {   // slabs of rock, with fire between them
      const w = (TAU - 2 * gap) / n, a = gap + (i + .5) * w; g.surf(7, 5, (u, v) => { const e = (u - .5) * 2, f = (v - .5) * 2, y = y0 + (y1 - y0) * v; return onRing(a + e * w * .44 * (1 - .06 * f * f), rad(y) + .02 * (1 - e ** 4) * (1 - f ** 4) + .006 * sin(a * 9 + u * 7 + v * 5), y); }, o((r + i) % 2 ? 'rock' : 'rock2', moving[min(8, floor(a / .7))]));
    })); g.lathe([[.06, .192], [.05, .214], [.0001, .222]], o('rock', moving[0], { at: C, seg: 12 }));
    both(k => { const b = moving[k > 0 ? 2 : 6], path = u => at(k * (.17 + .13 * sin(u * 1.7)), .1 + .02 * u + .24 * u * u, .03 - .05 * u); tube(g, b, 'rock', path, .046, .004, 18, 8, 5); for (let i = 0; i < 3; i++) { const u = .22 + i * .2; g.ring(.041 - i * .011, .0045, o('lava', b, { at: path(u), q: H.qAim(norm(sub(path(u + .05), path(u - .05))), [0, 0, 1]), seg: 14 })); } });
    eyes(M, 'flame2', .062, -.03, .172, [.03, .013, .01], .3, 5);
    return { ...M, bob: .012, sway: .5, dist: 1.95, y: .96, lights: t => [{ p: at(0, 0, -.05), r: .5, c: mul([.34, .09, .015], .8 + .5 * breath(t)) }, { p: at(0, -.03, .18), r: .13, c: [.6, .26, .05] }, ...sparks(t, 18, .3, -.2, .55, .02, [[1, .5, .12], [1, .25, .04], [1, .8, .3]], .3)] };
  }
  function goldenHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'gold', FACE, { opening: .72, cut: .03 }); inside(g, core);
    band(g, core, 'platinum', .217, .038, .013); seam(g, core, 'platinum', .212, .23, .012, false); studs(g, core, 'sapphire', .229, .038, 12, .012);
    g.ball([.028, .04, .016], o('ruby', core, { at: at(0, .085, .212), q: qEul(-.35) })); g.ring(.04, .007, o('platinum', core, { at: at(0, .085, .21), q: qAx(1, 0, 0, PI / 2 - .35), s: [.85, 1, 1.15] }));
    both(k => {
      plate(g, core, 'platinum', .221, k * .66, k * .8, .02, -.17, .2); g.rod(at(k * .1, .03, .2), at(k * .012, -.005, .228), .009, o('platinum', core));
      for (let i = 0; i < 5; i++) { const x = k * (.215 + i * .004); g.rod(at(x, -.01 - i * .022, -.02 - i * .01), at(x + k * (.05 - i * .004), .075 - i * .02, -.14 - i * .012), .012, o(i % 2 ? 'platinum' : 'gold', core, { r2: .002 })); }
    });
    const top = part(at(0, .34, 0), t => ({ q: qMul(qAx(0, 0, 1, .09 * sin(t * 1.3)), qAx(0, 1, 0, t * .8)), p: [0, .022 * sin(t * 2), 0] })); crown(g, top, 'gold', .29, .11, ['ruby', 'sapphire', 'emerald']);
    ['ruby', 'sapphire', 'emerald'].forEach((m, i) => {
      const b = part(C, t => ({ q: qMul(qAx(0, 0, 1, .28), qAx(0, 1, 0, t * 1.15 + i * TAU / 3)), p: [0, .03 * sin(t * 2.4 + i * 2), 0] })), p = at(0, -.02, .34), row = (r, y) => [0, 1, 2, 3].map(j => add(p, [r * sin(j * PI / 2), y, r * cos(j * PI / 2)]));
      facets(g, b, [m], [row(0, .045), row(.026, 0), row(0, -.045)]); g.ring(.034, .0045, o('gold', b, { at: p, seg: 18 }));
    });
    return { ...M, bob: .016, sway: .6, dist: 2.1, y: .99, lights: t => [{ p: at(0, .33, -.12), r: .3, c: mul([.55, .42, .14], .8 + .2 * sin(t * 2)) }] };
  }
  function stormHelm() {
    const M = start(), { g, part } = M, core = part(), on = (t, i) => { const x = t * 1.7 + i * .37; return (floor(x) * 7 + i * 3) % 5 < 3 && x % 1 < .34 ? 1 : 0; }, flash = t => max(on(t, 0), on(t, 1), on(t, 2));
    dome(g, core, 'night', FACE, { opening: .74, cut: .03 }); inside(g, core); band(g, core, 'steel', .217, .034, .011); seam(g, core, 'steel', .212, .23, .012, false);
    both(k => {
      plate(g, core, 'steel2', .221, k * .74, k * .9, .02, -.17, .1); const path = u => at(k * (.12 + .1 * u), .16 + .22 * u, -.01); tube(g, core, 'steel2', path, .026, .012, 12, 8); for (let i = 0; i < 5; i++) g.ring(.034 - i * .003, .007, o('copper', core, { at: path(.15 + i * .16), q: qAx(0, 0, 1, -k * .42), seg: 18, n: 6 })); g.ball(.036, o('silver', core, { at: path(1.08) }));
      for (let i = 0; i < 3; i++) { const a = 1.35 + i * .5, zig = [[0, .005], [.1, -.05], [.02, -.06], [.12, -.135]].map(([d, y]) => onRing(k * (a + d), .219, y)); for (let j = 0; j < 3; j++) g.rod(zig[j], zig[j + 1], .0055, o('bolt', core)); }
    });
    const A = at(.228, .4, -.01), B = at(-.228, .4, -.01);
    for (let i = 0; i < 3; i++) {   // lightning between the two coils: there for a moment, then gone
      const b = part(mix(A, B, .5), t => ({ s: on(t, i) ? [1, 1 + .5 * sin(t * 40), 1] : size(.0001) })); let p = A;
      for (let j = 1; j < 8; j++) { const q = j === 7 ? B : add(mix(A, B, j / 7), [0, .06 * sin(j * 3.7 + i * 2.1) + .03 * (i - 1), .04 * cos(j * 5 + i)]); g.rod(p, q, .0065, o('bolt', b)); if (j % 3 === 1) spike(g, b, 'bolt', q, add(q, [.03 * sin(j + i), -.08, .03]), .004, .001); p = q; }
    }
    for (let r = 0; r < 2; r++) { const b = part(C, t => ({ q: qMul(qAx(0, 0, 1, r ? -.12 : .1), qAx(0, 1, 0, t * (r ? -.3 : .4))), p: [0, .01 * sin(t * 1.3 + r), 0] })); each(11, (i, a) => { const s = .036 + .014 * sin(i * 2.3 + r); for (let j = 0; j < 4; j++) g.ball(s * (1.15 - j * .17), o('cloud', b, { at: onRing(a + [0, .13, -.13, .03][j], .33 + .03 * r, -.13 - .05 * r + [0, -.006, -.004, s * .75][j]), seg: 12, n: 8 })); }); }
    eyes(M, 'bolt', .06, -.02, .172, [.03, .011, .01], .24, 3.3);
    return { ...M, bob: .016, sway: .4, dist: 2.45, y: 1.02, lights: t => { const f = flash(t); return [{ p: at(0, .4, -.02), r: .5, c: mul([.3, .5, .85], f * .8) }, { p: at(0, -.05, -.2), r: .6, c: mul([.12, .18, .34], .4 + f) }, ...pair(k => ({ p: at(k * .228, .4, .02), r: .1 + .03 * sin(t * 13 + k), c: [.25, .45, .75] }))]; } };
  }
  function tideHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'shell', FACE, { opening: .72, cut: .03 }); each(24, (i, a) => { if (front(a) < .78) return; tube(g, core, 'shell', u => onRing(a, faceR(-.168 + .375 * u) + .001, -.168 + .375 * u), .012, .004, 14, 6); }); each(8, (i, a) => { const b = (i - 3.5) * .2; tube(g, core, 'shell', u => onRing(b, faceR(.04 + .165 * u) + .001, .04 + .165 * u), .012, .004, 10, 6); }); inside(g, core, 'night');
    band(g, core, 'gold', .222, .03, .01); each(22, (i, a) => g.ball(.0115, o('white', core, { at: onRing(a, .232, .03), seg: 12, n: 8 })));
    both(k => { const branch = (p, d, L, r, deep) => { const e = add(p, mul(norm(d), L)); g.rod(p, e, r, o('coral', core, { r2: r * .7 })); g.ball(r * .95, o('coral', core, { at: e, seg: 9, n: 6 })); if (deep) { branch(e, add(d, [.5 * k, .25, .2]), L * .68, r * .72, deep - 1); branch(e, add(d, [-.4 * k, .4, -.25]), L * .62, r * .7, deep - 1); } }; branch(at(k * .13, .15, 0), [k * .75, 1, 0], .085, .017, 2); branch(at(k * .19, .07, -.05), [k, .5, -.3], .06, .013, 1); });
    const tri = part(at(0, .22, 0), t => ({ p: [0, .012 * sin(t * 1.8), 0] })); g.rod(at(0, .2, 0), at(0, .42, 0), .009, o('gold', tri)); both(k => { tube(g, tri, 'gold', u => at(k * .062 * sin(u * 1.57), .3 + .04 * u * u + .07 * max(0, u - .5), 0), .0085, .007, 10, 7); crystal(g, tri, ['gold'], at(k * .062, .38, 0), .011, .06); }); crystal(g, tri, ['gold'], at(0, .42, 0), .013, .07); g.ball(.017, o('sapphire', tri, { at: at(0, .3, .006) }));
    for (let r = 0; r < 2; r++) { const b = part(C, t => ({ q: qMul(r ? qAx(.94, 0, .34, .34) : qAx(.2, 0, .98, -.3), qAx(0, 1, 0, t * (r ? -.9 : 1.1))) })); g.surf(64, 6, (u, v) => { const a = u * TAU, p = v * TAU, w = .016 * (.35 + .65 * abs(sin(a * 1.5))); return onRing(a, .33 + .035 * r + w * cos(p) + .012 * sin(a * 5), .022 * sin(a * 4) + w * .6 * sin(p)); }, o('water', b)); }
    for (let i = 0; i < 3; i++) {   // three fish swim around it
      const R = .4, y = -.06 + i * .09, way = t => qAx(0, 1, 0, t + i * TAU / 3), up = t => .04 * sin(t * 1.7 + i * 2), hinge = sub(onRing(-.1, R, y), C), b = part(C, t => ({ q: way(t), p: [0, up(t), 0] })), p = onRing(0, R, y);
      const tail = part(onRing(-.1, R, y), t => ({ q: qMul(way(t), qAx(0, 1, 0, .6 * sin(t * 10 + i))), p: add(sub(qRot(way(t), hinge), hinge), [0, up(t), 0]) }));
      g.ball([.042, .021, .013], o('fish', b, { at: p, seg: 14, n: 9 })); both(k => { g.ball(.004, o('pupil', b, { at: add(p, [.027, .005, k * .0085]), seg: 7, n: 5 })); blade(g, tail, 'wool2', onRing(-.095, R, y), [-1, k * .8, 0], .045, .025, [0, 0, 1], 0, 4); }); blade(g, b, 'fish', add(p, [.005, .015, 0]), [-.6, 1, 0], .03, .03, [0, 0, 1], 0, 4);
    }
    eyes(M, 'bolt', .058, -.035, .172, [.025, .013, .01], .05, 4.2);
    return { ...M, bob: .022, sway: .35, dist: 2.4, y: 1.02, fly: true, slow: .5, lights: t => [{ p: at(0, 0, -.2), r: .55, c: [.03, .12, .17] }, ...sparks(t, 14, .36, -.35, .45, .016, [[.5, .85, 1], [.8, 1, 1]], .18)] };
  }
  function clockHelm() {
    const M = start(), { g, part } = M, core = part(), tick = t => floor(t) + ramp(t % 1, 0, .16);
    dome(g, core, 'copper', FACE); band(g, core, 'bronze', .217, -.03, .012); band(g, core, 'bronze', .198, -.165, .014); band(g, core, 'bronze', .2, .11, .009); studs(g, core, 'gold', .224, -.03, 20, .007); studs(g, core, 'gold', .207, .11, 16, .006);
    const face = at(0, .03, .222); g.lathe([[.105, -.02], [.108, .004], [.1, .012], [.094, .006], null, [.094, .004], [.0001, .006]], o('wool2', core, { at: face, q: FLAT, seg: 34 })); g.ring(.102, .011, o('gold', core, { at: add(face, [0, 0, .008]), q: FLAT, seg: 36 })); each(12, (i, a) => g.box(.006, i % 3 ? .012 : .022, .004, .001, o('black', core, { at: add(face, [.079 * sin(a), .079 * cos(a), .008]), q: qAx(0, 0, 1, -a) })));
    const hand = (turn, L, w, m, z) => { const b = part(face, t => ({ q: qAx(0, 0, 1, -turn(t)) })); g.box(w, L, .004, .0015, o(m, b, { at: add(face, [0, L * .38, z]) })); return b; }; hand(t => .9 + t * .05, .062, .011, 'black', .012); hand(t => t * .6, .088, .007, 'black', .016); g.ball(.009, o('gold', hand(t => tick(t) * TAU / 12, .096, .003, 'ruby', .02), { at: add(face, [0, 0, .02]) }));
    const spin = (p, axis, f) => part(p, t => ({ q: qAx(...axis, f(t)) }));
    both(k => [[.03, -.01, .085, 12, 'gold', 'ruby', t => tick(t) * TAU / 12], [.155, -.075, .052, 8, 'bronze', 'gold', t => .2 - tick(t) * TAU / 8], [-.085, -.085, .052, 8, 'steel', 'bronze', t => .1 - tick(t) * TAU / 8]].forEach(([y, z, R, n, m, hub, f]) => { const p = at(k * .235, y, z); gear(g, spin(p, [1, 0, 0], f), m, p, R, n, qAx(0, 0, 1, PI / 2 * k), hub); }));
    const top = at(0, .285, 0); g.rod(at(0, .21, 0), top, .012, o('bronze', core)); gear(g, spin(top, [0, 1, 0], t => t * .9), 'gold', top, .1, 14, ID, 'sapphire'); both(k => { g.rod(at(k * .1, .17, -.1), at(k * .115, .31, -.12), .018, o('copper', core)); g.ring(.02, .006, o('gold', core, { at: at(k * .115, .318, -.12), seg: 16 })); });
    const swing = part(at(0, -.05, .225), t => ({ q: qAx(0, 0, 1, .5 * sin(t * PI)) })); g.rod(at(0, -.06, .235), at(0, -.2, .235), .004, o('gold', swing)); g.ball([.026, .026, .01], o('gold', swing, { at: at(0, -.21, .235) })); g.ball(.012, o('ruby', swing, { at: at(0, -.21, .238) }));
    return { ...M, bob: .01, sway: .7, dist: 2.15, y: .97, lights: t => Array.from({ length: 8 }, (_, i) => { const x = (t * .5 + i / 8) % 1, k = i % 2 ? 1 : -1; return { p: at(k * (.115 + .05 * x), .33 + .25 * x, -.12), r: .03 + .07 * x, c: mul([.3, .3, .32], (1 - x) * min(1, x * 6)) }; }) };
  }
  function forestHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'bark', FACE, { opening: .76, cut: .03 }); inside(g, core);
    each(18, (i, a) => { if (front(a) < .8) return; tube(g, core, i % 2 ? 'wood2' : 'bark', u => { const y = -.17 + .33 * u; return onRing(a + .12 * sin(u * 5 + i), faceR(y), y); }, .011, .005, 12, 6); });
    for (let r = 0; r < 3; r++) each(18 - r * 4, (i, a) => { const b = a + r * .2, flat = [sin(b), 0, cos(b)]; blade(g, core, (i + r) % 2 ? 'leaf' : 'leaf2', onRing(b, [.212, .185, .115][r], [.035, .115, .18][r]), add(mul(flat, .65), [.25 * cos(i), .35, 0]), .085, .052, norm(add(flat, [0, .25 + r * .3, 0])), .03, 5); });
    both(k => {   // antlers that grow flowers
      const A = u => at(k * (.1 + .22 * sin(u * 1.7)), .15 + .34 * u, -.02 - .1 * sin(u * 2)); tube(g, core, 'wood', A, .025, .006, 20, 8, 4); [[.28, .13, .5], [.5, .13, .75], [.72, .1, 1]].forEach(([u, L, up], i) => { const p = A(u), e = add(p, [k * (i % 2 ? .04 : -.02), L * up, L]); tube(g, core, 'wood', v => add(mix(p, e, v), [0, .02 * sin(v * PI), 0]), .014, .004, 8, 7); });
      [A(1), add(A(.5), [k * .04, .0975, .13])].forEach((p, i) => { const b = part(p, t => { const s = .72 + .28 * sin(t * 1.1 + i * 1.5 + k); return { s: [s, 1, s], q: qAx(0, 1, 0, .4 * sin(t * .7 + i)) }; }); each(6, (j, a) => blade(g, b, 'petal', p, [sin(a), .55, cos(a)], .055, .034, [0, 1, 0], -.01, 5)); g.ball(.012, o('holy', b, { at: add(p, [0, .012, 0]), seg: 10, n: 7 })); });
    });
    for (let i = 0; i < 5; i++) { const R = .33 + .03 * (i % 2), b = part(C, t => { const x = (t * .13 + i / 5) % 1, a = i * 1.3 + x * 5; return { p: [R * sin(a), .4 - .85 * x, R * cos(a)], q: qMul(qAx(0, 1, 0, a * 2), qAx(1, 0, 0, sin(t * 2 + i) * .9)), s: size(max(.001, sin(x * PI)) ** .4) }; }); blade(g, b, i % 2 ? 'leaf' : 'leaf2', at(-.02, 0, 0), [1, 0, 0], .055, .032, [0, 1, 0], .01, 5); }
    eyes(M, 'leaf2', .06, -.03, .172, [.023, .013, .01], .12, 4.4);
    return { ...M, bob: .014, sway: .5, dist: 2.3, y: 1.03, lights: t => [...pair(k => ({ p: at(k * .06, -.03, .18), r: .07, c: [.2, .4, .05] })), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.1 + t * (.25 + .05 * (i % 3)); return { p: at((.3 + .1 * sin(t * .6 + i)) * sin(a), .06 + .3 * sin(t * .5 + i * 1.7), .34 * cos(a)), r: .024 * (.5 + .5 * sin(t * 2.6 + i * 2)), c: [.85, 1, .35] }; })] };
  }
  function phoenixHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'gold', FACE, { opening: .76, cut: .03 }); inside(g, core); band(g, core, 'ruby', .218, .034, .009);
    for (let r = 0; r < 3; r++) each(20 - r * 3, (i, a) => { const b = a + r * .16, flat = [sin(b), 0, cos(b)]; if (cos(b) > .66 && r < 2) return; blade(g, core, ['flame3', 'flame', 'gold'][(i + r) % 3], onRing(b, [.213, .2, .15][r], [0, .075, .14][r] + .035), add(mul(flat, .3), [0, -1, 0]), .085, .06, flat, .012, 5); });
    g.surf(12, 10, (u, v) => { const a = (u - .5) * 2.6, w = .05 * Math.pow(1 - v, .7) + .001; return at(w * sin(a), .085 - .12 * v * v + .03 * cos(a) * (1 - v), .2 + .12 * v); }, o('gold', core)); both(k => g.ball([.02, .012, .01], o('flame2', core, { at: at(k * .085, .09, .198), q: qEul(-.1, k * .5, k * .35), seg: 12, n: 7 })));
    both(k => [[.06, .75, .27, -.1, 1.25, .16, .4, 14, .3, 0], [-.05, -.1, .17, -1.15, .05, .12, .28, 10, .26, .7]].forEach(([y, arm, reach, from, to, f0, f1, n, amp, late]) => { const b = part(at(k * .19, y, -.08), t => ({ q: flap(k, t, amp, 2.7, late) })); wing(g, b, k, [.19, y, -.08], { arm, reach, from, to, f0, f1, n, wide: .06, m: ['flame3', 'flame'], m2: ['flame2', 'flame'], bone: 'gold', gem: 'ruby' }); }));
    for (let i = 0; i < 6; i++) {   // a crest of fire
      const phi = .3 - i * .3, p = at(0, .215 * cos(phi), .21 * sin(phi)), d = [0, cos(phi) + .25, sin(phi) - .55], small = abs(i - 1.5), b = part(p, t => ({ q: qMul(qAx(1, 0, 0, .16 * sin(t * 3.4 - i * .7)), qAx(0, 0, 1, .14 * sin(t * 2.7 - i * .8))), s: [1, 1 + .1 * sin(t * 7 - i), 1] }));
      blade(g, b, 'flame3', p, d, .26 - small * .025, .08, [1, 0, 0], 0); both(k => blade(g, b, 'flame', add(p, [k * .008, 0, 0]), add(d, [k * .16, 0, .05]), .2 - small * .02, .055, [1, 0, .4 * k], 0)); blade(g, b, 'flame2', add(p, [0, 0, .006]), d, .13, .034, [.5, 0, 1], 0);
    }
    return { ...M, bob: .032, sway: .3, dist: 2.7, y: 1.0, fly: true, slow: .8, lights: t => [{ p: at(0, .05, -.25), r: .75 + .05 * sin(t * 5.4), c: [.3, .09, .015] }, { p: at(0, .3, -.1), r: .3 + .03 * sin(t * 9), c: [.4, .16, .03] }, ...sparks(t, 22, .55, -.45, .6, .022, [[1, .55, .12], [1, .82, .35], [1, .28, .06]], .3)] };
  }
  function moonHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'night', FACE, { opening: .72, cut: .03 }); inside(g, core); band(g, core, 'silver', .218, .034, .01); band(g, core, 'silver', .198, -.168, .009);
    for (let i = 0; i < 34; i++) { const a = .9 + i * 2.4, y = -.12 + .3 * ((i * .618) % 1); if (cos(a) > .7 && y < .05) continue; g.ball(.0025 + .003 * ((i * .37) % 1), o('star', core, { at: onRing(a, faceR(y) + .001, y), seg: 7, n: 5 })); }
    both(k => { tube(g, core, 'silver', u => at(k * (.005 + .16 * u), .03 + .075 * sin(u * 2.2), .228 - .085 * u * u), .011, .004, 12, 7); plate(g, core, 'silver', .221, k * .7, k * .8, .02, -.168, .1); });
    const big = part(at(0, .1, -.25), t => ({ q: qAx(0, 0, 1, .12 * sin(t * .8)) })); g.surf(40, 10, (u, v) => { const a = -2.35 + u * 4.7, w = .062 * max(0, sin(u * PI)) ** .8 + .001, p = v * TAU, r = .31 + w * cos(p); return at(r * sin(a), .1 - r * cos(a), -.25 + w * .55 * sin(p)); }, o('moon', big)); both(k => { g.rod(at(k * .22, .318, -.25), at(k * .22, .22, -.25), .002, o('silver', big)); crystal(g, big, ['star'], at(k * .22, .2, -.25), .012, .026, [0, 1, 0], 1); });
    for (let i = 0; i < 5; i++) {   // the phases of the moon, one behind the other
      const p = at(0, -.03, .37), b = part(C, t => ({ q: qMul(qAx(1, 0, 0, .2), qAx(0, 1, 0, t * .55 + i * TAU / 5)), p: [0, .02 * sin(t * 1.4 + i), 0] })); g.ball(.03, o('space', b, { at: p, seg: 18, n: 12 }));
      if (i) g.surf(14, 10, (u, v) => { const a = (-.5 + u * i / 4) * PI, e = (v - .5) * PI; return add(p, [.0312 * cos(e) * sin(a), .0312 * sin(e), .0312 * cos(e) * cos(a)]); }, o('moon', b));
    }
    g.ball([.018, .018, .01], o('moon', core, { at: at(0, .098, .212) })); eyes(M, 'bolt', .06, -.028, .172, [.027, .009, .01], -.1, 5);
    return { ...M, bob: .022, sway: .4, dist: 2.35, y: .97, fly: true, slow: .45, lights: t => [{ p: at(0, .08, -.3), r: .62, c: [.15, .17, .27] }, ...Array.from({ length: 12 }, (_, i) => ({ p: at(.52 * sin(i * 2.39) * (.7 + .3 * ((i * .37) % 1)), -.35 + .075 * i, -.25 + .15 * cos(i * 2.39)), r: .026 * max(0, sin(t * 1.3 + i * 1.9)), c: [.85, .9, 1] }))] };
  }
  function sunHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'gold', FACE, { opening: .74, cut: .03 }); inside(g, core); band(g, core, 'platinum', .218, .034, .01); each(26, (i, a) => { if (front(a) > .8) tube(g, core, 'platinum', u => onRing(a, faceR(.02 - .18 * u) + .002, .02 - .18 * u), .0035, .002, 6, 5); });
    each(13, (i, a) => { if (cos(a) < -.2) return; const p = onRing(a, .216, .05); spike(g, core, i % 2 ? 'holy' : 'gold', p, add(p, [sin(a) * .05, i % 2 ? .13 : .2, cos(a) * .05]), .018); });
    both(k => { plate(g, core, 'platinum', .221, k * .72, k * .83, .02, -.17, .1); tube(g, core, 'platinum', u => at(k * (.005 + .16 * u), .02 + .05 * u, .232 - .075 * u * u), .012, .005, 10, 7); });
    const O = at(0, .05, -.17), ray = (r, a, z = 0) => add(O, [r * sin(a), r * cos(a), z]);
    const inner = part(O, t => ({ q: qAx(0, 0, 1, t * .22), s: size(1 + .03 * sin(t * 2)) })), outer = part(O, t => ({ q: qAx(0, 0, 1, -t * .14), s: size(1 + .03 * sin(t * 2 + 2)) }));
    each(16, (i, a) => { if (i % 2) g.surf(8, 4, (u, v) => add(ray(.27 + .145 * u, a + .05 * sin(u * 6), .006 * sin(v * PI)), [cos(a) * (v - .5) * .05 * (1 - u), -sin(a) * (v - .5) * .05 * (1 - u), 0]), o('holy', inner)); else spike(g, inner, 'gold', ray(.27, a), ray(.4, a), .022); }); each(24, (i, a) => spike(g, outer, i % 2 ? 'flame' : 'flame2', ray(.3, a, -.02), ray(i % 2 ? .45 : .5, a, -.02), .012));
    g.ring(.275, .013, o('gold', core, { at: O, q: FLAT, seg: 56 })); g.ring(.25, .005, o('platinum', core, { at: O, q: FLAT, seg: 50 }));
    const orb = at(0, .35, 0), sun = part(orb, t => ({ q: qAx(0, 1, 0, t * .8), p: [0, .018 * sin(t * 1.9), 0] })); g.ball(.048, o('holy', sun, { at: orb, seg: 20, n: 14 })); each(8, (i, a) => spike(g, sun, 'flame2', add(orb, [.05 * sin(a), 0, .05 * cos(a)]), add(orb, [.092 * sin(a), i % 2 ? .012 : -.012, .092 * cos(a)]), .012)); eyes(M, 'holy', .06, -.03, .172, [.03, .012, .01], .1, 4.7);
    return { ...M, bob: .024, sway: .35, dist: 2.6, y: .97, fly: true, slow: .5, lights: t => [{ p: O, r: .8 + .04 * sin(t * 2), c: [.32, .2, .04] }, { p: add(orb, [0, .018 * sin(t * 1.9), 0]), r: .2 + .02 * sin(t * 4), c: [.85, .6, .2] }, { p: at(0, -.03, .18), r: .11, c: [.4, .3, .1] }, ...sparks(t, 12, .5, -.4, .55, .018, [[1, .85, .4], [1, .65, .2]], .16)] };
  }
  function galaxyHelm() {
    const M = start(), { g, part } = M, core = part();
    dome(g, core, 'space', FACE, { opening: .74, cut: .03 }); inside(g, core, 'space'); band(g, core, 'amethyst', .218, .034, .008); band(g, core, 'amethyst', .197, -.168, .007);
    for (let i = 0; i < 90; i++) { const y = -.14 + .36 * i / 90, a = i % 2 ? i * 2.39996 : y * 26 + (i % 4) * 1.57 + .15 * sin(i); if (cos(a) > .7 && y < .05) continue; g.ball(.0026 + .0048 * ((i * .37) % 1) ** 2, o(['star', 'violet', 'bolt', 'star'][i % 4], core, { at: onRing(a, faceR(y) + .001, y), seg: 6, n: 5 })); }
    both(k => { plate(g, core, 'amethyst', .221, k * .72, k * .78, .02, -.168, .1); tube(g, core, 'amethyst', u => at(k * (.004 + .15 * u), .01 + .06 * u, .23 - .07 * u * u), .009, .003, 10, 7); });
    const T1 = qEul(.3, 0, .32), T2 = qEul(.18, 0, -.42), orbit = (T, speed, off) => part(C, t => ({ q: qMul(T, qAx(0, 1, 0, t * speed + off)) }));
    [[.35, T1, .35, 100, .05, ['star', 'violet', 'petal']], [.43, T2, -.25, 110, .06, ['bolt', 'star', 'iris']]].forEach(([R, T, speed, n, w, m]) => { const b = orbit(T, speed, 0); for (let i = 0; i < n; i++) g.ball(.0034 + .006 * ((i * .618) % 1) ** 3, o(m[i % 3], b, { at: onRing(i * 2.39996, R + w * (((i * .754) % 1) - .5), .012 * sin(i * 5)), seg: 6, n: 4 })); });
    const planet = (R, T, speed, off, r, m, more) => { const b = orbit(T, speed, off), p = onRing(0, R); g.ball(r, o(m, b, { at: p, seg: 20, n: 14 })); if (more) more(b, p); };
    planet(.35, T1, .7, 0, .034, 'hair', (b, p) => { for (const [a, w] of [[.052, .006], [.066, .004]]) g.ring(a, w, o('bone', b, { at: p, q: qEul(.5, 0, .3), s: [1, .25, 1], seg: 30, n: 5 })); }); planet(.35, T1, .7, 2.6, .019, 'mars');
    planet(.43, T2, -.5, 1, .027, 'earth', (b, p) => { for (let i = 0; i < 5; i++) g.ball([.012, .009, .012], o('leaf', b, { at: add(p, mul(norm([sin(i * 2.4), .5 * cos(i * 3), cos(i * 2.4)]), .0175)), seg: 8, n: 6 })); g.ball(.007, o('moon', b, { at: add(p, [.045, .012, 0]), seg: 9, n: 7 })); }); planet(.43, T2, -.5, 4, .022, 'amethyst');
    const top = at(0, .36, 0), hole = part(top, t => ({ q: qMul(qAx(1, 0, 0, .35), qAx(0, 1, 0, t * 2.2)), p: [0, .015 * sin(t * 1.6), 0] })); g.ball(.036, o('pupil', hole, { at: top, seg: 18, n: 12 })); g.surf(46, 4, (u, v) => { const a = u * TAU * 2, r = .05 + .05 * u + v * .012; return add(top, [r * sin(a), .002 * sin(v * PI), r * cos(a)]); }, o('flame2', hole)); g.ring(.046, .004, o('holy', hole, { at: top, seg: 30 }));   // a black hole for a crown
    eyes(M, 'violet', .06, -.028, .172, [.03, .012, .01], .2, 4.9);
    return { ...M, bob: .026, sway: .35, dist: 2.45, y: 1.0, fly: true, slow: .45, lights: t => { const x = (t % 3.8) / .7, l = [{ p: at(0, .05, -.25), r: .75, c: [.12, .05, .24] }, { p: at(.2, -.1, -.2), r: .5, c: [.03, .07, .18] }, { p: top, r: .17, c: [.6, .35, .1] }, { p: at(0, -.03, .18), r: .12, c: [.25, .1, .42] }]; if (x < 1) for (let i = 0; i < 9; i++) { const y = x - i * .03; l.push({ p: at(-.6 + 1.25 * y, .5 - .4 * y, -.1), r: .03 * (1 - i / 9), c: mul([1, 1, 1], (1 - i / 9) * sin(x * PI)) }); } return l; } };
  }
  /* Diamond Seraph: six wings (the seraphim of Isaiah 6), wheels full of eyes (Ezekiel 1), a crown and a halo */
  function seraph() {
    const M = start(), { g, part } = M, core = part();
    facets(g, core, ['diamond', 'diamond2', 'diamond', 'diamond3', 'diamond4'], [ringRow(16, .17, -.18), ringRow(16, .212, -.11, 1), ringRow(16, .222, -.02), ringRow(16, .212, .07, 1), ringRow(16, .17, .15), ringRow(16, .095, .212, 1), ringRow(16, .006, .248)], v => v[1] < .03 && abs(atan2(v[0], v[2])) < .7);
    g.lathe([[.16, -.17], [.2, -.1], [.208, 0], [.19, .08], [.12, .17], [.001, .22]], o('black', core, { at: C, arc: [PI * .42, PI * 1.58] }));
    band(g, core, 'gold', .222, .035, .012); band(g, core, 'gold', .172, -.18, .012);
    both(k => { g.rod(at(k * .152, .03, .166), at(k * .112, -.175, .13), .011, o('gold', core)); g.rod(at(k * .15, .035, .17), at(.001, 0, .23), .01, o('gold', core)); });
    g.ball([.024, .036, .016], o('sapphire', core, { at: at(0, .09, .212), q: qEul(-.4) })); eyes(M, 'holy', .06, -.025, .15, [.034, .016, .01], .14, 4.3);
    const W = [{ root: [.17, .1, -.1], arm: 1.15, reach: .2, from: .35, to: 1.4, f0: .15, f1: .33, amp: .14, late: .5, n: 11 }, { root: [.2, 0, -.112], arm: .22, reach: .24, from: -1.35, to: .12, f0: .15, f1: .33, amp: .36, late: 0, n: 13 }, { root: [.16, -.1, -.124], arm: -.8, reach: .16, from: -1.75, to: -.85, f0: .13, f1: .27, amp: .2, late: 1.0, n: 10 }];
    both(k => W.forEach(w => { const b = part(at(k * w.root[0], w.root[1], w.root[2]), t => ({ q: flap(k, t, w.amp, 3.4, w.late) })); wing(g, b, k, w.root, { ...w, m: ['feather'], m2: ['white', 'feather'], quill: 'gold', bone: 'gold', gem: 'sapphire' }); }));
    [[.33, .42, .75, 10, 0], [.4, 1.2, -.5, 12, 1]].forEach(([R, tilt, speed, n, i]) => {
      const b = part(C, t => ({ q: qMul(qMul(qAx(0, 1, 0, t * speed * .45 + i), qAx(i ? 1 : 0, 0, i ? 0 : 1, tilt)), qAx(0, 1, 0, t * speed)) }));
      g.ring(R, .011, o('gold', b, { at: C, seg: 56, n: 8 })); g.ring(R - .022, .004, o('platinum', b, { at: C, seg: 48 }));
      each(n, (j, a) => { const q = qEul(0, a), out = d => onRing(a, R + d); g.ball([.042, .027, .015], o('white', b, { at: out(.009), q, seg: 16, n: 8 })); g.ball([.018, .018, .009], o('iris', b, { at: out(.022), q, seg: 12, n: 6 })); g.ball([.008, .008, .005], o('pupil', b, { at: out(.031), q, seg: 8, n: 6 })); g.ring(.039, .0055, o('gold', b, { at: out(.01), q: qMul(q, FLAT), s: [1.12, 1, .72], seg: 18 })); });
    });
    const top = part(at(0, .36, 0), t => ({ q: qMul(qAx(0, 0, 1, .08 * sin(t * 1.4)), qAx(0, 1, 0, -t * .9)), p: [0, .024 * sin(t * 2.6), 0] })); crown(g, top, 'gold', .33, .095, ['sapphire', 'ruby']);
    const O = at(0, .06, -.2), halo = part(O, t => ({ q: qAx(0, 0, 1, t * .25), s: [1 + .025 * sin(t * 2), 1 + .025 * sin(t * 2), 1] })); g.ring(.33, .007, o('holy', halo, { at: O, q: FLAT, seg: 56 })); each(24, (i, a) => { const p = r => add(O, [r * sin(a), r * cos(a), 0]); spike(g, halo, 'holy', p(.345), p(i % 2 ? .385 : .45), .006, .001); });
    return { ...M, bob: .032, sway: .28, dist: 3.1, y: .99, fly: true, lights: t => [{ p: at(0, .05, -.3), r: .75 + .04 * sin(t * 3.4), c: [.2, .24, .36] }, ...sparks(t, 16, .6, -.5, .6, .03, [[1, .86, .5], [.6, .85, 1], [1, .86, .5]]), { p: at(.12 * sin(t * 1.7), .14, .24), r: .06 * max(0, sin(t * 2.1)), c: [1, 1, 1] }] };
  }

  return { C, kit: { start, o, at, onRing, each, both, band, spike, tube, blade, crystal, gear },   // kit: for tools/stations.js
    make: [strawHat, woolCap, bucket, wolfHood, leatherCap, scoutCap, bellHat, viking, gladiator, ironHelm, samurai, greatHelm, ramHelm, ravenHelm, captainHelm, dragonHelm, lionHelm, valkyrie, iceHelm, lavaHelm,
    goldenHelm, stormHelm, tideHelm, clockHelm, forestHelm, phoenixHelm, moonHelm, sunHelm, galaxyHelm, seraph] };
})();
