/**
 * What the host screen says to the TV during Nappy Dash (SRS 8.2).
 *
 * The design calls H1/T1 "the WebSocket contract", and this file is it. Every
 * later game reuses the same socket and the same message names.
 *
 * **The host owns the clock.** Ticks are never broadcast — sending the digits
 * thirty times a second would be absurd over a party's wifi. The host
 * broadcasts only the moments the state changes, and the TV runs its own
 * `performance.now()` loop anchored on the message it just received. So the
 * running digits on the TV can sit one message-latency behind (milliseconds on
 * a local network), and they never drift further, because every pause and every
 * stop carries the host's exact number and the TV snaps to it. The time that
 * reaches the database is always the host's.
 */
import { LeaderboardRow } from './nappy-dash';

/** The channel group both screens join. One TV, one game at a time. */
export const NAPPY_SESSION = 'nappy-dash';

export type NappyStatus = 'ready' | 'counting' | 'running' | 'paused' | 'finished';

/** One step of 3-2-1-GO. The host drives each step so the TV runs no clock of its own. */
export interface CountdownStarted {
  type: 'countdown.started';
  step: string;
}

export interface TimerStarted {
  type: 'timer.started';
  /** What the stopwatch already held — non-zero when the host resumes after a pause. */
  base_ms: number;
}

export interface TimerPaused {
  type: 'timer.paused';
  elapsed_ms: number;
}

export interface TimerReset {
  type: 'timer.reset';
}

export interface TimerStopped {
  type: 'timer.stopped';
  elapsed_ms: number;
}

/** A new board, after an attempt was saved or taken off. */
export interface ResultRecorded {
  type: 'result.recorded';
  board: LeaderboardRow[];
  fastest: LeaderboardRow | null;
  /** True for the host's "Announce fastest changer on TV" button. */
  announce?: boolean;
}

/** Whose turn it is now. */
export interface RoundChanged {
  type: 'round.changed';
  changer_name: string;
}

/**
 * The host's answer to a screen that has just connected and asked.
 *
 * It carries the language as well, because the TV is the one guest-facing
 * screen with nothing to tap: it has no switch of its own, and nobody is
 * going to find a mouse for the television (NFR-15). So the host's choice is
 * the TV's choice, and since a display repeats `state.request` every ten
 * seconds, a switch on the laptop reaches the TV whether or not the message
 * announcing it arrived.
 */
export interface StateSync {
  type: 'state.sync';
  status: NappyStatus;
  changer_name: string;
  elapsed_ms: number;
  step: string | null;
  lang: 'en' | 'sw';
  board: LeaderboardRow[];
  fastest: LeaderboardRow | null;
}

export type NappyMessage =
  | CountdownStarted
  | TimerStarted
  | TimerPaused
  | TimerReset
  | TimerStopped
  | ResultRecorded
  | RoundChanged
  | StateSync;
