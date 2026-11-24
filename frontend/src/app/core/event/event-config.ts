import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of, tap } from 'rxjs';

import { Api } from '../api/api';
import { I18n } from '../i18n/i18n';
import { PARTY_STARTS_AT } from './countdown';

export interface EventDetail {
  child_name: string;
  starts_at: string;
  venue_name: string;
  city: string;
  map_url: string;
  site_base_url: string;
  date_line_en: string;
  date_line_sw: string;
  updated_at?: string;
}

/**
 * The party's details, held once for the whole app (FR-A5).
 *
 * The date is configurable, so it is fetched rather than compiled in — but the
 * homepage must still render if the API is unreachable, so every reader falls
 * back to the date the SRS states. A guest with no signal sees a countdown
 * that is right, not a blank page.
 */
@Injectable({ providedIn: 'root' })
export class EventConfig {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);

  private readonly _event = signal<EventDetail | null>(null);
  private loading: Observable<EventDetail> | null = null;

  readonly event = this._event.asReadonly();

  /** The instant the countdown runs to. */
  readonly startsAt = computed(() => {
    const parsed = Date.parse(this._event()?.starts_at ?? '');
    return Number.isNaN(parsed) ? PARTY_STARTS_AT : parsed;
  });

  readonly childName = computed(() => this._event()?.child_name || 'Amelia');

  /** The hand-written date line, in the language on screen. */
  readonly dateLine = computed(() => {
    const event = this._event();
    if (!event) return this.i18n.t().when;
    const line = this.i18n.lang() === 'sw' ? event.date_line_sw : event.date_line_en;
    return line || this.i18n.t().when;
  });

  /** Fetches once per page load; later callers get the same request. */
  load(): Observable<EventDetail> {
    const already = this._event();
    if (already) return of(already);
    this.loading ??= this.api
      .get<EventDetail>('/event/')
      .pipe(tap((event) => this._event.set(event)));
    return this.loading;
  }

  save(changes: Partial<EventDetail>): Observable<EventDetail> {
    return this.api
      .patch<EventDetail>('/event/', changes)
      .pipe(tap((event) => this._event.set(event)));
  }
}
