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

console.log(`${CASES.length + NIGHT.length} maps, ${games} games, ${failures.length} failures`);
if (failures.length) { console.error(failures.slice(0, 20).join('\n')); process.exit(1); }
