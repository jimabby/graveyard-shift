// ─── The graveyard's sound: music and event sounds ───────────────────────────
//
// Everything is synthesised with the Web Audio API: no audio files, so no
// licensing questions and nothing to download. Sound is OFF until the user
// turns it on (spooky-ui.md); browsers also refuse to start audio before a
// click or key press, so a saved "on" waits for the first one.
//
// Music: an original, slightly out-of-tune music-box waltz in A minor over
// night wind and a low drone, with a distant bell now and then.
// Event sounds, each tied to something that happened to the data:
//   playDeathKnell   a new grave (thunder, then a bell toll)
//   playGhostWail    a new ghost (an application went silent)
//   playHeartbeat    "Still Alive"
//   playResurrection a grave rises again
//   playChisel       a new epitaph is carved into its stone
//   playDawn         an application became an offer
// Every function is a silent no-op where Web Audio is missing (tests, old browsers).

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let reverbIn: GainNode | null = null;
let enabled = false;
let music: { stop: () => void } | null = null;
let armed = false;

function audio(): Ctx | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(compressor).connect(ctx.destination);

    // A dark, cavernous reverb shared by everything
    const convolver = ctx.createConvolver();
    convolver.buffer = impulseResponse(ctx, 3.8);
    reverbIn = ctx.createGain();
    reverbIn.gain.value = 0.55;
    reverbIn.connect(convolver).connect(master);

    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else if (enabled) void ctx.resume();
    });
  }
  return ctx;
}

/** Turns all sound on or off. Call it from the click that toggles sound. */
export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on) {
    // Nothing is created just to stay silent
    music?.stop();
    music = null;
    if (ctx) void ctx.suspend();
    return;
  }
  const c = audio();
  if (!c) return;
  void c.resume();
  startMusic(c);
  // A saved "on" after a reload: the browser waits for a gesture
  if (c.state !== "running" && !armed) {
    armed = true;
    const wake = () => {
      armed = false;
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      if (enabled) void c.resume();
    };
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
  }
}

/** The running context, or null when sound is off or not allowed yet */
function live(): Ctx | null {
  if (!enabled || !ctx || ctx.state !== "running" || !master) return null;
  return ctx;
}

// ─── Building blocks ─────────────────────────────────────────────────────────

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function impulseResponse(c: Ctx, seconds: number): AudioBuffer {
  const length = Math.floor(c.sampleRate * seconds);
  const buffer = c.createBuffer(2, length, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
    }
  }
  return buffer;
}

function noiseBuffer(c: Ctx, seconds: number, brown = false): AudioBuffer {
  const length = Math.floor(c.sampleRate * seconds);
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

/** Sends a node to the dry mix and the reverb */
function out(node: AudioNode, wet = 0.6, dry = 0.7): void {
  if (!ctx || !master || !reverbIn) return;
  const d = ctx.createGain();
  d.gain.value = dry;
  node.connect(d).connect(master);
  const w = ctx.createGain();
  w.gain.value = wet;
  node.connect(w).connect(reverbIn);
}

/** One music-box tine: a sine with a bright, quickly fading overtone */
function tine(c: Ctx, dest: AudioNode, time: number, midi: number, level: number, decay: number, warble?: AudioNode) {
  const f = midiToHz(midi);
  const env = c.createGain();
  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(level, time + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  env.connect(dest);

  const detune = (Math.random() - 0.5) * 14; // an old, slightly out-of-tune comb
  const partials: [number, number, number][] = [
    [1, 1, decay],
    [2, 0.12, decay * 0.5],
    [5.4, 0.035, decay * 0.25],
  ];
  for (const [ratio, gain, len] of partials) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = f * ratio;
    osc.detune.value = detune;
    if (warble) warble.connect(osc.detune);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + len);
    osc.connect(g).connect(env);
    osc.start(time);
    osc.stop(time + decay + 0.05);
  }
}

// ─── Music ───────────────────────────────────────────────────────────────────

// An original waltz in A minor, 16 bars of 3/4: [midi note, beats]
const MELODY: [number, number][] = [
  [76, 1], [69, 1], [72, 1],   [71, 2], [68, 1],
  [69, 1], [72, 1], [76, 1],   [74, 3],
  [77, 1], [76, 1], [74, 1],   [72, 1], [71, 1], [69, 1],
  [68, 1], [71, 1], [76, 1],   [69, 3],
  [76, 1], [77, 1], [76, 1],   [74, 1], [72, 1], [71, 1],
  [72, 1], [69, 1], [64, 1],   [65, 2], [64, 1],
  [69, 1], [71, 1], [72, 1],   [74, 1], [77, 1], [76, 1],
  [71, 1], [68, 1], [71, 1],   [69, 3],
];
// One chord per bar: bass on beat 1, the two upper notes on beats 2 and 3
const CHORDS: [number, number, number][] = [
  [57, 60, 64], [52, 56, 59], [57, 60, 64], [50, 53, 57],
  [50, 53, 57], [57, 60, 64], [52, 56, 59], [57, 60, 64],
  [57, 60, 64], [50, 53, 57], [57, 60, 64], [53, 57, 60],
  [57, 60, 64], [50, 53, 57], [52, 56, 59], [57, 60, 64],
];
const BEAT = 60 / 64; // seconds: a slow, unsteady waltz

function startMusic(c: Ctx): void {
  if (music || !master) return;

  const bus = c.createGain();
  bus.gain.value = 0;
  bus.gain.linearRampToValueAtTime(0.32, c.currentTime + 4); // fade in
  out(bus, 0.7, 0.6);

  // Tape-like pitch wobble shared by every note
  const warbleOsc = c.createOscillator();
  warbleOsc.frequency.value = 0.27;
  const warble = c.createGain();
  warble.gain.value = 9; // cents
  warbleOsc.connect(warble);
  warbleOsc.start();

  // Night wind: filtered noise whose colour and loudness drift
  const wind = c.createBufferSource();
  wind.buffer = noiseBuffer(c, 3);
  wind.loop = true;
  const windFilter = c.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 480;
  windFilter.Q.value = 0.7;
  const windGain = c.createGain();
  windGain.gain.value = 0.05;
  const gust = c.createOscillator();
  gust.frequency.value = 0.07;
  const gustDepth = c.createGain();
  gustDepth.gain.value = 320;
  gust.connect(gustDepth).connect(windFilter.frequency);
  const swell = c.createOscillator();
  swell.frequency.value = 0.11;
  const swellDepth = c.createGain();
  swellDepth.gain.value = 0.035;
  swell.connect(swellDepth).connect(windGain.gain);
  wind.connect(windFilter).connect(windGain);
  out(windGain, 0.3, 0.8);
  wind.start();
  gust.start();
  swell.start();

  // A low, beating drone
  const droneGain = c.createGain();
  droneGain.gain.value = 0.022;
  const droneFilter = c.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 170;
  const drones = [55, 55.7, 82.4].map((f) => {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    o.connect(droneFilter);
    o.start();
    return o;
  });
  droneFilter.connect(droneGain);
  out(droneGain, 0.5, 0.8);

  // Schedule the waltz a little ahead of time, bar by bar
  const barLength = BEAT * 3;
  let bar = 0;
  let melodyIndex = 0;
  let nextBar = c.currentTime + 1.5;
  const schedule = () => {
    while (nextBar < c.currentTime + 1.2) {
      const chord = CHORDS[bar % CHORDS.length];
      tine(c, bus, nextBar, chord[0], 0.22, 2.6, warble);
      tine(c, bus, nextBar + BEAT, chord[1], 0.1, 1.6, warble);
      tine(c, bus, nextBar + BEAT, chord[2], 0.1, 1.6, warble);
      tine(c, bus, nextBar + BEAT * 2, chord[1], 0.08, 1.4, warble);
      tine(c, bus, nextBar + BEAT * 2, chord[2], 0.08, 1.4, warble);

      let beat = 0;
      while (beat < 3) {
        const [note, length] = MELODY[melodyIndex % MELODY.length];
        tine(c, bus, nextBar + beat * BEAT, note + 12, 0.3, 1.2 + length * 0.6, warble);
        beat += length;
        melodyIndex++;
      }
      bar++;
      // After each pass, a pause like a wound-down music box
      nextBar += bar % CHORDS.length === 0 ? barLength * 2 : barLength;
    }
  };
  schedule();
  const timer = window.setInterval(schedule, 250);

  // A distant bell every minute or so
  let bellTimer = 0;
  const distantBell = () => {
    bellTimer = window.setTimeout(() => {
      if (live()) bellToll(c, 0.25, 196, true);
      distantBell();
    }, 50000 + Math.random() * 30000);
  };
  distantBell();

  music = {
    stop: () => {
      window.clearInterval(timer);
      window.clearTimeout(bellTimer);
      const t = c.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + 0.4);
      for (const node of [wind, gust, swell, warbleOsc, ...drones]) {
        try {
          node.stop(t + 0.5);
        } catch {
          // already stopped
        }
      }
    },
  };
}

// ─── Event sounds ────────────────────────────────────────────────────────────

/** A church bell: inharmonic partials with long, staggered decays */
function bellToll(c: Ctx, level: number, fundamental: number, distant = false): void {
  const t = c.currentTime + 0.02;
  const bell = c.createGain();
  bell.gain.value = level;
  let node: AudioNode = bell;
  if (distant) {
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    bell.connect(lp);
    node = lp;
  }
  out(node, 0.9, distant ? 0.3 : 0.6);
  const partials: [number, number, number][] = [
    [0.5, 0.5, 7], [1, 0.8, 5], [1.19, 0.4, 4], [1.5, 0.3, 3.5],
    [2, 0.35, 3], [2.52, 0.18, 2.2], [3, 0.12, 1.8], [4.07, 0.08, 1.2],
  ];
  for (const [ratio, gain, decay] of partials) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = fundamental * ratio;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(bell);
    osc.start(t);
    osc.stop(t + decay + 0.1);
  }
}

/** A new grave: a crack of thunder rolling away, then the bell tolls */
export function playDeathKnell(): void {
  const c = live();
  if (!c) return;
  const t = c.currentTime + 0.05;
  const thunder = c.createBufferSource();
  thunder.buffer = noiseBuffer(c, 5, true);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(120, t + 3);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.9, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.6);
  g.gain.linearRampToValueAtTime(0.4, t + 1.1); // a second rumble
  g.gain.exponentialRampToValueAtTime(0.0001, t + 4.8);
  thunder.connect(lp).connect(g);
  out(g, 0.5, 0.9);
  thunder.start(t);
  thunder.stop(t + 5);
  window.setTimeout(() => {
    const live2 = live();
    if (live2) bellToll(live2, 0.5, 147);
  }, 1300);
}

/** A new ghost: a thin, wavering wail */
export function playGhostWail(): void {
  const c = live();
  if (!c) return;
  const t = c.currentTime + 0.05;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.linearRampToValueAtTime(780, t + 0.9);
  osc.frequency.linearRampToValueAtTime(430, t + 2.4);
  const vibrato = c.createOscillator();
  vibrato.frequency.value = 5.5;
  const depth = c.createGain();
  depth.gain.value = 14;
  vibrato.connect(depth).connect(osc.frequency);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.09, t + 0.6);
  g.gain.linearRampToValueAtTime(0.06, t + 1.6);
  g.gain.linearRampToValueAtTime(0, t + 2.6);
  osc.connect(g);
  out(g, 1, 0.4);
  osc.start(t);
  vibrato.start(t);
  osc.stop(t + 2.7);
  vibrato.stop(t + 2.7);
}

/** "Still Alive": two heartbeats */
export function playHeartbeat(): void {
  const c = live();
  if (!c) return;
  const start = c.currentTime + 0.05;
  [0, 0.28, 0.95, 1.23].forEach((offset, i) => {
    const t = start + offset;
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(i % 2 === 0 ? 0.7 : 0.5, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    out(g, 0.15, 1);
    osc.start(t);
    osc.stop(t + 0.25);
  });
}

/** A grave rises: a minor chord turns major and climbs */
export function playResurrection(): void {
  const c = live();
  if (!c) return;
  const t = c.currentTime + 0.05;
  const bus = c.createGain();
  bus.gain.value = 0.5;
  out(bus, 0.9, 0.6);
  [69, 72, 76, 73, 76, 81, 85].forEach((note, i) => {
    tine(c, bus, t + i * 0.16, note + 12, 0.35, 2.4);
  });
}

/** A chisel tapping stone, as an epitaph is carved: a bright click and a short ring */
export function playChisel(): void {
  const c = live();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const bus = c.createGain();
  bus.gain.value = 0.5;
  out(bus, 0.35, 0.8);

  // The strike: a click of bright noise
  const click = c.createBufferSource();
  click.buffer = noiseBuffer(c, 0.04);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 2500;
  const clickGain = c.createGain();
  clickGain.gain.setValueAtTime(0.35, t);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  click.connect(hp).connect(clickGain).connect(bus);
  click.start(t);
  click.stop(t + 0.05);

  // The stone rings for a moment; each tap a slightly different pitch
  const base = 1900 + Math.random() * 500;
  for (const [ratio, level] of [[1, 0.12], [2.76, 0.06]] as const) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = base * ratio;
    const g = c.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + 0.1);
  }
}
/** An offer: dawn breaks. A warm major chord swells under a rising arpeggio */
export function playDawn(): void {
  const c = live();
  if (!c) return;
  const t = c.currentTime + 0.05;
  const pad = c.createGain();
  pad.gain.setValueAtTime(0, t);
  pad.gain.linearRampToValueAtTime(0.07, t + 1.6);
  pad.gain.linearRampToValueAtTime(0, t + 5.6);
  out(pad, 0.8, 0.6);
  for (const midi of [60, 64, 67, 72]) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = midiToHz(midi);
    osc.connect(pad);
    osc.start(t);
    osc.stop(t + 5.7);
  }
  const bus = c.createGain();
  bus.gain.value = 0.5;
  out(bus, 0.9, 0.6);
  [72, 76, 79, 84, 88, 91].forEach((note, i) => tine(c, bus, t + 0.4 + i * 0.22, note + 12, 0.3, 2.6));
}