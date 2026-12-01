// All sound is synthesized with WebAudio: no audio files, no network. A tiny
// helper builds short blips and chimes, and the garden hums a soft ambient pad
// while you play. Muted with M; it starts only after the first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let padNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A soft three-note pad that loops quietly under the game. */
  function startPad() {
    if (!ensure() || padNodes || muted) return;
    const notes = [261.63, 329.63, 392.0];
    const gains = notes.map((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.018;
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      return { osc, gain };
    });
    padNodes = gains;
  }

  function stopPad() {
    if (!padNodes) return;
    for (const n of padNodes) {
      try { n.osc.stop(); } catch { /* already stopped */ }
    }
    padNodes = null;
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startPad();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (muted) stopPad();
      else startPad();
    },
    isMuted() { return muted; },
    plant() { tone(420, 0.12, 'triangle', 0.25, 0, 300); tone(640, 0.1, 'sine', 0.15, 0.05); },
    water() {
      tone(900, 0.16, 'sine', 0.12, 0, 500);
      tone(1100, 0.14, 'sine', 0.1, 0.07, 650);
      tone(800, 0.18, 'sine', 0.1, 0.14, 420);
    },
    harvest() { tone(523, 0.1, 'triangle', 0.3); tone(659, 0.1, 'triangle', 0.3, 0.07); tone(784, 0.16, 'triangle', 0.3, 0.14); },
    coin() { tone(988, 0.09, 'square', 0.12); tone(1319, 0.14, 'square', 0.12, 0.06); },
    squash() { tone(220, 0.08, 'sawtooth', 0.2, 0, 90); },
    shovel() { tone(180, 0.1, 'triangle', 0.25, 0, 120); tone(300, 0.08, 'sine', 0.15, 0.06); },
    error() { tone(160, 0.16, 'square', 0.14, 0, 110); },
    sprout() { tone(700, 0.2, 'sine', 0.14, 0, 1050); },
    goal() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.28, i * 0.09));
    },
    dayEnd() { tone(392, 0.25, 'sine', 0.18, 0, 262); tone(330, 0.3, 'sine', 0.16, 0.12, 220); },
    win() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.28, i * 0.11));
    },
    lose() {
      [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.22, i * 0.14));
    },
    rain() { tone(1400, 0.3, 'sine', 0.05, 0, 900); tone(1700, 0.25, 'sine', 0.04, 0.1, 1100); },
    bee() { tone(1180, 0.12, 'sawtooth', 0.05, 0, 900); },
  };
}
