/* GALEO — the progression engine: what to do next on ONE exercise (js/dayplan.js decides which exercises).

   It used to look at each set alone and add a rep to it: 15 · 2 · 5 became 16 · 3 · 6. Now it works like a coach:
   1. READ the session as a whole (readSession): total work, how much the sets fell off, was the target met, how hard
      it felt, how long the rests really were.
   2. COMPARE with the sessions before it, all measured as reps at today's weight (levelAt), so 60 kg × 8 and 65 kg × 6
      can be told apart from progress or decline.
   3. DECIDE one thing (recommend), in this order: start · deload week · back after a break · back after a light day ·
      recover · reset a stall · even out the sets · add weight or level up · finish the sets · repeat or lower a missed
      target · hold after a max effort · grow. Growing is the last resort, not the default.
   4. EXPLAIN it: `say` (short sentences with the person's own numbers) and `why` (the evidence).

   Same log in, same answer out: no randomness, no network. tools/test-training.js checks it with real cases.

   A recommendation: { status, targets: [reps or seconds per set], kg, rest, lo, hi, next, say: [], text, why: [] }.
   status: new · deload · recover · return · back · even · load · levelup · top · hold · ease · adjust · reduce · stall · build · progress */

const LIGHT_DAYS = ['deload', 'recover'];              // easy on purpose: they say nothing about the person's level
const NEW_BASE = ['stall', 'reduce', 'return', 'ease'];//  the level was lowered on purpose: trends start again here
const restTxt = s => s >= 60 ? `${Math.floor(s / 60)}:${pad(s % 60)}` : `${s} s`;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/* `total` split over n sets as evenly as possible, the bigger ones first: 22 over 3 → 8 · 7 · 7 */
function spreadSets(total, n, unit = 1, max = Infinity) {
  const t = Math.max(n, Math.round(total / unit)), q = Math.floor(t / n), r = t - q * n;
  return Array.from({ length: n }, (_, i) => Math.min(max, (q + (i < r ? 1 : 0)) * unit));
}
const setsTxt = t => t.every(v => v === t[0]) ? `${t.length} × ${t[0]}` : t.join(' · ');

/* ---------- Time: when each set was checked, and how long the rests really were ----------
   A checked set keeps `at`, the second of the workout it was checked, and `go`, the second it started, when the
   person ended the rest with Skip. Everything else comes from those two: nothing to fill in, nothing to tap. */
const setSecs = (ex, v) => ex && ex.kind === 'hold' ? v : 5 + v * 3 * (ex && / \(each/.test(ex.name || '') ? 2 : 1);   // about 3 s a rep
function stampSet(w, s, when = Date.now()) {
  if (!s.done) { delete s.at; delete s.go; return; }
  s.at = Math.max(0, Math.round((when - w.start) / 1000));
  if (w.go && w.go <= s.at) s.go = w.go;
  delete w.go;
}
/* The person ended the rest: the next set starts now */
function stampGo(w, when = Date.now()) { if (w) w.go = Math.max(0, Math.round((when - w.start) / 1000)); }
const restOf = e => e.rest || S.settings.restSec;
/* Checks or unchecks a set (the app, the workout bar and the Android notification all end here) and returns the rest
   it earns. A set far under its target gets a minute more, and the next ones already say what is likely. */
function checkSet(w, e, s, when) {
  s.done = !s.done; if (s.done && !(s.v > 0)) s.v = s.t || 1;
  stampSet(w, s, when);
  if (!s.done) return 0;
  const n = liveRead(e);
  if (n && n.kind === 'low') for (const x of e.sets) if (!x.done && x.v > n.aim) x.v = n.aim;
  return restOf(e) + (n && n.extra || 0);
}
/* Real rests between the sets of one exercise, in seconds. Left out: sets logged all at once, long pauses, supersets. */
function entryRests(w, e) {
  const ex = getEx(e.ex), mine = doneSets(e).filter(s => s.at != null).sort((a, b) => a.at - b.at), out = [];
  for (let i = 1; i < mine.length; i++) {
    const a = mine[i - 1], b = mine[i];
    if ((w.entries || []).some(o => o !== e && o.sets.some(s => s.done && s.at > a.at && s.at < b.at))) continue;
    const r = (b.go > a.at ? b.go : b.at - setSecs(ex, b.v)) - a.at;
    if (r >= 10 && r <= 900) out.push(r);
  }
  return out;
}

/* ---------- Range, sets and rest of an exercise ---------- */
/* Bodyweight moves keep the range of their ladder; a strength goal uses its lower part, endurance goes further */
function calRange(ex) {
  const f = S.profile.focus, { lo, hi } = ex;
  if (ex.skill || ex.kind === 'hold') return { lo, hi };
  if (f === 'strength') return { lo, hi: lo + Math.max(2, Math.round((hi - lo) * .6)) };
  if (f === 'endurance') return { lo, hi: Math.round(hi * 1.4) };
  return { lo, hi };
}
const rangeOf = ex => ex.gym ? gymRange(ex) : calRange(ex);
const round15 = s => clamp(Math.round(s / 15) * 15, 30, 300);
/* Rest before Galeo knows the person. Bodyweight: from the rest timer in Settings, longer for heavy moves, shorter for small ones */
function restBase(ex) {
  if (ex.gym) return gymRest(ex);
  const f = { strength: 1.3, endurance: .7 }[S.profile.focus] || 1, base = S.settings.restSec || 90;
  if (ex.skill) return round15(Math.max(75, base));
  return round15(base * f * (ex.mech === 'I' ? .67 : ex.kind !== 'hold' && ex.hi <= 12 ? 1.5 : 1));
}
const baseLoad = ex => ex.gym ? 0 : (latestWeight() || 65) * (FAM_BW[ex.fam] ?? .7);   // the part of your own weight a bodyweight move lifts

/* ---------- Reading one session ---------- */
function readSession(h, ex) {
  const n = {}; for (const s of h.sets) n[s.kg || 0] = (n[s.kg || 0] || 0) + 1;
  const W = +Object.keys(n).sort((a, b) => n[b] - n[a] || b - a)[0];          // the weight most sets used, the heavier one on a tie
  let sets = h.sets.filter(s => (s.kg || 0) === W), odd = null;
  // One set far below both neighbors is an interruption or a typo (12 · 2 · 11), not fatigue: fatigue doesn't come back
  const v0 = sets.map(s => +s.v), i = v0.findIndex((v, k) => k && k < v0.length - 1 && v < v0[k + 1] * .5 && v0[k + 1] >= v0[k - 1] * .7);
  if (i > 0) { odd = { i, v: v0[i] }; sets = sets.filter((_, k) => k !== i); }
  const reps = sets.map(s => +s.v), total = sum(reps), unit = ex.kind === 'hold' && ex.hi >= 30 ? 5 : 1;
  let drop = 0, diff = 0, at = 0;
  reps.forEach((a, x) => reps.forEach((b, y) => { if (y > x && (a - b) / a > drop) { drop = (a - b) / a; diff = a - b; at = y; } }));
  const shape = diff >= 3 * unit && drop >= .5 ? 'collapse' : diff >= 3 * unit && drop >= .3 ? 'fade' : 'even';
  // The target only counts if it was for this weight. Sessions from before v1.34 don't say: they count.
  const aimed = (h.pk == null || h.pk === W) ? sets.filter(s => +s.t > 0) : [];
  const goal = sum(aimed.map(s => +s.t)), missed = sum(aimed.map(s => Math.max(0, s.t - s.v)));
  const done = h.sets.length, short = Math.max(0, h.planned - done), beat = goal ? sum(aimed.map(s => s.v - s.t)) : 0;
  const fell = beat >= 0 && missed <= goal * .1 ? 0 : missed;      // a rep less in one set and more in another is the target met
  return { W, reps, total, avg: total / reps.length, n: done, short, drop, at, shape, odd, unit, effort: h.effort || 0,
    aimed: aimed.length, goal, missed: fell, beat, hit: !!aimed.length && !fell && !short,
    first: sets[0], rests: h.w ? entryRests(h.w, h.e) : [], plan: h.rest || 0, date: h.date };
}
/* Average reps per set, as if the session had used weight W (Epley): one scale for every session */
function levelAt(r, ex, W) {
  const B = baseLoad(ex), L = B + r.W, T = B + W;
  return r.W === W || !L || !T ? r.avg : Math.max(0, 30 * (L * (1 + r.avg / 30) / T - 1));
}
/* The weight that brings `avg` reps at W to `goal` reps: at least one step lighter, never more than 20% */
function lighterLoad(ex, W, avg, goal) {
  const B = baseLoad(ex), kg = (B + W) * (1 + avg / 30) / (1 + goal / 30) - B;
  return Math.max(0, Math.min(roundLoad(ex, W - loadStep(ex)), Math.max(roundLoad(ex, W * .8), roundLoad(ex, kg))));
}

/* ---------- What Galeo has learned about the person ---------- */
/* Days since this kind of movement was trained (a bench press keeps the dumbbell press ready) */
function daysSinceMove(ex) {
  for (let i = S.workouts.length - 1; i >= 0; i--) {
    const w = S.workouts[i];
    if (w.entries.some(e => { const x = getEx(e.ex); return x && (x.id === ex.id || (x.pat && x.pat === ex.pat)) && doneSets(e).length; })) return daysBetween(w.date, today());
  }
  return 0;
}
/* This week's work against the average of the three weeks before. null until there are three real weeks to compare with. */
function loadRatio() {
  const key = `${S.updatedAt}|${today()}|${S.workouts.length}`;
  if (loadRatio.memo && loadRatio.memo.key === key) return loadRatio.memo.v;
  const t = today(), BW = latestWeight() || 65, weeks = [0, 1, 2, 3].map(i => S.workouts.filter(w => w.date >= addDays(t, -6 - 7 * i) && w.date <= addDays(t, -7 * i)));
  const vol = ws => sum(ws.flatMap(w => w.entries.map(e => { const ex = getEx(e.ex); return ex ? sum(doneSets(e).map(s => setVol(ex, s, BW))) : 0; })));
  const past = weeks.slice(1), avg = sum(past.map(vol)) / 3;
  const v = weeks[0].length >= 2 && past.every(w => w.length >= 2) && avg > 0 ? vol(weeks[0]) / avg : null;
  loadRatio.memo = { key, v }; return v;
}
/* How much work to add, in reps (or 5-second steps) for the whole exercise, not per set */
function growBy(units, n, effort, hits) {
  const rate = { 1: .1, 2: .07, 3: .05 }[expLv()] * (effort === 1 ? 2 : effort === 3 ? .5 : 1)
    * (hits.of >= 3 ? (hits.n / hits.of >= .8 ? 1.25 : hits.n / hits.of <= .4 ? .5 : 1) : 1) * (S.profile.careful ? .5 : 1);
  return clamp(Math.round(units * rate), 1, effort === 1 && !S.profile.careful ? 2 * n : n);
}
/* Rest for the next session: the usual one, what the person really takes when it works, longer when the sets fall apart */
function planRest(base, R, fixed) {
  const last = R[0], real = R.slice(0, 4).flatMap(r => r.rests), usual = real.length >= 4 ? round15(median(real)) : 0, uneven = last.shape !== 'even';
  let rest = base, why = '';
  if (!fixed && usual >= base * 1.2) { rest = usual; why = `You usually rest ${restTxt(usual)} here, so that's your timer.`; }
  else if (!fixed && usual && usual <= base * .8 && R.slice(0, 2).every(r => r.shape === 'even' && !r.missed)) { rest = usual; why = `You rest about ${restTxt(usual)} and your sets stay even, so the timer follows you.`; }
  else if (!fixed && !uneven && last.plan > base) { rest = last.plan; why = `${restTxt(rest)} of rest kept your sets even last time.`; }
  const took = median(last.rests), plan = last.plan || base, rushed = uneven && took > 0 && took < plan * .7;
  if (uneven && !rushed) {
    const up = round15(Math.max(rest, Math.min(took || 0, 300), last.plan) + (last.shape === 'collapse' ? 45 : 30));
    if (up > rest) { rest = up; why = `Your sets fell off, so the rest goes up to ${restTxt(up)}.`; }
  }
  return { rest, why, rushed, took: Math.round(took) };
}

/* ---------- The decision ---------- */
function recommend(key, opt = {}) {
  const k = parseKey(key), ex = getEx(k.ex);
  if (!ex) return { status: 'new', targets: [5, 5, 5], kg: 0, say: [], text: '', why: [] };
  if (ex.gym && !opt.sets && !opt.lo) { const it = planItemFor(k.ex); if (it) opt = { ...it, ...opt }; }
  const r = decide(key, k, ex, opt);
  r.text = r.say.join(' ');
  return r;
}
function decide(key, k, ex, opt) {
  const rg = opt.lo ? { lo: opt.lo, hi: opt.hi } : rangeOf(ex), { lo, hi } = rg, gym = !!ex.gym, hold = ex.kind === 'hold';
  const unit = hold && ex.hi >= 30 ? 5 : 1, word = hold ? 's' : 'reps', num = v => hold ? `${v} s` : v === 1 ? '1 rep' : `${v} reps`, base = opt.rest || restBase(ex);
  let n = opt.sets || (gym ? gymSets(ex) : 3);
  const why = [], goalName = (FOCUS[S.profile.focus] || FOCUS.hypertrophy).name.toLowerCase();
  const out = (status, targets, kg, say, more = {}) => ({ status, targets, kg, next: null, lo, hi, rest: base, say: say.filter(Boolean), why, ...more });
  why.push(ex.skill ? `The step is done at ${hi} ${word} with good form.` : `Your range here is ${lo}–${hi} ${word} (${goalName}).`);

  /* --- Nothing logged yet: a careful start --- */
  const all = sessionsOf(key, null, 10);
  if (!all.length) {
    const test = !gym && key === k.ex && S.placement && +S.placement[k.ex], soft = S.profile.careful ? .8 : 1;
    const sib = key !== k.ex ? sessionsOf(k.ex, null, 1)[0] : null;                        // a new grip starts just under the usual one
    if (gym) {
      const kg = roundLoad(ex, startGuess(ex) * soft), t = clamp(hi - 2, lo, hi);
      return out('new', Array(n).fill(t), kg, [`First time: ${n} × ${t} ${word}.`, kg ? `Try about ${kg} kg after a lighter warm-up set, and change it if it feels wrong.` : 'Pick a weight you could lift 2 or 3 times more than that.', 'Rate it afterwards and Galeo takes it from there.']);
    }
    const t = Math.max(1, Math.round((test ? clamp(test * .6, 1, hi) : sib ? clamp(readSession(sib, ex).avg * .85, 1, hi) : lo) * soft / unit) * unit);
    return out('new', Array(n).fill(t), 0, [`First time: ${n} × ${t} ${word}.`, test ? `That's about 60% of the ${test} you can do, so the last set is as good as the first.` : 'Stop with 2 left in the tank, then rate it.']);
  }

  /* --- Read the log --- */
  const solid = all.filter(h => !LIGHT_DAYS.includes(h.status)), hist = solid.length ? solid : all;
  const R = hist.map(h => readSession(h, ex)), r = R[0], W = r.W, light = LIGHT_DAYS.includes(all[0].status) && solid.length > 0;
  // Trends only compare sessions since the last light day or lowered level
  let cut = hist.findIndex(h => NEW_BASE.includes(h.status)) + 1 || hist.length;
  const lightAt = all.find(h => LIGHT_DAYS.includes(h.status));
  if (lightAt && solid.length) { const j = hist.findIndex(h => h.date < lightAt.date); if (j >= 0) cut = Math.min(cut, Math.max(1, j)); }
  const T = R.slice(0, cut), lv = T.map(x => levelAt(x, ex, W));
  // Sets: twice the same choice is a habit, and the plan follows it
  const two = T.length >= 2 ? Math.min(T[0].n, T[1].n) : 0;
  const fewer = two >= 1 && Math.max(T[0].n, T[1].n) < n && (!opt.sets || hist.slice(0, 2).every(h => h.planned >= n || h.status === 'adjust')), stopped = fewer && T[0].short && T[1].short;
  if (fewer) n = Math.max(2, T[0].n, T[1].n);
  else if (!opt.sets && two > n && !T[0].short && !T[1].short) { n = Math.min(6, two); why.push(`You did ${n} sets the last two times, so ${n} it is.`); }
  const tested = R.slice(0, 5).filter(x => x.aimed), hits = { n: tested.filter(x => x.hit).length, of: tested.length };
  const plan = planRest(base, R, opt.fixedRest), rest = plan.rest;
  const list = hist[0].sets.filter(s => (s.kg || 0) === W).map(s => s.v).join(' · '), eff = r.effort ? ` (${(gym ? RIR : EFFORT)[r.effort].toLowerCase()})` : '';
  const fact = gym && W ? `Last time: ${W} kg × ${list}${eff}.` : W ? `Last time: ${list} ${word} with +${W} kg${eff}.` : `Last time: ${list} ${word}${eff}.`;
  const put = (total, max) => spreadSets(total, n, unit, max), same = put(r.avg * n), B = baseLoad(ex);
  if (r.odd) why.push(`Set ${r.odd.i + 1} (${r.odd.v}) doesn't match the sets around it, so it's left out.`);
  if (hits.of >= 3) why.push(`You met ${hits.n} of your last ${hits.of} targets.`);
  if (!r.effort) why.push('No effort rating last time. Rate it and the next target gets sharper.');
  if (plan.why) why.push(plan.why);
  const go = (status, targets, kg, say, more = {}) => out(status, targets, kg, [fact, ...say], { rest, ...more });
  const ladder = ex.fam ? FAMILIES[ex.fam].ladder : null, up = ladder ? ladder[ex.step + 1] : null;
  const canLevel = up && familyLevel(ex.fam) === ex.step && key === k.ex;

  /* --- Planned light week --- */
  if (isDeload()) {
    const m = Math.max(2, n - 1), kg = W ? roundLoad(ex, gym ? W * .9 : W * .8) : 0, t = Math.max(1, Math.round(r.avg * (gym && W ? .9 : .75) / unit) * unit);
    return go('deload', Array(m).fill(t), kg, [`Deload week: ${m} × ${t}${kg ? ` with ${kg} kg` : ''}, smooth and easy.`]);
  }

  /* --- Back after a break --- */
  const gapKey = daysBetween(all[0].date, today()), gap = Math.min(gapKey, daysSinceMove(ex)), away = gap >= 14 ? gap : gapKey >= 42 ? 14 : 0;
  if (away) {
    const pct = away < 28 ? .9 : away < 56 ? .8 : .65, wk = Math.round(gapKey / 7);
    const kg = W ? roundLoad(ex, (B + W) * (1 - (1 - pct) / 2) - B) : 0;
    const t = W && gym ? Array(n).fill(Math.max(1, Math.min(lo, Math.round(r.avg)))) : put(r.avg * n * pct, hi);
    why.push('Strength comes back fast after a break. Too much on the first day only makes you sore.');
    return go('return', t, Math.max(0, Math.min(kg, W)), [`That was ${wk} weeks ago. Start at about ${Math.round(pct * 100)}%: ${kg && gym ? `${kg} kg, ` : ''}${setsTxt(t)}.`]);
  }

  /* --- The last one was light on purpose: back to where you were --- */
  if (light) return out('back', same, W, [`Light day done. Back to ${gym && W ? `${W} kg, ` : ''}${setsTxt(same)}.`], { rest });

  /* --- Going down, or going nowhere --- */
  const down = lv.length >= 3 && lv[0] < lv[1] * .97 && lv[1] < lv[2] * .97 && lv[2] - lv[0] >= Math.max(unit, lv[2] * .12);
  if (down) {
    const m = Math.max(2, n - 1), kg = W ? roundLoad(ex, W * .9) : 0, t = Math.max(1, Math.round(r.avg * (W ? 1 : .8) / unit) * unit);
    why.push(`Average per set${W ? `, as if all were with ${W} kg` : ''}: ${lv.slice(0, 3).reverse().map(v => Math.round(v * 10) / 10).join(' → ')}.`, 'Three drops in a row usually mean you need recovery, not more work.');
    return go('recover', Array(m).fill(t), kg, [`Your numbers went down three sessions in a row. Less work today so you recover: ${m} × ${t}${kg ? ` with ${kg} kg` : ''}.`]);
  }
  const allTop = r.reps.length >= n && r.reps.every(v => v >= hi) && r.effort !== 4;
  const hard3 = lv.length >= 3 && T.slice(0, 3).filter(x => x.effort >= 3).length >= 2 && Math.max(lv[0], lv[1]) <= lv[2] + .25 * unit;
  const flat5 = lv.length >= 5 && Math.max(...lv.slice(0, 4)) <= lv[4] + .25 * unit;
  if ((hard3 || flat5) && !allTop && !(r.effort === 1 || r.effort === 2)) {                // reps left in the tank is not a stall
    const m = hard3 ? 3 : 5;
    why.push(`Average per set${W ? `, as if all were with ${W} kg` : ''}: ${lv.slice(0, m).reverse().map(v => Math.round(v * 10) / 10).join(' → ')}.`, 'If it stalls again, change the exercise for 4 to 6 weeks.');
    if (gym && W) {
      const kg = Math.min(roundLoad(ex, W * .9), roundLoad(ex, W - loadStep(ex))), t = Array(n).fill(Math.min(hi, lo + 1));
      return go('stall', t, Math.max(0, kg), [`No progress in ${m} sessions. Reset to ${Math.max(0, kg)} kg for ${setsTxt(t)} and build back up.`]);
    }
    const t = Math.max(1, Math.round(r.avg * .8 / unit) * unit);
    return go('recover', [t, t], W, [`No progress in ${m} sessions. A light day first: 2 × ${t}, smooth reps. Then you push again.`]);
  }

  /* --- The sets fell apart: same work, better spread --- */
  if (r.shape !== 'even') {
    const w0 = Math.round(r.drop * 100), paced = r.first && r.first.t > 0 && r.first.v >= r.first.t * 1.25 && r.first.v - r.first.t >= 3, again = R[1] && R[1].shape !== 'even';
    why.push(`Set ${r.at + 1} was ${w0}% under your best set before it. Even sets add more good reps than one big one.`);
    const tip = plan.rushed ? `You rested about ${restTxt(plan.took)}. Take the full ${restTxt(rest)}.` : '';
    if (W && r.avg < lo && !plan.rushed) {                                                  // not even the average fits the range: the weight is too much for all the sets
      const kg = lighterLoad(ex, W, r.avg, lo + 1);
      return go('reduce', Array(n).fill(lo), kg, [`The last sets fell under ${lo}. Today ${gym ? '' : '+'}${kg} kg, so every set reaches ${lo}.`, `Rest ${restTxt(rest)}.`]);
    }
    const t = W && r.avg < lo ? Array(n).fill(lo) : put(r.reps.length >= n ? r.total : r.avg * n, Math.max(hi, Math.ceil(r.avg)));
    return go('even', t, W, [`Set ${r.at + 1} dropped to ${r.reps[r.at]}. Today, even sets: ${setsTxt(t)}${r.reps.length >= n && sum(t) === r.total ? `, the same ${r.total} ${word}` : ''}.`,
      tip || (paced || r.reps[0] >= t[0] * 1.3 ? `Stop the first one at ${t[0]}, even with more in you, and rest ${restTxt(rest)}.` : again ? `It's the second time, so rest ${restTxt(rest)}.` : `Rest ${restTxt(rest)}.`)]);
  }

  /* --- Top of the range on every set: harder --- */
  if (allTop && !r.short) {
    if (gym || (ex.load && !hold)) {
      const spare = Math.min(...r.reps) - hi;
      let kg, t;
      if (gym) {
        const step = loadStep(ex); let add = step * (r.effort === 1 || spare >= 3 ? 2 : 1);
        if (S.profile.careful) add = step;
        if (W >= 20) add = Math.min(add, Math.max(step, roundLoad(ex, W * .1)));          // never more than about 10% at once
        kg = roundLoad(ex, W + add); t = lo;
        why.push('Double progression: first the reps, then the weight, then the reps again.');
        if (W > 0 && (kg - W) / W > .125) why.push(`If ${kg} kg is too big a jump, stay at ${W} kg and go for ${hi + 3} reps first.`);
      } else { t = Math.max(lo, Math.min(hi - 2, lo + 3)); kg = W + kgStep(ex, r.reps, W, t); }
      return go('load', Array(n).fill(t), kg, [gym ? `Every set reached ${hi}. The weight goes up to ${kg} kg: ${n} × ${t}.` : `Every set reached ${hi}. Add weight: +${kg} kg in a backpack or belt, ${n} × ${t}.`, canLevel ? `Or level up to ${up.name}.` : ''], { next: canLevel ? up.id : null });
    }
    if (canLevel) return go('levelup', put(r.total + unit), W, [`Every set reached ${hi}. You're ready for ${up.name}.`], { next: up.id });
    return go('top', put(r.total + unit), W, [ex.skill ? 'Target reached. Open Skills and unlock the next step.' : `Every set reached ${hi}. Keep adding, or take 3 seconds to lower.`]);
  }

  /* --- Too easy: don't wait for the top of the range. The first weight was only a guess, so once is enough then. --- */
  if (gym && W && !hold && !S.profile.careful && r.effort === 1 && !r.missed && r.avg >= lo && (T.length === 1 && hist[0].status === 'new' || (T[1] && T[1].effort === 1))) {
    const kg = roundLoad(ex, W + Math.max(loadStep(ex), W * .1)), t = clamp(Math.round(r.avg), lo, hi);
    return go('load', Array(n).fill(t), kg, [`Too easy, with 3 or more reps left. The weight goes up now: ${kg} kg, ${n} × ${t}.`]);
  }

  /* --- Under the range with weight: it's too heavy --- */
  if (W && r.avg < lo) {
    const before = R[1] && T.length > 1 && R[1].W === W && R[1].avg < lo;
    if (before || r.avg < lo * .7) {
      const kg = lighterLoad(ex, W, r.avg, lo + 1);
      return go('reduce', Array(n).fill(lo), kg, [`${before ? `Under ${lo} two times in a row.` : `Far under ${lo}.`} Today ${gym ? '' : '+'}${kg} kg: ${n} × ${lo}, clean reps.`]);
    }
    return go('hold', Array(n).fill(lo), W, [`Under ${lo} once isn't a trend. Same weight, ${lo} on every set.`]);
  }

  /* --- Sets left undone --- */
  if (stopped) return go('adjust', put(r.avg * n, Math.max(hi, Math.ceil(r.avg))), W, [`You stopped at ${n} sets two times, so today it's ${n} good sets: ${setsTxt(put(r.avg * n, Math.max(hi, Math.ceil(r.avg))))}.`]);
  if (r.short && r.n < n && r.missed <= r.goal * .1) return go('hold', same, W, [`You did ${r.n} of ${r.n + r.short} sets. Same target today, all ${n} sets: ${setsTxt(same)}.`]);

  /* --- The target was missed --- */
  if (r.missed) {
    const twice = R[1] && R[1].missed && R[1].W === W && T.length > 1, big = r.missed > r.goal * .25;
    if (twice || big) return go('adjust', same, W, [`${twice ? 'Short of the target two times in a row.' : 'Far from the target.'} Today starts from what you really did: ${setsTxt(same)}.`]);
    const t = spreadSets(r.goal / r.aimed * n, n, unit, hi);
    return go('hold', t, W, [`${num(r.missed)} short of the target. Same one today: ${setsTxt(t)}. One session isn't a trend.`]);
  }

  /* --- Went to the limit --- */
  if (r.effort === 4) {
    if (R[1] && R[1].effort === 4 && T.length > 1) { const t = same.map(v => Math.max(1, v - unit)); return go('ease', t, W, [`Two sessions at the limit. Stop a little earlier today: ${setsTxt(t)}.`]); }
    return go('hold', same, W, [`That was your limit. Same work today, cleaner: ${setsTxt(same)}.`]);
  }

  /* --- This week is already far above the usual --- */
  const load = loadRatio();
  if (load >= 1.5) { why.push('Big jumps in a week raise the risk of getting hurt.'); return go('hold', same, W, [`Your week is ${Math.round((load - 1) * 100)}% above your usual. Same target today: ${setsTxt(same)}.`]); }

  /* --- Ready: a little more, for the exercise as a whole --- */
  const units = Math.round(r.avg * n / unit), add = growBy(units, n, r.effort, hits), t = put((units + add) * unit, hi), more = sum(t) - Math.round(r.avg * n / unit) * unit;
  if (r.avg < lo) {
    const prev = ladder && ex.step > 0 && T.length >= 3 && r.avg < lo * .6 ? ladder[ex.step - 1] : null;
    return go('build', t, W, [`Building toward ${lo} ${word}: ${setsTxt(t)}.`, prev ? `If it feels too hard, do ${prev.name} for a while.` : '']);
  }
  if (more <= 0) return go('progress', t, W, [`Today, the same on every set: ${setsTxt(t)}.`]);
  return go('progress', t, W, [r.beat >= 2 * unit && r.beat >= r.goal * .1 ? `You beat the target by ${num(r.beat)}. Today: ${setsTxt(t)}.` : r.effort === 1 ? `It felt easy, so ${num(more)} more in total: ${setsTxt(t)}.` : `${num(more)} more in total: ${setsTxt(t)}.`]);
}

/* ---------- During the workout: the last set says something about the next one ---------- */
function liveRead(e) {
  const i = e.sets.findLastIndex(s => s.done), s = e.sets[i], left = e.sets.filter(x => !x.done);
  if (!s || !left.length || !(s.t > 0) || !(s.v > 0) || (e.pk != null && (s.kg || 0) !== e.pk)) return null;
  const u = getEx(e.ex)?.kind === 'hold' ? 's' : 'reps';
  if (s.v <= s.t * .7 && s.t - s.v >= 2) return { kind: 'low', aim: s.v, extra: 60, say: `${s.v} of ${s.t} ${u}. Rest a minute more, then aim for ${s.v}.` };
  if (s.v >= s.t * 1.3 && s.v - s.t >= 3) return { kind: 'high', say: `${s.v - s.t} ${u} more than planned. Save some for the next sets.` };
  return null;
}
