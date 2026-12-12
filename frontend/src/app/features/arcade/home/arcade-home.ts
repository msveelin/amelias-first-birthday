import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ARCADE_GAMES } from '../../../core/games/catalog';
import { I18n } from '../../../core/i18n/i18n';
import { IconComponent } from '../../../shared/icon/icon';

/**
 * Screen A1 — the arcade's front door.
 *
 * A dark header rather than the gingham one every other guest page wears:
 * chapter four is the arcade, and the homepage already marks it out as the
 * one dark card on the page. So this does not use `olb-guest-header`.
 */
@Component({
  selector: 'olb-arcade-home',
  imports: [RouterLink, IconComponent],
  templateUrl: './arcade-home.html',
  styleUrl: './arcade-home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArcadeHome {
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected readonly rows = computed(() =>
    ARCADE_GAMES.map((game, position) => ({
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
