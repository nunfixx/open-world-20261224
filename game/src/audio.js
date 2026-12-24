// Embervale sound: tiny WebAudio synth — ambient pad, pickups, jingles.

let ac = null, master = null, muted = false, ambientOn = false;

function ensure() {
  if (ac) return true;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.5;
    master.connect(ac.destination);
    return true;
  } catch { return false; }
}

function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slide = 0) {
  if (!ensure() || muted) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  unlock() { if (ensure() && ac.state === 'suspended') ac.resume(); this.ambient(); },
  toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
  ambient() {
    if (!ensure() || ambientOn) return;
    ambientOn = true;
    // soft pad chord + slow bird chirps, looped with timers
    const pad = () => {
      if (muted) { setTimeout(pad, 4000); return; }
      [196, 246.9, 293.7].forEach((f) => tone(f, 6, 'triangle', 0.035));
      setTimeout(pad, 5800);
    };
    const bird = () => {
      if (!muted) { tone(2400 + Math.random() * 900, 0.14, 'sine', 0.045, 0, 700); }
      setTimeout(bird, 2600 + Math.random() * 4200);
    };
    pad(); bird();
  },
  coin() { tone(1320, 0.12, 'square', 0.07); tone(1760, 0.18, 'square', 0.06, 0.06); },
  shard() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, i * 0.09)); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.16, i * 0.12)); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, 'triangle', 0.17, i * 0.16)); },
  cart() { tone(220, 0.3, 'sawtooth', 0.06, 0, 160); },
  step() { tone(140 + Math.random() * 40, 0.06, 'triangle', 0.03); },
};
