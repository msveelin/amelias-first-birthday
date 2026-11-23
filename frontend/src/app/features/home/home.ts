import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Countdown } from '../../core/event/countdown';
import { I18n } from '../../core/i18n/i18n';
import { ARCADE_STRIP } from '../../core/i18n/translations';

/**
 * The homepage (FR-W1), built to the approved design direction 3a.
 *
 * The page is a storybook: a gingham header with the arched scene, the
 * countdown, then four chapters. Chapters one to three are the keepsake
 * website; chapter four is the arcade, which is why it is the one dark card.
 */
@Component({
  selector: 'olb-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly i18n = inject(I18n);
  protected readonly countdown = inject(Countdown);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  protected readonly arcadeStrip = ARCADE_STRIP;

  protected toggleLang(): void {
    this.i18n.toggle();
  }
}
