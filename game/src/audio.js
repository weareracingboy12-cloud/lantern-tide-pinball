// Synthesised sound: no audio files, just the Web Audio oscillator, so the
// game still loads with no network. Everything is created lazily on the
// first user gesture, because browsers will not start audio before one.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from a user gesture so the browser lets audio start. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, seconds, type = 'sine', slideTo = null, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || !master) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + seconds);
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function thock() {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || !master) return;
    // A short burst of filtered noise reads as a bumper hit.
    const length = Math.floor(ctx.sampleRate * 0.07);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0.8;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    flipper() {
      tone(220, 0.06, 'square', 440);
    },
    bumper() {
      thock();
      tone(520, 0.12, 'sine', 260);
    },
    target() {
      tone(660, 0.09, 'triangle', 880);
    },
    ramp() {
      tone(392, 0.1, 'sine', 523);
      tone(523, 0.1, 'sine', 784, 0.09);
      tone(784, 0.16, 'sine', 1046, 0.18);
    },
    lane() {
      tone(880, 0.08, 'sine');
    },
    skill() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.12, 'triangle', null, i * 0.07));
    },
    lantern() {
      [392, 523, 659, 784, 1046, 1318].forEach((freq, i) => tone(freq, 0.14, 'triangle', null, i * 0.06));
    },
    drain() {
      tone(392, 0.35, 'sawtooth', 98);
    },
    launch() {
      tone(180, 0.18, 'sine', 720);
    },
    over() {
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.22, 'triangle', null, i * 0.16));
    },
  };
}
