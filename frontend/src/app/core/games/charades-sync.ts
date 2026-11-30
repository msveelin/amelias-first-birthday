/**
 * What the host screen says to the TV and to the performer's phone during
 * Strawberry Charades (SRS 8.2).
 *
 * It reuses the clock discipline Nappy Dash established — the host owns the
 * timer and broadcasts only the moments it changes, each screen running its own
 * loop from there (see `nappy-dash-sync.ts` and
 * docs/architecture/0005-party-sync.md). The difference is the direction of the
 * clock: charades counts down from 30, 60 or 90 seconds, so what travels is the
 * length of the round and how much of it had gone.
 *
 * **One message goes to one screen.** `prompt.sent` is delivered by the server
 * to the performer's phone and to nothing else. The design says the prompt
 * never appears on the TV, and a template cannot promise that: anybody could
 * read it out of the TV's own traffic. So it does not arrive there at all, and
 * `state.sync` — which every screen receives — carries the category and the
 * difficulty but never the words.
 */
import { CategoryCode, Difficulty, TeamScore } from './charades';

/** The channel group every charades screen joins. */
export const CHARADES_SESSION = 'charades';

// No pause: the design gives the host Correct, Incorrect, Skip and Next
// team, and nothing else. A charades round is a minute at most.
export type CharadesPhase = 'idle' | 'running' | 'over';

/**
 * Whose turn it is, and who is acting.
 *
 * It carries who is up next as well. That belongs with a change of turn, not
 * only with a change of score: a host moving the game on without awarding
 * anything would otherwise leave the TV telling the room that the team now
 * performing is the one coming next.
 */
export interface RoundChanged {
  type: 'round.changed';
  team_id: number | null;
  team_name: string;
  performer_name: string;
  category: CategoryCode | null;
  difficulty: Difficulty;
  next_team_name: string;
}

export interface TimerStarted {
  type: 'timer.started';
  /** The whole round, in milliseconds: 30, 60 or 90 seconds. */
  length_ms: number;
  /** How much had already gone when this started. */
  elapsed_ms: number;
}

export interface TimerStopped {
  type: 'timer.stopped';
  length_ms: number;
  elapsed_ms: number;
  /** True when the clock ran out rather than the host ending the round. */
  ran_out: boolean;
}

export interface TimerReset {
  type: 'timer.reset';
}

/** A new scoreboard, after a round was awarded or taken back. */
export interface ScoreChanged {
  type: 'score.changed';
  teams: TeamScore[];
  /** The team whose turn is next, shown on the TV as "Up next". */
  next_team_name: string;
}

/**
 * The words to act out. Delivered to the performer's phone alone.
 *
 * Both languages travel, and the phone shows its own: the performer should not
 * be miming somebody else's choice of translation.
 */
export interface PromptSent {
  type: 'prompt.sent';
  text_en: string;
  text_sw: string;
  category: CategoryCode;
  difficulty: Difficulty;
}

/** A phone announcing it is the one acting. The server relays it to the group. */
export interface PerformerClaimed {
  type: 'performer.claimed';
  name: string;
}

/** The host's answer to a screen that has just connected and asked. */
export interface StateSync {
  type: 'state.sync';
  phase: CharadesPhase;
  team_id: number | null;
  team_name: string;
  performer_name: string;
  category: CategoryCode | null;
  difficulty: Difficulty;
  length_ms: number;
  elapsed_ms: number;
  ran_out: boolean;
  teams: TeamScore[];
  next_team_name: string;
  lang: 'en' | 'sw';
}

export type CharadesMessage =
  | RoundChanged
  | TimerStarted
  | TimerStopped
  | TimerReset
  | ScoreChanged
  | PromptSent
  | PerformerClaimed
  | StateSync;
