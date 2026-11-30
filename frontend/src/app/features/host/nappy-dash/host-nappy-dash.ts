import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  untracked,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';

import { LeaderboardRow, NappyDash } from '../../../core/games/nappy-dash';
import { NAPPY_SESSION, NappyStatus } from '../../../core/games/nappy-dash-sync';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Stopwatch, formatStopwatch } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/** 3-2-1-GO, from the design: 700ms a number, then GO for 500ms. */
const COUNT_MS = 700;
const GO_MS = 500;
const GO = 'GO!';

interface RecordedRun {
  id: number;
  changerName: string;
  elapsedMs: number;
}

/** DRF answers with every value in a list, field errors and codes alike. */
function first(value: unknown): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  return typeof value === 'string' ? value : undefined;
}

/**
 * Screen H1 - Nappy Dash, host controls (FR-H2).
 *
 * This screen holds the clock. It measures with `performance.now()` deltas
 * (NFR-5) and tells the TV only when something changes; see
 * `core/games/nappy-dash-sync.ts` for the contract.
 *
 * Start is refused until somebody is registered. A run with no name attached
 * cannot be recorded, and discovering that after forty seconds of racing is
 * worse than a disabled button.
 */
@Component({
  selector: 'olb-host-nappy-dash',
  imports: [FormsModule],
  templateUrl: './host-nappy-dash.html',
  styleUrl: './host-nappy-dash.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostNappyDash implements OnInit, OnDestroy {
  private readonly games = inject(NappyDash);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  // Held as a field: ngOnInit is not an injection context.
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();
  private countdown: ReturnType<typeof setTimeout> | null = null;

  protected readonly t = this.i18n.t;
  protected readonly driving = this.socket.driving;

  protected readonly phase = signal<NappyStatus>('ready');
  protected readonly step = signal<string | null>(null);
  protected readonly changer = signal('');
  protected readonly draft = signal('');
  protected readonly board = signal<LeaderboardRow[]>([]);
  protected readonly fastest = signal<LeaderboardRow | null>(null);
  /**
   * The attempt just saved.
   *
   * Kept whole, not as an id, because the board only shows a changer's best
   * run: a stop pressed by accident on a clock left running produces a slow
   * attempt that never appears there, and without this the host would have
   * nothing to undo it with.
   */
  protected readonly recorded = signal<RecordedRun | null>(null);
  /** Marks the saved run on the board, when the board is showing it. */
  protected readonly justRecorded = computed(() => this.recorded()?.id ?? null);
  protected readonly error = signal<string | null>(null);

  protected readonly clock = computed(() => formatStopwatch(this.watch.elapsedMs()));
  protected readonly running = this.watch.running;

  protected readonly status = computed(() => {
    const labels = this.t().host.status;
    switch (this.phase()) {
      case 'counting':
        return labels.getReady;
      case 'running':
        return labels.running;
      case 'paused':
        return labels.paused;
      case 'finished':
        return labels.finished;
      default:
        return labels.ready;
    }
  });

  protected readonly canStart = computed(
    () => this.changer() !== '' && (this.phase() === 'ready' || this.phase() === 'paused'),
  );
  protected readonly canStop = computed(
    () => this.phase() === 'running' || this.phase() === 'paused',
  );
  protected readonly canReset = computed(() => this.phase() !== 'ready');

  constructor() {
    // The TV takes its language from here, so a switch has to reach it at once
    // rather than on the display's next heartbeat. Untracked, because
    // `sendState` reads most of this screen's state and would otherwise have
    // this effect fire on every tick of the game.
    effect(() => {
      this.i18n.lang();
      untracked(() => this.sendState());
    });
  }

  ngOnInit(): void {
    this.socket.join(NAPPY_SESSION, { role: 'host' });
    this.socket.incoming.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((message) => this.heard(message));
    this.games.leaderboard().subscribe({
      next: (board) => this.setBoard(board.board, board.fastest),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  ngOnDestroy(): void {
    this.clearCountdown();
    this.watch.destroy();
    this.socket.leave();
  }

  // -- the TV -------------------------------------------------------------
  private heard(message: SessionMessage): void {
    if (message.type === 'state.request') {
      this.sendState();
      return;
    }
    if (message.type === 'host.accepted') {
      // Tell whatever is already watching that a host has arrived, so a TV
      // switched on before the laptop does not wait for its next heartbeat.
      this.sendState();
      return;
    }
    if (message.type === 'error' && message['detail'] === 'not_the_host') {
      // The socket is open but the server will not act on anything sent from
      // here, so saying "TV connected" would be a lie.
      this.error.set(this.t().host.notTheHost);
    }
  }

  private sendState(): void {
    this.socket.send({
      type: 'state.sync',
      status: this.phase(),
      changer_name: this.changer(),
      elapsed_ms: Math.round(this.watch.read()),
      step: this.step(),
      lang: this.i18n.lang(),
      board: this.board(),
      fastest: this.fastest(),
    });
  }

  // -- the controls -------------------------------------------------------
  protected register(): void {
    const name = this.draft().trim().replace(/\s+/g, ' ');
    if (!name) {
      this.error.set(this.t().host.nameMissing);
      return;
    }
    this.error.set(null);
    this.draft.set('');
    this.changer.set(name);
    this.reset();
    this.socket.send({ type: 'round.changed', changer_name: name });
  }

  protected start(): void {
    if (!this.canStart()) return;
    this.error.set(null);

    if (this.phase() === 'paused') {
      this.go(); // carrying on after a pause: no second countdown
      return;
    }

    this.phase.set('counting');
    let left = 3;
    this.step.set(String(left));
    this.socket.send({ type: 'countdown.started', step: String(left) });

    const tick = () => {
      left -= 1;
      if (left > 0) {
        this.step.set(String(left));
        this.socket.send({ type: 'countdown.started', step: String(left) });
        this.countdown = setTimeout(tick, COUNT_MS);
        return;
      }
      this.step.set(GO);
      this.socket.send({ type: 'countdown.started', step: GO });
      this.countdown = setTimeout(() => {
        this.step.set(null);
        this.go();
      }, GO_MS);
    };
    this.countdown = setTimeout(tick, COUNT_MS);
  }

  protected pause(): void {
    if (!this.running()) return;
    this.watch.pause();
    this.phase.set('paused');
    this.socket.send({ type: 'timer.paused', elapsed_ms: Math.round(this.watch.read()) });
  }

  protected stop(): void {
    if (!this.canStop()) return;
    const elapsed = Math.round(this.watch.stop());
    this.phase.set('finished');
    this.socket.send({ type: 'timer.stopped', elapsed_ms: elapsed });

    this.games.record(this.changer(), elapsed).subscribe({
      next: (recorded) => {
        this.recorded.set({
          id: recorded.attempt.id,
          changerName: recorded.attempt.changer_name,
          elapsedMs: recorded.attempt.elapsed_ms,
        });
        this.setBoard(recorded.board, recorded.fastest);
        this.announceBoard();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  protected reset(): void {
    this.clearCountdown();
    this.watch.reset();
    this.step.set(null);
    this.phase.set('ready');
    this.recorded.set(null);
    this.socket.send({ type: 'timer.reset' });
  }

  protected undo(attemptId: number): void {
    if (!confirm(this.t().host.confirmUndo)) return;
    this.games.undo(attemptId).subscribe({
      next: (board) => {
        if (this.recorded()?.id === attemptId) this.recorded.set(null);
        this.setBoard(board.board, board.fastest);
        this.announceBoard();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  /** The design's "Announce fastest changer on TV": make the TV shout about it. */
  protected announce(): void {
    if (!this.fastest()) return;
    this.announceBoard(true);
  }

  private announceBoard(shout = false): void {
    this.socket.send({
      type: 'result.recorded',
      board: this.board(),
      fastest: this.fastest(),
      announce: shout,
    });
  }

  private setBoard(board: LeaderboardRow[], fastest: LeaderboardRow | null): void {
    this.board.set(board);
    this.fastest.set(fastest);
  }

  private clearCountdown(): void {
    if (this.countdown !== null) clearTimeout(this.countdown);
    this.countdown = null;
  }

  private go(): void {
    this.clearCountdown();
    this.phase.set('running');
    const base = Math.round(this.watch.read());
    this.watch.start();
    this.socket.send({ type: 'timer.started', base_ms: base });
  }

  protected time(ms: number): string {
    return formatStopwatch(ms);
  }

  private reason(failure: HttpErrorResponse): string {
    const host = this.t().host;
    const body = failure.error;
    if (body && typeof body === 'object') {
      const code = first((body as Record<string, unknown>)['code']);
      if (code === 'name_missing') return host.nameMissing;
      if (code === 'no_time') return host.noTime;
      if (code === 'time_too_long') return host.timeTooLong;
      const anything = Object.values(body as Record<string, unknown>).map(first).find(Boolean);
      if (anything) return anything;
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
