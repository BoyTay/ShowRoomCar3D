import { storageUrl } from "@/lib/assets";

/** The recordings in the site-sound bucket, and how loud each is played. */
const FILES = {
  door: { file: "door.mp3", volume: 0.55 },
  engine: { file: "engine.mp3", volume: 0.38 },
  click: { file: "click.mp3", volume: 0.16 },
} as const;
const MUSIC = { file: "music.mp3", volume: 0.2 };

/** All of it together, and how fast it comes and goes, in seconds. */
const MASTER = 0.8;
const FADE_IN = 0.4;
const FADE_OUT = 0.12;
/** The music out on the forecourt, in the hall, and under an engine. */
const LEVEL = { outside: 0.45, inside: 1 };
const DUCKED = 0.3;
/** How long an engine keeps the music down. */
const ENGINE_MS = 4300;
const ELECTRIC_MS = 3000;

type Point = [seconds: number, value: number];

export type HallSound = {
  play(name: "door" | "click"): void;
  /** A rush of air, for the big moves of the camera. */
  whoosh(): void;
  /** The picked car: its engine, or a soft chord when it has none. */
  car(electric: boolean, delay: number): void;
  /** The visitor left the car: its sound ends. */
  hush(): void;
  place(where: keyof typeof LEVEL): void;
  /** The last time anything but the music was started (performance.now()). */
  last(): number;
  close(): void;
};

/**
 * The sounds of the showroom. Made when the visitor turns the sound on: nothing
 * is fetched before that. What fails to load stays silent.
 */
export function createHallSound(): HallSound {
  const ctx = new AudioContext();
  const master = new GainNode(ctx, { gain: 0 });
  // Several sounds at once must not crackle.
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -8, ratio: 12 });
  const bed = new GainNode(ctx, { gain: 0 });
  master.connect(limiter).connect(ctx.destination);
  bed.connect(master);
  master.gain.setTargetAtTime(MASTER, 0, FADE_IN);

  const music = new Audio();
  // From another origin: without this the graph below would only get silence.
  music.crossOrigin = "anonymous";
  music.src = storageUrl("site-sound", MUSIC.file);
  music.loop = true;
  ctx
    .createMediaElementSource(music)
    .connect(new GainNode(ctx, { gain: MUSIC.volume }))
    .connect(bed);

  const buffers = new Map<string, AudioBuffer>();
  const loading = new AbortController();
  for (const [name, { file }] of Object.entries(FILES))
    fetch(storageUrl("site-sound", file), { signal: loading.signal })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(name, buffer))
      .catch(() => {});

  /** Browsers may want a press before anything is heard: then try at each. */
  function wake() {
    if (document.hidden) return;
    void ctx.resume();
    music.play().catch(() => {});
  }
  const onVisible = () => {
    if (document.hidden) {
      music.pause();
      void ctx.suspend();
    } else wake();
  };
  const onPress = () => {
    if (ctx.state !== "running" || music.paused) wake();
  };
  document.addEventListener("visibilitychange", onVisible);
  document.addEventListener("click", onPress);
  document.addEventListener("keydown", onPress);
  wake();

  let level: number = LEVEL.outside;
  let ducked = false;
  const setBed = () =>
    bed.gain.setTargetAtTime(
      level * (ducked ? DUCKED : 1),
      ctx.currentTime,
      ducked ? 0.12 : 0.7,
    );
  setBed();

  let last = -Infinity;
  /** The way out for one sound; null while nothing would be heard. */
  function out(volume: number): GainNode | null {
    last = performance.now();
    // Started while the browser holds the sound back, all would come at once.
    if (ctx.state !== "running") return null;
    const gain = new GainNode(ctx, { gain: volume });
    gain.connect(master);
    return gain;
  }
  function record(name: keyof typeof FILES, to: GainNode, delay = 0) {
    const buffer = buffers.get(name);
    if (!buffer) return;
    const source = new AudioBufferSourceNode(ctx, { buffer });
    source.connect(to);
    source.start(ctx.currentTime + delay);
  }
  function envelope(at: number, points: Point[], to: AudioNode): GainNode {
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    for (const [s, v] of points) gain.gain.linearRampToValueAtTime(v, at + s);
    gain.connect(to);
    return gain;
  }

  let air: AudioBuffer | null = null;
  /** Two seconds of low noise. */
  function noise(): AudioBuffer {
    if (air) return air;
    air = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = air.getChannelData(0);
    let x = 0;
    for (let i = 0; i < data.length; i++) {
      x = (x + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = x * 3.2;
    }
    return air;
  }

  let running: GainNode | null = null;
  let done: ReturnType<typeof setTimeout> | undefined;
  function hush() {
    clearTimeout(done);
    running?.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    running = null;
    if (ducked) {
      ducked = false;
      setBed();
    }
  }

  return {
    play(name) {
      const to = out(FILES[name].volume);
      if (to) record(name, to);
    },
    whoosh() {
      const to = out(0.55);
      if (!to) return;
      const at = ctx.currentTime;
      const source = new AudioBufferSourceNode(ctx, { buffer: noise() });
      const filter = new BiquadFilterNode(ctx, {
        type: "bandpass",
        Q: 1.1,
        frequency: 180,
      });
      filter.frequency.setValueAtTime(180, at);
      filter.frequency.exponentialRampToValueAtTime(1500, at + 0.55);
      filter.frequency.exponentialRampToValueAtTime(160, at + 1.3);
      source.connect(filter).connect(
        envelope(
          at,
          [
            [0.5, 2.6],
            [1.3, 0],
          ],
          to,
        ),
      );
      source.start(at, Math.random() * 0.5, 1.4);
    },
    car(electric, delay) {
      hush();
      const to = out(electric ? 0.6 : FILES.engine.volume);
      if (!to) return;
      if (electric) {
        const at = ctx.currentTime + delay;
        [196, 294, 392].forEach((pitch, i) => {
          const tone = new OscillatorNode(ctx, { frequency: pitch * 0.6 });
          tone.frequency.setValueAtTime(pitch * 0.6, at);
          tone.frequency.exponentialRampToValueAtTime(pitch, at + 1.1);
          tone.connect(
            envelope(
              at,
              [
                [0.5 + i * 0.12, 0.16],
                [1.4, 0.12],
                [2.3, 0],
              ],
              to,
            ),
          );
          tone.start(at);
          tone.stop(at + 2.4);
        });
      } else record("engine", to, delay);
      running = to;
      ducked = true;
      setBed();
      done = setTimeout(hush, electric ? ELECTRIC_MS : ENGINE_MS);
    },
    hush,
    place(where) {
      level = LEVEL[where];
      setBed();
    },
    last: () => last,
    close() {
      loading.abort();
      clearTimeout(done);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("click", onPress);
      document.removeEventListener("keydown", onPress);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, FADE_OUT);
      setTimeout(() => {
        music.pause();
        music.removeAttribute("src");
        void ctx.close();
      }, FADE_OUT * 5000);
    },
  };
}
