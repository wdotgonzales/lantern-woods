// Procedural Web Audio engine. Client-only: the AudioContext is created lazily on first play()/chime().
export type LayerId = "rain" | "thunder" | "wind" | "fire" | "creek" | "lofi" | "beats" | "dream";
export const LAYER_IDS: LayerId[] = ["rain", "thunder", "wind", "fire", "creek", "lofi", "beats", "dream"];

// To use a real recording for a layer, drop a file in /public/sounds and register it here.
// Samples replace the synthesized version of that layer and loop seamlessly.
export const SAMPLE_URLS: Partial<Record<LayerId, string>> = {
  // rain: "/sounds/rain.mp3",
};

const TRIM: Record<LayerId, number> = { rain: 0.5, thunder: 0.9, wind: 0.45, fire: 0.6, creek: 0.35, lofi: 0.5, beats: 0.6, dream: 0.6 };
const DUCK = 0.4;
type Noise = "white" | "pink" | "brown";

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private gate!: GainNode; private duck!: GainNode;
  private layers = {} as Record<LayerId, GainNode>;
  private noise = {} as Record<Noise, AudioBuffer>;
  private levels: Record<LayerId, number> = { rain: 0, thunder: 0, wind: 0, fire: 0, creek: 0, lofi: 0, beats: 0, dream: 0 };
  private volume = 70; private muted = false; private open = false; private ducked = false;

  // ---------- public API ----------
  async play() {
    const ctx = this.init();
    if (ctx.state !== "running") await ctx.resume();
    this.open = true;
    this.gate.gain.setTargetAtTime(1, ctx.currentTime, 0.4);
  }
  pause() {
    this.open = false;
    if (this.ctx) this.gate.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  }
  setLevels(mix: Record<LayerId, number>) {
    this.levels = { ...mix };
    if (this.ctx) for (const id of LAYER_IDS) this.layers[id].gain.setTargetAtTime(this.gain(id), this.ctx.currentTime, 0.2);
  }
  setMaster(volume: number, muted: boolean) {
    this.volume = volume; this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.masterGain(), this.ctx.currentTime, 0.05);
  }
  setDuck(on: boolean) {
    this.ducked = on;
    if (this.ctx) this.duck.gain.setTargetAtTime(on ? DUCK : 1, this.ctx.currentTime, 1.5);
  }
  /** Soft singing-bowl strike, two notes. Plays even when the soundscape is paused. */
  async chime() {
    const ctx = this.init();
    if (ctx.state !== "running") await ctx.resume().catch(() => {});
    const out = ctx.createGain(); out.gain.value = 0.5; out.connect(this.master);
    const strike = (f: number, delay: number) => {
      [[1, 0.5, 4.5], [2.74, 0.22, 3], [5.4, 0.09, 1.8]].forEach(([ratio, amp, dur]) => {
        const t = ctx.currentTime + 0.02 + delay;
        const o = ctx.createOscillator(); o.frequency.value = f * ratio;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.1);
      });
    };
    strike(528, 0); strike(396, 1.1);
  }

  // ---------- internals ----------
  private gain(id: LayerId) { return Math.pow((this.levels[id] || 0) / 100, 2) * TRIM[id]; }
  private masterGain() { return this.muted ? 0 : Math.pow(this.volume / 100, 1.5); }

  private init(): AudioContext {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain(); this.gate = ctx.createGain(); this.duck = ctx.createGain();
    this.master.gain.value = this.masterGain();
    this.gate.gain.value = this.open ? 1 : 0;
    this.duck.gain.value = this.ducked ? DUCK : 1;
    this.duck.connect(this.gate); this.gate.connect(this.master); this.master.connect(ctx.destination);
    (["white", "pink", "brown"] as Noise[]).forEach((k) => (this.noise[k] = this.makeNoise(k)));
    for (const id of LAYER_IDS) {
      const g = ctx.createGain(); g.gain.value = this.gain(id); g.connect(this.duck); this.layers[id] = g;
      const url = SAMPLE_URLS[id];
      if (url) this.loadSample(url, g); else this.build(id, g);
    }
    return ctx;
  }

  private makeNoise(kind: Noise) {
    const ctx = this.ctx!; const len = ctx.sampleRate * 6;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "white") d[i] = w;
      else if (kind === "pink") {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    return buf;
  }
  private src(kind: Noise) {
    const s = this.ctx!.createBufferSource(); s.buffer = this.noise[kind]; s.loop = true; s.start(0, Math.random() * 5); return s;
  }
  private filt(type: BiquadFilterType, freq: number, q = 1) {
    const f = this.ctx!.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f;
  }
  private lfo(freq: number, depth: number, target: AudioParam) {
    const o = this.ctx!.createOscillator(); o.frequency.value = freq;
    const g = this.ctx!.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start();
  }
  private every(min: number, max: number, fn: () => void) {
    const run = () => { if (this.open && this.ctx?.state === "running") fn(); setTimeout(run, min + Math.random() * (max - min)); };
    setTimeout(run, min);
  }
  private pop(out: AudioNode, peak: number, hp: number, when?: number) {
    const ctx = this.ctx!; const t = when ?? ctx.currentTime; const d = 0.012 + Math.random() * 0.04;
    const s = ctx.createBufferSource(); s.buffer = this.noise.white;
    const f = this.filt("highpass", hp * (0.7 + Math.random() * 0.8));
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak * (0.3 + Math.random() * 0.7), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 4, d + 0.02);
  }
  private async loadSample(url: string, out: AudioNode) {
    try {
      const buf = await this.ctx!.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const s = this.ctx!.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(out); s.start();
    } catch (e) { console.warn("Could not load sample", url, e); }
  }

  /** Procedural lofi music. "beats" = chill piano + drums; "dream" = slow, drumless sleep pads. */
  private music(kind: "beats" | "dream", out: GainNode) {
    const ctx = this.ctx!; const dream = kind === "dream";
    const bus = ctx.createGain();
    const lp = this.filt("lowpass", dream ? 900 : 1800); bus.connect(lp); lp.connect(out);
    const wob = ctx.createOscillator(); wob.frequency.value = 0.5; // tape wobble
    const wg = ctx.createGain(); wg.gain.value = dream ? 10 : 7; wob.connect(wg); wob.start();
    const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    const note = (m: number, t: number, dur: number, vel: number, attack = 0.01) => {
      (dream ? [[1, 1], [1.003, 0.6]] : [[1, 1], [2, 0.2]]).forEach(([ratio, amp]) => {
        const o = ctx.createOscillator(); o.type = dream ? "triangle" : "sine"; o.frequency.value = hz(m) * ratio;
        wg.connect(o.detune);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * amp, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.1);
      });
    };
    const kick = (t: number) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + 0.3);
    };
    const CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]; // Fmaj7 Em7 Dm7 Cmaj7
    const PENT = [72, 74, 77, 79, 81];
    const eighth = 60 / (dream ? 48 : 72) / 2;
    let bar = 0, step = 0, next = 0;
    setInterval(() => {
      if (!this.open || ctx.state !== "running" || (this.levels[kind] || 0) <= 1) { next = 0; return; }
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      while (next < ctx.currentTime + 2) {
        const chord = CH[bar % 4]; const t = next + (step % 2 ? eighth * 0.2 : 0);
        if (dream) {
          if (step === 0) {
            chord.forEach((m, i) => note(m, t + i * 0.05, eighth * 8.8, 0.16, 1.5));
            note(chord[0] - 12, t, eighth * 8, 0.3, 0.8);
            if (Math.random() < 0.6) note(PENT[Math.floor(Math.random() * 5)], t + eighth * (2 + Math.random() * 4), 4, 0.07, 0.02);
          }
        } else {
          if (step === 0) { chord.forEach((m, i) => note(m, t + i * 0.015, eighth * 3, 0.16)); note(chord[0] - 12, t, eighth * 3.5, 0.35); }
          if (step === 3) chord.slice(2).forEach((m, i) => note(m, t + i * 0.015, eighth * 2, 0.1));
          if (step === 5) note(chord[0] - 12, t, eighth * 2, 0.25);
          if (Math.random() < 0.2) note(PENT[Math.floor(Math.random() * 5)], t, eighth * 2.5, 0.07);
          if (step === 0 || step === 5) kick(t);
          if (step === 2 || step === 6) this.pop(out, 0.45, 1500, t);
          if (Math.random() < 0.8) this.pop(out, step % 2 ? 0.06 : 0.1, 7000, t);
        }
        next += eighth; if (++step === 8) { step = 0; bar++; }
      }
    }, 250);
  }

  private build(id: LayerId, out: GainNode) {
    const ctx = this.ctx!;
    if (id === "rain") {
      const g = ctx.createGain(); g.gain.value = 0.8; this.lfo(0.17, 0.2, g.gain);
      this.src("pink").connect(this.filt("highpass", 600)).connect(this.filt("lowpass", 7500)).connect(g).connect(out);
    } else if (id === "thunder") {
      const g = ctx.createGain(); g.gain.value = 0.15;
      this.src("brown").connect(this.filt("lowpass", 180)).connect(g).connect(out);
      this.every(7000, 20000, () => {
        const t = ctx.currentTime; g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0.5 + Math.random() * 0.6, t, 1.2); g.gain.setTargetAtTime(0.15, t + 2.5, 2.5);
      });
    } else if (id === "wind") {
      const bp = this.filt("bandpass", 500, 1.2); this.lfo(0.06, 250, bp.frequency);
      const g = ctx.createGain(); g.gain.value = 0.9; this.lfo(0.11, 0.3, g.gain);
      this.src("white").connect(bp).connect(g).connect(out);
    } else if (id === "fire") {
      const g = ctx.createGain(); g.gain.value = 0.8;
      this.src("brown").connect(this.filt("lowpass", 450)).connect(g).connect(out);
      this.every(60, 600, () => { this.pop(out, 0.7, 1800); if (Math.random() < 0.25) this.pop(out, 0.4, 2600); });
    } else if (id === "creek") {
      [[1100, 2.5, 0.7, 300], [2600, 4, 1.3, 700]].forEach(([f, q, rate, depth]) => {
        const bp = this.filt("bandpass", f, q); this.lfo(rate, depth, bp.frequency);
        const g = ctx.createGain(); g.gain.value = 0.5; this.src("white").connect(bp).connect(g).connect(out);
      });
    } else if (id === "beats" || id === "dream") {
      this.music(id, out);
    } else {
      const pad = ctx.createGain(); pad.gain.value = 0.12; this.lfo(0.08, 0.04, pad.gain);
      const lp = this.filt("lowpass", 700); lp.connect(pad); pad.connect(out);
      [220, 261.63, 329.63, 392].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.detune.value = (i % 2 ? 6 : -6); o.connect(lp); o.start();
      });
      const hiss = ctx.createGain(); hiss.gain.value = 0.03;
      this.src("pink").connect(this.filt("highpass", 3500)).connect(hiss).connect(out);
      this.every(200, 900, () => this.pop(out, 0.15, 3000));
    }
  }
}

export const engine = new AudioEngine();
