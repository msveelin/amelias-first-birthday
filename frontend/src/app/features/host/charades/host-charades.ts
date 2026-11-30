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

import {
  CATEGORY_CODES,
  CategoryCode,
  CategoryStock,
  Charades,
  Difficulty,
  Outcome,
  Prompt,
  TeamScore,
} from '../../../core/games/charades';
import { CHARADES_SESSION, CharadesPhase } from '../../../core/games/charades-sync';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Stopwatch, formatCountdown } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/** The three round lengths from the design, in milliseconds. */
const LENGTHS = [30_000, 60_000, 90_000];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/** DRF answers with every value in a list, field errors and codes alike. */
function first(value: unknown): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  return typeof value === 'string' ? value : undefined;
}

/**
 * Screen H2 — Strawberry Charades, host controls (FR-H3).
 *
 * The host picks a team, a length and a difficulty, then taps a category. That
 * draws a prompt, sends it to the performer's phone and starts the clock in one
 * move: the design gives this screen no start button, and a round that needs
 * two taps to begin is a round somebody starts late.
 *
 * Every ending writes a round — guessed, missed, skipped or run out of time —
 * so the scoreboard is a record of the party rather than a tally being kept in
 * step by hand.
 *
 * A round can run with no phone claimed. It is worth saying why: a phone can
 * go flat, and a host who can see the prompt themselves can still whisper it
 * and run the round. Refusing to start would be the software deciding the
 * party is over.
 */
@Component({
  selector: 'olb-host-charades',
  templateUrl: './host-charades.html',
  styleUrl: './host-charades.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostCharades implements OnInit, OnDestroy {
  private readonly games = inject(Charades);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();
  private ending: ReturnType<typeof setTimeout> | null = null;

  protected readonly t = this.i18n.t;
  protected readonly lengths = LENGTHS;
  protected readonly difficulties = DIFFICULTIES;
  protected readonly categoryCodes = CATEGORY_CODES;
  protected readonly performer = this.socket.performerName;

  protected readonly teams = signal<TeamScore[]>([]);
  protected readonly turn = signal(0);
  protected readonly lengthMs = signal(60_000);
  protected readonly difficulty = signal<Difficulty>('medium');
  protected readonly stock = signal<CategoryStock[]>([]);
  protected readonly prompt = signal<Prompt | null>(null);
  protected readonly phase = signal<CharadesPhase>('idle');
  protected readonly peeking = signal(false);
  protected readonly lastRoundId = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly team = computed<TeamScore | null>(() => {
    const teams = this.teams();
    return teams.length ? teams[this.turn() % teams.length] : null;
  });

  protected readonly nextTeamName = computed(() => {
    const teams = this.teams();
    return teams.length ? teams[(this.turn() + 1) % teams.length].name : '';
  });

  protected readonly remainingMs = computed(() =>
    Math.max(0, this.lengthMs() - this.watch.elapsedMs()),
  );
  protected readonly clock = computed(() => formatCountdown(this.remainingMs()));
  protected readonly running = computed(() => this.phase() === 'running');

  /** The words the host sees behind "Peek", in the host's own language. */
  protected readonly promptText = computed(() => {
    const prompt = this.prompt();
    if (!prompt) return '';
    return (this.i18n.lang() === 'sw' ? prompt.text_sw : prompt.text_en) || prompt.text_en;
  });

  constructor() {
    // The TV and the phones take their language from here, so a switch has to
    // reach them at once. Untracked, because `sendState` reads most of this
    // screen's state and would otherwise fire on every tick of the game.
    effect(() => {
      this.i18n.lang();
      untracked(() => this.sendState());
    });
  }

  ngOnInit(): void {
    this.socket.join(CHARADES_SESSION, { role: 'host' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.games.teams().subscribe({
      next: (teams) => this.teams.set(teams),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
    this.games.categories().subscribe({
      next: (stock) => this.stock.set(stock),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  ngOnDestroy(): void {
    this.clearEnding();
    this.watch.destroy();
    this.socket.leave();
  }

  // -- how many prompts are left in each category -------------------------
  protected left(category: CategoryCode): number {
    return this.stock().find((row) => row.code === category)?.counts[this.difficulty()] ?? 0;
  }

  protected categoryLabel(category: CategoryCode): string {
    return this.t().charades.categories[category];
  }

  protected time(ms: number): string {
    return formatCountdown(ms);
  }

  /** "Prompt sent to Daudi", or to nobody in particular. */
  protected sentTo(): string {
    const strings = this.t().charades;
    return strings.promptSentTo.replace('{name}', this.performer() ?? strings.phoneWaiting);
  }

  // -- the controls -------------------------------------------------------
  protected setLength(ms: number): void {
    if (this.running()) return; // changing the clock mid-round moves the finish line
    this.lengthMs.set(ms);
  }

  protected setDifficulty(difficulty: Difficulty): void {
    if (this.running()) return;
    this.difficulty.set(difficulty);
  }

  protected pickTeam(index: number): void {
    if (this.running()) return;
    this.turn.set(index);
    this.announceRound();
  }

  /** Tapping a category is what starts a round. */
  protected start(category: CategoryCode): void {
    if (this.running() || !this.team()) return;
    this.error.set(null);

    this.games.draw(category, this.difficulty()).subscribe({
      next: (prompt) => {
        this.prompt.set(prompt);
        this.peeking.set(false);
        this.lastRoundId.set(null);
        this.phase.set('running');
        this.watch.reset();
        this.watch.start();
        this.announceRound();
        this.socket.send({
          type: 'timer.started',
          length_ms: this.lengthMs(),
          elapsed_ms: 0,
        });
        this.sendPrompt();
        this.armEnding();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  protected correct(): void {
    this.finish('correct');
  }

  protected incorrect(): void {
    this.finish('incorrect');
  }

  /**
   * Swap the prompt and keep the clock running.
   *
   * A skip is recorded as its own round, because the performer did spend part
   * of their minute on it, and the scores screen should be able to say so.
   */
  protected skip(): void {
    if (!this.running()) return;
    const category = this.prompt()?.category;
    if (!category) return;

    this.write('skipped', Math.round(this.watch.read()));
    this.games.draw(category, this.difficulty()).subscribe({
      next: (prompt) => {
        this.prompt.set(prompt);
        this.peeking.set(false);
        this.sendPrompt();
      },
      // Nothing left to swap to: the round carries on with the prompt it has,
      // which beats ending somebody's turn because a pile ran dry.
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  protected nextTeam(): void {
    this.clearEnding();
    this.watch.reset();
    this.prompt.set(null);
    this.peeking.set(false);
    this.phase.set('idle');
    this.turn.update((turn) => turn + 1);
    this.announceRound();
    this.socket.send({ type: 'timer.reset' });
  }

  protected togglePeek(): void {
    this.peeking.update((peeking) => !peeking);
  }

  protected undoLastRound(): void {
    const roundId = this.lastRoundId();
    if (roundId === null) return;
    if (!confirm(this.t().charades.confirmUndoRound)) return;

    this.games.undo(roundId).subscribe({
      next: (board) => {
        this.lastRoundId.set(null);
        this.teams.set(board.teams);
        this.announceScores();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  // -- endings ------------------------------------------------------------
  private finish(outcome: Outcome): void {
    if (!this.running()) return;
    const elapsed = Math.round(this.watch.stop());
    this.clearEnding();
    this.phase.set('over');
    this.socket.send({
      type: 'timer.stopped',
      length_ms: this.lengthMs(),
      elapsed_ms: elapsed,
      ran_out: outcome === 'timed_out',
    });
    this.write(outcome, elapsed);
  }

  /** The clock running out ends the round on its own. */
  private armEnding(): void {
    this.clearEnding();
    this.ending = setTimeout(() => this.finish('timed_out'), this.remainingMs());
  }

  private clearEnding(): void {
    if (this.ending !== null) clearTimeout(this.ending);
    this.ending = null;
  }

  private write(outcome: Outcome, elapsedMs: number): void {
    const team = this.team();
    if (!team) return;

    this.games
      .record({
        team: team.id,
        prompt: this.prompt()?.id ?? null,
        performer_name: this.performer() ?? '',
        outcome,
        seconds: Math.round(elapsedMs / 1000),
      })
      .subscribe({
        next: (recorded) => {
          this.lastRoundId.set(recorded.round.id);
          this.teams.set(recorded.teams);
          this.announceScores();
        },
        error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
      });
  }

  // -- what the other screens are told ------------------------------------
  private heard(message: SessionMessage): void {
    if (message.type === 'state.request' || message.type === 'host.accepted') {
      this.sendState();
      return;
    }
    if (message.type === 'performer.claimed') {
      // A phone has just arrived, or come back from a locked screen. Tell it
      // where the game is, and give it the prompt again.
      this.sendState();
      this.sendPrompt();
      return;
    }
    if (message.type === 'error' && message['detail'] === 'not_the_host') {
      this.error.set(this.t().host.notTheHost);
    }
  }

  private announceRound(): void {
    this.socket.send({
      type: 'round.changed',
      team_id: this.team()?.id ?? null,
      team_name: this.team()?.name ?? '',
      performer_name: this.performer() ?? '',
      category: this.prompt()?.category ?? null,
      difficulty: this.difficulty(),
      next_team_name: this.nextTeamName(),
    });
  }

  private announceScores(): void {
    this.socket.send({
      type: 'score.changed',
      teams: this.teams(),
      next_team_name: this.nextTeamName(),
    });
  }

  /** To the performer's phone alone; the server will not deliver it elsewhere. */
  private sendPrompt(): void {
    const prompt = this.prompt();
    if (!prompt) return;
    this.socket.send({
      type: 'prompt.sent',
      text_en: prompt.text_en,
      text_sw: prompt.text_sw,
      category: prompt.category,
      difficulty: prompt.difficulty,
    });
  }

  private sendState(): void {
    this.socket.send({
      type: 'state.sync',
      phase: this.phase(),
      team_id: this.team()?.id ?? null,
      team_name: this.team()?.name ?? '',
      performer_name: this.performer() ?? '',
      // The category and difficulty go to every screen; the words never do.
      category: this.prompt()?.category ?? null,
      difficulty: this.difficulty(),
      length_ms: this.lengthMs(),
      elapsed_ms: Math.round(this.watch.read()),
      ran_out: this.phase() === 'over' && this.remainingMs() === 0,
      teams: this.teams(),
      next_team_name: this.nextTeamName(),
      lang: this.i18n.lang(),
    });
  }

  private reason(failure: HttpErrorResponse): string {
    const strings = this.t().charades;
    const body = failure.error;
    if (body && typeof body === 'object') {
      const code = first((body as Record<string, unknown>)['code']);
      if (code === 'no_prompts') return strings.noPrompts;
      const anything = Object.values(body as Record<string, unknown>).map(first).find(Boolean);
      if (anything) return anything;
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
