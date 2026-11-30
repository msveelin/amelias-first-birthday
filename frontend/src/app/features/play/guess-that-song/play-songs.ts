import { HttpErrorResponse } from '@angular/common/http';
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
import { FormsModule } from '@angular/forms';

import { Charades, TeamScore } from '../../../core/games/charades';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Songs } from '../../../core/games/songs';
import { SONGS_SESSION, SongsPhase } from '../../../core/games/songs-sync';
import { Stopwatch, formatCountdown } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/** Remembered, so a team's phone is not asked which team it is every round. */
const TEAM_KEY = 'olb.team';

/** The design's small equaliser: five bars, in 30px of space. */
const BARS = ['14px', '28px', '20px', '10px', '24px'];

/**
 * Screen A8 — a team's phone in Guess That Song (FR-H4).
 *
 * A guest's own phone, so there is no sign-in: it says which team it is on and
 * sends that team's answer. Unlike the charades performer's phone this claims
 * nothing exclusive — two phones on one team are two people on one team, which
 * is how teams work, and the host sees one line per team because a team's
 * second answer replaces its first.
 *
 * It is a light screen, not a dark one. The performer's phone is dark because
 * it is hiding a secret at arm's length; this one is a form a group leans over
 * together.
 *
 * Sending is optional, and the screen says so. Shouting the answer across the
 * garden is the older and better interface, and the host marks it either way.
 */
@Component({
  selector: 'olb-play-songs',
  imports: [FormsModule],
  templateUrl: './play-songs.html',
  styleUrl: './play-songs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlaySongs implements OnInit, OnDestroy {
  private readonly api = inject(Songs);
  private readonly teamsApi = inject(Charades);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  protected readonly hostHere = this.socket.partnerPresent;
  protected readonly bars = BARS;

  protected readonly teams = signal<TeamScore[]>([]);
  protected readonly teamId = signal<number | null>(this.remembered());

  protected readonly phase = signal<SongsPhase>('waiting');
  protected readonly round = signal(1);
  protected readonly roundCount = signal(0);
  protected readonly songId = signal<number | null>(null);
  protected readonly lengthMs = signal(15_000);

  protected readonly title = signal('');
  protected readonly artist = signal('');
  protected readonly sent = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly team = computed<TeamScore | null>(
    () => this.teams().find((team) => team.id === this.teamId()) ?? null,
  );
  protected readonly remainingMs = computed(() =>
    Math.max(0, this.lengthMs() - this.watch.elapsedMs()),
  );
  protected readonly clock = computed(() => formatCountdown(this.remainingMs()));
  protected readonly playing = computed(() => this.phase() === 'playing');
  protected readonly canSend = computed(
    () => this.songId() !== null && (this.title().trim() !== '' || this.artist().trim() !== ''),
  );

  /** What the listening bar says, which is not always "listening". */
  protected readonly listeningLine = computed(() => {
    const strings = this.t().songs;
    if (this.playing()) return strings.listening;
    if (this.phase() === 'guessing') return strings.clipOver;
    return strings.waitingForRound;
  });

  protected readonly roundLabel = computed(() =>
    this.t().songs.round.replace('{n}', String(this.round())),
  );
  protected readonly pointsLabel = computed(() =>
    this.t().songs.points.replace('{n}', String(this.team()?.score ?? 0)),
  );

  ngOnInit(): void {
    this.socket.join(SONGS_SESSION, { role: 'display' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.teamsApi.teams().subscribe({
      next: (teams) => {
        this.teams.set(teams);
        // A remembered team that has since been renamed or removed should ask
        // again rather than sending answers for a team that is not there.
        if (this.teamId() !== null && !this.team()) this.pickTeam(null);
        else this.announceTeam();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  ngOnDestroy(): void {
    this.watch.destroy();
    this.socket.leave();
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected pickTeam(id: number | null): void {
    this.teamId.set(id);
    this.remember(id);
    this.title.set('');
    this.artist.set('');
    this.sent.set(false);
    this.announceTeam();
  }

  /** Travel under the team's name, so the host's bar can count the phones. */
  private announceTeam(): void {
    const team = this.team();
    if (team) this.socket.identifyAs(team.name);
  }

  protected send(): void {
    const song = this.songId();
    const team = this.team();
    if (song === null || !team || !this.canSend()) return;
    this.error.set(null);

    this.api
      .sendGuess({
        song,
        team: team.id,
        guessed_title: this.title().trim(),
        guessed_artist: this.artist().trim(),
      })
      .subscribe({
        next: () => {
          this.sent.set(true);
          // Tell the room somebody has answered. Not what they said.
          this.socket.send({ type: 'guess.sent', team_id: team.id, team_name: team.name });
        },
        error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
      });
  }

  private heard(message: SessionMessage): void {
    switch (message.type) {
      case 'round.changed':
        this.round.set(Number(message['round'] ?? 1));
        this.roundCount.set(Number(message['round_count'] ?? 0));
        this.newSong(
          message['song_id'] === null ? null : Number(message['song_id'] ?? 0),
        );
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
        break;

      case 'score.changed':
        this.teams.set((message['teams'] as TeamScore[]) ?? []);
        break;

      case 'state.sync':
        this.applyState(message);
        break;

      default:
        break;
    }
  }

  private applyState(message: SessionMessage): void {
    const phase = String(message['phase'] ?? 'waiting') as SongsPhase;
    const elapsed = Number(message['elapsed_ms'] ?? 0);

    this.phase.set(phase);
    this.round.set(Number(message['round'] ?? 1));
    this.roundCount.set(Number(message['round_count'] ?? 0));
    this.lengthMs.set(Number(message['length_ms'] ?? 15_000));
    this.teams.set((message['teams'] as TeamScore[]) ?? this.teams());
    this.newSong(message['song_id'] === null ? null : Number(message['song_id'] ?? 0));

    if (phase === 'playing') this.watch.resumeFrom(elapsed);
    else if (elapsed > 0) this.watch.settle(elapsed);
    else this.watch.reset();

    // The language stays this guest's own choice: they are holding the phone
    // and there is a switch on the screen.
  }

  /** A different song means a blank form, and an unsent answer. */
  private newSong(id: number | null): void {
    if (id === this.songId()) return;
    this.songId.set(id);
    this.title.set('');
    this.artist.set('');
    this.sent.set(false);
  }

  private remembered(): number | null {
    try {
      const saved = Number(localStorage.getItem(TEAM_KEY));
      return Number.isInteger(saved) && saved > 0 ? saved : null;
    } catch {
      return null; // storage blocked; the team just has to be picked again
    }
  }

  private remember(id: number | null): void {
    try {
      if (id === null) localStorage.removeItem(TEAM_KEY);
      else localStorage.setItem(TEAM_KEY, String(id));
    } catch {
      // ignore
    }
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
