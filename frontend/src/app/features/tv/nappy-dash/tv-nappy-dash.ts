import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { LeaderboardRow, NappyDash } from '../../../core/games/nappy-dash';
import { NAPPY_SESSION, NappyStatus } from '../../../core/games/nappy-dash-sync';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Stopwatch, formatStopwatch } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/** How long the fastest-changer card stays shouting after the host announces. */
const ANNOUNCE_MS = 8000;

/**
 * Screen T1 — the TV display for Nappy Dash (FR-H2, SRS 8.2).
 *
 * This screen is read from across a garden, so every number is enormous and
 * nothing here is interactive. It listens only; the socket refuses anything
 * sent from a screen that has not proved it is an admin.
 *
 * It keeps no authority over the time. Its stopwatch is anchored on whatever
 * the host last said, which puts the running digits one message behind
 * (milliseconds on a local network) and snaps them to the host's exact number
 * on every pause and stop. See `core/games/nappy-dash-sync.ts`.
 *
 * On load it reads the board over HTTP and asks the host what is going on, so
 * a TV plugged in halfway through the party, or refreshed by somebody's elbow,
 * comes back showing the party rather than an empty screen.
 */
@Component({
  selector: 'olb-tv-nappy-dash',
  templateUrl: './tv-nappy-dash.html',
  styleUrl: './tv-nappy-dash.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvNappyDash implements OnInit, OnDestroy {
  private readonly games = inject(NappyDash);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  // Held as a field: ngOnInit is not an injection context.
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();
  private shouting: ReturnType<typeof setTimeout> | null = null;

  protected readonly t = this.i18n.t;
  /** The host is answering this screen's heartbeat. */
  protected readonly hostHere = this.socket.partnerPresent;

  protected readonly phase = signal<NappyStatus>('ready');
  protected readonly step = signal<string | null>(null);
  protected readonly changer = signal('');
  protected readonly board = signal<LeaderboardRow[]>([]);
  protected readonly fastest = signal<LeaderboardRow | null>(null);
  protected readonly announcing = signal(false);

  protected readonly clock = computed(() => formatStopwatch(this.watch.elapsedMs()));

  protected readonly status = computed(() => {
    const host = this.t().host;
    if (!this.hostHere()) return host.waitingForHost;
    switch (this.phase()) {
      case 'counting':
        return host.status.getReady;
      case 'running':
        return host.status.running;
      case 'paused':
        return host.status.paused;
      case 'finished':
        return host.status.finished;
      default:
        return host.status.ready;
    }
  });

  ngOnInit(): void {
    this.socket.join(NAPPY_SESSION, { role: 'display' });
    this.socket.incoming.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((message) => this.heard(message));
    this.games.leaderboard().subscribe({
      next: (board) => this.setBoard(board.board, board.fastest),
      // A TV has nobody to tell, so a failed read just leaves the panel empty
      // until the host's next message fills it.
      error: () => undefined,
    });
  }

  ngOnDestroy(): void {
    if (this.shouting !== null) clearTimeout(this.shouting);
    this.watch.destroy();
    this.socket.leave();
  }

  protected time(ms: number): string {
    return formatStopwatch(ms);
  }

  private heard(message: SessionMessage): void {
    switch (message.type) {
      case 'countdown.started':
        this.phase.set('counting');
        this.step.set(String(message['step'] ?? ''));
        this.watch.reset();
        break;

      case 'timer.started':
        this.step.set(null);
        this.phase.set('running');
        this.watch.resumeFrom(Number(message['base_ms'] ?? 0));
        break;

      case 'timer.paused':
        this.phase.set('paused');
        this.watch.settle(Number(message['elapsed_ms'] ?? 0));
        break;

      case 'timer.stopped':
        this.phase.set('finished');
        this.watch.settle(Number(message['elapsed_ms'] ?? 0));
        break;

      case 'timer.reset':
        this.phase.set('ready');
        this.step.set(null);
        this.watch.reset();
        break;

      case 'round.changed':
        this.changer.set(String(message['changer_name'] ?? ''));
        break;

      case 'result.recorded':
        this.setBoard(
          (message['board'] as LeaderboardRow[]) ?? [],
          (message['fastest'] as LeaderboardRow | null) ?? null,
        );
        if (message['announce'] === true) this.shout();
        break;

      case 'state.sync':
        this.applyState(message);
        break;

      default:
        break; // another game's traffic, or an error meant for the host
    }
  }

  /** The host's answer to "what is going on?" after this screen reconnected. */
  private applyState(message: SessionMessage): void {
    // Nothing on this screen can be tapped, so the host's language is the
    // TV's language (NFR-15).
    const lang = message['lang'];
    if ((lang === 'en' || lang === 'sw') && lang !== this.i18n.lang()) {
      this.i18n.setLang(lang);
    }

    const phase = String(message['status'] ?? 'ready') as NappyStatus;
    const elapsed = Number(message['elapsed_ms'] ?? 0);
    this.phase.set(phase);
    this.changer.set(String(message['changer_name'] ?? ''));
    this.step.set(phase === 'counting' ? String(message['step'] ?? '') : null);
    this.setBoard(
      (message['board'] as LeaderboardRow[]) ?? [],
      (message['fastest'] as LeaderboardRow | null) ?? null,
    );

    if (phase === 'running') this.watch.resumeFrom(elapsed);
    else if (elapsed > 0) this.watch.settle(elapsed);
    else this.watch.reset();
  }

  private shout(): void {
    if (this.shouting !== null) clearTimeout(this.shouting);
    this.announcing.set(true);
    this.shouting = setTimeout(() => this.announcing.set(false), ANNOUNCE_MS);
  }

  private setBoard(board: LeaderboardRow[], fastest: LeaderboardRow | null): void {
    this.board.set(board);
    this.fastest.set(fastest);
  }
}
