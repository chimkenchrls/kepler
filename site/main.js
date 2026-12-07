// Kepler landing page: phone pictures, Orbi, the sliders, and the scroll orbit.
// Spec: docs/superpowers/specs/2026-12-06-landing-page-design.md
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const peso = (n) => '₱' + Math.round(n).toLocaleString('en-PH');
const EASE = 'cubic-bezier(.23,1,.32,1)';

// ---------- The orbit maths, as in src/rules/orbit.ts but for the page's own orbit, with the sun right at the focus ----------
// The sun sits at a focus, so the planet races near it and crawls far away (Kepler's second law).
const OA = 320, OB = 215, ECC = Math.sqrt(OA * OA - OB * OB) / OA, TILT = (-24 * Math.PI) / 180, TAU = 2 * Math.PI;
function orbitPoint(m) {
  let e = m + ECC * Math.sin(m); // Kepler's equation m = e - ECC·sin(e), solved by Newton's method
  for (let i = 0; i < 10; i++) e -= (e - ECC * Math.sin(e) - m) / (1 - ECC * Math.cos(e));
  const x = -OA * Math.cos(e), y = -OB * Math.sin(e);
  return { x: x * Math.cos(TILT) - y * Math.sin(TILT), y: x * Math.sin(TILT) + y * Math.cos(TILT) };
}
const HOME = (() => { // the time along the orbit at which the planet starts, at (276, 35)
  const x = 276 * Math.cos(-TILT) - 35 * Math.sin(-TILT), y = 276 * Math.sin(-TILT) + 35 * Math.cos(-TILT);
  const e = Math.atan2(y / OB, x / OA) - Math.PI;
  return e - ECC * Math.sin(e);
})();

// ---------- Icons, the mark, and Orbi ----------
const ICON = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', out: '<path d="M7 17 17 7M8 7h9v9"/>', back: '<path d="M15 18l-6-6 6-6"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M8 4v16M16 4v16"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', pie: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5"/><path d="M16 14h.01"/>',
  food: '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3zm0 0v7"/>',
  bus: '<rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16M8 21v-4M16 21v-4"/>',
  wifi: '<path d="M5 12.5a11 11 0 0 1 14 0M1.5 9a16 16 0 0 1 21 0M8.5 16a6 6 0 0 1 7 0M12 20h.01"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM16 8H8M16 12H8M13 16H8"/>',
  basket: '<path d="M5 11l4-7M19 11l-4-7M2 11h20M3.5 11l1.6 7.4A2 2 0 0 0 7 20h10a2 2 0 0 0 2-1.6l1.6-7.4"/>',
};
const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const logo = (h) => `<svg width="${(h * 746) / 610}" height="${h}" viewBox="-345 -305 746 610" aria-hidden="true"><g transform="rotate(-24)" fill="currentColor"><path d="M 306.9 142.1 A 352 290 0 1 1 334.3 -90.7 A 118 118 0 0 0 300.2 -85.7 A 280 232 0 1 0 273.3 128.3 A 118 118 0 0 0 306.9 142.1 Z"/><circle cx="-118" cy="0" r="92"/><circle cx="334.3" cy="27.3" r="82"/></g></svg>`;

// Orbi's six faces, copied from src/components/Orbi.tsx. Highlights use #F4F4F5, not pure white.
const SPARKLES = ['M 30 31 Q 30 40 39 40 Q 30 40 30 49 Q 30 40 21 40 Q 30 40 30 31 Z', 'M 172 39 Q 172 46 179 46 Q 172 46 172 53 Q 172 46 165 46 Q 172 46 172 39 Z', 'M 176 141 Q 176 150 185 150 Q 176 150 176 159 Q 176 150 167 150 Q 176 150 176 141 Z', 'M 22 134 Q 22 140 28 140 Q 22 140 22 146 Q 22 140 16 140 Q 22 140 22 134 Z'];
function face(mood) {
  const ink = '#18181B', SP = '#F4F4F5';
  const arc = `fill="none" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"`, brow = `fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"`;
  const eye = (x, cy, ry, hx, hy, lx, ly) => `<ellipse cx="${x}" cy="${cy}" rx="9" ry="${ry}" fill="${ink}"/><circle cx="${hx}" cy="${hy}" r="3.6" fill="${SP}"/><circle cx="${lx}" cy="${ly}" r="1.6" fill="${SP}" fill-opacity=".8"/>`;
  const lids = (d) => `<path d="${d}" ${arc}/>`;
  return {
    happy: { e: eye(86, 98, 12, 89, 94, 83, 102) + eye(114, 98, 12, 117, 94, 111, 102), l: lids('M 79 99 Q 86 104 93 99 M 107 99 Q 114 104 121 99'), r: `<path d="M 91 113 Q 100 122 109 113" ${arc}/>` },
    cheeky: { e: eye(86, 98, 12, 89, 94, 83, 102), l: lids('M 79 99 Q 86 104 93 99'), r: `<path d="M 107 99 Q 114 92 121 99" ${arc}/><path d="M 92 114 Q 102 120 110 111" ${arc}/>` },
    thinking: { e: eye(86, 98, 12, 91, 90, 85, 98) + eye(114, 98, 12, 119, 90, 113, 98), l: lids('M 79 99 Q 86 104 93 99 M 107 99 Q 114 104 121 99'), r: `<path d="M 94 116 L 107 113" ${arc}/><circle cx="150" cy="52" r="4" fill="${SP}"/><circle cx="162" cy="40" r="5" fill="${SP}"/><circle cx="177" cy="27" r="6.5" fill="${SP}"/>` },
    celebrating: { e: '', l: '', r: `<path d="M 79 100 Q 86 91 93 100" ${arc}/><path d="M 107 100 Q 114 91 121 100" ${arc}/><path d="M 90 110 Q 100 126 110 110 Z" fill="${ink}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/><path d="M 95 117 Q 100 113 105 117 Q 100 121 95 117 Z" fill="#A1A1AA"/>` + SPARKLES.map((d) => `<path d="${d}" fill="${SP}"/>`).join('') },
    worried: { e: eye(86, 99, 10, 89, 95, 83, 103) + eye(114, 99, 10, 117, 95, 111, 103), l: lids('M 79 100 Q 86 104 93 100 M 107 100 Q 114 104 121 100'), r: `<path d="M 77 87 L 91 82" ${brow}/><path d="M 109 82 L 123 87" ${brow}/><path d="M 92 117 Q 96 113 100 117 Q 104 121 108 117" ${brow}/><path d="M 140 66 Q 147 78 140 82 Q 133 78 140 66 Z" fill="${SP}" stroke="#71717A" stroke-width="1.5"/>` },
    surprised: { e: eye(86, 96, 14, 89, 92, 83, 100) + eye(114, 96, 14, 117, 92, 111, 100), l: lids('M 79 97 Q 86 102 93 97 M 107 97 Q 114 102 121 97'), r: `<path d="M 78 80 Q 85 75 92 79" ${brow}/><path d="M 108 79 Q 115 75 122 80" ${brow}/><ellipse cx="100" cy="118" rx="5" ry="6.5" fill="${ink}"/>` },
  }[mood];
}
let oid = 0;
function orbi(mood = 'happy', size = 96) { // blinks every 4.5 s at 32 px and up, like the app
  const id = 'o' + oid++, f = face(mood);
  return `<svg class="${size >= 32 ? 'blink' : ''}" width="${size}" height="${size}" viewBox="0 0 200 200" overflow="visible" aria-hidden="true" style="display:block;flex:none"><defs><radialGradient id="b${id}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#FAFAFA"/><stop offset=".55" stop-color="#E4E4E7"/><stop offset="1" stop-color="#8E8E96"/></radialGradient><clipPath id="c${id}"><circle cx="100" cy="102" r="60"/></clipPath></defs><ellipse cx="100" cy="108" rx="96" ry="22" transform="rotate(-14 100 108)" fill="none" stroke="#52525B" stroke-width="6"/><circle cx="100" cy="102" r="60" fill="url(#b${id})"/><g clip-path="url(#c${id})" fill="none" stroke="#09090B"><path d="M 30 70 Q 100 58 170 70" stroke-opacity=".06" stroke-width="9"/><path d="M 30 136 Q 100 146 170 134" stroke-opacity=".07" stroke-width="12"/><circle cx="128" cy="130" r="64" stroke-opacity=".1" stroke-width="22" transform="translate(14 14)"/></g><ellipse cx="74" cy="112" rx="8" ry="5" fill="#B4B4BC" fill-opacity=".7"/><ellipse cx="126" cy="112" rx="8" ry="5" fill="#B4B4BC" fill-opacity=".7"/><g class="ey">${f.e}</g><g class="li">${f.l}</g>${f.r}<path d="M 6.9 131.2 A 96 22 -14 0 0 193.1 84.8" fill="none" stroke="#A1A1AA" stroke-width="6" stroke-linecap="round"/></svg>`;
}

// ---------- Phone pictures (sample data), after the app's Home, Orbi chat, About and Accounts ----------
const ACCS = [['Cash', 1250], ['GCash', 2100], ['Maya', 450], ['BPI', 1000]];
const ent = (icon, cat, note, acc, amt) => ({ icon, cat, note, acc, amt });
const LOG3 = [ent('bus', 'Transport', 'pamasahe', 'Cash', 40), ent('food', 'Food', 'ulam', 'Cash', 85), ent('wifi', 'Load & Internet', 'load', 'GCash', 50)];
const sEnt = (e) => `<div class="s-ent"><i>${ic(e.icon, 13)}</i><span><b>${e.cat}</b><small>${e.note} · ${e.acc}</small></span><em>−${peso(e.amt)}</em></div>`;
const tabbar = (on) => `<div class="s-tabbar">${['home', 'list', 'plus', 'pie', 'wallet'].map((n) => `<span class="${n === 'plus' ? 'add' : n === on ? 'on' : ''}">${ic(n, 14)}</span>`).join('')}</div>`;
const SCREENS = {
  home: () => `<div class="s-top"><span class="l">${logo(9)}KEPLER</span><span class="r">${orbi('happy', 16)}${ic('sliders', 12)}</span></div>
<div class="s-head"><span class="s-title">Hi, John Doe</span><span class="s-m">SAT 6 DEC</span></div>
<div class="s-t s-hero"><div class="s-row"><span class="s-lab">Safe to spend</span><span class="s-tag dn-days">15 DAYS TO PAYDAY</span></div><div class="s-big dn-left">₱320</div><div class="s-sm dn-sub">left of ₱320 today</div><div class="track"><i class="dn-bar" style="--f:0"></i></div><div class="s-row s-m"><span>MONTH ₱6,240 / ₱12,000</span><span>52%</span></div></div>
<div class="s-t s-orbi">${orbi('happy', 24)}<span>₱60 under yesterday. Keep that pace!</span></div>
<div class="s-two"><div class="s-t"><span class="s-lab">Limits</span><b>All 3 on track</b>${[['FOOD', 64], ['TRANSPORT', 40], ['LOAD', 30]].map(([n, p]) => `<div class="s-row s-m"><span>${n}</span><span class="s-v">${p}%</span></div>`).join('')}</div><div class="s-t"><span class="s-lab">Accounts</span><b class="dn-total">₱4,800</b>${ACCS.map(([n, v], i) => `<div class="s-row s-m"><span>${n.toUpperCase()}</span><span class="s-v dn-acc" data-i="${i}">${peso(v)}</span></div>`).join('')}</div></div>
<span class="s-lab">Quick log</span><div class="s-ql">${[['food', 'Food'], ['bus', 'Transport'], ['wifi', 'Load'], ['receipt', 'Bills'], ['basket', 'Groceries']].map(([i, n]) => `<span>${ic(i, 14)}${n}</span>`).join('')}</div>${tabbar('home')}`,
  chat: () => `<div class="s-top"><span class="l">${ic('back', 11)}ORBI</span><span class="r">KEPLER</span></div>
<div class="s-bub">pamasahe 40, ulam 85, load 50</div>
<div class="s-say">${orbi('happy', 26)}<span>Got 3. Check them, then save.</span></div>
${LOG3.map(sEnt).join('')}
<div class="s-save">Save all ₱175<i>${ic('arrow', 10)}</i></div>
<div class="s-bar"><i>${ic('camera', 12)}</i><span>Ask Orbi, or say what…</span><i>${ic('mic', 12)}</i></div>`,
  about: () => `<div class="s-top"><span class="l">${ic('back', 11)}SETTINGS</span><span class="r"></span></div>
<div style="display:grid;justify-items:center;gap:4px;padding:14px 0">${logo(34)}<span class="s-title" style="font-size:22px">Kepler</span><span class="s-sm">Keep your money in orbit.</span></div>
<div class="s-t"><span class="s-lab">Why Kepler</span><span>Planets race near the sun and crawl far from it. Money does the same: fast right after payday, slow by the end.</span></div>
<div class="s-t"><span class="s-lab">Your data</span><span>Everything stays on this phone, except what Orbi needs to answer you: your totals, your Category and Account names, and any entries it looks up go to Google Gemini. No account.</span></div>
<div class="s-t"><div class="s-row"><span class="s-lab">Source code</span>${ic('out', 11)}</div></div>
<div class="s-t"><div class="s-row"><span class="s-lab">Licences</span>${ic('out', 11)}</div></div>
<span class="s-lab" style="text-align:center;margin-top:6px">Version 1.0.0</span>`,
  goals: () => `<div class="s-top"><span class="l">${logo(9)}KEPLER</span><span class="r">${ic('sliders', 12)}</span></div>
<span class="s-title">Accounts</span>
<div class="s-t s-hero"><span class="s-lab">Goal · New phone</span><div class="s-big" style="font-size:32px">₱6,500</div><div class="s-sm">of ₱18,000 · ₱1,917 a month until June</div><div class="track"><i style="--f:.36"></i></div></div>
<span class="s-lab">Spending</span><div class="s-t">${ACCS.map(([n, v]) => `<div class="s-row"><span>${n}</span><span class="s-m s-v">${peso(v)}</span></div>`).join('')}</div>
<span class="s-lab">Savings</span><div class="s-t"><div class="s-row"><span>BPI Savings</span><span class="s-m s-v">₱6,500</span></div></div>${tabbar('wallet')}`,
};
$$('[data-screens]').forEach((el) => {
  const names = el.dataset.screens.split(',');
  el.innerHTML = `<div class="scr" role="img" aria-label="Kepler's ${names[0] === 'chat' ? 'Orbi chat' : 'Home screen'} on a phone">${names.map((s, i) => `<div class="screen${i ? '' : ' on'}${/home|goals/.test(s) ? ' tabs' : ''}" data-s="${s}">${SCREENS[s]()}</div>`).join('')}</div>`;
});
// Entry rows on the page (flat rows, not cards inside a card).
const ROWS = { kape: [ent('food', 'Food', 'kape', 'Cash', 120), ent('bus', 'Transport', 'grab', 'GCash', 230)], slip: [ent('food', 'Food', 'Carinderia', 'GCash', 250)] };
$$('[data-entries]').forEach((el) => {
  el.innerHTML = ROWS[el.dataset.entries].map((e) => `<div class="ent"><span class="ent-ic">${ic(e.icon, 15)}</span><span class="ent-t"><b>${e.cat}</b><small>${e.note} · ${e.acc}</small></span><span class="ent-a">−${peso(e.amt)}</span></div>`).join('');
});
$$('.wave').forEach((w) => { w.innerHTML = [8, 18, 30, 14, 36, 22, 10, 26, 34, 16, 8, 20, 30, 12, 24, 6, 18, 28, 14, 8].map((h) => `<i style="height:${h}px"></i>`).join(''); });

// The sticky phone swaps screens as each section reaches the middle of the screen.
const swap = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) $$('.side .screen').forEach((s) => s.classList.toggle('on', s.dataset.s === e.target.dataset.screen));
}, { rootMargin: '-45% 0px -45% 0px' });
$$('[data-screen]').forEach((s) => swap.observe(s));

// ---------- Today's number: start of today ÷ days left, rounded down (the app's rule) ----------
const daily = (money, days) => Math.floor(money / days);
console.assert(daily(4800, 15) === 320 && daily(100, 3) === 33, 'daily number');
const tm = $('#t-money'), td = $('#t-days'), ts = $('#t-spent');
function toy() {
  const m = +tm.value, d = +td.value, s = +ts.value, t = daily(m, d), left = t - s, over = left < 0;
  const tomorrow = d > 1 ? daily(Math.max(0, m - s), d - 1) : null;
  $('#o-money').textContent = peso(m); tm.setAttribute('aria-valuetext', peso(m));
  $('#o-days').textContent = d; td.setAttribute('aria-valuetext', `${d} day${d > 1 ? 's' : ''}`);
  $('#o-spent').textContent = peso(s); ts.setAttribute('aria-valuetext', peso(s));
  $('#e-money').textContent = peso(m); $('#e-days').textContent = d; $('#e-today').textContent = peso(t);
  $('#e-dl').textContent = d > 1 ? 'days to payday' : 'day to payday';
  $('#t-tom').textContent = tomorrow === null ? 'Payday' : peso(tomorrow);
  $('.tom small').hidden = tomorrow === null;
  const leftLine = $('#t-left');
  leftLine.textContent = over ? `Spent ${peso(s)} · ${peso(-left)} over today` : `Spent ${peso(s)} · ${peso(left)} left today`;
  leftLine.classList.toggle('danger', over);
  $('#t-why').textContent = tomorrow === null ? 'Tomorrow your allowance or salary arrives, and a new month starts.'
    : over ? `You went over today, so the next ${d - 1} days shrink a little.`
    : s === t ? 'Right on pace: tomorrow stays the same.'
    : s === 0 ? `Spend less than ${peso(t)} today and the rest spreads over the days left.`
    : `You spent less than ${peso(t)}, so the rest spreads over the days left.`;
  // The phone's Home follows along.
  const f = t ? Math.min(1, s / t) : s ? 1 : 0;
  $$('.dn-left').forEach((e) => { e.textContent = over ? peso(-left) : peso(left); e.classList.toggle('danger', over); });
  $$('.dn-sub').forEach((e) => { e.textContent = over ? 'over today' : `left of ${peso(t)} today`; });
  $$('.dn-days').forEach((e) => { e.textContent = `${d} DAY${d > 1 ? 'S' : ''} TO PAYDAY`; });
  $$('.dn-bar').forEach((e) => { e.style.setProperty('--f', f); e.classList.toggle('over', over); });
  $$('.dn-total').forEach((e) => { e.textContent = peso(m); });
  // Spread the total over the four accounts in the sample's proportions; the last takes the remainder so they add up.
  const parts = ACCS.slice(0, 3).map(([, v]) => Math.min(m, Math.round((m * v) / 4800 / 50) * 50));
  parts.push(m - parts.reduce((x, y) => x + y, 0));
  $$('.dn-acc').forEach((e) => { e.textContent = peso(parts[+e.dataset.i]); });
}
[tm, td, ts].forEach((i) => i.addEventListener('input', toy));
toy();
// The hero's big number is "today's number", not what's left after spending.
$('.today .dn-left').classList.remove('dn-left');

// ---------- Tap Orbi to change its mood ----------
const MOODS = [
  ['happy', '₱60 under yesterday. Keep that pace!'],
  ['cheeky', 'Milk tea again? No judgment. Just counting.'],
  ['thinking', '₱1,500 for shoes? That’s almost 5 days of what’s safe to spend.'],
  ['celebrating', 'New phone goal: 36% there!'],
  ['worried', 'Fun is ₱40 over its limit this month.'],
  ['surprised', 'Whoa, your ₱18,000 sweldo just landed!'],
];
let mi = 0;
const faceEl = $('#orbi-face'), btn = $('#orbi-btn'), moods = $('.moods');
moods.innerHTML = MOODS.map(([m], i) => `<button type="button" aria-label="${m[0].toUpperCase() + m.slice(1)}" aria-pressed="${i === 0}"></button>`).join('');
function setMood(i) {
  mi = (i + MOODS.length) % MOODS.length;
  const [m, line] = MOODS[mi];
  faceEl.innerHTML = orbi(m, 140);
  // A short settle as the face changes; blur hides the swap. Fade only with reduced motion.
  faceEl.firstChild.animate(still ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ transform: 'scale(.92)', filter: 'blur(2px)', opacity: 0.6 }, { transform: 'none', filter: 'blur(0)', opacity: 1 }], { duration: 200, easing: EASE });
  $('#orbi-line').textContent = line;
  btn.setAttribute('aria-label', `Orbi looks ${m}. Tap to change Orbi's mood`);
  $$('button', moods).forEach((b, j) => b.setAttribute('aria-pressed', j === mi));
}
faceEl.innerHTML = orbi('happy', 140);
btn.addEventListener('click', () => setMood(mi + 1));
$$('button', moods).forEach((b, j) => b.addEventListener('click', () => setMood(j)));

// ---------- Scroll: parallax layers and the orbit behind the page ----------
const sky = $('.sky'), spl = $('.spl', sky), orbitG = $('.orbit', sky);
const layers = still ? [] : $$('[data-speed]');
let ticking = false;
function frame() {
  ticking = false;
  const vh = innerHeight;
  // Each layer moves by its distance from the screen's middle × its speed, capped so it never drifts onto nearby text.
  const vis = layers.filter((e) => e.offsetParent !== null);
  const d = vis.map((e) => { const r = e.getBoundingClientRect(); return r.top - (e._ty || 0) + r.height / 2 - vh / 2; });
  const k = innerWidth < 700 ? 0.6 : 1;
  vis.forEach((e, i) => { e._ty = Math.max(-48, Math.min(48, d[i] * e.dataset.speed * k)); e.style.transform = `translate3d(0,${e._ty.toFixed(1)}px,0)`; });
  // Scroll is time: one lap over the page, so the planet races past the sun and crawls far away.
  const max = document.documentElement.scrollHeight - vh, f = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  const p = orbitPoint(HOME + TAU * f);
  spl.setAttribute('cx', p.x.toFixed(1)); spl.setAttribute('cy', p.y.toFixed(1));
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
addEventListener('resize', frame);
// On wide screens the orbit is turned half a lap so the sun sits behind the phone column, away from the text.
const wide = matchMedia('(min-width: 960px)');
const turn = () => orbitG.setAttribute('transform', wide.matches ? 'rotate(180)' : '');
wide.addEventListener('change', turn); turn();
frame();

// ---------- The second-law diagram: 8 slices of equal time; laps every 10 s; drag through a month ----------
const SUN = { x: -217, y: 96 }, LAP = 10000;
$('.wedges').innerHTML = Array.from({ length: 8 }, (_, k) => {
  let d = `M${SUN.x} ${SUN.y}`;
  for (let j = 0; j <= 16; j++) { const p = orbitPoint((TAU * (k + j / 16)) / 8); d += `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }
  return `<path d="${d}Z" fill="${k % 2 ? '#18181B' : '#27272A'}" stroke="#09090B" stroke-width="3"/>`;
}).join('');
const lawSvg = $('.law-fig svg'), lawIn = $('#law-time'), lawBtn = $('#law-btn'), lawDay = $('#law-day');
const law = { t: HOME, t0: 0, paused: still, seen: false, raf: 0 };
const frac = (t) => (((t % TAU) + TAU) % TAU) / TAU; // 0 = nearest the sun = payday
function place(t) {
  const p = orbitPoint(t);
  for (const c of lawSvg.querySelectorAll('.pl,.halo')) { c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); }
  const day = Math.min(30, Math.floor(frac(t) * 30) + 1);
  lawIn.value = Math.round(frac(t) * 1000); lawIn.setAttribute('aria-valuetext', `Day ${day} of 30`); lawDay.textContent = day === 1 ? 'Payday' : `Day ${day}`;
}
function setPaused(p) {
  law.paused = p;
  lawBtn.setAttribute('aria-label', p ? 'Play' : 'Pause'); lawBtn.innerHTML = ic(p ? 'play' : 'pause', 18);
  if (!p) law.t0 = performance.now() - (frac(law.t) * LAP);
  kick();
}
function lap(now) {
  law.raf = 0;
  if (law.paused || !law.seen) return; // runs only while visible and playing
  law.t = TAU * (((now - law.t0) % LAP) / LAP); place(law.t);
  law.raf = requestAnimationFrame(lap);
}
function kick() { if (!law.raf && !law.paused && law.seen) law.raf = requestAnimationFrame(lap); }
lawIn.addEventListener('input', () => { law.t = (lawIn.value / 1000) * TAU; if (!law.paused) setPaused(true); place(law.t); });
lawBtn.addEventListener('click', () => setPaused(!law.paused));
new IntersectionObserver(([e]) => {
  law.seen = e.isIntersecting; kick();
  sky.classList.toggle('dim', e.intersectionRatio > 0.35); // one sun at a time: the background orbit steps back
}, { threshold: [0, 0.35, 0.6] }).observe($('.law-fig'));
place(law.t); setPaused(law.paused);

// ---------- Download: the floating pill on phones, iPhone note, real size and version from GitHub ----------
const dock = $('.dock'), dls = $$('.dl');
const showing = new Set();
new IntersectionObserver((es) => {
  for (const e of es) e.isIntersecting ? showing.add(e.target) : showing.delete(e.target);
  const past = dls[0].getBoundingClientRect().bottom < 0;
  const on = past && showing.size === 0;
  dock.classList.toggle('on', on); dock.tabIndex = on ? 0 : -1; dock.setAttribute('aria-hidden', !on);
}).observe(dls[0]);
dls.slice(1).forEach((d) => new IntersectionObserver(([e]) => { e.isIntersecting ? showing.add(d) : showing.delete(d); dock.classList.toggle('on', !e.isIntersecting && dls[0].getBoundingClientRect().bottom < 0 && !showing.has(dls[0])); }).observe(d));

if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) $$('.ios-note').forEach((n) => { n.hidden = false; });

// ---------- Pop-ups ----------
const modal = $('#modal'), modalBody = $('#modal-body');
function openModal(title, content, doc = false) {
  $('#modal-title').textContent = title;
  modalBody.className = doc ? 'modal-body doc' : 'modal-body';
  modal.classList.toggle('small', !doc);
  modalBody.replaceChildren(content);
  if (!modal.open) modal.showModal();
  modalBody.scrollTop = 0;
}
function openTemplate(name) {
  const t = $(`#tpl-${name}`);
  openModal(t.dataset.title, t.content.cloneNode(true));
}
// Ctrl-click and the like keep opening the link in a new tab.
const plain = (e) => e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
$('#modal-close').addEventListener('click', () => modal.close());
// The dialog's own box is the dark area around the sheet; anything inside it is a child.
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.close(); });
$$('[data-modal]').forEach((a) => a.addEventListener('click', (e) => { if (plain(e)) { e.preventDefault(); openTemplate(a.dataset.modal); } }));

// The privacy pop-up shows privacy.html itself, so the policy is written once. If it can't load, the link opens the page.
$$('[data-privacy]').forEach((a) => a.addEventListener('click', async (e) => {
  if (!plain(e)) return;
  e.preventDefault();
  try {
    const res = await fetch('privacy.html');
    if (!res.ok) throw new Error(res.status);
    const policy = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector('#policy');
    policy.querySelector('h1').remove(); // the pop-up's title says it
    const content = document.createDocumentFragment();
    content.append(...policy.childNodes);
    openModal('Privacy policy', content, true);
  } catch {
    location.href = a.href;
  }
}));

// "How to install" links open the steps, not just scroll to them.
const openSteps = () => { if (location.hash === '#install') $('#install').open = true; };
$$('a[href="#install"]').forEach((a) => a.addEventListener('click', () => { $('#install').open = true; }));
openSteps();

// Set to true with the first release: it decides what Download does when GitHub can't be reached.
const RELEASED = false;
// The latest GitHub release gives the APK's address, size and version.
// Resolves to the address, to null when there's no APK yet, or to undefined when GitHub can't be reached.
const release = fetch('https://api.github.com/repos/chimkenchrls/kepler/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(5000) })
  .then((r) => (r.ok ? r.json() : r.status === 404 ? null : undefined))
  .then((rel) => {
    if (!rel) return rel;
    const apk = (rel.assets || []).find((a) => /\.apk$/i.test(a.name));
    if (!apk) return null;
    const mb = apk.size / 1048576;
    $$('[data-apk]').forEach((a) => { a.href = apk.browser_download_url; });
    $$('[data-size]').forEach((s) => { s.textContent = `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`; });
    $$('[data-size-wrap], .qr').forEach((w) => { w.hidden = false; });
    const v = String(rel.tag_name || '').replace(/^v?/, '');
    if (v) $$('[data-version]').forEach((e) => { e.textContent = 'v' + v; });
    return apk.browser_download_url;
  })
  .catch(() => undefined);
// Download: the file itself, or "Almost ready" while there isn't one, never GitHub's "not found" page.
$$('[data-apk]').forEach((a) => a.addEventListener('click', async (e) => {
  if (!plain(e)) return;
  e.preventDefault();
  const url = await release;
  if (url) location.href = url;
  else if (url === undefined && RELEASED) location.href = a.href;
  else openTemplate('soon');
}));
}
