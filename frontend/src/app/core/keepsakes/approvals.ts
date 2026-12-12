import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';

/** The four sorts of thing in the queue (screen AD3). */
export type ApprovalKind = 'guestbook' | 'wish' | 'prediction' | 'photo';

export interface QueueItem {
  kind: ApprovalKind;
  id: number;
  author_name: string;
  /** The one line the admin reads before deciding. */
  line: string;
  thumbnail_url: string;
  status: string;
  created_at: string;
}

export interface QueueCounts {
  guestbook: number;
  wish: number;
  prediction: number;
  photo: number;
  all: number;
}

export interface Queue {
  items: QueueItem[];
  counts: QueueCounts;
}

export interface Decided extends Pick<Queue, 'counts'> {
  kind: ApprovalKind;
  id: number;
  status: string;
}

/**
 * The approval queue (screen AD3).
 *
 * One endpoint over four tables, which is what lets this screen be a list
 * with two buttons on each row rather than four lists that happen to be
 * stacked. The server decides what a row looks like — see
 * `backend/apps/approvals.py` — so a fifth kind of submission appears here
 * without this file changing.
 */
@Injectable({ providedIn: 'root' })
export class Approvals {
  private readonly api = inject(Api);

  queue(kind: ApprovalKind | '' = '', status = 'waiting'): Observable<Queue> {
    const params: Record<string, string> = { status };
    if (kind) params['kind'] = kind;
    return this.api.get<Queue>('/approvals/', params);
  }

  decide(kind: ApprovalKind, id: number, decision: 'approve' | 'reject'): Observable<Decided> {
    return this.api.post<Decided>(`/approvals/${kind}/${id}/`, { decision });
  }
}
