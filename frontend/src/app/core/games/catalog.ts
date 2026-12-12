/**
 * The seven games, in the design's order — the one list.
 *
 * It lives here rather than in a screen because two screens show it: the
 * homepage's arcade card and the arcade's front door (A1). They had a list
 * each, and the lists drifted — the homepage was still offering five games
 * under a line that promised seven.
 *
 * Three of them are the host's: Nappy Dash, Charades and Guess That Song are
 * run from a laptop on the TV, and a guest tapping one of those rows would
 * land on a screen that is not theirs. The design gives all seven equal
 * weight in the list, which is right — they are all at the party — so they
 * stay listed, and the row says who runs it instead of pretending to open.
 *
 * Charades and Guess That Song do have a guest screen, but only for the one
 * phone the host has handed the round to: it is reached from the host's
 * screen or a QR card, not by browsing. So those rows say the same thing.
 *
 * The order matters: `arcade.blurbs` in the string table is read by position.
 */

import { IconName } from '../../shared/icon/icon';

export type GameType = 'party' | 'solo' | 'hunt' | 'group';

export interface ArcadeGame {
  /** Not translated: a game's name is its name. */
  readonly name: string;
  readonly icon: IconName;
  readonly type: GameType;
  /** Where a guest's own phone goes. Empty for the three the host runs. */
  readonly path: string;
  readonly built: boolean;
}

export const ARCADE_GAMES: readonly ArcadeGame[] = [
  { name: 'Nappy Dash', icon: 'baby', type: 'party', path: '', built: true },
  { name: 'Strawberry Charades', icon: 'masks', type: 'party', path: '', built: true },
  { name: 'Guess That Song', icon: 'note', type: 'party', path: '', built: true },
  { name: 'Berry Match', icon: 'grid', type: 'solo', path: '/arcade/berry-match', built: true },
  { name: 'Berry Dino Run', icon: 'footprints', type: 'solo', path: '/arcade/dino-run', built: true },
  { name: 'Photo Scavenger Hunt', icon: 'camera', type: 'hunt', path: '/arcade/photo-hunt', built: true },
  { name: 'Berry Heads Up', icon: 'bulb', type: 'group', path: '/arcade/heads-up', built: true },
];
