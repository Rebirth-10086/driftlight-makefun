// audio.js — every sound is synthesised with WebAudio at play time: the
// engine's hum, the scan's ping, the chime a discovery lands with. No audio
// files, nothing fetched.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 52;
    engineGain.gain.value = 0;
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 320;
    engineOsc.connect(muffle).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setEngine(on, speed) {
      if (!ctx || !engineGain) return;
      const target = on ? 0.05 + Math.min(0.05, speed / 6000) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.09);
      if (engineOsc) engineOsc.frequency.setTargetAtTime(on ? 58 + speed * 0.05 : 52, ctx.currentTime, 0.1);
    },
    scanPing() { tone(880, 0.5, 'sine', 0.14, 320); tone(1320, 0.3, 'sine', 0.07, 660, 0.05); },
    reveal() { tone(660, 0.18, 'triangle', 0.12); tone(990, 0.22, 'triangle', 0.1, null, 0.07); },
    discovery() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, null, i * 0.08)); },
    relic() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, null, i * 0.1)); },
    hazard() { tone(140, 0.4, 'sawtooth', 0.16, 60); tone(90, 0.5, 'square', 0.1, 45, 0.05); },
    scoop() { tone(300, 0.25, 'sine', 0.07, 520); },
    trade() { tone(740, 0.12, 'square', 0.07); tone(1108, 0.16, 'square', 0.07, null, 0.08); },
    denied() { tone(220, 0.16, 'square', 0.09, 180); },
  };
}
