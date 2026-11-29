// SPANSMITH — sound effects, synthesized live with WebAudio. No audio
// files: every blip is an oscillator or a filtered noise burst.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.2, freq = 800) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t);
}

export const sfx = {
  click() { tone(660, 0.06, 'square', 0.05); },
  place() { tone(440, 0.08, 'triangle', 0.1, 620); },
  erase() { tone(300, 0.1, 'triangle', 0.08, 140); },
  snap() { noise(0.09, 0.22, 1400); tone(180, 0.12, 'sawtooth', 0.1, 60); },
  creak() { tone(90 + Math.random() * 40, 0.18, 'sawtooth', 0.05, 70); },
  breakBeam() { noise(0.16, 0.25, 900); },
  thud() { noise(0.1, 0.18, 300); tone(70, 0.12, 'sine', 0.14, 45); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 110)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.1), i * 140)); },
  bomb() { noise(0.5, 0.35, 500); tone(55, 0.5, 'sine', 0.2, 30); },
};
