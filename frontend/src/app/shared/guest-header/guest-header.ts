import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18n } from '../../core/i18n/i18n';

/**
 * The header every guest page below the homepage wears (screens W1 to W8).
 *
 * Gingham with a scalloped edge, then a cream card holding the way back, the
 * Caveat chapter label, the title and a line of context. It carries the
 * language switch, because every guest screen has one (NFR-15).
 */
@Component({
  selector: 'olb-guest-header',
  imports: [RouterLink],
  templateUrl: './guest-header.html',
  styleUrl: './guest-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestHeader {
  readonly chapter = input<string>('');
  readonly heading = input.required<string>();
  readonly subtitle = input<string>('');

  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected toggleLang(): void {
    this.i18n.toggle();
  }
}
