/**
 * What the host's review screen says to the television during the photo hunt
 * (SRS 8.2, screens H4 and T4).
 *
 * This is the quietest of the four contracts, and for a reason worth stating:
 * **the hunt has no clock.** Nappy Dash, Charades and Guess That Song all
 * exist to keep a running timer in step across two screens, which is what
 * their messages are mostly for. Here the host approves a photograph and the
 * TV should show it. There is nothing to synchronise beyond "this changed".
 *
 * So one message carries everything: the leaderboard and the approved photos,
 * which is exactly what `/board/` answers with. The TV does not assemble state
 * from a series of events, it is handed the whole board — three or four rows
 * and a dozen photo URLs — and nothing can drift.
 *
 * The TV could poll that endpoint instead and be no less correct. It does not,
 * because a photograph going up on the big screen is the hunt's reward, and a
 * guest standing in front of the TV should see their photo appear when the
 * host taps Approve, not up to ten seconds later. Polling fast enough to feel
 * immediate means asking a question that is almost always answered "nothing
 * has changed".
 */
import { BoardPhoto, BoardRow } from './photo-hunt';

/** The channel group both hunt screens join. */
export const HUNT_SESSION = 'photo-hunt';

/**
 * A photo has been approved or rejected, or one was deleted: here is the board.
 *
 * `leaderboard.updated` is an existing host message type in the consumer's
 * contract, which is why the hunt needed no new permission on the server.
 */
export interface HuntBoardUpdated {
  type: 'leaderboard.updated';
  leaderboard: BoardRow[];
  photos: BoardPhoto[];
  /** The photo just approved, so the TV can bring that one to the front. */
  latest_id: number | null;
  /**
   * The host has pressed "Announce winner": the TV puts the top row across
   * the screen until the host presses it again.
   *
   * It rides with the board rather than travelling as a message of its own
   * because it is a *state*, not an event. A television that connects while
   * the winner is up has to be told it is up, and a one-off announcement
   * message would have been missed by anything that was not already watching.
   */
  announced: boolean;
  lang: 'en' | 'sw';
}

/** The host's answer to a television that has just connected and asked. */
export interface HuntStateSync {
  type: 'state.sync';
  leaderboard: BoardRow[];
  photos: BoardPhoto[];
  latest_id: number | null;
  announced: boolean;
  lang: 'en' | 'sw';
}

export type HuntMessage = HuntBoardUpdated | HuntStateSync;
