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

import { CategoryCode, Charades, TeamScore } from '../../../core/games/charades';
import { CHARADES_SESSION, CharadesPhase } from '../../../core/games/charades-sync';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Stopwatch, formatCountdown } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/**
 * Screen T2 — the TV display for Charades (FR-H3, SRS 8.2).
 *
 * **The prompt is not here, and it never arrives.** The server addresses
 * `prompt.sent` to the performer's phone alone, so there is nothing to hide on
 * this screen: not in the template, not in the component, not in this window's
 * network traffic. What the room is told is the team, who is acting and the
 * category, which is the point of the game.
 *
 * The clock counts down and belongs to the host. This screen anchors its own
 * loop on whatever the host last said and snaps to the host's exact number at
 * every ending, the way the Nappy Dash display does.
 */
@Component({
  selector: 'olb-tv-charades',
  templateUrl: './tv-charades.html',
  styleUrl: './tv-charades.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvCharades implements OnInit, OnDestroy {
  private readonly games = inject(Charades);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();

  protected readonly t = this.i18n.t;
  protected readonly hostHere = this.socket.partnerPresent;

  protected readonly phase = signal<CharadesPhase>('idle');
  protected readonly teamName = signal('');
  protected readonly performer = signal('');
  protected readonly category = signal<CategoryCode | null>(null);
  protected readonly lengthMs = signal(60_000);
  protected readonly ranOut = signal(false);
  protected readonly teams = signal<TeamScore[]>([]);
  protected readonly nextTeamName = signal('');

  protected readonly remainingMs = computed(() =>
    Math.max(0, this.lengthMs() - this.watch.elapsedMs()),
  );
  protected readonly clock = computed(() => formatCountdown(this.remainingMs()));

  /** How much of the round is gone, for the ring. */
  protected readonly spent = computed(() => {
    const length = this.lengthMs();
    if (length <= 0) return 0;
    return Math.min(1, Math.max(0, (length - this.remainingMs()) / length));
  });

  protected readonly acting = computed(() => {
    const name = this.performer();
    return name ? this.t().charades.isActing.replace('{name}', name) : this.t().charades.noPerformer;
  });

  protected readonly rule = computed(() => {
    const code = this.category();
    if (!code) return '';
    return this.t().charades.noTalking.replace('{category}', this.t().charades.categories[code]);
  });

  protected readonly upNext = computed(() => {
    const next = this.nextTeamName();
    return next ? this.t().charades.upNext.replace('{team}', next) : '';
  });

  ngOnInit(): void {
    this.socket.join(CHARADES_SESSION, { role: 'display' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.games.scoreboard().subscribe({
      next: (board) => this.teams.set(board.teams),
      // A TV has nobody to tell. The host's next message fills it in.
      error: () => undefined,
    });
  }

  ngOnDestroy(): void {
    this.watch.destroy();
    this.socket.leave();
  }

  private heard(message: SessionMessage): void {
    switch (message.type) {
      case 'round.changed':
        this.teamName.set(String(message['team_name'] ?? ''));
        this.performer.set(String(message['performer_name'] ?? ''));
        this.category.set((message['category'] as CategoryCode | null) ?? null);
        this.nextTeamName.set(String(message['next_team_name'] ?? ''));
        break;

      case 'timer.started':
        this.phase.set('running');
        this.ranOut.set(false);
        this.lengthMs.set(Number(message['length_ms'] ?? 60_000));
        this.watch.resumeFrom(Number(message['elapsed_ms'] ?? 0));
        break;

      case 'timer.stopped':
        this.phase.set('over');
        this.lengthMs.set(Number(message['length_ms'] ?? 60_000));
        this.watch.settle(Number(message['elapsed_ms'] ?? 0));
        this.ranOut.set(message['ran_out'] === true);
        break;

      case 'timer.reset':
        this.phase.set('idle');
        this.ranOut.set(false);
        this.watch.reset();
        break;

      case 'score.changed':
        this.teams.set((message['teams'] as TeamScore[]) ?? []);
        this.nextTeamName.set(String(message['next_team_name'] ?? ''));
        break;

      case 'performer.claimed':
        this.performer.set(String(message['name'] ?? ''));
        break;

      case 'state.sync':
        this.applyState(message);
        break;

      default:
        // Includes anything addressed elsewhere. A prompt is not among the
        // things this screen can receive.
        break;
    }
  }

  private applyState(message: SessionMessage): void {
    // Nothing on this screen can be tapped, so the host's language is the
    // TV's language (NFR-15).
    const lang = message['lang'];
    if ((lang === 'en' || lang === 'sw') && lang !== this.i18n.lang()) {
      this.i18n.setLang(lang);
    }

    const phase = String(message['phase'] ?? 'idle') as CharadesPhase;
    const elapsed = Number(message['elapsed_ms'] ?? 0);

    this.phase.set(phase);
    this.teamName.set(String(message['team_name'] ?? ''));
    this.performer.set(String(message['performer_name'] ?? ''));
    this.category.set((message['category'] as CategoryCode | null) ?? null);
    this.lengthMs.set(Number(message['length_ms'] ?? 60_000));
    this.ranOut.set(message['ran_out'] === true);
    this.teams.set((message['teams'] as TeamScore[]) ?? []);
    this.nextTeamName.set(String(message['next_team_name'] ?? ''));

    if (phase === 'running') this.watch.resumeFrom(elapsed);
    else if (elapsed > 0) this.watch.settle(elapsed);
    else this.watch.reset();
  }
}
