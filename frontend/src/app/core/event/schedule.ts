import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';

export interface ScheduleItem {
  id: number;
  /** `HH:MM`, East Africa Time — what a guest reads off the page. */
  at: string;
  position: number;
  title_en: string;
  title_sw: string;
  description_en: string;
  description_sw: string;
}

export type ScheduleDraft = Omit<ScheduleItem, 'id'>;

/** The party schedule (FR-W1). Public to read, admin to change. */
@Injectable({ providedIn: 'root' })
export class Schedule {
  private readonly api = inject(Api);

  /** The whole schedule, in time order, unpaginated. */
  list(): Observable<ScheduleItem[]> {
    return this.api.get<ScheduleItem[]>('/schedule/');
  }

  create(draft: ScheduleDraft): Observable<ScheduleItem> {
    return this.api.post<ScheduleItem>('/schedule/', draft);
  }

  update(id: number, changes: Partial<ScheduleDraft>): Observable<ScheduleItem> {
    return this.api.patch<ScheduleItem>(`/schedule/${id}/`, changes);
  }

  remove(id: number): Observable<void> {
    return this.api.delete<void>(`/schedule/${id}/`);
  }
}
