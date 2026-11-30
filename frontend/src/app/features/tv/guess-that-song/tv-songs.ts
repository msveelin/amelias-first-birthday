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

import { TeamScore } from '../../../core/games/charades';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Songs } from '../../../core/games/songs';
import { SONGS_SESSION, SongsPhase } from '../../../core/games/songs-sync';
import { Stopwatch, formatCountdown } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/** The design's equaliser: seven bars at these heights, in 170px of space. */
const BARS = [80, 150, 110, 170, 60, 130, 90];

/**
 * Screen T3 — the TV display for Guess That Song (FR-H4, SRS 8.2).
 *
 * **The answer is not here until the host gives it away.** The title and the
 * artist are not in any message this screen receives until `answer.revealed`
 * carries them, so there is nothing to hide: not in the template, not in this
 * window's traffic. What the room gets is the round number, a countdown and an
 * equaliser.
 *
 * There is no player on this screen either, and that is deliberate rather than
 * an omission. The clip plays from the host's laptop; a second embed here would
 * play the same clip a beat out of step with the first, and the garden would
 * hear it twice.
 */
@Component({
  selector: 'olb-tv-songs',
  templateUrl: './tv-songs.html',
  styleUrl: './tv-songs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvSongs implements OnInit, OnDestroy {
  private readonly api = inject(Songs);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();

  protected readonly t = this.i18n.t;
  protected readonly hostHere = this.socket.partnerPresent;
  protected readonly bars = BARS;

  protected readonly phase = signal<SongsPhase>('waiting');
  protected readonly round = signal(1);
  protected readonly roundCount = signal(0);
  protected readonly lengthMs = signal(15_000);
  protected readonly revealedTitle = signal('');
  protected readonly revealedArtist = signal('');
  protected readonly answered = signal<string[]>([]);
  protected readonly teams = signal<TeamScore[]>([]);

  protected readonly remainingMs = computed(() =>
    Math.max(0, this.lengthMs() - this.watch.elapsedMs()),
  );
  protected readonly clock = computed(() => formatCountdown(this.remainingMs()));
  protected readonly playing = computed(() => this.phase() === 'playing');
  protected readonly revealed = computed(
    () => this.revealedTitle() !== '' || this.revealedArtist() !== '',
  );

  protected readonly roundLabel = computed(() => {
    const strings = this.t().songs;
    const count = this.roundCount();
    if (!count) return strings.round.replace('{n}', String(this.round()));
    return strings.roundOf
      .replace('{n}', String(this.round()))
      .replace('{total}', String(count));
  });

  /** What the room is told between the clip ending and the answer. */
  protected readonly waitingLine = computed(() => {
    const strings = this.t().songs;
    if (!this.hostHere()) return strings.waitingForRound;
    if (this.phase() === 'guessing') return strings.clipOver;
    if (this.phase() === 'waiting') return strings.waitingForRound;
    return strings.listenClosely;
  });

  protected readonly answeredLabel = computed(() => {
    const names = this.answered();
    if (names.length === 0) return '';
    return `${names.join(', ')} ${this.t().songs.answered}`;
  });

  /** A bar's height as a share of the design's 170px row. */
  protected barHeight(height: number): string {
    return `${((height / 170) * 100).toFixed(1)}%`;
  }

  ngOnInit(): void {
    this.socket.join(SONGS_SESSION, { role: 'display' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.api.scoreboard().subscribe({
      next: (board) => this.teams.set(board.teams),
      error: () => undefined, // a TV has nobody to tell; the host fills it in
    });
  }

  ngOnDestroy(): void {
    this.watch.destroy();
    this.socket.leave();
  }

  private heard(message: SessionMessage): void {
    switch (message.type) {
      case 'round.changed':
        this.round.set(Number(message['round'] ?? 1));
        this.roundCount.set(Number(message['round_count'] ?? 0));
        this.revealedTitle.set('');
        this.revealedArtist.set('');
        this.answered.set([]);
        break;

      case 'timer.started':
        this.phase.set('playing');
        this.lengthMs.set(Number(message['length_ms'] ?? 15_000));
        this.watch.resumeFrom(Number(message['elapsed_ms'] ?? 0));
        break;

      case 'timer.stopped':
        this.phase.set('guessing');
        this.lengthMs.set(Number(message['length_ms'] ?? 15_000));
        this.watch.settle(Number(message['elapsed_ms'] ?? 0));
        break;

      case 'timer.reset':
        this.phase.set('waiting');
        this.watch.reset();
        break;

      case 'answer.revealed':
        this.phase.set('revealed');
        if (typeof message['title'] === 'string') this.revealedTitle.set(message['title']);
        if (typeof message['artist'] === 'string') this.revealedArtist.set(message['artist']);
        break;

      case 'score.changed':
        this.teams.set((message['teams'] as TeamScore[]) ?? []);
        break;

      case 'guess.sent':
        // Who has answered, never what they said.
        this.answered.update((names) => {
          const name = String(message['team_name'] ?? '');
          return !name || names.includes(name) ? names : [...names, name];
        });
        break;

      case 'state.sync':
        this.applyState(message);
        break;

      default:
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

    const phase = String(message['phase'] ?? 'waiting') as SongsPhase;
    const elapsed = Number(message['elapsed_ms'] ?? 0);

    this.phase.set(phase);
    this.round.set(Number(message['round'] ?? 1));
    this.roundCount.set(Number(message['round_count'] ?? 0));
    this.lengthMs.set(Number(message['length_ms'] ?? 15_000));
    this.revealedTitle.set(String(message['revealed_title'] ?? ''));
    this.revealedArtist.set(String(message['revealed_artist'] ?? ''));
    this.answered.set((message['answered'] as string[]) ?? []);
    this.teams.set((message['teams'] as TeamScore[]) ?? []);

    if (phase === 'playing') this.watch.resumeFrom(elapsed);
    else if (elapsed > 0) this.watch.settle(elapsed);
    else this.watch.reset();
  }
}
