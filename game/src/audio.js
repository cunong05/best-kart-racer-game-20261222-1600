// All sound is generated with WebAudio: engine hum tied to speed,
// countdown beeps, pickup chime, boost whoosh, bump, spin and fanfare.
export function createKartAudio() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 900;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted() { return muted; },
    engine(speedRatio, racing) {
      if (!ctx || !engineOsc) return;
      const target = muted || !racing ? 0 : 0.028 + speedRatio * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(70 + speedRatio * 210, ctx.currentTime, 0.08);
    },
    countdown(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.14); },
    pickup() { tone(880, 0.12, 'sine', 0.18); tone(1318, 0.18, 'sine', 0.16, null, 0.09); },
    boost() { tone(220, 0.5, 'sawtooth', 0.12, 980); },
    bump() { tone(120, 0.16, 'triangle', 0.22, 55); },
    spin() { tone(900, 0.6, 'sine', 0.14, 180); },
    shield() { tone(620, 0.25, 'sine', 0.15, 930); },
    lap() { tone(660, 0.14, 'square', 0.12); tone(990, 0.2, 'square', 0.12, null, 0.13); },
    fanfare() {
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.32, 'square', 0.13, null, i * 0.16));
    },
  };
}
