/**
 * Berry Heads Up: the rules, with no Angular and no DOM in them.
 *
 * The same split as Berry Match and Dino Run, for the same reason — a round
 * cannot be inspected through a template. Here it buys something specific:
 * the tilt reader is a state machine fed numbers, so the behaviour that
 * decides whether this game is playable at all can be tested with a list of
 * angles instead of a phone and a forehead.
 */

export type Answer = 'correct' | 'passed';

/** Where a round is. `ready` is the moment before the clock starts. */
export type Phase = 'ready' | 'playing' | 'over';

export interface Word {
  id: number;
  text_en: string;
  text_sw: string;
}

export interface Played {
  word: Word;
  answer: Answer;
}

/** What the server says an answer is worth, so there is one copy of it. */
export interface ScoringRule {
  pointsCorrect: number;
  pointsPass: number;
}

/**
 * How long the phone waits before the clock starts.
 *
 * Not in the design, and needed: A4's button is "Allow motion & start" and
 * A5 is already playing, so between the two the player has to get the phone
 * off their hand and onto their forehead. Without this they lose the first
 * word every time, and since a tilt is also how you answer, they lose it by
 * accidentally answering it.
 */
export const READY_MS = 3000;

/**
 * How far past vertical a tilt has to go to count, and how far back it has to
 * come before it can count again.
 *
 * Both are measured as the cosine of the angle between the screen and the
 * vertical (see `lean`), so 0.42 is about 25° and 0.2 is about 11°.
 *
 * The gap between them is the whole point. A phone held against a forehead is
 * never still: a player turning to face their team swings it through several
 * degrees, and a single threshold would read that as four answers. So a tilt
 * fires once and then has to come back near vertical to be re-armed, which is
 * a deliberate movement and not a wobble.
 */
export const FIRE = 0.42;
export const REARM = 0.2;

const RADIANS = Math.PI / 180;

/**
 * How far the screen is facing upward, from -1 (face down) to 1 (face up).
 *
 * This is the z-component of gravity in the device's own frame, which for the
 * orientation event's ZXY angles is `cos(beta)·cos(gamma)`. Two things make it
 * the right quantity to use rather than beta or gamma on their own:
 *
 * - **It does not involve alpha**, the compass heading. Which way the player
 *   is facing is not part of this game, and alpha is the one angle that drifts
 *   and that some devices do not report at all.
 * - **It does not care which way the phone was turned into landscape.** Held
 *   upright against a forehead the screen faces neither up nor down, so this
 *   is 0 whether the phone was rotated clockwise or anticlockwise — where
 *   gamma would be +90 in one case and -90 in the other.
 */
export function screenUpness(beta: number, gamma: number): number {
  return Math.cos(beta * RADIANS) * Math.cos(gamma * RADIANS);
}

/**
 * The reading the game acts on: positive when the phone is tilted down.
 *
 * Down is "got it" and up is "pass", which is the design's tilt legend.
 */
export function lean(beta: number, gamma: number): number {
  return -screenUpness(beta, gamma);
}

/**
 * Turns a stream of orientation readings into at most one answer per tilt.
 *
 * Fed `lean` values. Returns an answer on the reading that crosses the firing
 * threshold and nothing at all until the phone has come back near vertical.
 */
export class TiltReader {
  private armed = true;

  /** Forget where the phone was. Used when a round starts. */
  reset(): void {
    this.armed = true;
  }

  /** True while a tilt is still waiting to be brought back to vertical. */
  get spent(): boolean {
    return !this.armed;
  }

  read(value: number): Answer | null {
    if (!this.armed) {
      if (Math.abs(value) <= REARM) this.armed = true;
      return null;
    }
    if (value >= FIRE) {
      this.armed = false;
      return 'correct';
    }
    if (value <= -FIRE) {
      this.armed = false;
      return 'passed';
    }
    return null;
  }
}

/**
 * One round: a deck, a clock and a tally.
 *
 * The clock runs on timestamps handed in from outside rather than on a count
 * of ticks (NFR-5), so a phone that stutters still ends the round after
 * exactly sixty seconds rather than after sixty seconds of frames.
 */
export class HeadsUpRound {
  private phase: Phase = 'ready';
  private startedAt = 0;
  private at = 0;
  private index = 0;
  private readonly answers: Played[] = [];

  constructor(
    private readonly deck: Word[],
    private readonly seconds: number,
    private readonly rule: ScoringRule,
  ) {}

  /** Begin the "put it on your forehead" wait. `now` is a millisecond clock. */
  begin(now: number): void {
    this.phase = 'ready';
    this.startedAt = now;
    this.at = now;
  }

  /**
   * Move the round to `now`, and say whether it is still going.
   *
   * The ready countdown and the round itself are both measured from the one
   * moment `begin` was called, so the clock cannot gain or lose time at the
   * handover between them.
   */
  tick(now: number): Phase {
    this.at = now;
    if (this.phase === 'over') return this.phase;

    const since = now - this.startedAt;
    if (since < READY_MS) {
      this.phase = 'ready';
      return this.phase;
    }
    this.phase = since - READY_MS >= this.seconds * 1000 ? 'over' : 'playing';
    return this.phase;
  }

  /**
   * Take an answer for the word on screen.
   *
   * Ignored unless the round is actually running, which is what stops a tilt
   * during the countdown from spending the first word — and what stops the
   * last word being answered after the clock has run out.
   */
  answer(answer: Answer): boolean {
    if (this.phase !== 'playing') return false;
    const word = this.word;
    if (!word) return false;
    this.answers.push({ word, answer });
    this.index += 1;
    // Running out of deck ends the round. It should not happen — a deck holds
    // more words than the longest round has seconds for — but a round with no
    // word on screen and a clock still going is worse than an early finish.
    if (this.index >= this.deck.length) this.phase = 'over';
    return true;
  }

  /** End the round now. The results screen is the same either way. */
  stop(): void {
    this.phase = 'over';
  }

  get status(): Phase {
    return this.phase;
  }

  get word(): Word | null {
    return this.deck[this.index] ?? null;
  }

  /** Milliseconds until the clock starts, during the countdown. */
  get readyMs(): number {
    return Math.max(0, READY_MS - (this.at - this.startedAt));
  }

  get remainingMs(): number {
    if (this.phase === 'ready') return this.seconds * 1000;
    const spent = this.at - this.startedAt - READY_MS;
    return Math.max(0, this.seconds * 1000 - spent);
  }

  get correct(): number {
    return this.answers.filter((played) => played.answer === 'correct').length;
  }

  get passed(): number {
    return this.answers.filter((played) => played.answer === 'passed').length;
  }

  get score(): number {
    return this.correct * this.rule.pointsCorrect + this.passed * this.rule.pointsPass;
  }

  /** What the results screen's two columns list. */
  got(): Word[] {
    return this.answers.filter((played) => played.answer === 'correct').map((p) => p.word);
  }

  missed(): Word[] {
    return this.answers.filter((played) => played.answer === 'passed').map((p) => p.word);
  }
}
