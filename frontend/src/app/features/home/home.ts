import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Countdown } from '../../core/event/countdown';
import { EventConfig } from '../../core/event/event-config';
import { ARCADE_GAMES } from '../../core/games/catalog';
import { I18n } from '../../core/i18n/i18n';
import { CHAPTER_ICONS, HERO_PHOTOS } from '../../core/i18n/translations';
import { IconComponent } from '../../shared/icon/icon';

/**
 * The homepage (FR-W1).
 *
 * Four bands, read with a thumb from the top:
 *
 *   1. the hero — a mosaic of Amelia behind one cream card carrying the
 *      title, the cute note, the date and the countdown;
 *   2. the day itself — when, where, what to wear, what to bring;
 *   3. things to do — the arcade's games and the keepsake pages;
 *   4. the last page — the thank-you note, and the gingham the site closes on.
 *
 * The storybook's four chapters are all still here — one to three on the
 * keepsake shelf in band three, four being the arcade beside it. Band two
 * repeats the schedule link, because a guest hunting for a start time should
 * not have to read past the games to find one.
 */
@Component({
  selector: 'olb-home',
  imports: [RouterLink, IconComponent],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly i18n = inject(I18n);
  private readonly event = inject(EventConfig);
  protected readonly countdown = inject(Countdown);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  protected readonly games = ARCADE_GAMES;
  protected readonly heroPhotos = HERO_PHOTOS;

  /** The title and the date line come from the event row, which an admin edits. */
  protected readonly title = computed(() =>
    this.t().title.replace('{name}', this.event.childName()),
  );
  protected readonly dateLine = this.event.dateLine;

  /**
   * The venue, as the event row has it (FR-A5). A row with neither a venue
   * nor a city falls back to the city the SRS names, so the card is never
   * blank while an admin is still filling the row in.
   */
  protected readonly place = computed(() => {
    const event = this.event.event();
    const parts = [event?.venue_name, event?.city].filter((part) => !!part?.trim());
    return parts.length ? parts.join(' · ') : this.t().details.placeFallback;
  });

  /**
   * The keepsake shelf: the chapters as the string table has them, each with
   * the drawing that stands for it. Paired by position rather than carried in
   * the copy, because a drawing is the same in both languages.
   */
  protected readonly chapters = computed(() =>
    this.t().chapters.map((chapter, position) => ({
      ...chapter,
      icon: CHAPTER_ICONS[position],
    })),
  );

  /** Empty until an admin saves one, and the map link is hidden while it is. */
  protected readonly mapUrl = computed(() => this.event.event()?.map_url?.trim() ?? '');

  ngOnInit(): void {
    // The page already renders from the fallback date, so a failure is quiet.
    this.event.load().subscribe({ error: () => undefined });
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }
}
