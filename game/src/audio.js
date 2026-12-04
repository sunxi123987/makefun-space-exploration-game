// Sound effects: tiny WebAudio synth, no audio files, nothing fetched.
// Created only after the first user gesture, so it never blocks loading.
let ctx = null;
let muted = false;
let thrustNodes = null;

export function toggleMute() {
  muted = !muted;
  if (thrustNodes) setThrust(0);
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function unlockAudio() {
  ensureCtx();
}

function blip(freq, dur, type, vol, slideTo) {
  const c = ensureCtx();
  if (!c || muted) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.12, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

export function playScan() {
  blip(880, 0.35, 'sine', 0.1, 1760);
  setTimeout(() => blip(1320, 0.25, 'sine', 0.08, 1980), 90);
}

export function playDiscovery() {
  blip(523, 0.22, 'triangle', 0.12);
  setTimeout(() => blip(659, 0.22, 'triangle', 0.12), 110);
  setTimeout(() => blip(784, 0.4, 'triangle', 0.14), 220);
}

export function playLand() {
  blip(180, 0.3, 'sine', 0.16, 60);
}

export function playClick() {
  blip(1200, 0.06, 'square', 0.05);
}

export function playWarn() {
  blip(220, 0.3, 'sawtooth', 0.07, 160);
}

export function setThrust(on) {
  const c = ensureCtx();
  if (!c) return;
  if (on && !muted) {
    if (!thrustNodes) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 55;
      g.gain.value = 0.0;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 320;
      o.connect(f).connect(g).connect(c.destination);
      o.start();
      thrustNodes = { o, g };
    }
    thrustNodes.g.gain.setTargetAtTime(0.045, c.currentTime, 0.1);
  } else if (thrustNodes) {
    thrustNodes.g.gain.setTargetAtTime(0.0, c.currentTime, 0.08);
  }
}
