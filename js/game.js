{
const E = Engine(), $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HORIZON = 14; // how far ahead the solver looks; the cases were tuned with the same number

// ---------- the campaign ----------
// CASES and NIGHT rows: seed, width, height, loops, prunes, donuts, cars, one-ways, metro, par, moves, thief skill %, practice-bot win %
const DISTRICTS = [
  { name: 'Old Town', note: 'Learn the streets.', c: '#ffd91a', t: '#17130f', roof: '#ff8a3c', wall: '#c2551a', glass: '#ffe9b0', street: '#fffaf0', mark: '#e3d6bb', boss: 'Fingers Malone', power: 'Skeleton key', how: 'unlock the cuffs and two closed buildings. Round two has new streets to hide in.', now: 'New streets are open!' },
  { name: 'Donut Row', note: 'Cops can’t run past a donut.', c: '#ff8fc4', t: '#17130f', roof: '#8a5bff', wall: '#5a2fd0', glass: '#ffd91a', street: '#fffaf0', mark: '#ecd3dd', boss: 'The Sugar Cat', power: 'Donut storm', how: 'wriggle free and throw two more donuts. Your cops will have to stop at those too.', now: 'Two more donuts!' },
  { name: 'Harbour', note: 'Keep the thief off the getaway car.', c: '#35cbc0', t: '#17130f', roof: '#fff1d6', wall: '#c9a978', glass: '#2a7f9e', street: '#fffaf0', mark: '#cfe6df', boss: 'Captain Slip', power: 'Harbour mist', how: 'vanish in the mist and pop up somewhere else. The getaway car is still waiting.', now: 'Captain Slip is over here!' },
  { name: 'Arrow Heights', note: 'One-way streets bind everyone.', c: '#ff9340', t: '#17130f', roof: '#34a7ff', wall: '#1666b8', glass: '#fff3c4', street: '#fffaf0', mark: '#efdcc6', boss: 'Quickstep Quill', power: 'Turned signs', how: 'break away and turn every one-way street around.', now: 'Every arrow has turned!' },
  { name: 'Metro Central', note: 'In at one station, out at the other.', c: '#a98bff', t: '#17130f', roof: '#ffd91a', wall: '#c79500', glass: '#fff', street: '#fffaf0', mark: '#ddd3f2', boss: 'Tunnel Tess', power: 'Secret tunnel', how: 'dive into a secret tunnel, and both metro stations move.', now: 'The stations have moved!' },
  { name: 'Blackout', note: 'Everything at once, and the sharpest thieves.', c: '#2b2350', t: '#fffaf0', roof: '#ff4f8b', wall: '#9c1f55', glass: '#ffd91a', street: '#cfc6e8', mark: '#a99fcc', boss: 'The Midnight Duchess', power: 'Lights out', how: 'cut the power and run. You’ll only see the streets near your cops, and a pair of eyes.', now: 'Follow the eyes!',
    title: 'Blackout', text: 'The power keeps failing. In the dark you only see the streets near your cops, the thief’s eyes and a getaway car’s lights. Learn the map while the lights are on.', art: Object.assign((g, s, t) => Art.demo('dark', g, s, t), { wide: true, slim: true }) }
];
// Everything that can turn up on a map. Each is introduced the first time a player meets it, in any mode.
const ITEMS = {
  donut: { title: 'Donut shop', on: L => L.stop.some(Boolean), text: 'Cops can’t resist a donut. They stop on it, even with no wall there. The thief runs straight past.' },
  car: { title: 'Getaway car', on: L => L.exit.some(Boolean), text: 'If the thief has a clear run to the car, the case is lost. Put a cop in the way to block it.' },
  arrow: { title: 'One-way street', on: L => L.way.some(w => w >= 0), text: 'Nobody can go against the arrow, cops or thief. Use it like a wall to trap the thief.' },
  metro: { title: 'Metro station', on: L => L.metro.length > 0, text: 'Run into one station and you come out at the other. The thief can ride too, so watch both ends.' }
};
const itemsOn = L => Object.keys(ITEMS).filter(k => ITEMS[k].on(L));
const RANKS = [[0, 'Rookie'], [15, 'Constable'], [40, 'Sergeant'], [75, 'Detective'], [110, 'Inspector'], [150, 'Chief'], [180, 'Legend']];

// ---------- saved progress ----------
const KEY = 'catchup.v1';
let save = { seen: [], stars: [], open: 0, best: 0, music: true, sfx: true, buzz: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* private mode */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };
Sound.on.music = save.music; Sound.on.sfx = save.sfx;
const buzz = p => { if (save.buzz && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* not allowed */ } };

// ---------- the solver runs beside the game so that nothing stutters ----------
let worker = null, jobs = 0; const waiting = new Map();
try {
  worker = new Worker(URL.createObjectURL(new Blob([`${Engine};const E=Engine();onmessage=e=>{const L=E.gen(e.data.spec),S=E.solve(e.data.twist?E.twist(L,e.data.twist):L,e.data.max);postMessage({n:e.data.n,S},[S.C.buffer,S.T.buffer])}`], { type: 'text/javascript' })));
  worker.onmessage = e => { waiting.get(e.data.n)?.(e.data.S); waiting.delete(e.data.n); };
  worker.onerror = () => { worker = null; for (const [, f] of waiting) f(null); waiting.clear(); };
} catch (e) { worker = null; }
const mapOf = (spec, twist) => { const L = E.gen(spec); return twist ? E.twist(L, twist) : L; };
const solveCase = (spec, twist) => new Promise(done => {
  if (!worker) return setTimeout(() => done(E.solve(mapOf(spec, twist), HORIZON)), 60);
  const n = ++jobs; waiting.set(n, done); worker.postMessage({ n, spec, twist, max: HORIZON });
}).then(S => S || E.solve(mapOf(spec, twist), HORIZON));

// ---------- screens and cards ----------
const show = name => { document.body.dataset.screen = name; if (name !== 'play') { document.body.style.setProperty('--ground', DISTRICTS[0].c); document.body.style.setProperty('--on', INK); } };
let cardUp = false, cardLoop = 0, cardClose = null;
function card(html, wire = {}, art, onClose) {
  const c = $('card'); c.innerHTML = html; $('veil').classList.add('on'); cardUp = true; cardClose = onClose || null;
  for (const k in wire) c.querySelector('#' + k).onclick = () => { Sound.wake(); Sound.play('tap'); wire[k](); };
  cancelAnimationFrame(cardLoop);
  const cv = c.querySelector('canvas');
  if (cv && art) {
    const [w, h] = art.wide ? [990, art.slim ? 390 : 540] : [510, 450]; cv.width = w; cv.height = h; cv.className = art.wide ? art.slim ? 'wide slim' : 'wide' : ''; const g = cv.getContext('2d');
    const t0 = performance.now(), draw = ms => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.translate(w / 2, h * .53); art(g, art.wide ? 170 : 230, calm ? (art.wide ? 1.8 : 0) : (ms - t0) / 1000); if (!calm) cardLoop = requestAnimationFrame(draw); };
    draw(t0);
  }
  (c.querySelector('.main') || c).focus({ preventScroll: true });
}
function shut() { cardUp = false; $('veil').classList.remove('on'); cancelAnimationFrame(cardLoop); cardClose = null; }
$('veil').addEventListener('click', e => { if (e.target === $('veil') && cardClose) { const f = cardClose; shut(); f(); } });

const STAR = (on, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" fill="${on ? '#ffd91a' : '#d8d0c2'}" stroke="#17130f" stroke-width="2" stroke-linejoin="round"/></svg>`;
const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const total = () => save.stars.reduce((a, b) => a + (b || 0), 0);

function openMap() {
  show('map');
  const t = total(), i = RANKS.findLastIndex(r => t >= r[0]), up = RANKS[i + 1];
  $('rank').textContent = RANKS[i][1];
  $('rankSub').textContent = up ? `${t} stars. ${up[0] - t} more to make ${up[1]}.` : `All ${t} stars. The city is safe.`;
  $('districts').innerHTML = DISTRICTS.map((d, k) => `<div class="dist" style="--c:${d.c};--t:${d.t}"><canvas width="216" height="216" data-d="${k}" role="img" aria-label="${d.boss}, ${save.stars[k * 10 + 9] ? 'behind bars' : 'still at large'}"></canvas><h3>${d.name}</h3><p>${d.note}</p><div class="route">${Array.from({ length: 10 }, (_, j) => {
    const n = k * 10 + j, st = save.stars[n] || 0, locked = n > save.open;
    return `<button data-n="${n}" class="${locked ? 'shut' : n === save.open ? 'now' : ''}${j === 9 && !locked ? ' boss' : ''}" ${locked ? 'disabled' : ''} aria-label="Case ${n + 1}${j === 9 ? ', ' + d.boss : ''}${locked ? ', locked' : `, ${st} of 3 stars`}">${locked ? LOCK : n + 1}${st ? `<i>${[1, 2, 3].map(s => STAR(s <= st)).join('')}</i>` : ''}</button>`;
  }).join('')}</div></div>`).join('');
  $('districts').querySelectorAll('canvas').forEach(c => { // each boss: a shadow until met, a face once reached, bars once caught
    const k = +c.dataset.d, g = c.getContext('2d'), n = k * 10 + 9, got = save.stars[n] > 0;
    Art.thief(g, 108, 128, 190, k + 1, { cuffed: got });
    if (n > save.open) { g.globalCompositeOperation = 'source-in'; g.fillStyle = INK; g.fillRect(0, 0, 216, 216); }
    if (got) { g.fillStyle = INK; for (let x = 28; x <= 188; x += 32) g.fillRect(x - 4, 12, 8, 190); g.fillRect(16, 8, 184, 14); g.fillRect(16, 194, 184, 14); }
  });
  $('districts').querySelector('.now')?.scrollIntoView({ block: 'center' });
}
$('districts').onclick = e => { const b = e.target.closest('button'); if (b) { Sound.wake(); Sound.play('tap'); startCase(+b.dataset.n); } };

const RULES = `<p>You run two cops. Swipe, and the chosen cop runs that way until something stops them.</p><p>After each of your moves the thief runs in a straight line, as far as they like.</p><p>Block every way out before your moves run out.</p>`;
function howTo(back) {
  const met = Object.keys(ITEMS).filter(k => save.seen.includes(k));
  card(`<h2>How to play</h2>${RULES}${met.length ? `<div class="items">${met.map(k => `<div><canvas width="132" height="132" data-k="${k}"></canvas><p><b>${ITEMS[k].title}</b>${ITEMS[k].text}</p></div>`).join('')}</div>` : ''}<button class="main" id="ok">Got it</button>`, { ok: back });
  $('card').querySelectorAll('[data-k]').forEach(c => { const g = c.getContext('2d'); g.translate(66, 66); const k = c.dataset.k; k === 'arrow' ? Art.arrow(g, 0, 0, 120, 1) : Art[k](g, 0, 0, 120, 0); });
}
// Show an intro for every item on this map that the player has not met yet, then carry on.
function introduce(then) {
  const k = itemsOn(G.L).find(i => !save.seen.includes(i));
  if (!k) return then();
  G.busy = true;
  const art = (g, s, t) => Art.demo(k, g, s, t); art.wide = true;
  let armed = false; setTimeout(() => { armed = true; }, 700); // a stray second tap must not skip it
  const next = () => { if (!armed) return; save.seen.push(k); store(); shut(); introduce(then); };
  card(`<p class="tag">New on the map</p><h2>${ITEMS[k].title}</h2><canvas></canvas><p>${ITEMS[k].text}</p><button class="main" id="ok">Got it</button>`, { ok: next }, art);
}
function settings(back) {
  card(`<h2>Settings</h2><div><label>Music<input type="checkbox" id="sMusic" ${save.music ? 'checked' : ''}></label><label>Sound effects<input type="checkbox" id="sSfx" ${save.sfx ? 'checked' : ''}></label><label>Vibration<input type="checkbox" id="sBuzz" ${save.buzz ? 'checked' : ''}></label></div>
    <button class="main" id="ok">Done</button><div class="two"><button id="how">How to play</button><button id="wipe">Erase progress</button></div>`, {
    ok: () => { shut(); back(); },
    how: () => howTo(() => settings(back)),
    wipe: () => card(`<h2>Erase progress?</h2><p>Every star and your Night shift record will be gone for good.</p><button class="main" id="no">Keep my progress</button><button id="yes">Erase it all</button>`, {
      no: () => settings(back), yes: () => { Object.assign(save, { seen: [], stars: [], open: 0, best: 0 }); store(); G = null; shut(); goHome(); }
    })
  }, null, back);
  $('sMusic').onchange = e => { save.music = Sound.on.music = e.target.checked; store(); };
  $('sSfx').onchange = e => { save.sfx = Sound.on.sfx = e.target.checked; store(); };
  $('sBuzz').onchange = e => { save.buzz = e.target.checked; store(); buzz(30); };
}
function goHome() {
  G = null; Sound.music(false); show('home');
  const shutNight = save.open < 10, nb = $('toNight');
  nb.classList.toggle('locked', shutNight); nb.innerHTML = shutNight ? `<span>${LOCK}Night shift</span><small>Opens after case 10</small>` : 'Night shift';
  $('go').textContent = save.open ? (save.open > 59 ? 'Play' : `Play case ${save.open + 1}`) : 'Play';
}
$('go').onclick = () => { Sound.wake(); Sound.play('tap'); if (save.open > 59) openMap(); else startCase(save.open); };
$('toMap').onclick = () => { Sound.wake(); Sound.play('tap'); openMap(); };
$('mapBack').onclick = () => { Sound.play('tap'); goHome(); };
$('toSet').onclick = () => { Sound.wake(); Sound.play('tap'); settings(() => {}); };
$('toNight').onclick = () => {
  Sound.wake(); Sound.play('tap');
  if (save.open < 10) return card(`<h2>Night shift is locked</h2><canvas></canvas><p>An endless run of thieves that adapts to how well you play. Close ${10 - save.open} more case${save.open === 9 ? '' : 's'} to join.</p><button class="main" id="ok">Got it</button>`, { ok: shut }, (g, s, t) => Art.thief(g, 0, 0, s * 1.6, 2, { t, look: [Math.sin(t), 0] }), () => {});
  card(`<h2>Night shift</h2><canvas></canvas><p>Every arrest brings a harder thief. Three escapes end your shift.</p><p><b>${save.best ? `Your record: ${save.best} arrest${save.best > 1 ? 's' : ''}` : 'No record yet'}</b></p><button class="main" id="ok">Start the shift</button><button id="no">Not now</button>`, { ok: () => { shut(); startNight(); }, no: shut }, (g, s, t) => { Art.cop(g, -s * .5, 0, s * 1.1, 0, { look: [1, 0] }); Art.thief(g, s * .5, 0, s * 1.1, 2, { t, fear: 1, look: [-1, 0] }); }, () => {});
};

// ---------- a case in play ----------
let G = null, run = 0;
const round2 = {}; // where round two of each boss case began, so that a retry can pick up there
const fails = {}, cv = $('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, S = 40, ox = 0, oy = 0, dpr = 1, town = null;
const BLEED = 170; // the canvas reaches behind the controls so that a zoom has no hard edge
const cam = { z: 1, x: 0, y: 0, shake: 0 }, bits = [];
const wait = ms => new Promise(r => setTimeout(r, calm ? ms * .4 : ms));
const cx = p => p % G.L.w + .5, cy = p => (p / G.L.w | 0) + .5;

function layout() {
  if (!G) return;
  const b = $('stage').getBoundingClientRect(); if (!b.width) return;
  dpr = Math.min(3, devicePixelRatio || 1); W = b.width; H = b.height + BLEED * 2; cv.width = W * dpr; cv.height = H * dpr;
  const { w, h } = G.L;
  S = Math.min((W - 14) / (w + .5), (b.height - 16) / (h + .55), 92);
  ox = (W - w * S) / 2; oy = (H - h * S) / 2 + S * .06;
  G.drawn = false; town = document.createElement('canvas');
  const m = S * .4; town.width = (w * S + m * 2) * dpr; town.height = (h * S + m * 2) * dpr;
  const g = town.getContext('2d'); g.scale(dpr, dpr); g.translate(m, m); Art.city(g, G.L, S, G.look, G.spec[0]);
}
// Resizing clears the canvas, so repaint at once instead of showing an empty frame.
new ResizeObserver(() => { layout(); if (G) frame(performance.now()); }).observe($('stage'));

const help = n => (fails[n] >= 2 ? 2 : 0) + (fails[n] >= 4 ? 1 : 0); // backup grows for a player who is stuck
function startCase(n, extra = help(n), resume = null) {
  const d = Math.floor(n / 10), boss = n % 10 === 9, D = DISTRICTS[d];
  begin(CASES[n], { mode: 'case', n, d, boss, hat: boss ? d + 1 : 0, extra, resume });
  $('ttl').textContent = boss ? D.boss : `Case ${n + 1}`; $('sub').textContent = boss ? powerLine(D, resume) : D.name;
  const first = !(save.stars[n] > 0) && !fails[n] && !resume, meet = !resume && (first || !save.seen.includes('boss' + d));
  const news = D.title && !boss && ((first && n % 10 === 0) || !save.seen.includes('dark')); // whichever Blackout case comes first explains the dark
  const tell = () => { G.busy = true; card(`<h2>${D.title}</h2><canvas></canvas><p>${D.text}</p><p><b>Purple bars mark the moves without light.</b></p><button class="main" id="ok">Let’s go</button>`, { ok: () => { if (!save.seen.includes('dark')) save.seen.push('dark'); store(); shut(); ready(); } }, D.art); };
  if (itemsOn(G.L).some(i => !save.seen.includes(i))) introduce(boss && meet ? () => meetBoss(D, n) : news ? tell : ready);
  else if (news) tell();
  else if (boss && meet) meetBoss(D, n);
  else ready();
}
const powerLine = (D, used) => used ? `${D.power} used` : `Superpower: ${D.power}`;
// Before a boss case, show the escape that is coming so that nobody is caught out by it.
function meetBoss(D, n) {
  G.busy = true;
  const art = (g, s, t) => Art.escape(g, s, t, G.hat, G.d, D); art.wide = art.slim = true;
  let armed = false; setTimeout(() => { armed = true; }, 700);
  card(`<p class="tag">Superpower: ${D.power}</p><h2>${D.boss}</h2><canvas></canvas><p>The first time you catch them, they ${D.how}</p><p><b>Catch them twice to close the case.</b></p><button class="main" id="ok">Bring it on</button>`,
    { ok: () => { if (!armed) return; const k = 'boss' + (n - 9) / 10; if (!save.seen.includes(k)) save.seen.push(k); store(); shut(); ready(); } }, art);
}
let night = null;
function startNight() { night = { got: 0, strikes: 0, aim: Math.max(76, 92 - save.best), seen: [] }; nextNight(); }
function nextNight() {
  // Pick the case whose tested win rate is closest to where this player should be pushed.
  const breather = night.got && night.got % 5 === 4 ? 12 : 0, want = Math.max(34, Math.min(95, night.aim + breather));
  // Never more than one unfamiliar item at a time.
  const fresh = c => ['donut', 'car', 'arrow', 'metro'].filter((k, i) => c[5 + i] && !save.seen.includes(k)).length;
  let best = 0, score = 1e9;
  NIGHT.forEach((c, i) => { const s = Math.abs(c[12] - want) + Math.random() * 5 + (night.seen.includes(i) ? 40 : 0) + (fresh(c) > 1 ? 1000 : 0); if (s < score) { score = s; best = i; } });
  night.seen.push(best); if (night.seen.length > 45) night.seen.shift();
  begin(NIGHT[best], { mode: 'night', d: night.got % 2 ? 5 : Math.floor(night.got / 2) % 6, hat: night.got % 5 === 4 ? 2 : 0, extra: 0 });
  $('ttl').textContent = 'Night shift';
  $('sub').textContent = `${night.got} arrest${night.got === 1 ? '' : 's'}, ${3 - night.strikes} chance${night.strikes === 2 ? '' : 's'} left`;
  introduce(ready);
}
function begin(row, o) {
  const spec = row.slice(0, 9), L = E.gen(spec), look = DISTRICTS[o.d];
  const par = row[9], base = row[10];
  G = {
    ...o, id: ++run, spec, L, look, par, base, budget: base + o.extra, left: base + o.extra, q: row[11] / 100,
    s3: par + Math.floor((base - par) * .4), s2: par + Math.ceil((base - par) * .7),
    cops: L.cops.slice(), thief: L.thief, sel: 0, hist: [], undos: 2, tips: 1, busy: true, over: false, S: null, hint: null, coach: null, cuffed: false, cheer: false, gone: false,
    rnd: E.rng(spec[0] + (fails[o.n] || 0) * 97 + (o.mode === 'night' ? Date.now() & 1023 : 0)), t0: performance.now(), routes: 4, queue: null, used: 0, round: 1, whole: true
  };
  const trick = o.boss ? BOSSES[o.d][3] : null;
  if (trick) G.L2 = E.twist(L, trick);
  if (o.resume) enterRound2(o.resume, true);
  G.cuts = o.mode === 'case' && !o.boss && o.n >= 50 ? BLACKOUT[o.n - 50] : null; G.torch = G.cuts ? G.cuts[1] : TORCH;
  G.look1 = [0, 1].map(i => ({ x: cx(G.cops[i]), y: cy(G.cops[i]), dx: 0 })); G.lookT = { x: cx(G.thief), y: cy(G.thief), dx: 0 };
  cam.z = 1; cam.x = cam.y = cam.shake = 0; bits.length = 0;
  document.body.style.setProperty('--ground', look.c); document.body.style.setProperty('--on', look.t);
  show('play'); layout(); hud(); $('coach').textContent = ''; $('say').className = ''; $('power').className = ''; $('siren').className = '';
  Sound.heat(.1); Sound.music(true);
  const id = G.id; if (trick) G.solving2 = solveCase(spec, trick).then(S => { if (G && G.id === id) { G.S2 = S; if (G.round === 2) G.S = S; } return S; });
  G.solving = (o.resume ? G.solving2 : solveCase(spec)).then(S => { if (G && G.id === id) { if (G.round === 1 || o.resume) G.S = S; if (G.wantCoach) coach(); } return S; });
  requestAnimationFrame(frame);
}
function ready() {
  if (!G) return;
  G.busy = false; mood();
  if (G.extra) say(`Backup is here: ${G.extra} extra moves`);
  if (G.mode === 'case' && COACH[G.n]) { G.wantCoach = true; coach(); }
}
// The first cases teach by doing, with a finger showing the way.
const COACH = { 0: ['Swipe anywhere. The cop runs until a wall stops them.'], 1: ['Tap the other cop to switch between them.', 'The thief moves each time you do. Red dots show where they can run.'], 2: ['Close off every red dot to make the arrest.', 'Undo and tips are down here if you need them.'],
  10: ['Run a cop onto the donut. They’ll stop there.', 'Parked with no wall in sight. Now close in.'],
  20: ['The thief can reach the car! Put a cop in the way.', 'Blocked. Keep it that way while you close in.'],
  30: ['The thief can’t go against an arrow. Trap them behind one.'],
  40: ['Run a cop into the metro. They’ll pop out at the other station.', 'Now close in from both sides.'] };
function coach() {
  if (!G || G.over) return;
  const lines = COACH[G.n]; $('coach').textContent = lines[Math.min(G.used, lines.length - 1)] || '';
  if (G.S && G.n !== 2 && G.used < (G.n === 1 ? 3 : 9)) { G.coach = E.bestCop(G.L, G.S, G.cops, G.thief); if (G.coach && (!G.n || G.n > 2)) G.sel = G.coach.i; hud(); }
  else G.coach = null;
}

// Bosses take two arrests. Their superpower changes the map in between. In round two they always find their best way out, and the moves are counted from the solver,
// so it can always be won.
function enterRound2(at, again) {
  G.round = 2; G.whole = !again; G.L = G.L2; G.S = G.S2 || null; G.cops = at.cops.slice(); G.thief = at.thief; G.par = at.need; G.base = at.need + BOSSES[G.d][2];
  G.budget = G.left = G.base + G.extra; G.s3 = G.par + 1; G.s2 = G.base - 1; G.used = 0; G.hist = []; G.undos = 2; G.tips = 1; G.q = 1; G.hint = G.queue = null;
}
async function slip(me) {
  await G.solving2; if (G?.id !== me) return;
  const at = E.secondWind(G.L2, G.S2, G.cops, BOSSES[G.d][0], BOSSES[G.d][1], G.thief), D = G.look, gone = () => G?.id !== me;
  const v = G.lookT, z = { ...cam }, back = at.cops.some((c, i) => c !== G.cops[i]); // the escape can knock the cops back
  await wait(350); if (gone()) return;
  // Name the superpower while the thief is still in cuffs, then show it happen.
  $('say').className = ''; const pc = $('power').firstElementChild.getContext('2d'); pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, 216, 216); Art.thief(pc, 108, 132, 176, G.hat, { look: [1, 0] });
  $('powerName').textContent = D.power + '!'; $('powerWho').textContent = `${D.boss} uses their superpower`;
  $('power').className = 'on'; Sound.play('power'); buzz([20, 40, 20, 40, 60]);
  await new Promise(r => setTimeout(r, 1500)); if (gone()) return;
  $('power').className = ''; const was = G.L, trick = BOSSES[G.d][3], mist = G.d === 2 || !!trick.metro; // these two vanish, the others run for it
  const x0 = v.x, y0 = v.y, x1 = cx(at.thief), y1 = cy(at.thief);
  await tween(300, k => { cam.z = z.z + (1 - z.z) * k; cam.x = z.x * (1 - k); cam.y = z.y * (1 - k); }); if (gone()) return;
  G.cuffed = false; round2[G.n] = at; enterRound2(at); layout(); G.frame = 0; frame(performance.now());
  // Everything the superpower touched gets a puff and a ring, so the new map is easy to read.
  G.changed = [...(trick.open || []), ...(trick.stop || []), ...(trick.metro || []), ...(trick.flip ? [...was.way.keys()].filter(p => was.way[p] >= 0) : [])]; G.changedAt = performance.now();
  Sound.play('poof'); G.changed.forEach(p => puff(cx(p), cy(p), 8)); if (mist) smoke(x0, y0);
  if (trick.dark) { G.fled = G.toldDark = true; power(); }
  if (G.changed.length || trick.dark) { say(D.now, true); await tween(mist ? 260 : 900, k => { if (mist) v.size = 1 - k; }); }
  else await tween(260, k => { v.size = 1 - k; });
  if (gone()) return;
  const from = G.look1.map(c => ({ ...c })); if (!mist) Sound.play('dash', 6);
  G.trail = { x0, y0, x1, y1, k: 0 };
  await tween(850, k => { const e = k * k * (3 - 2 * k); G.trail.k = e; if (!mist) { v.x = x0 + (x1 - x0) * e; v.y = y0 + (y1 - y0) * e - Math.sin(e * Math.PI) * .5; v.dx = Math.sign(x1 - x0); v.run = k * 6; } G.look1.forEach((o, i) => { o.x = from[i].x + (cx(G.cops[i]) - from[i].x) * e; o.y = from[i].y + (cy(G.cops[i]) - from[i].y) * e; }); }); if (gone()) return;
  v.x = x1; v.y = y1; v.dx = 0; v.run = null; G.mark = performance.now(); if (mist) { smoke(x1, y1); Sound.play('metro'); await tween(260, k => { v.size = k; }); v.size = 1; if (gone()) return; }
  G.taunt = true; G.changedAt = performance.now(); $('sub').textContent = powerLine(D, true); $('pips').dataset.id = ''; hud();
  say(D.now, true);
  await new Promise(r => setTimeout(r, 1000)); if (gone()) return;
  G.taunt = false; G.trail = null; G.over = G.busy = G.fled = false; Sound.music(true); mood(); hud();
  say(`${back ? 'Cops knocked back!' : 'Catch them again:'} ${G.left} moves`, true, 2600); Sound.play('warn');
}

// Is this move played in the dark? The first move and the one after a tip are always lit. The last boss cuts the power for all of
// round two, though a retry of it starts with the lights on, for a look at the map.
const cutByBoss = () => G.round === 2 && !!BOSSES[G.d][3].dark;
const unlit = used => cutByBoss() ? used > 0 || G.whole : !!G.cuts && used > 0 && G.cuts[0][(used - 1) % G.cuts[0].length] === '#';
function power() {
  const off = unlit(G.budget - G.left) && !G.hint && (!G.over || G.fled);
  if (off === !!G.off) return;
  G.off = off; Sound.play(off ? 'dark' : 'light'); if (off && !G.toldDark) { G.toldDark = true; say('Lights out!'); }
}

function hud() {
  power();
  $('count').firstChild.textContent = G.left; $('count').lastChild.textContent = G.left === 1 ? 'move left' : 'moves left';
  $('count').classList.toggle('low', G.left <= 3 && !G.over);
  const used = G.budget - G.left;
  if ($('pips').childElementCount !== G.budget || $('pips').dataset.id != G.id) {
    $('pips').dataset.id = G.id;
    $('pips').innerHTML = Array.from({ length: G.budget }, (_, i) => `<i>${G.mode === 'case' && (i + 1 === G.s3 || i + 1 === G.s2 || i + 1 === G.base) ? STAR(true) : ''}</i>`).join('');
  }
  [...$('pips').children].forEach((e, i) => { e.className = (i < used ? 'used' : '') + (unlit(i) ? ' dark' : ''); });
  for (const i of [0, 1]) {
    const b = $('pick' + i); b.classList.toggle('on', G.sel === i); b.setAttribute('aria-pressed', G.sel === i);
    const g = b.firstElementChild.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 174, 174); Art.cop(g, 87, 100, 178, i, {});
  }
  $('undo').lastChild.textContent = G.undos; $('undo').disabled = !G.undos || !G.hist.length;
  $('tip').lastChild.textContent = G.tips; $('tip').disabled = !G.tips;
}
let sayT = 0;
function say(text, hot, ms = 1700) { const e = $('say'); e.textContent = text; e.className = 'on' + (hot ? ' hot' : ''); clearTimeout(sayT); sayT = setTimeout(() => { e.className = ''; }, ms); }

// How tense things are: drives the music, the thief's face and the callouts.
function mood() {
  const r = E.runs(G.L, G.thief, ...G.cops, []), was = G.routes;
  G.spots = r.slice(); G.routes = [0, 1, 2, 3].filter(d => steps(G.thief, d, G.cops).length).length;
  G.fear = Math.max(0, 1 - r.length / 9);
  G.threat = r.some(p => G.L.exit[p]);
  Sound.heat(Math.max(1 - (G.left - 1) / Math.max(5, G.budget - 1), G.fear * .8));
  if (G.over) return;
  if (G.left === 3 && G.used) { say('3 moves left', true); Sound.play('warn'); }
  else if (G.left === 1) { say('Last move!', true); Sound.play('heart'); buzz([40, 90, 40]); }
  else if (G.routes === 1 && was > 1 && G.used) { say('Only one way out!'); Sound.play('heart'); }
  if (G.threat && G.left > 1) say('Block the car!', true);
}
// Cells passed through from p in direction d. A metro ride ends the list with the far station.
function steps(p, d, block) {
  const { L } = G, out = []; let c = p;
  for (;;) {
    const q = L.nb[c * 4 + d]; if (q < 0 || block.includes(q)) break;
    const o = E.other(L, q); if (o >= 0) { if (!block.includes(o) && o !== p) out.push(q, o); break; }
    c = q; out.push(c); if (L.exit[c] && block === G.cops) break;
  }
  return out;
}

// ---------- moving pieces ----------
function tween(ms, f) {
  if (calm) ms = Math.min(ms, 90);
  return new Promise(done => { const t0 = performance.now(), go = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(k); k < 1 ? requestAnimationFrame(go) : done(); }; requestAnimationFrame(go); });
}
async function travel(v, path, d, fast) {
  const { L } = G, ride = path.length > 1 && E.other(L, path[path.length - 1]) === path[path.length - 2] && L.metro.includes(path[path.length - 1]);
  const stop = ride ? path[path.length - 2] : path[path.length - 1], x0 = v.x, y0 = v.y, x1 = cx(stop), y1 = cy(stop), n = Math.abs(x1 - x0) + Math.abs(y1 - y0);
  v.dx = E.DX[d]; v.dy = E.DY[d]; let last = 0;
  await tween(110 + n * (fast ? 46 : 54), k => {
    const e = k < .5 ? 2 * k * k : 1 - (1 - k) ** 2 * 2; v.x = x0 + (x1 - x0) * e; v.y = y0 + (y1 - y0) * e; v.run = k * n * .8; v.hop = Math.abs(Math.sin(k * n * 2.5)) * .06;
    if (k - last > .16) { last = k; puff(v.x - v.dx * .3, v.y + .3, 1); }
  });
  v.run = null; v.hop = 0;
  if (ride) {
    Sound.play('metro'); await tween(170, k => { v.size = 1 - k; });
    const far = path[path.length - 1]; v.x = cx(far); v.y = cy(far); await tween(190, k => { v.size = k; }); v.size = 1;
  }
  v.dx = 0;
}
const settle = v => tween(170, k => { v.squash = Math.sin(k * Math.PI) * .2; }).then(() => { v.squash = 0; });
const puff = (x, y, n) => { if (!calm) for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - .5) * 1.4, vy: -Math.random() * .7, r: .06 + Math.random() * .07, a: 1, c: '#fff', dust: 1 }); };
const smoke = (x, y) => { if (!calm) for (let i = 0; i < 34; i++) { const a = Math.random() * 6.3, v = Math.random() * 1.5; bits.push({ x: x + Math.cos(a) * .15, y: y + Math.sin(a) * .15, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .4, r: .12 + Math.random() * .16, a: 1, c: ['#fff', '#d9cff5', '#a98bff'][i % 3], dust: 1, slow: 1 }); } };
function confetti(x, y) { if (!calm) for (let i = 0; i < 90; i++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 7; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: .07 + Math.random() * .09, a: 1.6, c: ['#ffd91a', '#2160ff', '#ff3127', '#fffaf0', '#35b04a'][i % 5], w: Math.random() * 9 }); } }

async function move(i, d) {
  if (!G || G.over) return;
  if (G.busy) { G.queue = [i, d]; return; }
  const me = G.id, to = E.slide(G.L, G.cops[i], d, G.cops[1 - i], G.thief), v = G.look1[i];
  if (G.sel !== i) { G.sel = i; hud(); }
  if (to < 0) { G.busy = true; Sound.play('bump'); buzz(12); const x = v.x, y = v.y; await tween(130, k => { const e = Math.sin(k * Math.PI) * .13; v.x = x + E.DX[d] * e; v.y = y + E.DY[d] * e; }); if (G?.id === me) G.busy = false; return; }
  G.busy = true; G.hint = G.coach = null; G.queue = null;
  G.hist.push({ cops: G.cops.slice(), thief: G.thief, left: G.left });
  const all = steps(G.cops[i], d, [G.cops[1 - i], G.thief]), path = all.slice(0, all.indexOf(to) + 1);
  G.cops[i] = to; G.left--; G.used++; G.spots = []; G.threat = false; hud();
  Sound.play('run', path.length);
  await travel(v, path, d); if (G?.id !== me) return;
  Sound.play(G.L.stop[to] ? 'donut' : 'skid'); buzz(18); cam.shake = calm ? 0 : .05; puff(v.x, v.y + .3, 4); settle(v);
  if (!E.runs(G.L, G.thief, ...G.cops, []).length) return win();
  if (G.left <= 0) return lose('time');
  await thiefTurn(me);
}
async function thiefTurn(me) {
  await wait(120); if (G?.id !== me) return;
  if (!G.S) await Promise.race([G.solving, wait(2500)]); if (G?.id !== me) return;
  const t = E.thiefMove(G.L, G.S, G.cops, G.thief, G.q, G.rnd), v = G.lookT;
  let d = 0, path = [];
  for (let k = 0; k < 4; k++) { const p = steps(G.thief, k, G.cops), i = p.lastIndexOf(t); if (i >= 0) { d = k; path = p.slice(0, i + 1); break; } }
  G.thief = t; Sound.play('dash', path.length);
  await travel(v, path, d, true); if (G?.id !== me) return;
  if (G.L.exit[t]) return lose('car');
  settle(v); G.busy = false; mood(); hud(); coach2();
  // Boxed in by the other pieces: the turn passes.
  if (!E.copMoves(G.L, G.cops, G.thief).length) { say('Both cops are stuck'); G.busy = true; G.left--; G.used++; hud(); await wait(700); if (G?.id !== me) return; return G.left <= 0 ? lose('time') : thiefTurn(me); }
  if (G.queue) { const q = G.queue; G.queue = null; move(...q); }
}
function coach2() { if (G.mode === 'case' && COACH[G.n]) coach(); else $('coach').textContent = ''; }

async function win() {
  const me = G.id; G.over = true; G.fear = 1; G.used = G.budget - G.left; $('coach').textContent = '';
  Sound.music(false); Sound.play('cuffs'); buzz([30, 60, 90]);
  const x = cx(G.thief), y = cy(G.thief);
  if (!calm) tween(420, k => { const e = 1 - (1 - k) ** 3; cam.z = 1 + .45 * e; cam.x = (x - G.L.w / 2) * e * .75; cam.y = (y - G.L.h / 2) * e * .75; });
  await wait(260); if (G?.id !== me) return;
  G.cuffed = true; cam.shake = calm ? 0 : .14; say('Busted!');
  await wait(330); if (G?.id !== me) return;
  if (G.boss && G.round === 1) { await slip(me); return; }
  G.cheer = true; Sound.play('win'); Sound.play('siren'); if (!calm) $('siren').className = 'on'; confetti(x, y);
  await wait(1250); if (G?.id !== me) return;
  if (G.mode === 'night') {
    night.got++; night.aim -= 5; if (night.got > save.best) { save.best = night.got; store(); }
    return nextNight();
  }
  const n = G.n, used = G.used, tries = (fails[n] || 0) + 1, st = Math.min(G.whole ? 3 : 2, used <= G.s3 ? 3 : used <= G.s2 ? 2 : 1);
  delete round2[n];
  const before = total(), rank = v => RANKS.findLast(r => v >= r[0])[1]; fails[n] = 0;
  save.stars[n] = Math.max(save.stars[n] || 0, st); save.open = Math.max(save.open, n + 1); store();
  const up = rank(total()) !== rank(before), last = n === 59;
  card(`<div class="stars" role="img" aria-label="${st} of 3 stars">${[1, 2, 3].map(i => STAR(i <= st, i <= st ? 'got' : '')).join('')}</div><h2>${G.boss ? G.look.boss + ' is behind bars' : 'Case closed'}</h2>
    <p>${G.left === 0 ? 'On your very last move! ' : ''}${tries > 1 ? `Caught on try ${tries}. ` : ''}${!G.whole ? 'Win both rounds in one go for 3 stars.' : used <= G.par ? `Arrest in ${used} move${used > 1 ? 's' : ''}. It doesn’t get better than that.` : `Arrest in ${used} moves. ${st < 3 ? `Do it in ${G.s3} for 3 stars.` : 'Sharp work.'}`}</p>
    ${up ? `<p><b>Promoted to ${rank(total())}!</b></p>` : ''}<button class="main" id="next">${last ? 'See all cases' : n % 10 === 9 ? `On to ${DISTRICTS[G.d + 1].name}` : 'Next case'}</button><div class="two"><button id="again">Play again</button><button id="list">Cases</button></div>`,
  { next: () => { shut(); last ? (Sound.music(false), G = null, openMap()) : startCase(n + 1); }, again: () => { shut(); startCase(n, 0); }, list: () => { shut(); G = null; openMap(); } });
  $('card').querySelectorAll('.got').forEach((e, i) => { e.style.animationDelay = .25 + i * .22 + 's'; setTimeout(() => { Sound.play('star', i); buzz(20); }, 300 + i * 220); });
}

async function lose(why) {
  const me = G.id; G.over = true; Sound.music(false); hud(); $('coach').textContent = '';
  // How close was it? The solver knows how many more moves the arrest needed.
  const need = why === 'time' && G.S ? E.val(G.S, 'T', ...G.cops, G.thief) : E.INF;
  if (why === 'car') { Sound.play('car'); G.gone = true; G.carAt = performance.now(); say('The thief got to the car!', true); }
  else { say('Out of moves!', true); G.taunt = true; }
  buzz([120, 60, 120]); await wait(why === 'car' ? 900 : 550); if (G?.id !== me) return;
  Sound.play('lose'); await wait(650); if (G?.id !== me) return;
  if (G.mode === 'night') {
    night.strikes++; night.aim += 10;
    if (night.strikes < 3) return nextNight();
    const got = night.got, rec = got && got === save.best;
    return card(`<canvas></canvas><h2>${rec ? 'New record' : 'Shift over'}</h2><p><b>${got} arrest${got === 1 ? '' : 's'}</b></p><p>${rec ? 'Nobody has worked a longer night here.' : `Your record is ${save.best}.`}</p><button class="main" id="again">Another shift</button><button id="home">Go home</button>`,
      { again: () => { shut(); startNight(); }, home: () => { shut(); goHome(); } }, (g, s, t) => Art.thief(g, 0, s * .1, s * 1.6, 2, { t, hop: Math.abs(Math.sin(t * 6)) * .09 }));
  }
  const n = G.n, f = fails[n] = (fails[n] || 0) + 1, at = G.round === 2 ? round2[n] : null;
  const line = why === 'car' ? 'Keep a cop between the thief and the car.' : need < 4 ? `So close. You were ${need === 1 ? 'one move' : need + ' moves'} from the arrest.` : 'The thief still had room to run. Try closing in with both cops.';
  card(`<canvas></canvas><h2>Got away!</h2><p>${line}</p>${f >= 2 ? `<p><b>Backup is on its way: ${help(n)} extra moves.</b></p>` : ''}<button class="main" id="again">${G.round === 2 ? 'Try round two again' : 'Try again'}</button><div class="two"><button id="list">Cases</button>${f >= 4 && n >= save.open && n < 59 ? '<button id="skip">Skip this case</button>' : '<button id="home">Home</button>'}</div>`,
    { again: () => { shut(); startCase(n, help(n), at); }, list: () => { shut(); G = null; openMap(); }, ...(f >= 4 && n >= save.open && n < 59 ? { skip: () => { save.open = n + 1; store(); shut(); startCase(n + 1); } } : { home: () => { shut(); goHome(); } }) },
    (g, s, t) => why === 'car' ? Art.car(g, 0, s * .2, s * 1.7, t) : Art.thief(g, 0, s * .1, s * 1.6, G ? G.hat : 0, { t, hop: Math.abs(Math.sin(t * 6)) * .09 }));
}

$('undo').onclick = () => {
  if (!G || G.busy || G.over || !G.hist.length || !G.undos) return;
  const h = G.hist.pop(); G.undos--; G.cops = h.cops; G.thief = h.thief; G.left = h.left; G.used--; G.hint = null; G.queue = null; Sound.play('undo');
  G.cops.forEach((c, i) => Object.assign(G.look1[i], { x: cx(c), y: cy(c) })); Object.assign(G.lookT, { x: cx(G.thief), y: cy(G.thief) });
  mood(); hud(); coach2();
};
$('tip').onclick = async () => {
  if (!G || G.busy || G.over || !G.tips) return;
  const me = G.id; if (!G.S) await G.solving; if (G?.id !== me || G.busy || G.over || !G.tips) return;
  const b = E.bestCop(G.L, G.S, G.cops, G.thief);
  if (!b) return say(G.hist.length && G.undos ? 'No sure arrest from here. Try undo.' : 'No sure arrest from here');
  G.tips--; G.hint = b; G.sel = b.i; Sound.play('tip'); hud();
};
for (const i of [0, 1]) $('pick' + i).onclick = () => { if (G && !G.over && G.sel !== i) { G.sel = i; Sound.play('pick'); buzz(10); hud(); } };
$('pause').onclick = () => {
  if (!G || G.over) return; Sound.play('tap'); Sound.music(false);
  const on = () => Sound.music(true), isNight = G.mode === 'night';
  const menu = () => card(`<h2>Paused</h2><button class="main" id="go2">Keep playing</button>${isNight ? '' : `<button id="again">Restart ${G.round === 2 ? 'round two' : 'case'}</button>`}<div class="two"><button id="opts">Settings</button><button id="quit">${isNight ? 'End shift' : 'Cases'}</button></div>`, {
    go2: () => { shut(); on(); }, ...(isNight ? {} : { again: () => { const n = G.n, x = G.extra, at = G.round === 2 ? round2[n] : null; shut(); startCase(n, x, at); } }), opts: () => settings(menu), quit: () => { shut(); if (isNight) goHome(); else { G = null; openMap(); } }
  }, null, on);
  menu();
};

// ---------- touch, mouse and keyboard ----------
let down = null;
const spot = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left - ox) / S, (e.clientY - b.top - oy) / S]; };
$('play').addEventListener('pointerdown', e => {
  if (!G || G.over || e.target.closest('button')) return;
  Sound.wake(); const [x, y] = spot(e); let near = -1, nd = .85;
  G.cops.forEach((c, i) => { const q = Math.hypot(cx(c) - x, cy(c) - y); if (q < nd) { nd = q; near = i; } });
  down = { id: e.pointerId, x: e.clientX, y: e.clientY, near };
  if (near >= 0 && near !== G.sel) { G.sel = near; down.picked = true; Sound.play('pick'); buzz(10); hud(); }
});
addEventListener('pointermove', e => {
  if (!down || e.pointerId !== down.id || !G) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  down = null; move(G.sel, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
});
addEventListener('pointercancel', () => { down = null; });
addEventListener('pointerup', e => {
  if (!down || e.pointerId !== down.id || !G) return;
  const was = down; down = null; if (was.near >= 0) return;
  // A tap on a street sends whichever cop can run that way, the chosen one first.
  const [x, y] = spot(e), p = Math.floor(y) * G.L.w + Math.floor(x); if (x < 0 || y < 0 || x >= G.L.w || y >= G.L.h) return;
  for (const i of [G.sel, 1 - G.sel]) for (let d = 0; d < 4; d++) {
    const to = E.slide(G.L, G.cops[i], d, G.cops[1 - i], G.thief); if (to < 0) continue;
    const path = steps(G.cops[i], d, [G.cops[1 - i], G.thief]);
    if (path.slice(0, path.indexOf(to) + 1).includes(p)) return move(i, d);
  }
});
addEventListener('keydown', e => {
  if ($('veil').classList.contains('on')) { if (e.key === 'Escape' && cardClose) { const f = cardClose; shut(); f(); } return; }
  if (!G || document.body.dataset.screen !== 'play') return;
  const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 }[e.key];
  Sound.wake();
  if (d !== undefined) { e.preventDefault(); if (!e.repeat) move(G.sel, d); }
  else if (e.key === ' ') { e.preventDefault(); $('pick' + (1 - G.sel)).click(); }
  else if (e.key === 'z') $('undo').click(); else if (e.key === 'h') $('tip').click(); else if (e.key === 'Escape') $('pause').click();
});

// ---------- drawing ----------
const shade = document.createElement('canvas');
const LIP = .42; // roofs on the top row stick out of the map by this much, so the dark reaches past the edge
function blackout(g, u) { // solid black, with a pool of torchlight around each cop: nothing of the map shows outside it
  const LAMP = G.torch, { w, h } = G.L, k = 48; shade.width = (w + LIP * 2) * k; shade.height = (h + LIP * 2) * k;
  const c = shade.getContext('2d'); c.fillStyle = G.look.c; c.fillRect(0, 0, shade.width, shade.height);
  c.fillStyle = '#05030c'; c.beginPath(); c.roundRect((LIP - .19) * k, (LIP - .19) * k, (w + .38) * k, (h + .38) * k, k * .24); c.fill(); c.globalCompositeOperation = 'destination-out';
  for (const o of G.look1) { const x = (o.x + LIP) * k, y = (o.y + LIP) * k, f = c.createRadialGradient(x, y, k * LAMP * .55, x, y, k * LAMP * 1.15); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); c.fillStyle = f; c.fillRect(0, 0, shade.width, shade.height); }
  g.globalAlpha = G.dark; g.drawImage(shade, -LIP * u, -LIP * u, (w + LIP * 2) * u, (h + LIP * 2) * u); g.globalAlpha = 1;
  // A getaway car keeps its lights on, so that nobody loses to a car they could not see.
  if (!G.gone) G.L.exit.forEach((on, p) => { if (on) Art.carLights(g, cx(p) * u, cy(p) * u, u * .98, G.dark); });
}
let prev = 0;
function frame(ms) {
  if (!G || document.body.dataset.screen !== 'play') { prev = 0; return; }
  if (G.frame === ms) return; G.frame = ms; requestAnimationFrame(frame);
  if (cardUp && G.drawn && !bits.length) return; // nothing moves behind a card
  G.drawn = true;
  const dt = Math.min(.05, prev ? (ms - prev) / 1000 : .016), t = calm ? 0 : ms / 1000; prev = ms;
  const g = ctx, { L } = G, u = S;
  cam.shake *= .86; const sx = (Math.random() - .5) * cam.shake * u, sy = (Math.random() - .5) * cam.shake * u;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  g.translate(W / 2 + sx, H / 2 + sy); g.scale(cam.z, cam.z); g.translate(-W / 2 - cam.x * u, -H / 2 - cam.y * u); g.translate(ox, oy);
  if (town) g.drawImage(town, -u * .4, -u * .4, town.width / dpr, town.height / dpr);
  const live = !G.over && !G.busy;
  // where the thief can run
  if (!G.over && G.spots) { g.fillStyle = '#ff3127'; for (const p of G.spots) { g.beginPath(); g.arc(cx(p) * u, cy(p) * u, u * .085, 0, 7); g.fill(); } }
  for (let p = 0; p < L.exit.length; p++) if (L.exit[p]) {
    const away = G.gone ? ((ms - G.carAt) / 420) ** 2 : 0, x = cx(p), y = cy(p);
    if (G.threat && live) { g.setLineDash([u * .16, u * .12]); g.lineDashOffset = -t * u; g.lineWidth = u * .1; g.strokeStyle = '#ff3127'; g.beginPath(); g.moveTo(G.lookT.x * u, G.lookT.y * u); g.lineTo(x * u, y * u); g.stroke(); g.setLineDash([]); }
    Art.car(g, (x + away) * u, y * u, u * .98, t);
  }
  const glow = (ms - G.changedAt) / 1000; // what a superpower just changed
  if (glow >= 0 && glow < 4) for (const p of G.changed) { g.beginPath(); g.arc(cx(p) * u, cy(p) * u, u * (.5 + (calm ? 0 : .06 * Math.sin(glow * 8))), 0, 7); g.lineWidth = u * .1; g.strokeStyle = INK; g.stroke(); g.lineWidth = u * .06; g.strokeStyle = '#ffd91a'; g.stroke(); }
  G.dark = Math.max(0, Math.min(1, (G.dark || 0) + (G.off && !G.cuffed ? 1 : -1) * dt * 3.2)); // the lights come back with the arrest
  if (G.dark) blackout(g, u);
  // where the chosen cop would end up
  if (live) for (let d = 0; d < 4; d++) {
    const i = G.sel, to = E.slide(L, G.cops[i], d, G.cops[1 - i], G.thief); if (to < 0) continue;
    const path = steps(G.cops[i], d, [G.cops[1 - i], G.thief]), cut = path.slice(0, path.indexOf(to) + 1), x = cx(to) * u, y = cy(to) * u, hot = G.hint && G.hint.i === i && G.hint.d === d;
    g.fillStyle = '#2160ff'; for (const p of cut.slice(0, -1)) if (!L.metro.includes(p)) { g.beginPath(); g.arc(cx(p) * u, cy(p) * u, u * .065, 0, 7); g.fill(); }
    const r = u * (.27 + (hot ? .06 : .02) * Math.sin(t * 6)); const item = L.stop[to] || L.exit[to] || L.metro.includes(to); // keep items visible under the ring
    g.beginPath(); g.arc(x, y, item ? u * .44 : r, 0, 7); g.fillStyle = hot ? '#ffd91a' : '#2160ff55'; if (!item) g.fill(); g.lineWidth = u * .06; g.strokeStyle = hot ? item ? '#ff3127' : INK : '#2160ff'; if (item) g.lineWidth = u * .08; g.stroke(); if (item) continue;
    g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2); g.beginPath(); g.moveTo(-u * .1, u * .05); g.lineTo(0, -u * .07); g.lineTo(u * .1, u * .05); g.lineWidth = u * .07; g.lineCap = g.lineJoin = 'round'; g.stroke(); g.restore();
  }
  if (G.trail) { // the way a boss got out
    const q = G.trail, n = Math.max(3, Math.round(Math.hypot(q.x1 - q.x0, q.y1 - q.y0) * 2.5));
    for (let i = 0; i <= n; i++) { const e = i / n; if (e > q.k) break; g.beginPath(); g.arc((q.x0 + (q.x1 - q.x0) * e) * u, (q.y0 + (q.y1 - q.y0) * e - Math.sin(e * Math.PI) * .5) * u, u * .1, 0, 7); g.fillStyle = '#a98bff'; g.fill(); g.lineWidth = u * .04; g.strokeStyle = INK; g.stroke(); }
  }
  const since = (ms - G.mark) / 1000;
  if (since >= 0 && since < 3) for (const o of [0, .5]) { const f = calm ? .4 : (since + o) % 1; g.globalAlpha = 1 - f; g.beginPath(); g.arc(G.lookT.x * u, G.lookT.y * u, u * (.4 + f * .7), 0, 7); g.lineWidth = u * .09; g.strokeStyle = '#ff3127'; g.stroke(); g.globalAlpha = 1; }
  const near = G.look1.slice().sort((a, b) => Math.hypot(a.x - G.lookT.x, a.y - G.lookT.y) - Math.hypot(b.x - G.lookT.x, b.y - G.lookT.y))[0];
  const gaze = (a, b) => { const x = b.x - a.x, y = b.y - a.y, n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  const cast = G.look1.map((v, i) => ({ y: v.y, draw() {
    const chosen = live && G.sel === i, idle = Math.abs(Math.sin(t * 3 + i)) * .02;
    if (chosen) { g.beginPath(); g.ellipse(v.x * u, (v.y + .36) * u, u * .4, u * .17, 0, 0, 7); g.fillStyle = '#ffd91a'; g.fill(); g.lineWidth = u * .05; g.strokeStyle = INK; g.stroke(); }
    Art.cop(g, v.x * u, v.y * u, u * (v.size ?? 1) * 1.02, i, { ...v, look: gaze(v, G.lookT), cheer: G.cheer, hop: G.cheer ? Math.abs(Math.sin(t * 9 + i)) * .16 : (v.hop || 0) + (chosen ? Math.abs(Math.sin(t * 5)) * .07 : idle) });
  } }));
  const lamp = Math.min(...G.look1.map(c => Math.hypot(c.x - G.lookT.x, c.y - G.lookT.y))) < G.torch;
  if (!G.gone) cast.push({ y: G.lookT.y, draw() { if (G.dark > .6 && !lamp) return Art.peepers(g, G.lookT.x * u, G.lookT.y * u, u * (G.lookT.size ?? 1), gaze(G.lookT, near), t); const v = G.lookT, shiver = G.fear > .6 && !G.over ? Math.sin(t * 50) * .012 : 0; Art.thief(g, (v.x + shiver) * u, v.y * u, u * (v.size ?? 1) * 1.02, G.hat, { ...v, t, fear: G.taunt ? 0 : G.fear || 0, cuffed: G.cuffed, look: gaze(v, near), hop: G.taunt ? Math.abs(Math.sin(t * 9)) * .16 : v.hop || 0 }); } });
  cast.sort((a, b) => a.y - b.y).forEach(c => c.draw());
  if (G.cuffed) { // cell bars drop over the thief
    const v = G.lookT; g.lineWidth = u * .075; g.strokeStyle = INK; for (const a of [-.3, -.1, .1, .3]) { g.beginPath(); g.moveTo((v.x + a) * u, (v.y - .52) * u); g.lineTo((v.x + a) * u, (v.y + .42) * u); g.stroke(); }
    Art.blob(g, (v.x - .42) * u, (v.y - .6) * u, u * .84, u * .11, u * .04, INK); Art.blob(g, (v.x - .42) * u, (v.y + .36) * u, u * .84, u * .11, u * .04, INK);
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.a -= dt * (b.slow ? 1.2 : b.dust ? 2.6 : 1); if (!b.dust) { b.vy += 12 * dt; b.vx *= .985; }
    if (b.a <= 0) { bits.splice(i, 1); continue; }
    g.globalAlpha = Math.min(1, b.a); g.fillStyle = b.c;
    if (b.dust) { g.beginPath(); g.arc(b.x * u, b.y * u, b.r * u * (2 - b.a), 0, 7); g.fill(); } else { g.save(); g.translate(b.x * u, b.y * u); g.rotate(b.w + t * 8); g.fillRect(-b.r * u, -b.r * u * .5, b.r * u * 2, b.r * u); g.restore(); }
    g.globalAlpha = 1;
  }
  const c = G.coach;
  if (c && live) { // the teaching finger
    const a = G.cops[c.i], far = steps(a, c.d, [G.cops[1 - c.i], G.thief]).filter(p => c.d % 2 ? cy(p) === cy(a) && (cx(p) - cx(a)) * E.DX[c.d] > 0 : cx(p) === cx(a) && (cy(p) - cy(a)) * E.DY[c.d] > 0), halt = far.indexOf(c.to), reach = halt < 0 ? far.length : halt + 1, e = far[Math.min(reach, 3) - 1] ?? c.to, k = calm ? .5 : (t * .75) % 1, m = Math.min(1, k * 1.5), swap = G.sel !== c.i;
    const x = (cx(a) + (swap ? 0 : (cx(e) - cx(a)) * m)) * u, y = (cy(a) + (swap ? 0 : (cy(e) - cy(a)) * m)) * u, r = u * (swap ? .3 - .07 * Math.sin(k * 6.3) : .24);
    g.globalAlpha = k > .8 && !swap ? (1 - k) * 5 : 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#ffffffcc'; g.fill(); g.lineWidth = u * .07; g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1;
  }
}

goHome();
window.catchup = { get state() { return G; }, engine: E, move, startCase, startNight, save };
}
