// Sunpatch Garden — all sound is synthesized with WebAudio. No audio files,
// no network: a few oscillators and filtered noise, plus a quiet ambient pad
// that hums underneath the garden. Everything here is defensive: if the
// browser has no AudioContext (headless test runs), every call is a no-op.

let ctx = null;
let master = null;
let pad = null;
let muted = false;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return true;
  } catch (err) {
    return false;
  }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

// One short oscillator blip, optionally sliding to another pitch.
function tone(freq, dur, type, vol, delay, slideTo) {
  if (!ctx || !master || muted) return;
  try {
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (err) {
    /* ignore: sound must never break the game */
  }
}

// A burst of filtered noise (water, shovel, rain patter).
function noise(dur, filterFreq, vol, delay) {
  if (!ctx || !master || muted) return;
  try {
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch (err) {
    /* ignore */
  }
}

export const sfx = {
  click() { tone(660, 0.06, "triangle", 0.12); },
  plant() { tone(300, 0.12, "sine", 0.2, 0, 520); noise(0.08, 900, 0.08); },
  water() { noise(0.35, 1400, 0.16); noise(0.25, 900, 0.1, 0.08); },
  harvest() { tone(880, 0.12, "sine", 0.18); tone(1318, 0.16, "sine", 0.16, 0.07); },
  coin() { tone(988, 0.09, "square", 0.07); tone(1319, 0.14, "square", 0.07, 0.06); },
  buy() { tone(523, 0.1, "triangle", 0.15); tone(784, 0.12, "triangle", 0.13, 0.06); },
  error() { tone(160, 0.18, "sawtooth", 0.1, 0, 110); },
  squash() { tone(220, 0.08, "square", 0.16, 0, 90); noise(0.06, 500, 0.12); },
  shovel() { noise(0.15, 400, 0.18); tone(140, 0.1, "triangle", 0.12, 0, 90); },
  spray() { noise(0.3, 3200, 0.12); },
  rain() { noise(0.5, 700, 0.05); },
  day() { tone(392, 0.14, "sine", 0.14); tone(523, 0.14, "sine", 0.14, 0.1); tone(659, 0.2, "sine", 0.14, 0.2); },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, "triangle", 0.16, i * 0.11));
  },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, "sine", 0.14, i * 0.14)); },
};

// A quiet two-oscillator pad, detuned, through a low-pass filter. It starts
// on the first click (browsers demand a gesture) and stays out of the way.
export function startPad() {
  if (!ctx || !master || pad) return;
  try {
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 700;
    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = 220;
    const o2 = ctx.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = 330.5;
    const o3 = ctx.createOscillator();
    o3.type = "sine";
    o3.frequency.value = 110.2;
    o1.connect(filter);
    o2.connect(filter);
    o3.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    o1.start();
    o2.start();
    o3.start();
    pad = { gain, oscs: [o1, o2, o3] };
  } catch (err) {
    /* ignore */
  }
}

export function stopPad() {
  if (!pad) return;
  try {
    pad.oscs.forEach((o) => o.stop());
    pad.gain.disconnect();
  } catch (err) {
    /* ignore */
  }
  pad = null;
}
