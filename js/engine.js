function Engine() {
  // Directions: 0 up, 1 right, 2 down, 3 left
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], INF = 255;
  function rng(a) {
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // spec: [seed, w, h, loops, prunes, stops, exits, oneways, metro]
  function gen(spec) {
    const [seed, w, h, loops, prunes, stops, exits, oneways, metro] = spec;
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
    const at = (x, y) => y * w + x, open = new Uint8Array(w * h);
    const nodes = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) nodes.push([x, y]);
    const start = pick(nodes), stack = [start];
    open[at(...start)] = 1;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1], c = [];
      for (let d = 0; d < 4; d++) {
        const nx = x + 2 * DX[d], ny = y + 2 * DY[d];
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !open[at(nx, ny)]) c.push(d);
      }
      if (!c.length) { stack.pop(); continue; }
      const d = pick(c);
      open[at(x + DX[d], y + DY[d])] = 1;
      open[at(x + 2 * DX[d], y + 2 * DY[d])] = 1;
      stack.push([x + 2 * DX[d], y + 2 * DY[d]]);
    }
    const links = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + y) % 2 && !open[at(x, y)]) links.push(at(x, y));
    for (let i = 0; i < loops && links.length; i++) open[links.splice(Math.floor(r() * links.length), 1)[0]] = 1;
    const degree = (x, y) => {
      let n = 0;
      for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (a >= 0 && b >= 0 && a < w && b < h && open[at(a, b)]) n++; }
      return n;
    };
    for (let i = 0; i < prunes; i++) {
      const ends = nodes.filter(([x, y]) => open[at(x, y)] && degree(x, y) === 1);
      if (!ends.length) break;
      const [x, y] = pick(ends);
      open[at(x, y)] = 0;
      for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (a >= 0 && b >= 0 && a < w && b < h) open[at(a, b)] = 0; }
    }
    const L = { w, h, open, stop: new Uint8Array(w * h), way: new Int8Array(w * h).fill(-1), exit: new Uint8Array(w * h), metro: [] };
    const free = nodes.filter(([x, y]) => open[at(x, y)]), used = new Set();
    const take = list => {
      const c = list.filter(([x, y]) => !used.has(at(x, y)));
      if (!c.length) return null;
      const p = pick(c); used.add(at(...p)); return p;
    };
    const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
    if (metro) {
      const a = take(free), b = a && take(free.filter(p => far(p, a) >= (w + h) / 2 - 1));
      if (b) L.metro = [at(...a), at(...b)];
    }
    for (let i = 0; i < exits; i++) {
      const p = take(free.filter(([x, y]) => x === 0 || y === 0 || x === w - 1 || y === h - 1));
      if (p) L.exit[at(...p)] = 1;
    }
    // A donut only matters where a cop could otherwise run straight past, never on a corner or in a dead end.
    const is = (x, y) => x >= 0 && y >= 0 && x < w && y < h && open[at(x, y)];
    const passable = ([x, y]) => (is(x - 1, y) && is(x + 1, y)) || (is(x, y - 1) && is(x, y + 1));
    for (let i = 0; i < stops; i++) { const p = take(free.filter(passable)); if (p) L.stop[at(...p)] = 1; }
    const mids = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + y) % 2 && open[at(x, y)]) mids.push([x, y]);
    for (let i = 0; i < oneways; i++) {
      const p = take(mids);
      if (p) L.way[at(...p)] = p[0] % 2 ? (r() < .5 ? 1 : 3) : (r() < .5 ? 0 : 2);
    }
    const t = take(free), c1 = t && take(free.filter(p => far(p, t) >= 4)), c2 = c1 && take(free.filter(p => far(p, t) >= 4));
    if (!c2) return null;
    L.thief = at(...t); L.cops = [at(...c1), at(...c2)];
    return prepare(L);
  }
  // nb[p*4+d] = the cell one step from p in direction d, or -1
  function prepare(L) {
    const n = L.w * L.h, nb = new Int16Array(n * 4).fill(-1);
    for (let p = 0; p < n; p++) if (L.open[p]) for (let d = 0; d < 4; d++) {
      const x = p % L.w + DX[d], y = (p / L.w | 0) + DY[d];
      if (x < 0 || y < 0 || x >= L.w || y >= L.h) continue;
      const q = y * L.w + x, back = (d + 2) % 4;
      if (!L.open[q] || L.way[p] === back || L.way[q] === back) continue;
      nb[p * 4 + d] = q;
    }
    L.nb = nb;
    return L;
  }
  // A boss's superpower changes the map between rounds: a new street, more donuts, turned arrows or moved stations.
  function twist(L, p = {}) {
    const M = { ...L, open: L.open.slice(), stop: L.stop.slice(), way: L.way.slice(), metro: p.metro || L.metro };
    for (const c of p.open || []) M.open[c] = 1;
    for (const c of p.stop || []) M.stop[c] = 1;
    if (p.flip) M.way = M.way.map(d => (d < 0 ? d : (d + 2) % 4));
    return prepare(M);
  }
  const other = (L, p) => L.metro.length ? (p === L.metro[0] ? L.metro[1] : p === L.metro[1] ? L.metro[0] : -1) : -1;
  // Where a cop ends up when it slides from p in direction d. -1 if it cannot move.
  function slide(L, p, d, b1, b2) {
    let c = p;
    for (;;) {
      const q = L.nb[c * 4 + d];
      if (q < 0 || q === b1 || q === b2) break;
      const o = other(L, q);
      if (o >= 0) { if (o === b1 || o === b2) break; if (o === p) return c === p ? -1 : c; return o; }
      c = q;
      if (L.stop[c]) break;
    }
    return c === p ? -1 : c;
  }
  // Every cell the thief can run to in one turn.
  function runs(L, t, a, b, out) {
    out.length = 0;
    for (let d = 0; d < 4; d++) {
      let c = t;
      for (;;) {
        const q = L.nb[c * 4 + d];
        if (q < 0 || q === a || q === b) break;
        const o = other(L, q);
        if (o >= 0) { if (o !== a && o !== b && o !== t) out.push(o); break; }
        c = q; out.push(c);
        if (L.exit[c]) break;
      }
    }
    return out;
  }
  // Retrograde solve. T[a,b,t] = cop moves still needed after the thief's reply, C = the same with cops to move.
  function solve(L, max = 30) {
    const cells = [], id = new Int16Array(L.w * L.h).fill(-1);
    for (let p = 0; p < L.open.length; p++) if (L.open[p]) { id[p] = cells.length; cells.push(p); }
    const N = cells.length, C = new Uint8Array(N * N * N).fill(INF), T = new Uint8Array(N * N * N).fill(INF);
    const ix = (a, b, t) => (a < b ? a * N + b : b * N + a) * N + t, out = [];
    let live = [];
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let t = 0; t < N; t++) if (t !== a && t !== b && !L.exit[cells[t]]) {
      if (!runs(L, cells[t], cells[a], cells[b], out).length) T[ix(a, b, t)] = 0;
      live.push(a * N * N + b * N + t);
    }
    // thief replies, cached per state as we go
    let openC = live, openT = live.filter(s => T[s]);
    for (let k = 1; k <= max; k++) {
      let hit = 0, next = [];
      for (const s of openC) {
        const a = s / (N * N) | 0, b = (s / N | 0) % N, t = s % N, A = cells[a], B = cells[b], H = cells[t];
        let ok = false;
        for (let d = 0; d < 4 && !ok; d++) {
          let q = slide(L, A, d, B, H);
          if (q >= 0 && T[ix(id[q], b, t)] < k) ok = true;
          else { q = slide(L, B, d, A, H); if (q >= 0 && T[ix(a, id[q], t)] < k) ok = true; }
        }
        if (ok) { C[s] = k; hit++; } else next.push(s);
      }
      openC = next;
      if (!hit) break;
      next = [];
      for (const s of openT) {
        const a = s / (N * N) | 0, b = (s / N | 0) % N, t = s % N, m = runs(L, cells[t], cells[a], cells[b], out);
        let ok = true;
        for (let i = 0; i < m.length; i++) if (C[ix(a, b, id[m[i]])] === INF) { ok = false; break; }
        if (ok) T[s] = k; else next.push(s);
      }
      openT = next;
    }
    return { C, T, N, id };
  }
  const val = (S, tab, a, b, t) => { const i = S.id[a], j = S.id[b]; return S[tab][(i < j ? i * S.N + j : j * S.N + i) * S.N + S.id[t]]; };
  function copMoves(L, cops, t) {
    const m = [];
    for (let i = 0; i < 2; i++) for (let d = 0; d < 4; d++) { const q = slide(L, cops[i], d, cops[1 - i], t); if (q >= 0) m.push({ i, d, to: q }); }
    return m;
  }
  // q = chance that the thief finds its best escape; otherwise it runs for the most open spot (the original Catchup thief)
  function thiefMove(L, S, cops, t, q, r) {
    const m = runs(L, t, cops[0], cops[1], []).slice();
    if (!m.length) return -1;
    const out = m.find(p => L.exit[p]);
    if (out !== undefined) return out;
    const smart = S && r() < q;
    let best = -1, pick = m[0];
    for (const p of m) {
      const room = runs(L, p, cops[0], cops[1], []).length + r() * .5;
      const score = (smart ? val(S, 'C', cops[0], cops[1], p) * 100 : 0) + room;
      if (score > best) { best = score; pick = p; }
    }
    return pick;
  }
  function bestCop(L, S, cops, t) {
    let best = null, bv = INF;
    for (const m of copMoves(L, cops, t)) {
      const c = cops.slice(); c[m.i] = m.to;
      const v = val(S, 'T', c[0], c[1], t);
      if (v < bv) { bv = v; best = m; }
    }
    return best;
  }
  // Round two of a boss case: the thief breaks free and turns up elsewhere, with room to run. Picks a spot from which
  // an arrest needs lo to hi moves, so round two is always winnable. Where the cops stand too well for that, they are
  // knocked back a few steps, as little as will do. If even that fails, everyone goes back to where the case began.
  function secondWind(L, S, cops, lo, hi, from = -1) {
    const near = p => { // cells within three steps, with the distance
      const d = new Map([[p, 0]]), q = [p];
      while (q.length) { const c = q.shift(); if (d.get(c) < 3) for (let k = 0; k < 4; k++) { const n = L.nb[c * 4 + k]; if (n >= 0 && !d.has(n) && !L.exit[n]) { d.set(n, d.get(c) + 1); q.push(n); } } }
      return [...d];
    };
    const gap = (a, b) => Math.abs(a % L.w - b % L.w) + Math.abs((a / L.w | 0) - (b / L.w | 0)), out = [];
    let best = null, score = -1e9;
    for (const [a, da] of near(cops[0])) for (const [b, db] of near(cops[1])) if (a !== b) for (let p = 0; p < L.open.length; p++) {
      if (!L.open[p] || L.exit[p] || L.metro.includes(p) || p === a || p === b || p === from) continue;
      const need = val(S, 'C', a, b, p);
      if (need === INF || need < 3) continue;
      const off = need < lo ? lo - need : need > hi ? need - hi : 0, s = -off * 100 - (da + db) * 6 + Math.min(gap(a, p), gap(b, p)) + (from < 0 ? 0 : Math.min(3, gap(from, p)));
      if (s <= score) continue;
      runs(L, p, a, b, out);
      if (out.length < 2 || out.some(q => L.exit[q])) continue; // never back into a trap, and never straight to the car
      score = s; best = { cops: [a, b], thief: p, need };
    }
    return best || { cops: L.cops.slice(), thief: L.thief, need: val(S, 'C', L.cops[0], L.cops[1], L.thief) };
  }
  return { secondWind, twist, gen, solve, slide, runs, copMoves, thiefMove, bestCop, val, rng, other, INF, DX, DY };
}
if (typeof module !== 'undefined') module.exports = Engine;
