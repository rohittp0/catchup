// Everything that is drawn on a canvas: characters, tiles and the city itself.
const INK = '#17130f';
const Art = (() => {
  const TAU = Math.PI * 2;
  const blob = (g, x, y, w, h, r, fill, lw) => {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  };
  const disc = (g, x, y, r, fill, lw, ry = r) => {
    g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  };
  const star = (g, x, y, r) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath();
  };
  // o: {run 0..1 phase or null, dx, dy, hop, squash, look:[x,y]}
  function legs(g, o, col) {
    const p = o.run == null ? 0 : Math.sin(o.run * TAU) * .1;
    blob(g, -.17, .2 - Math.max(0, p), .13, .19, .05, col, .045);
    blob(g, .04, .2 - Math.max(0, -p), .13, .19, .05, col, .045);
  }
  function begin(g, x, y, s, o) {
    g.save(); g.translate(x, y); g.scale(s, s);
    disc(g, 0, .39, .27 - (o.hop || 0) * .2, '#17130f40', 0, .08);
    g.translate(0, -(o.hop || 0));
    const q = o.squash || 0;
    g.translate(0, .39); g.rotate((o.dx || 0) * .16); g.scale(1 + q, 1 - q); g.translate(0, -.39);
    g.lineJoin = g.lineCap = 'round';
  }
  function eyes(g, o, y, r) {
    const [lx, ly] = o.look || [0, 0];
    for (const x of [-.1, .1]) {
      disc(g, x, y, r, '#fff');
      disc(g, x + lx * r * .45, y + ly * r * .4, r * .52, INK);
    }
  }
  function cop(g, x, y, s, id, o = {}) {
    const col = id ? '#5aa2ff' : '#2160ff', skin = id ? '#f2c199' : '#b87345';
    begin(g, x, y, s, o);
    legs(g, o, '#123a9e');
    if (id) disc(g, -.27, -.02, .085, '#5b2c17', .045);
    blob(g, -.22, .02, .44, .27, .1, col, .05);
    star(g, 0, .16, .075); g.fillStyle = '#ffd91a'; g.fill(); g.lineWidth = .025; g.strokeStyle = INK; g.stroke();
    if (o.cheer) { g.lineWidth = .13; g.strokeStyle = INK; g.beginPath(); g.moveTo(-.2, .1); g.lineTo(-.36, -.1); g.moveTo(.2, .1); g.lineTo(.36, -.1); g.stroke(); g.lineWidth = .06; g.strokeStyle = col; g.stroke(); }
    disc(g, 0, -.13, .25, skin, .05);
    eyes(g, o, -.09, .062);
    g.lineWidth = .045; g.strokeStyle = INK; g.beginPath();
    if (id) g.arc(0, -.01, .06, .3, Math.PI - .3); else { g.lineWidth = .06; g.moveTo(-.1, .025); g.quadraticCurveTo(0, -.04, .1, .025); }
    g.stroke();
    g.beginPath(); g.moveTo(-.27, -.2); g.quadraticCurveTo(-.3, -.46, 0, -.46); g.quadraticCurveTo(.3, -.46, .27, -.2); g.closePath();
    g.fillStyle = col; g.fill(); g.lineWidth = .05; g.stroke();
    blob(g, -.26, -.23, .52, .07, .035, INK);
    disc(g, 0, -.33, .055, '#ffd91a', .028);
    g.restore();
  }
  // hat: 0 beanie, 1.. boss hats
  function thief(g, x, y, s, hat = 0, o = {}) {
    begin(g, x, y, s, o);
    const side = (o.dx || 0) > 0 ? -1 : 1;
    if (!o.cuffed) {
      disc(g, side * .28, .08, .16, '#c98b3e', .05);
      g.lineWidth = .05; g.strokeStyle = INK; g.beginPath(); g.moveTo(side * .2, -.06); g.lineTo(side * .3, -.12); g.stroke();
    }
    legs(g, o, '#4a4038');
    blob(g, -.21, .02, .42, .27, .1, '#fffaf0');
    g.save(); g.beginPath(); g.roundRect(-.21, .02, .42, .27, .1); g.clip(); g.fillStyle = '#ff3127'; g.fillRect(-.3, .07, .6, .06); g.fillRect(-.3, .19, .6, .06); g.restore();
    blob(g, -.21, .02, .42, .27, .1, null, .05);
    if (o.cuffed) { disc(g, -.08, .2, .06, '#cfd6de', .035); disc(g, .08, .2, .06, '#cfd6de', .035); }
    disc(g, 0, -.13, .25, '#f2b98a', .05);
    blob(g, -.25, -.17, .5, .14, .05, INK);
    eyes(g, o, -.1, .07);
    g.lineWidth = .04; g.strokeStyle = INK; g.beginPath();
    if (o.fear > .5 || o.cuffed) { g.arc(0, .075, .05, Math.PI + .3, -.3); g.stroke(); } else { g.arc(.01, .01, .06, .3, Math.PI - .3); g.stroke(); }
    const dome = c => { g.beginPath(); g.moveTo(-.25, -.2); g.quadraticCurveTo(-.24, -.44, 0, -.44); g.quadraticCurveTo(.24, -.44, .25, -.2); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = .05; g.strokeStyle = INK; g.stroke(); };
    if (!hat) { dome('#ff3127'); blob(g, -.27, -.25, .54, .09, .045, '#c41610', .04); }
    else if (hat % 3 === 1) { blob(g, -.19, -.56, .38, .36, .03, '#3b2a6b', .05); blob(g, -.19, -.32, .38, .07, 0, '#ff3127'); blob(g, -.33, -.25, .66, .08, .04, '#3b2a6b', .045); }
    else if (hat % 3 === 2) { dome('#2b2b2b'); g.beginPath(); g.moveTo(-.25, -.36); g.lineTo(-.16, -.56); g.lineTo(-.04, -.42); g.moveTo(.25, -.36); g.lineTo(.16, -.56); g.lineTo(.04, -.42); g.fillStyle = '#2b2b2b'; g.fill(); g.stroke(); }
    else { dome('#c41610'); g.beginPath(); g.moveTo(-.22, -.34); g.lineTo(-.27, -.6); g.lineTo(-.1, -.46); g.lineTo(0, -.64); g.lineTo(.1, -.46); g.lineTo(.27, -.6); g.lineTo(.22, -.34); g.closePath(); g.fillStyle = '#ffd91a'; g.fill(); g.stroke(); }
    if (o.fear > .2) {
      g.fillStyle = '#5ac8ff'; g.lineWidth = .025;
      for (const [a, k] of [[-.34, 0], [.34, .5]]) { const f = ((o.t || 0) * 1.6 + k) % 1; g.globalAlpha = 1 - f; g.beginPath(); g.ellipse(a * (1 + f * .3), -.3 + f * .22, .035, .055, 0, 0, TAU); g.fill(); g.stroke(); }
    }
    g.restore();
  }
  function donut(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    disc(g, 0, .04, .3, '#c98b3e', .05); disc(g, 0, -.01, .29, '#ff7db8', .045); disc(g, 0, 0, .1, '#fffaf0', .045);
    const c = ['#ffd91a', '#2160ff', '#fffaf0', '#34c9be'];
    for (let i = 0; i < 9; i++) { g.save(); g.rotate(i * .7); g.translate(.195, 0); g.rotate(i * 1.9); blob(g, -.035, -.014, .07, .028, .014, c[i % 4]); g.restore(); }
    g.restore();
  }
  function arrow(g, x, y, s, d) {
    g.save(); g.translate(x, y); g.scale(s, s); g.rotate(d * Math.PI / 2);
    blob(g, -.36, -.42, .72, .84, .12, '#2160ff', .05);
    g.beginPath(); g.moveTo(0, -.3); g.lineTo(.24, -.02); g.lineTo(.1, -.02); g.lineTo(.1, .3); g.lineTo(-.1, .3); g.lineTo(-.1, -.02); g.lineTo(-.24, -.02); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function metro(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    blob(g, -.4, -.4, .8, .8, .16, '#5b34d6', .05); blob(g, -.27, -.27, .54, .54, .08, INK);
    g.lineWidth = .1; g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(-.15, .15); g.lineTo(-.15, -.14); g.lineTo(0, .06); g.lineTo(.15, -.14); g.lineTo(.15, .15); g.stroke();
    g.restore();
  }
  function car(g, x, y, s, t = 0) {
    g.save(); g.translate(x, y + Math.sin(t * 30) * .012 * s); g.scale(s, s);
    disc(g, 0, .27, .42, '#17130f40', 0, .08);
    g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-.27, -.06); g.lineTo(-.17, -.28); g.lineTo(.15, -.28); g.lineTo(.27, -.06); g.closePath(); g.fillStyle = '#bfe9ff'; g.fill(); g.lineWidth = .05; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(0, -.28); g.lineTo(0, -.06); g.stroke();
    blob(g, -.44, -.08, .88, .26, .09, '#ff3127', .05);
    blob(g, .34, -.02, .1, .08, .03, '#ffd91a', .03);
    disc(g, -.23, .2, .1, '#4a4038', .05); disc(g, .23, .2, .1, '#4a4038', .05);
    for (let i = 0; i < 2; i++) { const f = (t * 1.2 + i / 2) % 1; g.globalAlpha = .7 * (1 - f); disc(g, -.46 - f * .2, .1 - f * .14, .04 + f * .07, '#8b8378'); }
    g.restore();
  }
  // Only the eyes show when the lights are out.
  function peepers(g, x, y, s, look, t) {
    g.save(); g.translate(x, y); g.scale(s, s); const shut = (t || 0) % 3 > 2.85 ? .15 : 1; g.scale(1, shut);
    eyes(g, { look }, -.1 / shut, .1); g.restore();
  }
  // A parked getaway car in the dark: one headlight and one tail light, without lighting the street.
  function carLights(g, x, y, s, a) {
    g.save(); g.translate(x, y); g.scale(s, s);
    for (const [px, c, r] of [[.39, '#ffd91a', .3], [-.42, '#ff3127', .2]]) {
      const f = g.createRadialGradient(px, .02, 0, px, .02, r); f.addColorStop(0, c); f.addColorStop(1, c + '00');
      g.globalAlpha = a * .5; disc(g, px, .02, r, f); g.globalAlpha = a; disc(g, px, .02, .06, c);
    }
    g.restore();
  }
  // What a boss's superpower does, as a loop: caught, the trick, then away. kind is the district.
  function escape(g, s, t, hat, kind, look) {
    const k = t % 5.4, go = (a, b) => Math.max(0, Math.min(1, (k - a) / (b - a))), ease = e => e * e * (3 - 2 * e), A = -1.5, B = 1.95, y = .12 * s, mist = kind === 2 || kind === 4;
    const trick = ease(go(1.5, 2.2)), run = ease(go(2.4, 3.3)), away = run === 1, x = A + (B - A) * run;
    const puffs = (px, f) => { if (f <= 0 || f >= 1) return; for (let i = 0; i < 9; i++) { const a = i * .7; g.globalAlpha = 1 - f; disc(g, (px + Math.cos(a) * (.12 + f * .5)) * s, (Math.sin(a) * (.12 + f * .4) - f * .2) * s, (.2 + f * .08) * s, ['#fff', '#d9cff5', '#a98bff'][i % 3]); } g.globalAlpha = 1; };
    blob(g, -2.75 * s, -1 * s, 5.5 * s, 1.8 * s, .25 * s, look.street, .07 * s);
    if (kind === 0) for (const [px, d] of [[.1, 0], [.95, .15]]) { // two buildings slide out of the way
      const e = ease(go(1.5 + d, 2.1 + d)); if (e < 1) { g.save(); g.globalAlpha = 1 - e; blob(g, (px - .38) * s, (-.55 - e * .5) * s, .76 * s, .95 * s, .08 * s, look.wall, .06 * s); blob(g, (px - .38) * s, (-.65 - e * .5) * s, .76 * s, .6 * s, .08 * s, look.roof, .06 * s); disc(g, px * s, (.2 - e * .5) * s, .09 * s, '#ffd91a', .035 * s); g.restore(); }
    }
    if (kind === 1) for (const [px, d] of [[.1, 0], [1.05, .15]]) { const e = go(1.5 + d, 2 + d); if (e) donut(g, px * s, (.1 - (1 - e * e) * 1.1) * s, s * .9); }
    if (kind === 2) { const f = Math.sin(t * 2) * .02; car(g, 1.0 * s, (-.55 + f) * s, s * .8, t); }
    if (kind === 3) for (const px of [.1, 1.05]) { g.save(); g.translate(px * s, y); g.rotate(Math.PI * trick); arrow(g, 0, 0, s * .85, 3); g.restore(); }
    if (kind === 4) { const e = go(1.5, 1.9); metro(g, A * s, y + .02 * s, s * e); metro(g, B * s, y + .02 * s, s * e); if (e < 1) { metro(g, .1 * s, y, s * .85 * (1 - e)); metro(g, 1 * s, y, s * .85 * (1 - e)); } }
    if (kind === 5) { g.save(); g.beginPath(); g.roundRect(-2.75 * s, -1 * s, 5.5 * s, 1.8 * s, .25 * s); g.clip(); g.globalAlpha = trick; g.beginPath(); g.roundRect(-2.75 * s, -1 * s, 5.5 * s, 1.8 * s, .25 * s); g.arc(A * s, y, 1.12 * s, 0, TAU, true); g.fillStyle = '#05030c'; g.save(); g.clip('evenodd'); g.fillRect(-3 * s, -1.2 * s, 6 * s, 2.2 * s); g.restore(); g.restore(); }
    if (mist && run) for (let i = 1; i < 9; i++) { const e = i / 9; if (e > run) break; disc(g, (A + (B - A) * e) * s, (.1 - Math.sin(e * Math.PI) * .5) * s, .06 * s, '#a98bff', .03 * s); }
    const eye = trick ? 1 : 0;
    cop(g, (A - .78) * s, y, s, 0, { look: [1, 0] }); cop(g, (A + .78) * s, y, s, 1, { look: [eye ? 1 : -1, 0] });
    const hop = away ? Math.abs(Math.sin(t * 8)) * .13 : 0, held = k > .5 && k < 1.5;
    if (mist) { const inn = 1 - go(1.7, 2), out = go(3.3, 3.5); if (inn > 0) thief(g, A * s, y, s * inn, hat, { t, cuffed: held, look: [0, 0] }); if (out > 0) thief(g, B * s, y, s * out, hat, { t, hop, look: [-1, 0] }); puffs(A, go(1.6, 2.4)); puffs(B, go(3.2, 4)); }
    else if (kind === 5 && x > .1) peepers(g, x * s, y, s, [-1, 0], t);
    else thief(g, x * s, y - Math.sin(run * Math.PI) * .45 * s, s, hat, { t, cuffed: held, hop, dx: run && !away ? 1 : 0, run: run && !away ? run * 6 : null, look: [run ? -1 : Math.sin(t * 3), 0] });
  }
  // The static city: streets, buildings and markings. Drawn once per case.
  function city(g, L, s, look, seed) {
    const { w, h, open } = L, cell = (x, y) => Engine().rng(seed + (y * w + x) * 7919), at = (x, y) => open[y * w + x], lift = s * .16, lw = Math.max(2, s * .06);
    blob(g, -s * .16, -s * .16, w * s + s * .32, h * s + s * .32, s * .22, INK);
    blob(g, -s * .08, -s * .08, w * s + s * .16, h * s + s * .16, s * .16, look.street);
    g.strokeStyle = look.mark; g.lineWidth = Math.max(1.5, s * .045); g.setLineDash([s * .17, s * .17]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) && (x + y) % 2 && L.way[y * w + x] < 0) {
      g.beginPath();
      if (x % 2) { g.moveTo(x * s, (y + .5) * s); g.lineTo((x + 1) * s, (y + .5) * s); } else { g.moveTo((x + .5) * s, y * s); g.lineTo((x + .5) * s, (y + 1) * s); }
      g.stroke();
    }
    g.setLineDash([]);
    const shape = new Path2D();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y)) {
      // join up with neighbouring blocks, and reach the kerb at the edge of town
      const e = s * .08, l = x ? !at(x - 1, y) ? 1 : 0 : e, t = y ? !at(x, y - 1) ? 1 : 0 : e, R = x < w - 1 ? !at(x + 1, y) ? 1 : 0 : e, b = y < h - 1 ? !at(x, y + 1) ? 1 : 0 : e;
      shape.rect(x * s - l, y * s - t, s + l + R, s + t + b);
    }
    g.lineJoin = 'round'; g.strokeStyle = INK;
    g.save(); g.globalAlpha = .16; g.translate(s * .1, s * .16); g.fillStyle = INK; g.fill(shape); g.restore();
    g.lineWidth = lw * 2; g.stroke(shape);
    g.save(); g.translate(0, -lift); g.stroke(shape); g.restore();
    g.fillStyle = look.wall;
    for (let k = 0; k <= lift; k++) { g.save(); g.translate(0, -k); g.fill(shape); g.restore(); }
    // windows on faces that look onto a street
    g.fillStyle = look.glass;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && (y === h - 1 || at(x, y + 1))) for (let i = 0, r = cell(x, y); i < 3; i++) if (r() < .8) g.fillRect((x + .2 + i * .24) * s, (y + 1) * s - lift * .78, s * .12, lift * .5);
    g.save(); g.translate(0, -lift); g.lineWidth = lw * 1.1; g.stroke(shape); g.fillStyle = look.roof; g.fill(shape);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y)) {
      const cx = (x + .5) * s, cy = (y + .5) * s, k = cell(x, y + h)();
      if (k < .2) { blob(g, cx - s * .2, cy - s * .15, s * .4, s * .3, s * .05, look.wall, lw * .7); g.beginPath(); for (const a of [-.08, 0, .08]) { g.moveTo(cx - s * .11, cy + a * s); g.lineTo(cx + s * .11, cy + a * s); } g.lineWidth = lw * .5; g.stroke(); }
      else if (k < .36) { disc(g, cx, cy, s * .2, '#35b04a', lw * .7); disc(g, cx - s * .06, cy - s * .06, s * .07, '#7fdc6c'); }
      else if (k < .46) { blob(g, cx - s * .24, cy - s * .17, s * .48, s * .34, s * .08, '#5ac8ff', lw * .7); g.strokeStyle = '#fff'; g.lineWidth = lw * .6; g.beginPath(); g.moveTo(cx - s * .1, cy); g.quadraticCurveTo(cx - s * .02, cy - s * .08, cx + s * .06, cy); g.stroke(); g.strokeStyle = INK; }
      else if (k < .58) { blob(g, cx - s * .16, cy - s * .16, s * .32, s * .32, s * .03, look.glass, lw * .7); g.beginPath(); g.moveTo(cx, cy - s * .16); g.lineTo(cx, cy + s * .16); g.moveTo(cx - s * .16, cy); g.lineTo(cx + s * .16, cy); g.lineWidth = lw * .6; g.stroke(); }
    }
    g.restore();
    for (let p = 0; p < w * h; p++) {
      const x = (p % w + .5) * s, y = ((p / w | 0) + .5) * s;
      if (L.stop[p]) donut(g, x, y, s);
      if (L.way[p] >= 0) arrow(g, x, y, s * .92, L.way[p]);
      if (L.metro.includes(p)) metro(g, x, y, s);
    }
  }
  // Little looping scenes that show what an item does. Two streets, one above the other.
  function demo(kind, g, s, t) {
    const T = t % 3.4, go = (a, b) => Math.max(0, Math.min(1, (T - a) / (b - a))), ease = k => k * k * (3 - 2 * k), X = c => (c - 2) * s, top = -s * .72, low = s * .72;
    const street = y => { blob(g, X(0) - s * .56, y - s * .56, s * 5.12, s * 1.12, s * .2, INK); blob(g, X(0) - s * .5, y - s * .5, s * 5, s, s * .15, '#fff'); g.strokeStyle = '#d9cfbd'; g.lineWidth = s * .05; g.setLineDash([s * .18, s * .18]); g.beginPath(); g.moveTo(X(0), y); g.lineTo(X(4), y); g.stroke(); g.setLineDash([]); };
    const mark = (y, good) => { const k = go(1.7, 1.95); if (!k) return; g.save(); g.translate(X(4) + s * .5, y - s * .45); g.scale(k, k); disc(g, 0, 0, s * .27, good ? '#35b04a' : '#ff3127', s * .06); g.strokeStyle = '#fff'; g.lineWidth = s * .09; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (good) { g.moveTo(-s * .12, 0); g.lineTo(-s * .02, s * .1); g.lineTo(s * .13, -s * .1); } else { g.moveTo(-s * .1, -s * .1); g.lineTo(s * .1, s * .1); g.moveTo(s * .1, -s * .1); g.lineTo(-s * .1, s * .1); } g.stroke(); g.restore(); };
    const runner = (k, extra) => ({ run: k > 0 && k < 1 ? k * 3 : null, dx: k > 0 && k < 1 ? 1 : 0, look: [1, 0], t, ...extra });
    const end = go(1.7, 1.8), hop = end ? Math.abs(Math.sin(T * 8)) * .1 : 0;
    if (kind === 'dark') { // one street, lit and then not
      const a = ease(go(.5, 1.2)), off = go(.7, 1) - go(2.9, 3.2), b = ease(go(1.5, 2.3));
      street(0); const px = X(.9 * a), tx = X(4 - 1.2 * b);
      if (off <= .5) thief(g, tx, 0, s, 3, { t, look: [-1, 0] });
      g.save(); g.beginPath(); g.roundRect(X(0) - s * .56, -s * .56, s * 5.12, s * 1.12, s * .2); g.rect(X(0) - s * .56, -s * .56, 0, 0); g.clip(); g.beginPath(); g.rect(-3 * s, -s, 6 * s, 2 * s); g.arc(px, 0, s * .95, 0, TAU, true); g.globalAlpha = off; g.fillStyle = '#05030c'; g.fill('evenodd'); g.restore();
      cop(g, px, 0, s, 0, runner(a)); if (off > .5) peepers(g, tx, 0, s, [-1, 0], t); return;
    }
    street(top); street(low);
    if (kind === 'donut') {
      const a = ease(go(.4, 1.0)), b = ease(go(.4, 1.6));
      donut(g, X(2), top, s); cop(g, X(2 * a), top, s, 0, runner(a, { hop })); cop(g, X(4 * b), low, s, 0, runner(b));
    } else if (kind === 'car') {
      const a = ease(go(.4, 1.2)), b = ease(go(.4, 1.0)), off = go(1.5, 2.6) ** 2 * 5 * s;
      if (off < s * 1.5) { g.save(); g.beginPath(); g.rect(X(0) - s * .5, top - s, s * 5, s * 2); g.clip(); car(g, X(4) + off, top, s, t); g.restore(); }
      if (a < 1) thief(g, X(3.6 * a), top, s, 0, runner(a));
      mark(top, false);
      car(g, X(4), low, s, t); cop(g, X(3), low, s, 0, { look: [-1, 0], hop }); thief(g, X(1.9 * b), low, s, 0, runner(b, { fear: b })); mark(low, true);
    } else if (kind === 'arrow') {
      const a = ease(go(.4, 1.5)), b = ease(go(.4, .9)) - ease(go(.95, 1.3)) * .25;
      arrow(g, X(2), top, s, 1); cop(g, X(4 * a), top, s, 0, runner(a)); mark(top, true);
      arrow(g, X(2), low, s, 3); thief(g, X(1.05 * Math.max(0, b)), low, s, 0, { look: [1, 0], t, fear: go(.9, 1) }); mark(low, false);
    } else if (kind === 'metro') {
      const a = ease(go(.4, 1.0)), b = ease(go(1.9, 2.4)), inn = go(1.0, 1.25), out = go(1.35, 1.6);
      metro(g, X(3), top, s); metro(g, X(1), low, s);
      if (inn < 1) cop(g, X(3 * a), top, s * (1 - inn), 0, runner(a));
      if (out > 0) cop(g, X(1 + 3 * b), low, s * out, 0, runner(b, { hop: b ? 0 : hop }));
    }
  }
  return { demo, cop, thief, donut, arrow, metro, car, city, star, disc, blob, escape, peepers, carLights };
})();
