/* GALEO — the palettes of Settings → Appearance: the colors of the app as cards, and a whole palette from one color.
   Nothing new is stored: a card sets S.settings.theme.preset, and "Your color" fills S.settings.theme.colors, the same
   fields the color pickers use. Plans: 'themes' for the palettes, 'colors' for a color of your own (plans.js). */

/* At the top of Today: a ball with the colors in use. They are the live ones, so it follows the palette and the
   album that is playing. A tap opens palettes, colors and music. */
const lookButton = () => '<button class="look-btn" data-act="appearance" aria-label="Appearance & music colors"><i></i></button>';

/* One card: a small piece of the app in those colors (its light at the top and four strips of paint) */
function paletteCards() {
  const t = themeNow(), custom = t.helm != null || Object.keys(t.colors || {}).length > 0;
  return Object.entries(THEMES).map(([id, T]) => {
    const c = T.colors, on = t.preset === id && !custom, free = FREE_THEMES.includes(id) || can('themes');
    return `<button class="pal ${on ? 'on' : ''}" data-act="themePreset" data-v="${id}" data-key="pal-${id}" aria-pressed="${on}">
      <span class="pal-art" style="--g:${c.glow1}">${[c.accent, c.accent2, c.xp, c.streak].map((x, i) => `<i style="--c:${x};--i:${i}"></i>`).join('')}${free ? '' : `<em class="pal-lock">${icon('lock', 'xs')}</em>`}</span>
      <span class="pal-name">${T.name}</span></button>`;
  }).join('');
}
/* OKLCH: a color as lightness, strength and hue, measured the way the eye sees them. Two hues with the same lightness
   really look equally bright here (in HSL yellow shines and blue goes dark), so every position of the slider is usable. */
function oklch(l, c, h) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const [L, M, N] = [l + .3963377774 * a + .2158037573 * b, l - .1055613458 * a - .0638541728 * b, l - .0894841775 * a - 1.291485548 * b].map(x => x ** 3);
  const rgb = [4.0767416621 * L - 3.3077115913 * M + .2309699292 * N, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * N, -.0041960863 * L - .7034186147 * M + 1.707614701 * N];
  if (c > .02 && rgb.some(x => x < -.001 || x > 1.001)) return oklch(l, c - .01, h);   // a screen can't show it that strong: a little less
  return '#' + rgb.map(x => Math.round(255 * (x <= .0031308 ? 12.92 * Math.max(0, x) : 1.055 * Math.min(1, x) ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join('');
}
function oklchOf(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const [L, M, N] = [.4122214708 * r + .5363325363 * g + .0514459929 * b, .2119034982 * r + .6806995451 * g + .1073969566 * b, .0883024619 * r + .2817188376 * g + .6299787005 * b].map(Math.cbrt);
  const A = 1.9779984951 * L - 2.428592205 * M + .4505937099 * N, B = .0259040371 * L + .7827717662 * M - .808675766 * N;
  return [.2104542553 * L + .793617785 * M - .0040720468 * N, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}
/* One color in, a whole palette out. Every accent has the same lightness, so it always reads on black (about 7:1). Its
   deep tone becomes the light behind the page, and the colors with a meaning (XP, streak, water, protein) step aside when
   the accent comes too close to them: two things never share a color. */
function harmony(hue) {
  const h = ((hue % 360) + 360) % 360, gap = hex => { const d = Math.abs(h - oklchOf(hex)[2]); return Math.min(d, 360 - d); };
  const keep = (hex, else_, near = 20) => gap(hex) < near ? else_ : hex, accent2 = oklch(.62, .16, h + 42);
  return { accent: oklch(.72, .17, h), accent2, glow1: oklch(.4, .13, h + 6), glow2: oklch(.24, .07, h + 50),
    xp: keep('#ffd60a', '#fff0c4', 24), streak: keep('#ff9f0a', '#ff6a4d'), water: keep('#64d2ff', '#b4ecff'), protein: keep('#ff375f', '#ff9db3'), kcal: keep('#ff9f0a', '#ffc27a'), success: keep('#30d158', '#a4f0b8'),
    workout: '#30d158', rest: accent2, logo: oklch(.88, .08, h) };
}
const accentHue = () => { const [, c, h] = oklchOf(themeColors(false).accent); return c < .03 ? 250 : Math.round(h); };
const hueTrack = `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => oklch(.72, .17, i * 30)).join(', ')})`;
function hueRow() {
  const open = can('colors'), custom = Object.keys(themeNow().colors || {}).length > 0;
  return `<div class="hue ${open ? '' : 'off'}" style="--track:${hueTrack}" ${open ? '' : 'data-act="openPlans" data-f="colors"'}>
    <span class="hue-t"><b>Your color</b> ${lockTag('colors')}<span class="muted">${custom && open ? '' : 'Pick one, Galeo matches the rest'}</span>${custom && open ? '<button class="link" data-act="themeReset">Reset colors</button>' : ''}</span>
    <input type="range" min="0" max="359" value="${accentHue()}" ${open ? 'data-input="themeHue" data-change="themeColorDone"' : 'disabled'} aria-label="Your color"></div>`;
}

const PALETTE_INP = { themeHue: el => { S.settings.theme.colors = harmony(+el.value); S.settings.theme.helm = false; applyTheme(); save(); } };
