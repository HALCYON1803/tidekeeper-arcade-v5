// Every sound in TIDEKEEPER V3 is synthesised with WebAudio: no audio files,
// no network. The board stays silent until the player first interacts
// (browsers demand a gesture), and M toggles it. A low tide-drone hums
// underneath while playing, one full tide cycle per drone wobble. V3 adds the
// rogue wave's siren and surge, and a heavier thud for boss hits.
export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.drone = null;
    this.droneGain = null;
    this.droneLfo = null;
  }

  /** Create the context on the first user gesture; safe to call any time. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  /** One oscillator blip: frequency slides from `from` to `to` over `dur` seconds. */
  tone(from, to, dur, type, gain, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** A short burst of filtered noise, for splashes and impacts. */
  noise(dur, gain, freq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  click() {
    this.tone(700, 500, 0.05, 'sine', 0.1);
  }

  shoot() {
    this.tone(880, 220, 0.09, 'square', 0.1);
    this.noise(0.05, 0.05, 3200);
  }

  hit() {
    this.tone(520, 130, 0.14, 'triangle', 0.16);
    this.noise(0.08, 0.1, 1800);
  }

  graze() {
    this.tone(1400, 1900, 0.06, 'sine', 0.08);
  }

  pickup(danger) {
    this.tone(660, 660, 0.07, 'sine', 0.14);
    this.tone(880, 880, 0.07, 'sine', 0.14, 0.07);
    if (danger) this.tone(1320, 1320, 0.12, 'sine', 0.16, 0.14);
  }

  nearMiss() {
    this.tone(300, 900, 0.18, 'sawtooth', 0.07);
  }

  hurt() {
    this.tone(220, 55, 0.4, 'sawtooth', 0.2);
    this.noise(0.3, 0.16, 700);
  }

  waveClear() {
    this.tone(392, 392, 0.12, 'triangle', 0.16);
    this.tone(523, 523, 0.12, 'triangle', 0.16, 0.12);
    this.tone(659, 659, 0.2, 'triangle', 0.18, 0.24);
  }

  horn() {
    this.tone(196, 196, 0.35, 'sawtooth', 0.1);
    this.tone(294, 294, 0.35, 'sawtooth', 0.08, 0.05);
  }

  bossRoar() {
    this.tone(98, 49, 0.6, 'sawtooth', 0.2);
    this.tone(147, 73, 0.6, 'sawtooth', 0.12, 0.08);
    this.noise(0.5, 0.1, 500);
  }

  /** V3: a boss hit lands heavier than a wraith hit. */
  bossHit() {
    this.tone(180, 60, 0.2, 'square', 0.2);
    this.noise(0.12, 0.14, 900);
  }

  /** V3: the rogue wave's siren — three rising blasts, one per countdown second. */
  rogueWarn() {
    this.tone(440, 880, 0.25, 'sawtooth', 0.1);
    this.tone(440, 880, 0.25, 'sawtooth', 0.1, 0.3);
    this.tone(440, 880, 0.25, 'sawtooth', 0.1, 0.6);
  }

  /** V3: the surge itself — a long wash of noise under a falling swell. */
  rogueSweep() {
    this.noise(0.9, 0.2, 1200);
    this.tone(160, 40, 0.8, 'sine', 0.16);
  }

  /** V3: weathering a rogue wave pays a bright two-note chime. */
  rogueDodged() {
    this.tone(523, 523, 0.08, 'sine', 0.12);
    this.tone(784, 784, 0.14, 'sine', 0.14, 0.08);
  }

  /** V3: a bright rising blip when the combo multiplier steps up. */
  comboUp() {
    this.tone(988, 1319, 0.09, 'sine', 0.1);
  }

  gameOver() {
    this.tone(330, 330, 0.3, 'triangle', 0.16);
    this.tone(262, 262, 0.3, 'triangle', 0.16, 0.3);
    this.tone(196, 98, 0.7, 'triangle', 0.18, 0.6);
  }

  /** Start the low tide drone; stop it on the title / game-over screens. */
  startDrone() {
    if (!this.ctx || this.drone) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 55;
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1 / 48;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const g = this.ctx.createGain();
    g.gain.value = 0.035;
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    lfo.start();
    this.drone = osc;
    this.droneGain = g;
    this.droneLfo = lfo;
  }

  stopDrone() {
    if (!this.drone) return;
    try {
      this.drone.stop();
      this.droneLfo.stop();
    } catch {
      // Already stopped.
    }
    this.drone = null;
    this.droneGain = null;
    this.droneLfo = null;
  }
}
