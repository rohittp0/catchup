// Run with: node tests/levels.test.js
// Proves that every map can be won within its "best" move count, even against a thief that always finds its best escape.
const fs = require('fs'), path = require('path');
const js = f => path.join(__dirname, '..', 'js', f);
const E = require(js('engine.js'))();
const { CASES, NIGHT } = new Function(fs.readFileSync(js('levels.js'), 'utf8') + ';return { CASES, NIGHT };')();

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

console.log(`${CASES.length + NIGHT.length} maps, ${games} games, ${failures.length} failures`);
if (failures.length) { console.error(failures.slice(0, 20).join('\n')); process.exit(1); }
