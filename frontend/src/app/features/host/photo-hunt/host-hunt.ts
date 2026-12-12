import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { HUNT_SESSION } from '../../../core/games/hunt-sync';
import {
  BoardPhoto,
  BoardRow,
  HuntBoard,
  HuntEntry,
  MissionStatus,
  PhotoHuntApi,
} from '../../../core/games/photo-hunt';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { I18n } from '../../../core/i18n/i18n';

/** Which of the three stacks the grid is showing. */
type Queue = 'waiting' | 'approved' | 'rejected';

/**
 * Screen H4 — the host's photo review (FR-H5).
 *
 * The one host screen with no clock in it. Nappy Dash, Charades and Guess That
 * Song all exist to keep a timer in step with the television; this one is a
 * grid of photographs with Approve and Reject under each, and the TV follows
 * whatever the board says afterwards.
 *
 * That makes the state here small enough to be honest about: the host screen
 * holds no tally of its own. Every review answers with the recomputed board,
 * and that answer is both what this screen shows and what it forwards to the
 * television, so the two cannot disagree about who is winning.
 */
@Component({
  selector: 'olb-host-hunt',
  templateUrl: './host-hunt.html',
  styleUrl: './host-hunt.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostHunt implements OnInit, OnDestroy {
  private readonly api = inject(PhotoHuntApi);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly t = this.i18n.t;

  protected readonly queue = signal<Queue>('waiting');
  protected readonly entries = signal<HuntEntry[]>([]);
  protected readonly leaderboard = signal<BoardRow[]>([]);
  protected readonly photos = signal<BoardPhoto[]>([]);
  protected readonly counts = signal({ waiting: 0, approved: 0, rejected: 0 });
  protected readonly announced = signal(false);
  protected readonly busy = signal<Set<number>>(new Set());
  protected readonly error = signal('');
  protected readonly loading = signal(true);

  /** The last approved photo, so the TV can bring that one to the front. */
  private latestId: number | null = null;

  protected readonly winner = computed(() => this.leaderboard()[0]?.name ?? '');

  protected readonly pills = computed(() => {
    const strings = this.t().hunt;
    const counts = this.counts();
    return [
      { key: 'waiting' as Queue, label: strings.waitingPill.replace('{n}', String(counts.waiting)) },
      {
        key: 'approved' as Queue,
        label: strings.approvedPill.replace('{n}', String(counts.approved)),
      },
      {
        key: 'rejected' as Queue,
        label: strings.rejectedPill.replace('{n}', String(counts.rejected)),
      },
    ];
  });

  constructor() {
    // The TV takes its language from the host, as the other displays do.
    // Untracked, because `sendState` reads most of this screen's state.
    effect(() => {
      this.i18n.lang();
      untracked(() => this.sendState());
    });
  }

  ngOnInit(): void {
    this.socket.join(HUNT_SESSION, { role: 'host' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.refresh();
  }

  ngOnDestroy(): void {
    this.socket.leave();
  }

  protected show(queue: Queue): void {
    this.queue.set(queue);
    this.loadQueue();
  }

  protected isBusy(id: number): boolean {
    return this.busy().has(id);
  }

  protected review(entry: HuntEntry, decision: 'approve' | 'reject'): void {
    this.hold(entry.id);
    this.api.review(entry.id, decision).subscribe({
      next: (result) => {
        this.release(entry.id);
        if (decision === 'approve') this.latestId = result.entry.id;
        this.takeBoard(result);
        // The reviewed photo leaves whichever stack is on screen.
        this.entries.update((rows) => rows.filter((row) => row.id !== entry.id));
        this.sendBoard();
      },
      error: (failure: HttpErrorResponse) => {
        this.release(entry.id);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected remove(entry: HuntEntry): void {
    if (!confirm(this.t().hunt.confirmRemove)) return;
    this.hold(entry.id);
    this.api.remove(entry.id).subscribe({
      next: (board) => {
        this.release(entry.id);
        if (this.latestId === entry.id) this.latestId = null;
        this.takeBoard(board);
        this.entries.update((rows) => rows.filter((row) => row.id !== entry.id));
        this.sendBoard();
      },
      error: (failure: HttpErrorResponse) => {
        this.release(entry.id);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected toggleAnnounce(): void {
    this.announced.update((on) => !on);
    this.sendBoard();
  }

  protected statusLabel(status: MissionStatus): string {
    const strings = this.t().hunt;
    if (status === 'approved') return strings.statusApproved;
    if (status === 'rejected') return strings.statusRejected;
    return strings.statusWaiting;
  }

  /**
   * The design's "Team Daisies · 11:42".
   *
   * The clock is fixed to a 24-hour reading rather than the laptop's locale:
   * the host is matching a photo to a guest who is standing in front of them,
   * and "11:42 am" in one column and "11:42" in another would be two ways of
   * writing the same minute on one screen.
   */
  protected submittedLine(entry: HuntEntry): string {
    const at = new Date(entry.submitted_at);
    const time = Number.isNaN(at.getTime())
      ? ''
      : at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return this.t()
      .hunt.submittedBy.replace('{name}', entry.credited_to)
      .replace('{time}', time);
  }

  // -- loading -------------------------------------------------------------

  private refresh(): void {
    this.api.board().subscribe({
      next: (board) => {
        this.takeBoard(board);
        this.sendBoard();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
    this.loadQueue();
  }

  private loadQueue(): void {
    this.loading.set(true);
    this.api.queue(this.queue()).subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.loading.set(false);
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  private takeBoard(board: HuntBoard): void {
    this.leaderboard.set(board.leaderboard);
    this.photos.set(board.photos);
    this.counts.set(board.counts);
  }

  // -- the television ------------------------------------------------------

  private heard(message: SessionMessage): void {
    if (message.type === 'state.request' || message.type === 'host.accepted') {
      this.sendState();
      return;
    }
    if (message.type === 'error' && message['detail'] === 'not_the_host') {
      this.error.set(this.t().host.notTheHost);
    }
  }

  private sendBoard(): void {
    this.socket.send({
      type: 'leaderboard.updated',
      leaderboard: this.leaderboard(),
      photos: this.photos(),
      latest_id: this.latestId,
      announced: this.announced(),
      lang: this.i18n.lang(),
    });
  }

  /** The same payload under the name a display asks for by. */
  private sendState(): void {
    this.socket.send({
      type: 'state.sync',
      leaderboard: this.leaderboard(),
      photos: this.photos(),
      latest_id: this.latestId,
      announced: this.announced(),
      lang: this.i18n.lang(),
    });
  }

  // -- plumbing ------------------------------------------------------------

  private hold(id: number): void {
    this.error.set('');
    this.busy.update((set) => new Set(set).add(id));
  }

  private release(id: number): void {
    this.busy.update((set) => {
      const next = new Set(set);
      next.delete(id);
      return next;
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
