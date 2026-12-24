/* GALEO — live widgets (v1.48.0): the look of the home-screen widgets, inside the app. The welcome (intro.js), the sign-in, the
   Habits screen and a habit's own page are made of these, so what someone sees on day one is what they keep using.

   A widget is a drop of dark glass in one color (.lv, --tc) or black when it holds many colors (.lv.ink). Every graphic answers one
   question: gauges "how is today going?", capsules "how were my days?", the heat map "how often?". Colors come from the habits.
   Moving parts change transform, opacity or a stroke; nothing loops. Values are set again on the same nodes (lvGaugeSet, lvCapSet),
   so a change glides from where it was. Styles: "Live widgets" in styles.css. */

/* GALEO, drawn here: the same on every phone, whatever its system font. Each letter is one stroke, so it can write itself */
const GALEO_MARK = [['M79 21.4A41 41 0 1 0 91 51H55'], ['M110 112L150 26.3L190 112M130 70H170', 'a'], ['M215 5V86H262'], ['M331 14H286V86H331M286 50H325'], ['M433 50A41 41 0 1 0 351 50A41 41 0 1 0 433 50']];
const galeoMark = (cls = '') => `<svg class="galeo-mark ${cls}" viewBox="-1 -1 445 102" role="img" aria-label="Galeo"><defs><clipPath id="gm-a"><rect x="100" y="5" width="100" height="90"/></clipPath></defs>${GALEO_MARK.map(([d, a], i) => `<g ${a ? 'clip-path="url(#gm-a)"' : ''}><path d="${d}" pathLength="100" style="--i:${i}"/></g>`).join('')}</svg>`;

/* One gauge: an open ring with the habit's icon. v 0–1 · say: the word below */
const lvGauge = ({ v, icon: ic, c, say = '', name = '', act = '' }) => `<${act ? 'button' : 'div'} class="lv-g ${v >= 1 ? 'full' : ''}" style="--tc:${c}" ${act} ${act ? `aria-label="${esc(name)}"` : ''}>
  <span><svg viewBox="0 0 64 64" aria-hidden="true"><path class="tr" d="M13 51A27 27 0 1 1 51 51" pathLength="100"/><path class="va" d="M13 51A27 27 0 1 1 51 51" pathLength="100" style="stroke-dashoffset:${lvOff(v)};opacity:${v > 0 ? 1 : 0}"/></svg>${icon(ic)}</span><b>${say}</b></${act ? 'button' : 'div'}>`;
const lvOff = v => (100 * (1 - Math.min(1, Math.max(0, v)))).toFixed(1);
function lvGaugeSet(el, v, say) {
  const p = el.querySelector('.va'); p.style.strokeDashoffset = lvOff(v); p.style.opacity = v > 0 ? 1 : 0; el.classList.toggle('full', v >= 1);
  const b = el.querySelector('b'); if (b.dataset.t !== say) { b.dataset.t = say; b.innerHTML = say; }
}

/* The color of a share of the day: from amber to green, the only scale with a meaning of its own */
const lvTone = v => v >= 1 ? '#30d158' : v >= .75 ? '#8ddb4b' : v >= .5 ? '#ffd60a' : v > 0 ? '#ff9f0a' : 'transparent';
const lvCap = ({ v, c = lvTone(v), label = '', cls = '', act = '' }) => `<${act ? 'button' : 'div'} class="lv-c ${cls}" ${act}><span><i style="transform:translateY(${lvCapY(v)}%);background:${c}"></i></span>${label ? `<em>${label}</em>` : ''}</${act ? 'button' : 'div'}>`;
const lvCapY = v => v > 0 ? Math.round(100 - Math.max(14, Math.min(1, v) * 100)) : 101;
function lvCapSet(el, v, c = lvTone(v)) { const i = el.querySelector('i'); i.style.transform = `translateY(${lvCapY(v)}%)`; if (v > 0) i.style.background = c; }

/* The heat map of the widget "One habit": weeks across, Monday on top. levels: 0–4, 5 a slip, -1 it didn't count, -2 not yet.
   Like out there, a streak starts at 60% of the color and is full on the fifth day in a row */
const LV_P = 17, LV_S = 13.4;
function lvHeatCells(levels) {
  let run = 0;
  return levels.map((l, i) => {
    if (l === 4) run++; else if (l === 0 || l === 5) run = 0; else if (l > 0) run++;
    const o = l < 0 ? (l === -2 ? .05 : .035) : l === 0 ? .1 : l === 5 ? 1 : (l === 4 ? 1 : .35 + l * .15) * (.6 + .1 * Math.min(4, Math.max(0, run - 1)));
    return { x: Math.floor(i / 7) * LV_P, y: i % 7 * LV_P, o: +o.toFixed(2), on: l > 0, slip: l === 5 };
  });
}
function lvHeat(levels, { now = -1, sel = -1, attrs = '', label = '' } = {}) {
  const W = Math.ceil(levels.length / 7) * LV_P - (LV_P - LV_S), H = 7 * LV_P - (LV_P - LV_S), ring = (i, cls) => i < 0 || i >= levels.length ? '' : `<rect class="${cls}" x="${Math.floor(i / 7) * LV_P - 1}" y="${i % 7 * LV_P - 1}" width="${LV_S + 2}" height="${LV_S + 2}" rx="5.4"/>`;
  return `<svg class="lv-heat" viewBox="-1.5 -1.5 ${W + 3} ${H + 3}" ${attrs} role="img" aria-label="${label}">${lvHeatCells(levels).map(c => `<rect class="${c.slip ? 'slip' : c.on ? 'on' : ''}" x="${c.x}" y="${c.y}" width="${LV_S}" height="${LV_S}" rx="4.4" style="opacity:${c.o};--x:${c.x / LV_P}"/>`).join('')}${ring(now, 'now')}${ring(sel, 'sel')}</svg>`;
}

/* The list of the widget "Habits": icon, name, the last days and the button */
const lvRow = ({ key, name, sub, icon: ic, c, days = [], done = false, act = '' }) => `<div class="lv-row" style="--tc:${c}" data-key="${key}"><span class="lv-ic">${icon(ic)}</span><div class="lv-n"><b>${name}</b><span>${sub}</span></div>
  <div class="lv-days" aria-hidden="true">${days.map(l => `<i class="${l === 'now' ? done ? 'on' : 'now' : l ? 'on' : ''}"></i>`).join('')}</div><button class="lv-ck ${done ? 'on' : ''}" ${act} aria-pressed="${done}" aria-label="${name}">${icon('check')}</button></div>`;

/* ---------- On the Habits screen ---------- */
/* Today in gauges and the last two weeks in capsules. A tap on a capsule goes to that day, on a gauge to that habit */
function lvHabitsHero(k) {
  const due = buildDue(k), done = due.filter(h => habitDone(h, k)).length, left = due.length - done, isToday = k === today(), ps = perfectStreak(), st = streak(), share = dayShare(k);
  const say = h => habitDone(h, k) ? 'Done' : h.type === 'count' ? `${fmtV(habitValue(h, k))}/${fmtV(habitTarget(h))}` : h.sched.kind === 'weekly' ? `${weekCount(h, weekKey(k))}/${h.sched.times}` : '<i data-i18n="hab">Open</i>';
  const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)), rate = can('habitStats') ? goalPct(consistency30()) : null;
  return `<section class="lv ink lv-hero">
    <header><div><p>${isToday ? 'Today' : relDay(k)}</p><h1>${!due.length ? 'Nothing scheduled' : !left ? 'Perfect day' : left === 1 ? 'One to go' : `${left} to go`}</h1></div><b class="lv-pct">${goalPct(share)}<small>%</small></b></header>
    ${due.length ? `<div class="lv-gs ${due.length > 5 ? 'many' : ''}" style="--n:${Math.min(5, Math.ceil(due.length / 2))}">${due.map(h => lvGauge({ v: habitPart(h, k), icon: h.icon || 'check', c: habitColor(h), say: say(h), name: h.name, act: `data-act="openHabit" data-id="${h.id}"` })).join('')}</div>` : ''}
    <div class="lv-caps tall" role="group" aria-label="Last 14 days">${days.map(d => lvCap({ v: dayShare(d), label: DOW1[parseDay(d).getDay()], cls: `${d === k ? 'sel' : ''} ${d < S.created ? 'off' : ''}`, act: `data-act="habitDayPick" data-k="${d}" aria-label="${esc(fmtDate(d))}" aria-pressed="${d === k}"` })).join('')}</div>
    <footer>${st ? `<span>${flame()}<b>${st}</b> ${st === 1 ? 'day' : 'days'} in a row</span>` : '<span>Any amount starts a streak</span>'}${rate !== null ? `<span><b>${rate}%</b> in 30 days</span>` : ''}${ps ? `<span><b>${ps}</b> perfect</span>` : ''}</footer>
  </section>`;
}
