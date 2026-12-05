/**
 * 100% Pure-Code Procedural Web Audio Pirate Ocean Soundscape
 * Synthesizes rolling waves, bow surf hiss, rigging wind, timber hull creaks,
 * distant seagull cries, storm thunder, cannon broadside booms & water splashes!
 */
export function createPirateAudio() {
  let ctx = null;
  let master = null;
  let enabled = false;
  let noiseBuf = null;
  let oceanFilter = null;
  let oceanGain = null;
  let windFilter = null;
  let windGain = null;
  let nextCreakTime = 0;
  let nextGullTime = 0;

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);

    // 4-second seamless pink/brown noise buffer for ocean surf, wind & cannon roar
    const sr = ctx.sampleRate;
    const len = sr * 4;
    noiseBuf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + white * 0.5362) * 0.11;
      }
    }

    // 1. Rolling Ocean Waves & Bow Wash
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuf;
    oceanSrc.loop = true;
    oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 340;
    oceanFilter.Q.value = 0.85;
    oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.32;
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(master);
    oceanSrc.start();

    // 2. Wind Whistling Through Masts & Rigging
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 3.2;
    windGain = ctx.createGain();
    windGain.gain.value = 0.09;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    return true;
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    if (enabled) {
      if (!ensureContext()) return false;
      if (ctx.state === 'suspended') ctx.resume();
      master.gain.setTargetAtTime(0.65, ctx.currentTime, 0.25);
    } else if (ctx && master) {
      master.gain.setTargetAtTime(0.0, ctx.currentTime, 0.18);
    }
    return enabled;
  }

  function playTimberCreak() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const flt = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    const base = 78 + Math.random() * 45;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (0.72 + Math.random() * 0.5), now + 0.65);

    flt.type = 'bandpass';
    flt.frequency.value = 260 + Math.random() * 160;
    flt.Q.value = 5.5;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    osc.connect(flt);
    flt.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  function playSeagullCry() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const f0 = 1550 + Math.random() * 450;
    osc.frequency.setValueAtTime(f0 * 0.86, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.18, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, now + 0.42);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  function playCannonBoom() {
    if (!ctx || !enabled || !noiseBuf) return;
    const now = ctx.currentTime;

    // Sub-bass cannon chest thump
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118 + Math.random() * 24, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    subG.gain.setValueAtTime(0.52, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    sub.connect(subG);
    subG.connect(master);
    sub.start(now);
    sub.stop(now + 0.68);

    // Gunpowder crack & echoing ocean roar
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1800, now);
    flt.frequency.exponentialRampToValueAtTime(140, now + 1.15);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

    src.connect(flt);
    flt.connect(ng);
    ng.connect(master);
    src.start(now, Math.random() * 2.0, 1.3);
  }

  function playSplash() {
    if (!ctx || !enabled || !noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1100, now);
    flt.frequency.exponentialRampToValueAtTime(360, now + 0.75);
    flt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(flt);
    flt.connect(g);
    g.connect(master);
    src.start(now, Math.random() * 2.0, 0.9);
  }

  function playThunder() {
    if (!ctx || !enabled || !noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(360, now);
    flt.frequency.exponentialRampToValueAtTime(65, now + 2.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    src.connect(flt);
    flt.connect(g);
    g.connect(master);
    src.start(now, 0, 3.1);
  }

  function update(time, shipSpeed, stormMode) {
    if (!ctx || !enabled) return;
    // Modulate surf & wind organically with waves and weather
    const swell = 0.5 + 0.5 * Math.sin(time * 0.72);
    oceanFilter.frequency.setTargetAtTime(240 + swell * 240 + shipSpeed * 180 + stormMode * 220, ctx.currentTime, 0.1);
    oceanGain.gain.setTargetAtTime(0.24 + swell * 0.12 + shipSpeed * 0.08 + stormMode * 0.18, ctx.currentTime, 0.1);
    windFilter.frequency.setTargetAtTime(420 + Math.sin(time * 0.41) * 140 + stormMode * 320, ctx.currentTime, 0.15);
    windGain.gain.setTargetAtTime(0.07 + stormMode * 0.18, ctx.currentTime, 0.15);

    if (time > nextCreakTime) {
      nextCreakTime = time + 3.8 + Math.random() * 4.5;
      playTimberCreak();
    }
    if (stormMode < 0.3 && time > nextGullTime) {
      nextGullTime = time + 5.5 + Math.random() * 7.0;
      playSeagullCry();
    }
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    playCannonBoom,
    playSplash,
    playThunder,
    update,
  };
}
