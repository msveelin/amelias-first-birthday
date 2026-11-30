/**
 * What the host screen says to the TV and to the team phones during Guess That
 * Song (SRS 8.2).
 *
 * It follows the same discipline as the other two games: the host owns the
 * clock and broadcasts the moments it changes, each screen running its own loop
 * from there (docs/architecture/0005-party-sync.md).
 *
 * **The title and the artist are not in any message until the host reveals
 * them.** That is the whole game. `round.changed` carries which round it is and
 * how many there are, and nothing about the song. The clip itself plays from
 * the host's laptop, so the audio reaches the room without the answer reaching
 * a screen.
 *
 * A phone sends its answer back with `guess.sent`, which the group carries. A
 * team's own answer is not a secret from the room — the TV shows who has
 * answered, not what they said — and what it is worth is decided by the host
 * over HTTP, so nothing a phone sends here can score a point.
 */
import { TeamScore } from './charades';

/** The channel group every Guess That Song screen joins. */
export const SONGS_SESSION = 'guess-that-song';

export type SongsPhase = 'waiting' | 'playing' | 'guessing' | 'revealed';

/** Which round the party is on. Never which song. */
export interface RoundChanged {
  type: 'round.changed';
  round: number;
  round_count: number;
  song_id: number | null;
}

export interface TimerStarted {
  type: 'timer.started';
  /** The clip's length in milliseconds. */
  length_ms: number;
  elapsed_ms: number;
}

export interface TimerStopped {
  type: 'timer.stopped';
  length_ms: number;
  elapsed_ms: number;
}

export interface TimerReset {
  type: 'timer.reset';
}

/** A new scoreboard, after the host marked a guess. */
export interface ScoreChanged {
  type: 'score.changed';
  teams: TeamScore[];
}

/**
 * The answer, or the half of it the host has chosen to give away.
 *
 * Each field appears only once it has been revealed, so a screen cannot show
 * what it was never sent.
 */
export interface AnswerRevealed {
  type: 'answer.revealed';
  title?: string;
  artist?: string;
}

/** A team's answer, on its way to the host. */
export interface GuessSent {
  type: 'guess.sent';
  team_id: number;
  team_name: string;
}

/** The host's answer to a screen that has just connected and asked. */
export interface StateSync {
  type: 'state.sync';
  phase: SongsPhase;
  round: number;
  round_count: number;
  song_id: number | null;
  length_ms: number;
  elapsed_ms: number;
  revealed_title: string;
  revealed_artist: string;
  answered: string[];
  teams: TeamScore[];
  lang: 'en' | 'sw';
}

export type SongsMessage =
  | RoundChanged
  | TimerStarted
  | TimerStopped
  | TimerReset
  | ScoreChanged
  | AnswerRevealed
  | GuessSent
  | StateSync;
