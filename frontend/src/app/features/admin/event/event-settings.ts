import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { EventConfig, EventDetail } from '../../../core/event/event-config';
import { I18n } from '../../../core/i18n/i18n';
import { AdminScheduleEditor } from '../schedule/schedule-editor';

/** East Africa Time has no daylight saving, so one fixed offset is correct. */
const EAT_OFFSET_MINUTES = 180;

type Draft = Omit<EventDetail, 'updated_at'>;

const EMPTY: Draft = {
  child_name: '',
  starts_at: '',
  venue_name: '',
  city: '',
  map_url: '',
  site_base_url: '',
  date_line_en: '',
  date_line_sw: '',
};

/**
 * Event configuration (FR-A5) — the "Event & schedule" section, dates half.
 *
 * The date here is what the homepage counts down to, so the input is read and
 * written in East Africa Time explicitly rather than in whatever the editing
 * device thinks local time is. Someone checking the site from another country
 * must not move the party.
 *
 * The schedule lines sit on the same screen, as the design's sidebar has
 * one "Event & schedule" section rather than two.
 */
@Component({
  selector: 'olb-admin-event',
  imports: [FormsModule, RouterLink, AdminScheduleEditor],
  templateUrl: './event-settings.html',
  styleUrl: './event-settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminEventSettings implements OnInit {
  private readonly config = inject(EventConfig);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly draft = signal<Draft>({ ...EMPTY });
  /** The value in the datetime-local input: EAT wall-clock, no zone. */
  protected readonly startsAtLocal = signal('');
  protected readonly loading = signal(true);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.config.load().subscribe({
      next: (event) => this.fill(event),
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected patch(changes: Partial<Draft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
    this.saved.set(false);
  }

  protected setStartsAt(value: string): void {
    this.startsAtLocal.set(value);
    this.saved.set(false);
  }

  protected save(): void {
    this.error.set(null);
    const changes: Partial<Draft> = { ...this.draft() };
    const startsAt = this.fromEat(this.startsAtLocal());
    if (startsAt) changes.starts_at = startsAt;
    else delete changes.starts_at;

    this.config.save(changes).subscribe({
      next: (event) => {
        this.fill(event);
        this.saved.set(true);
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  private fill(event: EventDetail): void {
    const { updated_at: _ignored, ...draft } = event;
    this.draft.set(draft);
    this.startsAtLocal.set(this.toEat(event.starts_at));
    this.loading.set(false);
  }

  /** UTC from the API to the EAT wall-clock the input shows. */
  private toEat(iso: string): string {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return '';
    return new Date(ms + EAT_OFFSET_MINUTES * 60_000).toISOString().slice(0, 16);
  }

  /** The EAT wall-clock back to an instant the API can store. */
  private fromEat(local: string): string {
    return local ? `${local}:00+03:00` : '';
  }

  private reason(failure: HttpErrorResponse): string {
    const body = failure.error;
    if (body && typeof body === 'object') {
      const first = Object.values(body as Record<string, unknown>)[0];
      if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
      if (typeof first === 'string') return first;
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
