import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api, Page } from '../../core/api/api';

export type GuestGroup = 'family' | 'friends' | 'neighbours' | 'other';

export const GUEST_GROUPS: GuestGroup[] = ['family', 'friends', 'neighbours', 'other'];

export interface Guest {
  id: number;
  name: string;
  group: GuestGroup;
  note: string;
  gallery_opened: boolean;
  gallery_opened_at: string | null;
  upload_count: number;
}

export type GuestDraft = Pick<Guest, 'name' | 'group' | 'note'>;

/** The guest list endpoints (FR-A2). */
@Injectable({ providedIn: 'root' })
export class Guests {
  private readonly api = inject(Api);

  list(search: string): Observable<Page<Guest>> {
    return this.api.get<Page<Guest>>('/guests/', search ? { search } : undefined);
  }

  create(draft: GuestDraft): Observable<Guest> {
    return this.api.post<Guest>('/guests/', draft);
  }

  update(id: number, changes: Partial<GuestDraft>): Observable<Guest> {
    return this.api.patch<Guest>(`/guests/${id}/`, changes);
  }

  remove(id: number): Observable<void> {
    return this.api.delete<void>(`/guests/${id}/`);
  }
}
