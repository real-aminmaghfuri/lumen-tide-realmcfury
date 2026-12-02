// All sound is synthesised with WebAudio: no audio files, no network.
// The context is created on the first user gesture, so browsers allow it.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Resume (and create) the context from a user gesture. Call on key/click. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Collect blip: the pitch climbs with the combo, so a streak sounds like one. */
    collect(combo) {
      const base = 520 * Math.pow(1.059, Math.min(combo, 12));
      tone(base, 0.12, 'sine', 0.5, base * 1.5);
      tone(base * 2, 0.08, 'triangle', 0.18);
    },
    surge() {
      tone(660, 0.16, 'sine', 0.5, 990);
      tone(990, 0.2, 'sine', 0.4, 1320);
      tone(1320, 0.28, 'triangle', 0.25, 1760);
    },
    dash() {
      noise(0.18, 0.35, 2400);
      tone(300, 0.14, 'sawtooth', 0.12, 720);
    },
    shatter() {
      noise(0.22, 0.5, 1800);
      tone(220, 0.18, 'square', 0.22, 90);
    },
    hit() {
      tone(160, 0.3, 'sawtooth', 0.5, 55);
      noise(0.3, 0.5, 900);
    },
    wave() {
      tone(392, 0.14, 'triangle', 0.35);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.35), 110);
      setTimeout(() => tone(659, 0.22, 'triangle', 0.35), 220);
    },
    over() {
      const notes = [392, 330, 262, 196];
      notes.forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.4), i * 170));
    },
    start() {
      tone(262, 0.12, 'triangle', 0.35);
      setTimeout(() => tone(392, 0.12, 'triangle', 0.35), 100);
      setTimeout(() => tone(523, 0.2, 'triangle', 0.4), 200);
    },
  };
}
