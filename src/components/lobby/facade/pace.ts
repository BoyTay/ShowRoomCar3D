/** Slower than this is under 30 frames a second. */
const SLOW_MS = 34;
/** Under 10 a second no smaller picture will help. */
const HOPELESS_MS = 100;
/** Judge this many frames at a time, or this long when they are very slow. */
const FRAMES = 40;
const WINDOW_MS = 1500;
/** One frame longer than this was a pause. Several running are the machine. */
const PAUSE_MS = 1000;

export type Verdict = "slow" | "hopeless" | null;

/**
 * Judges the frame rate: feed it each frame's length in seconds. By the middle
 * frame of each round, and only after two slow rounds running: a car that has
 * just arrived holds up a few frames on any machine.
 *
 * `steady`: the hall draws all the time. Drawn only on demand, the time since
 * the last frame says nothing about the machine.
 */
export function createPace() {
  let round: number[] = [];
  let sum = 0;
  let before: Verdict = null;
  let paused = false;
  return {
    restart() {
      round = [];
      sum = 0;
      before = null;
      paused = false;
    },
    frame(delta: number, steady = false): Verdict {
      const ms = delta * 1000;
      const long = ms > PAUSE_MS;
      const again = paused && steady;
      paused = long;
      if (long && !again) return null;
      round.push(ms);
      sum += ms;
      if (round.length < FRAMES && sum < WINDOW_MS) return null;
      const middle = round.sort((a, b) => a - b)[round.length >> 1] ?? 0;
      const now: Verdict =
        middle > HOPELESS_MS ? "hopeless" : middle > SLOW_MS ? "slow" : null;
      const verdict = now && before ? (now === before ? now : "slow") : null;
      round = [];
      sum = 0;
      before = verdict ? null : now;
      return verdict;
    },
  };
}
