import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { TeamScore } from '../../../core/games/charades';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Guess, Song, SongRound, Songs } from '../../../core/games/songs';
import { SONGS_SESSION, SongsPhase } from '../../../core/games/songs-sync';
import { Stopwatch, formatCountdown } from '../../../core/games/stopwatch';
import { YouTubeClip } from '../../../core/games/youtube-clip';
import { I18n } from '../../../core/i18n/i18n';

/** DRF answers with every value in a list, field errors and codes alike. */
function first(value: unknown): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  return typeof value === 'string' ? value : undefined;
}

/**
 * Screen H3 — Guess That Song, host controls (FR-H4).
 *
 * The clip plays here, on the host's laptop, and not on the TV. That is partly
 * YouTube's rule — an embedded player has to stay visible and unobscured — and
 * partly the game: the room hears the music while the title and the artist stay
 * off every screen until the host chooses to give them away.
 *
 * The host marks each guess by eye against the playlist on their own screen.
 * Matching free text to a song title automatically is a worse idea than it
 * sounds: a typo, a live version and the Swahili spelling are all the same
 * answer to a room full of people and none of them match a string comparison.
 */
@Component({
  selector: 'olb-host-songs',
  templateUrl: './host-songs.html',
  styleUrl: './host-songs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostSongs implements OnDestroy {
  private readonly api = inject(Songs);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  private readonly clip = new YouTubeClip();
  private readonly playerBox = viewChild.required<ElementRef<HTMLElement>>('player');

  protected readonly t = this.i18n.t;
  protected readonly phones = this.socket.partnerLabels;

  protected readonly playlist = signal<Song[]>([]);
  protected readonly teams = signal<TeamScore[]>([]);
  protected readonly guesses = signal<Guess[]>([]);
  protected readonly history = signal<SongRound[]>([]);
  protected readonly index = signal(0);
  protected readonly phase = signal<SongsPhase>('waiting');
  protected readonly revealedTitle = signal('');
  protected readonly revealedArtist = signal('');
  protected readonly error = signal<string | null>(null);

  private readonly watch = new Stopwatch();

  protected readonly song = computed<Song | null>(() => this.playlist()[this.index()] ?? null);
  protected readonly roundNumber = computed(() => this.index() + 1);
  protected readonly lengthMs = computed(() => (this.song()?.clip_seconds ?? 15) * 1000);
  protected readonly remainingMs = computed(() =>
    Math.max(0, this.lengthMs() - this.watch.elapsedMs()),
  );
  protected readonly clock = computed(() => formatCountdown(this.remainingMs()));
  protected readonly playing = computed(() => this.phase() === 'playing');

  constructor() {
    // The TV takes its language from here, so a switch has to reach it at
    // once. Untracked, because `sendState` reads most of this screen's state.
    effect(() => {
      this.i18n.lang();
      untracked(() => this.sendState());
    });

    // The player must exist before anything can be played, and it is the one
    // piece of this screen that cannot be built until the element is in place.
    effect(() => {
      const box = this.playerBox().nativeElement;
      untracked(() => this.attachPlayer(box));
    });

    this.socket.join(SONGS_SESSION, { role: 'host' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.load();
  }

  ngOnDestroy(): void {
    this.watch.destroy();
    this.clip.destroy();
    this.socket.leave();
  }

  // -- loading ------------------------------------------------------------
  private load(): void {
    this.api.playlist().subscribe({
      next: (songs) => {
        this.playlist.set(songs);
        this.announceRound();
        this.loadGuesses();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
    this.api.scoreboard().subscribe({
      next: (board) => this.teams.set(board.teams),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
    this.api.rounds().subscribe({
      next: (rounds) => this.history.set(rounds),
      error: () => undefined, // the history is a nicety, not the game
    });
  }

  private loadGuesses(): void {
    const song = this.song();
    if (!song) {
      this.guesses.set([]);
      return;
    }
    this.api.guesses(song.id).subscribe({
      next: (guesses) => this.guesses.set(guesses),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  private async attachPlayer(box: HTMLElement): Promise<void> {
    try {
      await this.clip.attach(box, {
        onEnded: (reason) => this.clipEnded(reason),
      });
    } catch {
      this.error.set(this.t().songs.youtubeUnreachable);
    }
  }

  // -- the clip -----------------------------------------------------------
  protected play(): void {
    const song = this.song();
    if (!song || this.playing()) return;
    this.error.set(null);
    this.revealedTitle.set('');
    this.revealedArtist.set('');

    this.phase.set('playing');
    this.watch.reset();
    this.watch.start();
    this.clip.play(song.youtube_id, song.start_seconds, song.clip_seconds);

    this.announceRound();
    this.socket.send({ type: 'timer.started', length_ms: this.lengthMs(), elapsed_ms: 0 });
  }

  protected stop(): void {
    if (!this.playing()) return;
    this.clip.stop();
    this.clipEnded('finished');
  }

  private clipEnded(reason: 'finished' | 'blocked' | 'failed'): void {
    const elapsed = Math.round(this.watch.stop());
    this.phase.set('guessing');
    this.socket.send({
      type: 'timer.stopped',
      length_ms: this.lengthMs(),
      elapsed_ms: elapsed,
    });

    if (reason === 'blocked') {
      this.error.set(this.t().songs.clipBlocked);
      this.markEmbed('blocked');
    } else if (reason === 'failed') {
      this.error.set(this.t().songs.youtubeUnreachable);
    } else {
      this.markEmbed('ok');
    }
  }

  /** Remember what this laptop just found out, so the playlist can show it. */
  private markEmbed(verdict: 'ok' | 'blocked'): void {
    const song = this.song();
    if (!song || song.embeddable === verdict) return;
    this.api.recordEmbedCheck(song.id, verdict).subscribe({
      next: (updated) =>
        this.playlist.update((songs) => songs.map((one) => (one.id === updated.id ? updated : one))),
      error: () => undefined, // not worth interrupting the party over
    });
  }

  // -- the answer ---------------------------------------------------------
  protected revealTitle(): void {
    const song = this.song();
    if (!song) return;
    this.revealedTitle.set(song.title);
    this.phase.set('revealed');
    this.socket.send({ type: 'answer.revealed', title: song.title });
  }

  protected revealArtist(): void {
    const song = this.song();
    if (!song) return;
    this.revealedArtist.set(song.artist);
    this.phase.set('revealed');
    this.socket.send({ type: 'answer.revealed', artist: song.artist });
  }

  // -- marking ------------------------------------------------------------
  /** What a tick on this guess is worth: one for each half they attempted. */
  protected awardFor(guess: Guess): number {
    return guess.parts.length;
  }

  protected awardLabel(guess: Guess): string {
    return this.t().songs.award.replace('{n}', String(this.awardFor(guess)));
  }

  protected mark(guess: Guess, outcome: 'correct' | 'wrong' | 'pending'): void {
    this.api.judge(guess.id, outcome).subscribe({
      next: (judged) => {
        this.guesses.update((all) =>
          all.map((one) => (one.id === judged.guess.id ? judged.guess : one)),
        );
        this.teams.set(judged.teams);
        this.socket.send({ type: 'score.changed', teams: judged.teams });
        this.api.rounds().subscribe({
          next: (rounds) => this.history.set(rounds),
          error: () => undefined,
        });
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  // -- moving through the playlist ----------------------------------------
  protected pick(index: number): void {
    if (this.playing()) return;
    this.index.set(index);
    this.phase.set('waiting');
    this.revealedTitle.set('');
    this.revealedArtist.set('');
    this.watch.reset();
    this.announceRound();
    this.loadGuesses();
    this.socket.send({ type: 'timer.reset' });
  }

  protected next(): void {
    if (this.index() + 1 < this.playlist().length) this.pick(this.index() + 1);
  }

  // -- the playlist's state ------------------------------------------------
  protected embedLabel(song: Song): string {
    const strings = this.t().songs;
    if (song.embeddable === 'ok') return strings.embedOk;
    if (song.embeddable === 'blocked') return strings.embedBlocked;
    return strings.embedUnknown;
  }

  protected rowState(song: Song, index: number): string {
    const strings = this.t().songs;
    if (index === this.index()) return strings.nowPlaying;
    return this.history().find((round) => round.song === song.id)?.played ? strings.played : '';
  }

  protected historyLine(round: SongRound): string {
    const strings = this.t().songs;
    if (!round.played) return strings.notPlayedYet;
    if (round.winners.length === 0) return strings.nobody;
    return round.winners
      .map((winner) => `${winner.team_name} (${this.partWords(winner.parts)})`)
      .join(', ');
  }

  protected partWords(parts: string[]): string {
    const strings = this.t().songs;
    return parts
      .map((part) => (part === 'title' ? strings.titlePart : strings.artistPart))
      .join(' + ');
  }

  protected roundLabel(): string {
    return this.t().songs.round.replace('{n}', String(this.roundNumber()));
  }

  protected songCountLabel(): string {
    return this.t().songs.songCount.replace('{n}', String(this.playlist().length));
  }

  // -- the other screens ---------------------------------------------------
  private heard(message: SessionMessage): void {
    if (message.type === 'state.request' || message.type === 'host.accepted') {
      this.sendState();
      return;
    }
    if (message.type === 'guess.sent') {
      // A phone has answered. Fetch the words rather than trusting the
      // message: what gets marked has to be what the server stored.
      this.loadGuesses();
      return;
    }
    if (message.type === 'error' && message['detail'] === 'not_the_host') {
      this.error.set(this.t().host.notTheHost);
    }
  }

  private announceRound(): void {
    this.socket.send({
      type: 'round.changed',
      round: this.roundNumber(),
      round_count: this.playlist().length,
      song_id: this.song()?.id ?? null,
    });
  }

  private sendState(): void {
    this.socket.send({
      type: 'state.sync',
      phase: this.phase(),
      round: this.roundNumber(),
      round_count: this.playlist().length,
      song_id: this.song()?.id ?? null,
      length_ms: this.lengthMs(),
      elapsed_ms: Math.round(this.watch.read()),
      // Only what the host has chosen to give away.
      revealed_title: this.revealedTitle(),
      revealed_artist: this.revealedArtist(),
      answered: this.guesses().map((guess) => guess.team_name),
      teams: this.teams(),
      lang: this.i18n.lang(),
    });
  }

  private reason(failure: HttpErrorResponse): string {
    const body = failure.error;
    if (body && typeof body === 'object') {
      const anything = Object.values(body as Record<string, unknown>).map(first).find(Boolean);
      if (anything) return anything;
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
