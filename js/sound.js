// All sound is made on the spot with Web Audio, so there is nothing to download.
const Sound = (() => {
  let ac, out, musicBus, sfxBus, noise, timer, step = 0, next = 0, heat = 0, playing = false;
  const on = { music: true, sfx: true };
  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      out = ac.createDynamicsCompressor(); out.connect(ac.destination);
      musicBus = ac.createGain(); musicBus.gain.value = .34; musicBus.connect(out);
      sfxBus = ac.createGain(); sfxBus.gain.value = .75; sfxBus.connect(out);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return true;
  }
  function tone(bus, type, f0, f1, t, len, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len + .02);
  }
  function hiss(bus, type, freq, q, t, len, vol, to) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + len + .02);
  }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  // A sneaky walking bass in A minor. Drums, then brass, join as the chase heats up.
  const BASS = [45, 0, 48, 0, 50, 0, 51, 52, 45, 0, 43, 0, 40, 0, 43, 44, 50, 0, 53, 0, 55, 0, 56, 57, 52, 0, 50, 0, 47, 0, 44, 0];
  const LEAD = { 6: 72, 7: 75, 10: 76, 14: 72, 22: 77, 23: 76, 26: 71, 30: 68 };
  function tick() {
    if (!playing || !on.music || !ac || ac.state !== 'running') { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const i = step % 32, t = next, n = BASS[i];
      if (n) { tone(musicBus, 'triangle', hz(n), hz(n), t, .24, .85); tone(musicBus, 'square', hz(n), hz(n), t, .07, .1); }
      if (i % 8 === 4) hiss(musicBus, 'bandpass', 2300, 3, t, .06, .6);
      if (heat > .25 && i % 2 === 0) hiss(musicBus, 'highpass', 8000, 1, t, .035, .22);
      if (heat > .5 && i % 8 === 0) tone(musicBus, 'sine', 130, 45, t, .16, .9);
      if (heat > .5 && LEAD[i] && (step >> 5) % 2) tone(musicBus, 'sawtooth', hz(LEAD[i]), hz(LEAD[i]), t, .14, .16);
      if (heat > .8 && i % 4 === 2) hiss(musicBus, 'highpass', 6000, 1, t, .09, .3);
      const beat = 60 / (100 + heat * 46) / 2;
      next += i % 2 ? beat * .84 : beat * 1.16;
      step++;
    }
  }
  const fx = {
    tap: t => tone(sfxBus, 'square', 520, 700, t, .06, .12),
    pick: t => { tone(sfxBus, 'triangle', 440, 660, t, .09, .35); tone(sfxBus, 'triangle', 660, 880, t + .06, .09, .3); },
    run: (t, n) => { for (let i = 0; i < Math.min(9, n * 2); i++) hiss(sfxBus, 'bandpass', 700 + (i % 2) * 260, 2, t + i * .042, .035, .5); },
    skid: t => { hiss(sfxBus, 'bandpass', 2600, 7, t, .13, .4, 1100); tone(sfxBus, 'sine', 170, 70, t, .1, .55); },
    dash: (t, n) => { tone(sfxBus, 'triangle', 300, 760, t, .1 + n * .015, .3); for (let i = 0; i < Math.min(9, n * 2); i++) hiss(sfxBus, 'highpass', 3000, 1, t + i * .034, .02, .22); },
    metro: t => { tone(sfxBus, 'sine', 880, 180, t, .22, .35); tone(sfxBus, 'sine', 240, 940, t + .2, .22, .35); },
    power: t => { [330, 415, 494, 659].forEach((f, i) => tone(sfxBus, 'sawtooth', f, f * 1.02, t + i * .09, .16, .16)); tone(sfxBus, 'sawtooth', 659, 988, t + .4, .5, .16); },
    dark: t => { tone(sfxBus, 'sawtooth', 190, 38, t, .45, .3); hiss(sfxBus, 'highpass', 3000, 1, t, .05, .5); },
    light: t => { tone(sfxBus, 'sine', 110, 220, t, .3, .35); tone(sfxBus, 'triangle', 660, 660, t + .06, .12, .2); },
    poof: t => { hiss(sfxBus, 'lowpass', 1800, 1, t, .5, 1.2, 200); tone(sfxBus, 'sine', 420, 90, t, .3, .5); },
    donut: t => { tone(sfxBus, 'triangle', 523, 523, t, .1, .35); tone(sfxBus, 'triangle', 784, 784, t + .08, .16, .35); },
    bump: t => tone(sfxBus, 'square', 130, 85, t, .12, .3),
    warn: t => { tone(sfxBus, 'square', 620, 620, t, .08, .16); tone(sfxBus, 'square', 820, 820, t + .1, .12, .16); },
    heart: t => { tone(sfxBus, 'sine', 72, 42, t, .14, 1); tone(sfxBus, 'sine', 66, 38, t + .19, .16, .8); },
    tip: t => [660, 880, 1175].forEach((f, i) => tone(sfxBus, 'triangle', f, f, t + i * .07, .16, .3)),
    undo: t => tone(sfxBus, 'triangle', 700, 260, t, .16, .3),
    cuffs: t => { for (const d of [0, .13]) { hiss(sfxBus, 'bandpass', 4200, 9, t + d, .05, 1.3); tone(sfxBus, 'square', 2100, 1500, t + d, .04, .2); } },
    siren: t => { for (let i = 0; i < 5; i++) { tone(sfxBus, 'sawtooth', 620, 930, t + i * .5, .25, .13); tone(sfxBus, 'sawtooth', 930, 620, t + i * .5 + .25, .25, .13); } },
    win: t => [57, 60, 64, 69, 64, 69, 72].forEach((n, i) => { tone(sfxBus, 'square', hz(n + 12), hz(n + 12), t + i * .1, .17, .16); tone(sfxBus, 'triangle', hz(n), hz(n), t + i * .1, .2, .3); }),
    star: (t, i) => { tone(sfxBus, 'triangle', [784, 988, 1319][i], [784, 988, 1319][i], t, .32, .4); hiss(sfxBus, 'highpass', 5000, 1, t, .1, .25); },
    lose: t => [57, 56, 55, 50].forEach((n, i) => tone(sfxBus, 'sawtooth', hz(n), hz(n - .6), t + i * .24, i === 3 ? .7 : .22, .2)),
    car: t => { tone(sfxBus, 'sawtooth', 70, 260, t, .9, .35); hiss(sfxBus, 'bandpass', 2400, 6, t, .5, .5, 900); }
  };
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); });
  return {
    on, wake,
    play(name, arg) { if (on.sfx && ac) try { fx[name](ac.currentTime + .005, arg); } catch (e) { /* sound is never worth a crash */ } },
    music(go) { playing = go; if (go && !timer) timer = setInterval(tick, 60); if (!go) { clearInterval(timer); timer = 0; } },
    heat(v) { heat = Math.max(0, Math.min(1, v)); }
  };
})();
