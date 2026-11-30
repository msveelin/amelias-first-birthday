import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18n } from '../../../core/i18n/i18n';

type GameType = 'party' | 'solo' | 'hunt' | 'group';

interface ArcadeGame {
  /** Not translated: a game's name is its name. */
  readonly name: string;
  readonly type: GameType;
  /** Where a guest's own phone goes. Empty for the three the host runs. */
  readonly path: string;
  readonly built: boolean;
}

/**
 * The seven games, in the design's order.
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
 */
const GAMES: ArcadeGame[] = [
  { name: 'Nappy Dash', type: 'party', path: '', built: true },
  { name: 'Strawberry Charades', type: 'party', path: '', built: true },
  { name: 'Guess That Song', type: 'party', path: '', built: true },
  { name: 'Berry Match', type: 'solo', path: '/arcade/berry-match', built: true },
  { name: 'Berry Dino Run', type: 'solo', path: '/arcade/dino-run', built: false },
  { name: 'Photo Scavenger Hunt', type: 'hunt', path: '/arcade/photo-hunt', built: false },
  { name: 'Berry Heads Up', type: 'group', path: '/arcade/heads-up', built: false },
];

/**
 * Screen A1 — the arcade's front door.
 *
 * A dark header rather than the gingham one every other guest page wears:
 * chapter four is the arcade, and the homepage already marks it out as the
 * one dark card on the page. So this does not use `olb-guest-header`.
 */
@Component({
  selector: 'olb-arcade-home',
  imports: [RouterLink],
  templateUrl: './arcade-home.html',
  styleUrl: './arcade-home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArcadeHome {
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected readonly rows = computed(() =>
    GAMES.map((game, position) => ({
      ...game,
      blurb: this.t().arcade.blurbs[position] ?? '',
      typeLabel: this.t().arcade.types[game.type],
      /** A row opens only if it has a screen of its own and that screen exists. */
      open: game.path !== '' && game.built,
      note: game.path === '' ? this.t().arcade.hostRuns : this.t().arcade.comingSoon,
    })),
  );

  protected toggleLang(): void {
    this.i18n.toggle();
  }
}
