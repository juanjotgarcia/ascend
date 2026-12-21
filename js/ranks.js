/* GALEO — the Path to King: 11 ranks and 30 helmets. The helmets are built in helmets.js (same order as here) and shown by
   helm.js: Helm.img() is a picture, Helm.stage() the one that moves. Levels and XP are counted in store.js. */

const RANKS = [
  { lvl: 1,  title: 'Farmhand',       desc: 'Up before the sun, working the land. Every king starts here.', ref: '1 Samuel 16:11', verse: 'There remaineth yet the youngest, and, behold, he keepeth the sheep.' },
  { lvl: 3,  title: 'Villager',       desc: 'Known in the village for showing up. Discipline is becoming habit.', ref: 'Zechariah 4:10', verse: 'For who hath despised the day of small things?' },
  { lvl: 5,  title: 'Squire',         desc: 'Serving, learning, carrying the load. Your first real gear.', ref: 'Proverbs 22:29', verse: 'Seest thou a man diligent in his business? he shall stand before kings.' },
  { lvl: 8,  title: 'Militiaman',     desc: 'Ready to stand when called. Iron on the head, iron in the will.', ref: 'Nehemiah 4:17', verse: 'Every one with one of his hands wrought in the work, and with the other hand held a weapon.' },
  { lvl: 11, title: 'Soldier',        desc: 'Trained, tested and dependable under pressure.', ref: '2 Timothy 2:3', verse: 'Thou therefore endure hardness, as a good soldier of Jesus Christ.' },
  { lvl: 15, title: 'Knight',         desc: 'Strength with honor. You protect what matters.', ref: 'Ephesians 6:17', verse: 'And take the helmet of salvation, and the sword of the Spirit, which is the word of God.' },
  { lvl: 20, title: 'Knight-Captain', desc: 'Others follow your example. Leading by doing.', ref: 'Psalm 18:35', verse: 'Thou hast also given me the shield of thy salvation: and thy right hand hath holden me up.' },
  { lvl: 25, title: 'Champion',       desc: 'Proven in many battles. Your mastery is visible.', ref: '1 Corinthians 9:25', verse: 'Every man that striveth for the mastery is temperate in all things.' },
  { lvl: 30, title: 'Lord',           desc: 'Trusted with much, because you were faithful in little.', ref: 'Psalm 28:7', verse: 'The LORD is my strength and my shield; my heart trusted in him, and I am helped.' },
  { lvl: 40, title: 'Prince',         desc: 'Royalty shows in discipline, humility and courage.', ref: 'Psalm 84:11', verse: 'For the LORD God is a sun and shield: the LORD will give grace and glory.' },
  { lvl: 50, title: 'King',           desc: 'Faithful to the end. The crown is yours.', ref: 'Revelation 2:10', verse: 'Be thou faithful unto death, and I will give thee a crown of life.' },
];
/* [level, name, what it does] */
const HELMETS = [
  [1, 'Straw hat', 'A butterfly keeps it company.'],
  [2, 'Wool cap', 'The pompom never sits still.'],
  [3, 'Wooden bucket', 'Something is growing under the lid.'],
  [4, 'Wolf hood', 'Its ears hear everything. Sometimes it growls.'],
  [5, 'Leather cap', 'The flaps and straps swing as it sways.'],
  [6, 'Scout cap', 'A long feather in your color.'],
  [7, 'Bell hat', 'Eight bells ring, one after another.'],
  [8, 'Viking helmet', 'Big horns and two golden braids.'],
  [10, 'Gladiator', 'Two doors of bronze. Someone looks out.'],
  [11, 'Iron helm', 'The visor slams down, glints and lifts again.'],
  [13, 'Samurai', 'A golden moon and plates tied in your color.'],
  [15, 'Great helm', 'Ribbons in your color fly behind it.'],
  [17, 'Ram', 'It lowers its horns and charges.'],
  [18, 'Raven', 'Black wings. It calls twice.'],
  [20, 'Captain', 'The plume waves in your color.'],
  [22, 'Dragon', 'Stand back when it opens its jaws.'],
  [24, 'Lion', 'Its mane opens when it roars.'],
  [25, 'Valkyrie', 'Four silver wings lift it off the ground.'],
  [27, 'Ice', 'Crystals circle it and never melt.'],
  [28, 'Lava', 'The rock breathes, and fire shows through.'],
  [30, 'Golden crown', 'A crown floats above it and three jewels follow.'],
  [32, 'Storm', 'Lightning jumps between its horns.'],
  [34, 'Tide', 'Fish swim around it on ribbons of water.'],
  [36, 'Clockwork', 'Every gear turns, second by second.'],
  [38, 'Forest', 'Flowers open on its antlers.'],
  [40, 'Phoenix', 'It flies on wings of fire.'],
  [42, 'Moon', 'Every phase of the moon goes around it.'],
  [44, 'Sun crown', 'A small sun shines above its rays.'],
  [47, 'Galaxy', 'Planets orbit it, under a black hole.'],
  [50, 'Diamond Seraph', 'Six wings, wheels full of eyes, a crown and a halo.'],
].map(([lvl, name, does]) => ({ lvl, name, does }));
const lastReached = (list, lvl) => { let i = 0; list.forEach((x, j) => { if (lvl >= x.lvl) i = j; }); return i; };
const rankIndex = lvl => lastReached(RANKS, lvl), helmIndex = lvl => lastReached(HELMETS, lvl);

/* ---------- The level card: Today and the top of the path ----------
   The helmet (tap it or turn it), and under it who you are and how far the next level is. */
function levelPlate(li) {
  const day = xpOnDay(today()), worn = helmThemeWorn();
  return `<span class="lvl-name"><b>${worn != null ? helmMark(worn) : ''}${esc(li.title)}</b><span>Level ${li.lvl}</span></span>
      <span class="lvl-bar"><i style="transform:translateX(${(Math.min(1, li.pct) * 100 - 100).toFixed(2)}%)"></i></span>
      <span class="lvl-sub"><span>${fmtN(li.need - li.into)} XP to level ${li.lvl + 1}</span>${day ? `<span class="gold">+<span data-count="${day}" data-ck="xpday">${fmtN(day)}</span> <span>today</span></span>` : ''}</span>`;
}
function fireButton() {
  const st = streak(); return st ? `<button class="lvl-fire" data-act="fireInfo" aria-label="${st}-day streak">${Fire.html(st)}<b data-count="${st}" data-ck="streak">${st}</b></button>` : '';
}
function levelCard() {
  const li = levelInfo(), h = helmThemeWorn() ?? helmIndex(li.lvl);   // a helmet theme puts its own helmet on Today
  return `<section class="level" data-key="level">
    ${Helm.stage(h, 'today', HELMETS[h].name)}
    <button class="lvl" data-go="path" aria-label="Level ${li.lvl}, view path">${levelPlate(li)}</button>
  </section>`;
}
/* ---------- Path to King ----------
   A road you climb from the bottom: every helmet stands in its own place (icons/path/N.webp, made by tools/stations.js),
   a gate opens every rank and the levels in between are stones on the road. Everything is a picture except the helmet you
   wear now. Each row draws only its own piece of road and is skipped by the browser while it is off screen
   (content-visibility), so thirty places cost as much as the three you see. */
const placePic = (i, inner) => `<span class="place"><img src="icons/path/${i}.webp" width="480" height="384" alt="" loading="lazy" decoding="async">${inner}</span>`;

/* The road of one row, in % of the row. It comes up from the middle of the bottom edge to the plinth standing at (x, y),
   and leaves from its side through the middle of the top edge, so every piece meets the next one. Nothing is drawn under
   the plinth: the places still to earn are see-through. */
const ROAD = {
  up: (x, y) => x === 50 ? [[50, 100], [50, 90], [50, 80], [50, y]] : [[50, 100], [50, 98], [50, 96], [50, 94]],
  out: (x, y) => x === 50 ? [[50, y], [50, y * .7], [50, y * .3], [50, 0]] : [[x + (50 - x) * 1.48, y], [x + (50 - x) * 2.1, y - 4], [50, y * .5], [50, 0]],
  at(p, t) { const m = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], a = m(p[0], p[1]), b = m(p[1], p[2]), c = m(p[2], p[3]), d = m(a, b), e = m(b, c), f = m(d, e); return { p: f, part: [p[0], a, d, f] }; },   // a point of the curve, and the curve up to it
  d: p => `M${p[0]}C${p.slice(1).join(' ')}`.replace(/\d+\.\d+/g, v => (+v).toFixed(1)),
};
const CLIMB = .72;   // how much of the way between two helmets is in the row of the lower one
/* curves: the pieces of road in this row · done: how much of each one is behind you, 0 to 1 */
const roadSVG = (curves, done) => `<svg class="road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${curves.map(c => `<path class="rd" d="${ROAD.d(c)}"/>`).join('')}${curves.map((c, i) => done[i] > 0 ? `<path class="rg" d="${ROAD.d(done[i] >= 1 ? c : ROAD.at(c, done[i]).part)}"/>` : '').join('')}</svg>`;

function viewPath() {
  const li = levelInfo(), hi = helmIndex(li.lvl), last = HELMETS.length - 1, rows = [];
  // How far you are between helmet i and the next one
  const way = i => i < hi ? 1 : i > hi || i === last ? 0 : Math.min(1, (li.lvl - HELMETS[i].lvl + li.pct) / (HELMETS[i + 1].lvl - HELMETS[i].lvl)), cap = v => Math.max(0, Math.min(1, v));
  HELMETS.forEach((h, i) => {
    const rank = RANKS.find(r => r.lvl === h.lvl), me = i === hi, x = me ? 50 : i % 2 ? 69 : 31, y = me ? 74 : 76, before = i ? way(i - 1) : 1, now = way(i);
    if (rank) rows.push(`<div class="gate ${li.lvl >= rank.lvl ? 'open' : ''}">${roadSVG([[[50, 100], [50, 70], [50, 30], [50, 0]]], [before > CLIMB ? 1 : 0])}<span><b>${esc(rank.title)}</b><small>Level ${rank.lvl}</small></span></div>`);
    const up = ROAD.up(x, y), out = ROAD.out(x, me ? 24 : y), stones = [];
    const stone = (lvl, c, t) => { const [a, b] = ROAD.at(c, t).p; stones.push(`<i class="stone ${li.lvl >= lvl ? 'on' : ''}" style="left:${a.toFixed(1)}%;top:${b.toFixed(1)}%">${lvl}</i>`); };
    if (i < last) for (let l = h.lvl + 1, n = HELMETS[i + 1].lvl - h.lvl; l < h.lvl + n; l++) stone(l, out, .3 + .42 * (l - h.lvl - 1));   // at most two stones between helmets
    const road = roadSVG(i < last ? [up, out] : [up], [cap((before - CLIMB) / (1 - CLIMB)), cap(now / CLIMB)]);
    rows.push(me ? `<section class="spot me" data-key="spot${i}">${road}${stones.join('')}
      ${placePic(i, Helm.stage(i, 'path', h.name))}<div class="lvl">${levelPlate(li)}</div></section>`
      : `<button class="spot ${i % 2 ? 'r' : 'l'} ${i > hi ? 'off' : ''} ${i === hi + 1 ? 'next' : ''}" data-key="spot${i}" data-act="helmInfo" data-i="${i}">${road}${stones.join('')}
      ${placePic(i, Helm.img(i, 120))}<span class="spot-t"><b>${esc(h.name)}</b><span>Level ${h.lvl}</span>${i === hi + 1 ? `<span class="gold">${fmtN(xpForLevel(h.lvl) - li.xp)} XP away</span>` : ''}</span></button>`);
  });
  return `
  <header class="today-head path-head"><button class="round-btn glass" data-go="me" aria-label="Back">${icon('left')}</button><p class="title">Path to King</p>${fireButton()}</header>
  <div class="climb">
    <p class="climb-end">${hi === last ? '<span class="gold">You reached the summit. Long live the King.</span>' : '<span>The summit</span>'}</p>
    ${rows.reverse().join('')}
    <p class="climb-end">Earn XP from workouts, habits, missions, water, food and skills to climb.</p>
    <div class="climb-go"><button data-act="pathMe" aria-label="Back to your helmet">${Helm.img(hi, 44)}</button></div>
  </div>`;
}
/* After a render: the screen opens where you are, and your helmet, small, takes you back there from far away */
const PathView = {
  io: null,
  sync(opening) {
    if (this.io) this.io.disconnect(); const me = route === 'path' && document.querySelector('#view .spot.me'); if (!me) return;
    if (opening) me.scrollIntoView({ block: 'center' });
    this.io = this.io || new IntersectionObserver(es => { const e = es[es.length - 1], go = document.querySelector('#view .climb-go'); if (go) go.classList.toggle('on', !e.isIntersecting); });
    this.io.observe(me);
  },
  back() { const me = document.querySelector('#view .spot.me'); if (me) me.scrollIntoView({ block: 'center', behavior: Gfx.motion() ? 'smooth' : 'auto' }); },
};
function helmSheet(i) {
  const h = HELMETS[i], r = RANKS[rankIndex(h.lvl)], li = levelInfo(), mine = li.lvl >= h.lvl, first = r.lvl === h.lvl;
  return `<div class="center-t helm-sheet">
    ${placePic(i, Helm.stage(i, 'new', h.name))}
    <p class="eyebrow ${mine ? 'gold' : ''}">${mine ? 'Unlocked' : `Unlocks at level ${h.lvl}`}</p>
    <h2>${esc(h.name)}</h2><p class="muted">${esc(h.does)}</p>
    ${first ? `<p class="mt"><b>${esc(r.title)}.</b> <span>${esc(r.desc)}</span></p>` : ''}
    ${first && faithOn() ? `<p class="verse-text small mt">“${esc(r.verse)}”</p><p class="verse-ref">${esc(r.ref)}</p>` : ''}
    ${mine ? '' : `<p class="small muted mt">${fmtN(xpForLevel(h.lvl) - li.xp)} XP to go</p>`}
    <button class="btn primary wide mt" data-act="closeSheet">${mine && first && faithOn() ? 'Amen' : 'Keep climbing'}</button></div>`;
}

/* ---------- The streak's fire, explained: today's fire on a year of colors, and the next one ---------- */
function fireSheet() {
  const st = streak(), all = Fire.COLORS, n = all.length, i = Fire.at(st), end = i + 1 < n ? all[i + 1][0] : Fire.FOREVER, forever = st >= Fire.FOREVER;
  const where = forever ? 1 : (i + (st - all[i][0]) / (end - all[i][0])) / n, mids = all.map(c => c[3]), left = end - st;
  return `<div class="center-t fire-sheet">${Fire.html(st, 'big')}
    <p class="fire-n">${st}</p><p class="muted">${st === 1 ? 'day in a row' : 'days in a row'}</p>
    <div class="fire-year" style="background:linear-gradient(90deg,${mids.join()},#ff5fd2,#7a7bff,#3ee6c0)"><i style="left:${(where * 100).toFixed(1)}%"></i></div>
    <p class="small">${forever ? '<span>Every color is yours now.</span>' : `<b>${i + 1 < n ? all[i + 1][1] : 'Every color'}</b> <span>${left === 1 ? 'tomorrow' : `in ${left} days`}</span>`}</p>
    <p class="small muted mt">Your fire grows a little and changes a little every day you show up.</p>
    <button class="btn primary wide mt" data-act="closeSheet">Keep it burning</button></div>`;
}
const RANK_ACT = {
  pathMe: () => PathView.back(),
  helmInfo: d => { openSheet(helmSheet(+d.i), { cls: 'center' }); Helm.sync(); },
  fireInfo: () => { openSheet(fireSheet(), { cls: 'center' }); Helm.sync(); },
};
