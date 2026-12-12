import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import { I18n } from '../../../core/i18n/i18n';
import {
  ApprovalKind,
  Approvals as ApprovalsApi,
  QueueCounts,
  QueueItem,
} from '../../../core/keepsakes/approvals';

/** The pills across the top of screen AD3. */
const KINDS: (ApprovalKind | '')[] = ['', 'guestbook', 'wish', 'prediction', 'photo'];

/**
 * Screen AD3 — the approval queue.
 *
 * Four sorts of submission from three apps in one list, because that is how
 * the work actually arrives: an admin sitting down after the party wants to
 * go through everything once, not to visit four screens.
 *
 * The server decides what a row looks like, so this component knows nothing
 * about guestbook notes or predictions — only that a row has a kind, a name,
 * a line and perhaps a thumbnail. Adding a fifth kind changes
 * `backend/apps/approvals.py` and the label list below, and nothing else.
 *
 * **Rejected is a view, not a deletion.** The toggle shows what has been
 * turned down, so an admin who rejected the wrong row at speed can approve
 * it after all rather than asking the guest to write it again.
 */
@Component({
  selector: 'olb-admin-approvals',
  templateUrl: './approvals.html',
  styleUrl: './approvals.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminApprovals implements OnInit {
  private readonly api = inject(ApprovalsApi);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;

  protected readonly items = signal<QueueItem[]>([]);
  protected readonly counts = signal<QueueCounts>({
    guestbook: 0,
    wish: 0,
    prediction: 0,
    photo: 0,
    all: 0,
  });
  protected readonly kind = signal<ApprovalKind | ''>('');
  protected readonly showingRejected = signal(false);
  protected readonly loading = signal(true);
  protected readonly busy = signal<Set<string>>(new Set());
  protected readonly error = signal('');

  protected readonly kinds = KINDS;

  protected readonly pills = computed(() => {
    const strings = this.t().approvals;
    const counts = this.counts();
    return [
      { key: '' as const, label: strings.all.replace('{n}', String(counts.all)) },
      { key: 'guestbook' as const, label: `${strings.guestbook} · ${counts.guestbook}` },
      { key: 'wish' as const, label: `${strings.wishes} · ${counts.wish}` },
      { key: 'prediction' as const, label: `${strings.predictions} · ${counts.prediction}` },
      { key: 'photo' as const, label: `${strings.photos} · ${counts.photo}` },
    ];
  });

  ngOnInit(): void {
    this.load();
  }

  protected kindLabel(kind: ApprovalKind): string {
    return this.t().approvals.kinds[kind];
  }

  protected show(kind: ApprovalKind | ''): void {
    this.kind.set(kind);
    this.load();
  }

  protected toggleRejected(): void {
    this.showingRejected.update((on) => !on);
    this.load();
  }

  protected isBusy(item: QueueItem): boolean {
    return this.busy().has(this.keyOf(item));
  }

  protected decide(item: QueueItem, decision: 'approve' | 'reject'): void {
    const key = this.keyOf(item);
    this.busy.update((set) => new Set(set).add(key));
    this.error.set('');

    this.api.decide(item.kind, item.id, decision).subscribe({
      next: (result) => {
        this.release(key);
        this.counts.set(result.counts);
        // The row leaves whichever list is on screen: a decided item is not
        // waiting any more, and a re-approved one is not rejected any more.
        this.items.update((rows) => rows.filter((row) => this.keyOf(row) !== key));
      },
      error: (failure: HttpErrorResponse) => {
        this.release(key);
        this.error.set(this.reason(failure));
      },
    });
  }

  /** A row's identity is its kind and its id: ids repeat across tables. */
  private keyOf(item: QueueItem): string {
    return `${item.kind}:${item.id}`;
  }

  private release(key: string): void {
    this.busy.update((set) => {
      const next = new Set(set);
      next.delete(key);
      return next;
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api.queue(this.kind(), this.showingRejected() ? 'rejected' : 'waiting').subscribe({
      next: (queue) => {
        this.loading.set(false);
        this.items.set(queue.items);
        this.counts.set(queue.counts);
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  private reason(failure: HttpErrorResponse): string {
    const body = failure.error;
    if (body && typeof body === 'object') {
      for (const value of Object.values(body as Record<string, unknown>)) {
        if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
        if (typeof value === 'string') return value;
      }
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
