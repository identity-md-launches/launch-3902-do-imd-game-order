// All sound is made here with oscillators and noise. The context is created by unlock(), which only
// a click, tap or key press calls, so nothing can play before that.
type Wave = OscillatorType;
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private muted = false;
  private next = 0;
  private step = 0;
  /** 0 calm, 1 danger: picks the notes of the background tune. */
  tension = 0;
  playing = false;

  unlock() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      const squash = this.ctx.createDynamicsCompressor();
      this.out.connect(squash).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => undefined);
  }
  setMuted(muted: boolean) { this.muted = muted; if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02); }

  private tone(f: number, to: number, at: number, len: number, vol: number, wave: Wave = "triangle") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(at: number, len: number, vol: number, from: number, to: number, q = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
  }

  play(name: "swing" | "heavy" | "spark" | "hit" | "pop" | "hurt" | "roll" | "coin" | "pick" | "task" | "light" | "chest" | "warn" | "orb" | "slam" | "talk" | "tap" | "gate" | "win" | "lose" | "wake") {
    switch (name) {
      case "swing": this.hiss(0, 0.16, 0.35, 900, 2600, 0.8); break;
      case "heavy": this.hiss(0, 0.28, 0.4, 300, 1200, 0.7); this.tone(120, 42, 0.12, 0.3, 0.6, "sine"); break;
      case "spark": this.tone(880, 320, 0, 0.14, 0.2, "sawtooth"); this.hiss(0, 0.1, 0.15, 3000, 1500); break;
      case "hit": this.tone(230, 90, 0, 0.12, 0.45, "square"); this.hiss(0, 0.07, 0.35, 1800, 700); break;
      case "pop": this.tone(340, 70, 0, 0.25, 0.35, "sawtooth"); this.tone(500, 1200, 0.05, 0.18, 0.18); break;
      case "hurt": this.tone(300, 110, 0, 0.3, 0.5, "sawtooth"); this.tone(190, 80, 0.04, 0.3, 0.35, "square"); break;
      case "roll": this.hiss(0, 0.24, 0.28, 500, 1500, 0.6); break;
      case "coin": this.tone(1040, 1040, 0, 0.09, 0.25, "square"); this.tone(1560, 1560, 0.07, 0.26, 0.25, "triangle"); break;
      case "pick": this.tone(520, 780, 0, 0.14, 0.3); this.tone(780, 1170, 0.09, 0.18, 0.3); break;
      case "gate": this.tone(660, 990, 0, 0.16, 0.35, "square"); break;
      case "task": [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f, i * 0.09, 0.4, 0.32)); break;
      case "light": this.hiss(0, 0.9, 0.5, 200, 2200, 0.5); [262, 392, 523, 784].forEach((f, i) => this.tone(f, f, 0.1 + i * 0.12, 0.8, 0.28)); break;
      case "chest": this.tone(170, 120, 0, 0.14, 0.4, "square"); [440, 554, 659, 880].forEach((f, i) => this.tone(f, f, 0.12 + i * 0.07, 0.24, 0.26)); break;
      case "warn": this.tone(440, 440, 0, 0.16, 0.25, "square"); this.tone(349, 349, 0.2, 0.26, 0.25, "square"); break;
      case "orb": this.tone(260, 520, 0, 0.22, 0.22, "sine"); break;
      case "slam": this.tone(95, 30, 0, 0.6, 0.85, "sine"); this.hiss(0, 0.4, 0.6, 600, 120, 0.5); break;
      case "wake": this.tone(70, 40, 0, 1.4, 0.7, "sawtooth"); this.hiss(0.1, 1.2, 0.5, 120, 500, 0.6); break;
      case "talk": [330, 392, 349].forEach((f, i) => this.tone(f, f * 1.12, i * 0.07, 0.09, 0.22)); break;
      case "tap": this.tone(620, 720, 0, 0.06, 0.2); break;
      case "win": [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, f, i * 0.13, 0.55, 0.34)); break;
      case "lose": [392, 349, 311, 233].forEach((f, i) => this.tone(f, f * 0.98, i * 0.22, 0.6, 0.34)); break;
    }
  }

  /** Sparse plucked background tune, booked a little ahead of time. */
  tick() {
    if (!this.ctx || this.muted || !this.playing || this.ctx.state !== "running") { if (this.ctx) this.next = this.ctx.currentTime + 0.1; return; }
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + 0.2) {
      const at = this.next - now, beat = this.step % 16, bar = Math.floor(this.step / 16) % 4;
      const calm = [196, 220, 261.6, 293.7, 329.6, 392, 440], dark = [174.6, 196, 233.1, 261.6, 311.1, 349.2, 392];
      const set = this.tension > 0.5 ? dark : calm;
      const tune = [[0, -1, 4, -1, 3, -1, 5, -1, 4, -1, -1, 2, -1, -1, 3, -1], [2, -1, 5, -1, 4, -1, 3, -1, 1, -1, -1, 3, -1, 0, -1, -1], [0, -1, 4, -1, 6, -1, 5, -1, 4, -1, 3, -1, 4, -1, -1, -1], [3, -1, 2, -1, 1, -1, 2, -1, 0, -1, -1, -1, -1, 2, 1, -1]][bar][beat];
      if (tune >= 0) this.tone(set[tune], set[tune], at, 0.7, 0.075, "triangle");
      if (beat % 8 === 0) this.tone(set[bar === 1 ? 2 : 0] / 2, set[0] / 2, at, 1.4, 0.1, "sine");
      if (this.tension > 0.5 && beat % 4 === 0) this.tone(74, 44, at, 0.16, 0.22, "sine");
      this.next += this.tension > 0.5 ? 0.15 : 0.19; this.step++;
    }
  }
}
