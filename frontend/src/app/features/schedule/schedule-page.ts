import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import { EventConfig } from '../../core/event/event-config';
import { Schedule, ScheduleItem } from '../../core/event/schedule';
import { I18n } from '../../core/i18n/i18n';
import { GuestHeader } from '../../shared/guest-header/guest-header';

interface Line {
  id: number;
  at: string;
  title: string;
  description: string;
}

/**
 * The schedule, screen W1 (FR-W1).
 *
 * A vertical timeline: the time in Caprasimo red, a dot on a connector, then
 * the title and a line about it. The owner writes every line in both
 * languages from the dashboard, so this page picks the column that matches
 * the language on screen and falls back to English when the Swahili has not
 * been written yet — a blank line would be worse than an English one.
 */
@Component({
  selector: 'olb-schedule-page',
  imports: [GuestHeader],
  templateUrl: './schedule-page.html',
  styleUrl: './schedule-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulePage implements OnInit {
  private readonly schedule = inject(Schedule);
  private readonly i18n = inject(I18n);
  private readonly event = inject(EventConfig);

  protected readonly t = this.i18n.t;
  protected readonly dateLine = this.event.dateLine;
  protected readonly loaded = signal(false);

  private readonly items = signal<ScheduleItem[]>([]);

  protected readonly lines = computed<Line[]>(() => {
    const swahili = this.i18n.lang() === 'sw';
    return this.items().map((item) => ({
      id: item.id,
      at: item.at,
      title: (swahili ? item.title_sw : item.title_en) || item.title_en,
      description: (swahili ? item.description_sw : item.description_en) || item.description_en,
    }));
  });

  ngOnInit(): void {
    this.event.load().subscribe({ error: () => undefined });
    this.schedule.list().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }
}
