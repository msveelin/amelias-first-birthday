/**
 * The party stopwatch.
 *
 * Time comes from `performance.now()` deltas, never from counting ticks
 * (NFR-5): a browser that drops frames, or a laptop that sleeps for a second,
 * must not shorten somebody's run. The animation frame only decides how often
 * the digits are repainted; `read()` is the truth at any instant.
 */
import { signal } from '@angular/core';

/** `MM:SS.hh` — the format on both the host screen and the TV. */
export function formatStopwatch(ms: number): string {
  const hundredths = Math.max(0, Math.floor(ms / 10));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(hundredths / 6000))}:${pad(Math.floor(hundredths / 100) % 60)}.${pad(
    hundredths % 100,
  )}`;
}

/**
 * `M:SS` — what a countdown shows on the host screen, the TV and the phone.
 *
 * Rounded up, so a round with 200ms left reads "0:01" and not "0:00". A clock
 * showing zero while the performer is still allowed to act is worse than one
 * that lingers a moment.
 */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export class Stopwatch {
  private base = 0;
  private since: number | null = null;
  private frame = 0;

  private readonly _elapsedMs = signal(0);
  private readonly _running = signal(false);

  /** Repainted about once a frame; what the templates bind to. */
  readonly elapsedMs = this._elapsedMs.asReadonly();
  readonly running = this._running.asReadonly();

  /** The exact elapsed time right now, whether or not a frame has painted. */
  read(): number {
    return this.base + (this.since === null ? 0 : performance.now() - this.since);
  }

  /** Begin, or carry on from where a pause left off. */
  start(): void {
    if (this.since !== null) return;
    this.since = performance.now();
    this._running.set(true);
    this.paint();
  }

  pause(): void {
    if (this.since === null) return;
    this.base = this.read();
    this.since = null;
    cancelAnimationFrame(this.frame);
    this._running.set(false);
    this._elapsedMs.set(this.base);
  }

  /** Pause and hand back the final time, for recording. */
  stop(): number {
    const final = this.read();
    this.pause();
    return final;
  }

  reset(): void {
    cancelAnimationFrame(this.frame);
    this.base = 0;
    this.since = null;
    this._running.set(false);
    this._elapsedMs.set(0);
  }

  /** Hold an exact time, stopped. The TV uses this to match the host's number. */
  settle(ms: number): void {
    this.reset();
    this.base = ms;
    this._elapsedMs.set(ms);
  }

  /** Run as though `ms` had already passed. The TV uses this to pick up a run in progress. */
  resumeFrom(ms: number): void {
    cancelAnimationFrame(this.frame);
    this.base = ms;
    this.since = performance.now();
    this._running.set(true);
    this._elapsedMs.set(ms);
    this.paint();
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
  }

  private paint(): void {
    this.frame = requestAnimationFrame(() => {
      this._elapsedMs.set(this.read());
      if (this.since !== null) this.paint();
    });
  }
}
