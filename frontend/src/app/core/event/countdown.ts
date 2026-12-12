import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { EventConfig } from './event-config';

/**
 * The party as the owner moved it: Saturday 12 December 2026, 1:00 pm to
 * 4:00 pm East Africa Time. The SRS said 10:00 am on Sunday the 13th
 * (FR-W4). An admin can move it again (FR-A5); this is only the fallback
 * for a phone that cannot reach the API, and it counts to the start.
 */
export const PARTY_STARTS_AT = Date.parse('2026-12-12T13:00:00+03:00');

export interface CountdownPart {
  value: string;
  unitIndex: 0 | 1 | 2 | 3;
}

/**
 * The live countdown (FR-W4).
 *
 * One interval for the whole app, cleared when the injector is destroyed.
 * It counts down to a fixed instant with an offset, so it reads the same
 * wherever the guest's phone thinks it is.
 */
@Injectable({ providedIn: 'root' })
export class Countdown {
  private readonly event = inject(EventConfig);
  private readonly now = signal(Date.now());

  /** Seconds remaining, never negative: the party does not count backwards. */
  private readonly remaining = computed(() =>
    Math.max(0, Math.floor((this.event.startsAt() - this.now()) / 1000)),
  );

  readonly hasStarted = computed(() => this.remaining() === 0);

  readonly parts = computed<CountdownPart[]>(() => {
    const s = this.remaining();
    const pad = (n: number) => String(n).padStart(2, '0');
    return [
      { value: String(Math.floor(s / 86400)), unitIndex: 0 },
      { value: pad(Math.floor((s % 86400) / 3600)), unitIndex: 1 },
      { value: pad(Math.floor((s % 3600) / 60)), unitIndex: 2 },
      { value: pad(s % 60), unitIndex: 3 },
    ];
  });

  constructor() {
    const id = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }
}
