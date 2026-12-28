// Run with: node tests/levels.test.js
// Proves that every map can be won within its "best" move count, even against a thief that always finds its best escape.
const fs = require('fs'), path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
const E = require(js('engine.js'))();
const { CASES, NIGHT, BOSSES, BLACKOUT } = new Function(fs.readFileSync(js('levels.js'), 'utf8') + ';return { CASES, NIGHT, BOSSES, BLACKOUT };')();

const failures = [];
let games = 0;
const check = (ok, what) => { if (!ok) failures.push(what); };

check(CASES.length === 60, `expected 60 cases, found ${CASES.length}`);
[...CASES, ...NIGHT].forEach((row, i) => {
  const name = i < CASES.length ? `case ${i + 1}` : `night map ${i - CASES.length + 1}`;
  const [par, moves, skill] = row.slice(9);
  const L = E.gen(row.slice(0, 9)), S = E.solve(L, 14);
  check(moves >= par, `${name}: allows ${moves} moves but needs ${par}`);
  check(E.val(S, 'C', ...L.cops, L.thief) === par, `${name}: solver disagrees with the stored best of ${par}`);
  // A donut on a corner or in a dead end does nothing: the cop stops there anyway.
  const open = (x, y) => x >= 0 && y >= 0 && x < L.w && y < L.h && L.open[y * L.w + x];
  L.stop.forEach((on, p) => {
    const x = p % L.w, y = (p / L.w) | 0;
    if (on) check((open(x - 1, y) && open(x + 1, y)) || (open(x, y - 1) && open(x, y + 1)), `${name}: donut at ${x},${y} is wasted`);
  });
  for (let seed = 0; seed < 60; seed++) {
    const r = E.rng(seed * 7 + 1), q = seed % 3 ? 1 : skill / 100;
    const cops = L.cops.slice();
    let thief = L.thief, won = false;
    for (let n = 0; n < par && !won; n++) {
      const m = E.bestCop(L, S, cops, thief);
      if (!m) break;
      cops[m.i] = m.to;
      thief = E.thiefMove(L, S, cops, thief, q, r);
      if (thief < 0) won = true;
      else if (L.exit[thief]) break;
    }
    games++;
    check(won, `${name}: not won within ${par} moves (seed ${seed})`);
  }
});

// The first case with each item must make the player use it on the opening move, or, for arrows, in the final trap.
const best = (L, S) => {
  const all = E.copMoves(L, L.cops, L.thief).map(m => { const c = L.cops.slice(); c[m.i] = m.to; return { m, v: E.val(S, 'T', c[0], c[1], L.thief) }; });
  const v = Math.min(...all.map(x => x.v));
  return all.filter(x => x.v === v).map(x => x.m);
};
const load = n => { const L = E.gen(CASES[n - 1].slice(0, 9)); return [L, E.solve(L, 14)]; };
{ const [L, S] = load(11); check(best(L, S).every(m => L.stop[m.to]), 'case 11: the donut is not needed'); }
{ const [L] = load(21); check(E.runs(L, L.thief, ...L.cops, []).some(p => L.exit[p]), 'case 21: the car is not under threat'); }
{ const [L, S] = load(41); check(best(L, S).every(m => L.metro.includes(m.to)), 'case 41: the metro is not needed'); }
{
  const [L, S] = load(31), cops = L.cops.slice(), r = E.rng(1);
  let thief = L.thief, last = thief;
  while (thief >= 0) { const m = E.bestCop(L, S, cops, thief); if (!m) break; cops[m.i] = m.to; last = thief; thief = E.thiefMove(L, S, cops, thief, 1, r); }
  const held = [0, 1, 2, 3].some(d => { const x = last % L.w + E.DX[d], y = (last / L.w | 0) + E.DY[d], p = y * L.w + x; return x >= 0 && y >= 0 && x < L.w && y < L.h && L.open[p] && !cops.includes(p) && L.nb[last * 4 + d] < 0; });
  check(thief < 0 && held, 'case 31: the arrow does not hold the thief');
}

// Bosses get away once and change the map. Wherever round one ends, round two must start with the thief free,
// somewhere else and out of reach of the car, and be winnable in the moves it promises.
for (let d = 0; d < 6; d++) {
  const n = d * 10 + 10, [L, S] = load(n), [lo, hi, , trick] = BOSSES[d], M = E.twist(L, trick), Z = E.solve(M, 14);
  let resets = 0;
  for (let seed = 0; seed < 80; seed++) {
    const r = E.rng(seed + 500), cops = L.cops.slice();
    let thief = L.thief, from = thief, caught = false;
    for (let k = 0; k < 40 && !caught; k++) { // a loose player: the best move half the time, any move otherwise
      const all = E.copMoves(L, cops, thief), m = (r() < .5 && E.bestCop(L, S, cops, thief)) || all[Math.floor(r() * all.length)];
      if (!m) break;
      cops[m.i] = m.to;
      from = thief; thief = E.thiefMove(L, S, cops, thief, .8, r);
      if (thief < 0) caught = true; else if (L.exit[thief]) break;
    }
    if (!caught) continue;
    games++;
    const at = E.secondWind(M, Z, cops, lo, hi, from), way = E.runs(M, at.thief, ...at.cops, []);
    check(way.length > 1, `case ${n}: the thief is still trapped in round two (seed ${seed})`);
    check(at.thief !== from, `case ${n}: the thief did not get away (seed ${seed})`);
    check(!way.some(p => M.exit[p]), `case ${n}: round two starts with a clear run to the car (seed ${seed})`);
    if (at.thief === L.thief && at.cops.join() === L.cops.join()) resets++;
    check(at.need <= 14, `case ${n}: round two cannot be won from cops at ${cops} (seed ${seed})`);
    cops.splice(0, 2, ...at.cops);
    let t = at.thief, won = false;
    for (let k = 0; k < at.need && !won; k++) {
      const m = E.bestCop(M, Z, cops, t);
      cops[m.i] = m.to; t = E.thiefMove(M, Z, cops, t, 1, r);
      if (t < 0) won = true;
    }
    check(won, `case ${n}: round two not won in the ${at.need} moves promised (seed ${seed})`);
  }
  check(resets === 0, `case ${n}: round two fell back to the start ${resets} times`);
}

// Every Blackout case before the boss has a power cut that falls within its moves.
BLACKOUT.forEach(([cuts, torch], i) => {
  check(/^[#.]+$/.test(cuts) && cuts.slice(0, CASES[50 + i][9] - 1).includes('#'), `case ${51 + i}: the lights never go out`);
  check(/\./.test(cuts) && !/####/.test(cuts), `case ${51 + i}: more than three dark moves in a row is too much to remember`);
  check(torch >= 2, `case ${51 + i}: the torch is too weak to see the next street`);
});
check(BLACKOUT.length === 9, 'every Blackout case before the boss needs its power cuts');

console.log(`${CASES.length + NIGHT.length} maps, ${games} games, ${failures.length} failures`);
if (failures.length) { console.error(failures.slice(0, 20).join('\n')); process.exit(1); }
