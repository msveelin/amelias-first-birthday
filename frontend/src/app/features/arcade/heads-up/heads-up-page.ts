import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  NgZone,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Blips } from '../../../core/games/blips';
import {
  Answer,
  HeadsUpRound,
  Phase,
  ScoringRule,
  TiltReader,
  Word,
  lean,
} from '../../../core/games/heads-up/engine';
import {
  BoardRow,
  CategoryCode,
  CategoryStock,
  Difficulty,
  HeadsUpApi,
  HeadsUpRules,
} from '../../../core/games/heads-up/heads-up';
import { I18n } from '../../../core/i18n/i18n';

/** The player's own name, under the key every other guest screen uses. */
const NAME_KEY = 'olb.name';

/** Which screen of the game is showing. `setup` is A4; `over` is the results. */
type Screen = 'setup' | 'playing' | 'over';

/**
 * iOS 13 and later will not deliver orientation events until the page has
 * asked, and will only let it ask from inside a user gesture. That is why the
 * design's button says "Allow motion & start" rather than "Start": the
 * permission prompt is part of pressing it.
 */
interface MotionPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Screens A4 and A5 — Berry Heads Up.
 *
 * Set up a round, hold the phone to your forehead, tilt down for a word you
 * got and up to pass. One component for all three screens because they are
 * one continuous act and sharing a round object between routes would be a
 * worse version of the same thing.
 *
 * **The tilt is treated as unproven.** The reading it acts on is derived and
 * unit-tested (see `engine.ts`), but nobody has yet held a real phone to a
 * real forehead and checked that down means down. So the buttons the design
 * gives as a fallback are not a fallback here: they are always on screen,
 * always work, and are the path this game is known to be playable on. If the
 * motion sensor turns out to be wrong way round at the party, the game still
 * works.
 *
 * The loop runs **outside the Angular zone**, as the two Phaser games do.
 * Orientation events arrive at 60 Hz on some phones and zone.js patches the
 * listener, so a round inside the zone would run change detection sixty times
 * a second to move a clock that changes ten times less often than that.
 */
@Component({
  selector: 'olb-heads-up-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './heads-up-page.html',
  styleUrl: './heads-up-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeadsUpPage implements OnInit, OnDestroy {
  private readonly api = inject(HeadsUpApi);
  private readonly i18n = inject(I18n);
  private readonly zone = inject(NgZone);

  private readonly blips = new Blips();
  private readonly tilt = new TiltReader();
  private round: HeadsUpRound | null = null;
  private frame = 0;
  private listening = false;
  private readonly onOrientation = (event: DeviceOrientationEvent) => this.tilted(event);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected readonly screen = signal<Screen>('setup');
  protected readonly rule = signal<HeadsUpRules | null>(null);
  protected readonly stock = signal<CategoryStock[]>([]);
  protected readonly loadFailed = signal(false);

  protected readonly category = signal<CategoryCode>('animals');
  protected readonly difficulty = signal<Difficulty>('easy');
  protected readonly seconds = signal(60);
  protected readonly motionDenied = signal(false);
  protected readonly dealing = signal(false);
  protected readonly dealError = signal('');

  // What the playing and results screens read. Mirrored out of the round
  // object into signals, because the round is a plain class and the template
  // is not going to poll it.
  protected readonly phase = signal<Phase>('ready');
  protected readonly word = signal<Word | null>(null);
  protected readonly remainingMs = signal(0);
  protected readonly readyMs = signal(0);
  protected readonly correct = signal(0);
  protected readonly passed = signal(0);
  protected readonly score = signal(0);
  protected readonly got = signal<Word[]>([]);
  protected readonly missed = signal<Word[]>([]);

  protected readonly board = signal<BoardRow[]>([]);
  protected readonly showingBoard = signal(false);
  protected readonly playerName = signal(this.remembered());
  protected readonly asking = signal(false);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly saveError = signal('');

  protected readonly soundOn = signal(this.blips.enabled);
  /** True when the player pressed End round rather than running out of time. */
  protected readonly endedEarly = signal(false);

  protected readonly categories = computed(() => {
    const labels = this.t().headsUp.categories;
    return this.stock().map((row) => ({
      code: row.code,
      label: labels[row.code],
      empty: row.total === 0,
    }));
  });

  protected readonly lengths = computed(() => this.rule()?.roundSeconds ?? [30, 60, 90]);

  /** Typed here rather than written out in the template, so the label lookup
   *  below is a keyed read of the strings and not an `any`. */
  protected readonly levels: Difficulty[] = ['easy', 'medium', 'hard'];

  protected levelLabel(level: Difficulty): string {
    return this.t().headsUp.difficulties[level];
  }

  protected readonly clock = computed(() => {
    const left = Math.max(0, Math.ceil(this.remainingMs() / 1000));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  });

  protected readonly readySeconds = computed(() => Math.ceil(this.readyMs() / 1000));

  protected readonly heading = computed(() => {
    const strings = this.t().headsUp;
    return `${strings.categories[this.category()]} · ${strings.difficulties[this.difficulty()]}`;
  });

  /**
   * The design's "5 correct − 2 passes", with each half counted properly.
   *
   * Two strings rather than one, because either number can be 1 and "1
   * passes" is the sort of thing a guest notices and nobody fixes.
   */
  protected readonly tallyLine = computed(() => {
    const strings = this.t().headsUp;
    const got = this.correct();
    const missed = this.passed();
    const left = got === 1 ? strings.correctOne : strings.correctMany.replace('{n}', String(got));
    const right = missed === 1 ? strings.passOne : strings.passMany.replace('{n}', String(missed));
    return `${left} − ${right}`;
  });

  /** "Time's up!" only when it actually was. */
  protected readonly resultTitle = computed(() =>
    this.endedEarly() ? this.t().headsUp.roundOver : this.t().headsUp.timesUp,
  );

  protected readonly savedLine = computed(() =>
    this.t().headsUp.savedAs.replace('{name}', this.playerName().trim()),
  );

  protected readonly canSave = computed(
    () => this.playerName().trim() !== '' && !this.saving() && !this.saved(),
  );

  ngOnInit(): void {
    this.api.rules().subscribe({
      next: (rule) => this.rule.set(rule),
      error: () => this.loadFailed.set(true),
    });
    this.api.categories().subscribe({
      next: (stock) => this.stock.set(stock),
      error: () => this.loadFailed.set(true),
    });
  }

  ngOnDestroy(): void {
    this.stopLoop();
    this.stopListening();
    this.blips.destroy();
  }

  // -- setup, screen A4 ----------------------------------------------------

  protected pickCategory(code: CategoryCode): void {
    this.category.set(code);
  }

  protected pickDifficulty(level: Difficulty): void {
    this.difficulty.set(level);
  }

  protected pickSeconds(value: number): void {
    this.seconds.set(value);
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected toggleSound(): void {
    this.soundOn.set(this.blips.toggle());
  }

  /**
   * "Allow motion & start".
   *
   * The permission request has to happen inside this handler — iOS will
   * refuse it a tick later, which is what makes asking at page load useless.
   * A refusal is not a failure: the round starts anyway, on the buttons.
   */
  protected async startWithMotion(): Promise<void> {
    await this.askForMotion();
    this.deal();
  }

  protected startWithButtons(): void {
    this.motionDenied.set(true);
    this.deal();
  }

  private async askForMotion(): Promise<void> {
    const api = (window as unknown as { DeviceOrientationEvent?: MotionPermission })
      .DeviceOrientationEvent;
    if (!api) {
      this.motionDenied.set(true);
      return;
    }
    if (typeof api.requestPermission !== 'function') {
      // Android and desktop: no prompt, events simply arrive — or do not,
      // which `tilted` never hearing anything takes care of on its own.
      this.motionDenied.set(false);
      return;
    }
    try {
      const answer = await api.requestPermission();
      this.motionDenied.set(answer !== 'granted');
    } catch {
      this.motionDenied.set(true);
    }
  }

  // -- the round, screen A5 ------------------------------------------------

  private deal(): void {
    this.dealing.set(true);
    this.dealError.set('');
    this.api.deck(this.category(), this.difficulty()).subscribe({
      next: (deck) => {
        this.dealing.set(false);
        this.play(deck.words);
      },
      error: (failure: HttpErrorResponse) => {
        this.dealing.set(false);
        this.dealError.set(this.dealReason(failure));
      },
    });
  }

  private play(words: Word[]): void {
    const rule: ScoringRule = this.rule() ?? { pointsCorrect: 1, pointsPass: -1 };
    this.round = new HeadsUpRound(words, this.seconds(), rule);
    this.tilt.reset();
    this.endedEarly.set(false);
    this.saved.set(false);
    this.asking.set(false);
    this.saveError.set('');
    this.showingBoard.set(false);
    this.screen.set('playing');
    this.mirror();

    this.startListening();
    this.zone.runOutsideAngular(() => {
      this.round!.begin(performance.now());
      this.frame = requestAnimationFrame(() => this.loop());
    });
  }

  /**
   * One frame: move the clock on and publish what changed.
   *
   * The signals are set inside `zone.run` and only when a round actually
   * ends or a visible number moves, so the sixty frames a second this loop
   * runs at do not become sixty rounds of change detection.
   */
  private loop(): void {
    const round = this.round;
    if (!round) return;

    const before = round.status;
    const phase = round.tick(performance.now());
    // Whichever number is actually on screen. During the countdown that is
    // the countdown — the round clock sits still at its full length, so
    // watching only that leaves "3" on screen for the whole three seconds.
    const shown =
      phase === 'ready'
        ? Math.ceil(round.readyMs / 1000)
        : Math.ceil(round.remainingMs / 1000);

    if (phase !== before || shown !== this.lastSecond) {
      this.lastSecond = shown;
      this.zone.run(() => this.mirror());
    }

    if (phase === 'over') {
      this.finish();
      return;
    }
    this.frame = requestAnimationFrame(() => this.loop());
  }

  private lastSecond = -1;

  /** An answer, from a tilt or from a button. They are the same thing. */
  protected answer(answer: Answer): void {
    const round = this.round;
    if (!round || !round.answer(answer)) return;
    this.blips.play(answer === 'correct' ? 'gotit' : 'passed');
    this.mirror();
    if (round.status === 'over') this.finish();
  }

  protected endRound(): void {
    this.endedEarly.set(true);
    this.round?.stop();
    this.finish();
  }

  private finish(): void {
    this.stopLoop();
    this.stopListening();
    const round = this.round;
    if (!round) return;
    this.zone.run(() => {
      this.mirror();
      this.screen.set('over');
      this.blips.play('timeup');
      const name = this.playerName().trim();
      if (name) this.send(name);
      else this.askForAName();
    });
  }

  /** Copy the round's state into the signals the template reads. */
  private mirror(): void {
    const round = this.round;
    if (!round) return;
    this.phase.set(round.status);
    this.word.set(round.word);
    this.remainingMs.set(round.remainingMs);
    this.readyMs.set(round.readyMs);
    this.correct.set(round.correct);
    this.passed.set(round.passed);
    this.score.set(round.score);
    this.got.set(round.got());
    this.missed.set(round.missed());
  }

  // -- the phone's own sensor ----------------------------------------------

  private startListening(): void {
    if (this.listening || this.motionDenied()) return;
    this.listening = true;
    // Outside the zone: these arrive at up to 60 Hz and almost all of them
    // say nothing has happened.
    this.zone.runOutsideAngular(() =>
      window.addEventListener('deviceorientation', this.onOrientation),
    );
  }

  private stopListening(): void {
    if (!this.listening) return;
    this.listening = false;
    window.removeEventListener('deviceorientation', this.onOrientation);
  }

  private tilted(event: DeviceOrientationEvent): void {
    if (event.beta === null || event.gamma === null) return;
    const answer = this.tilt.read(lean(event.beta, event.gamma));
    if (!answer) return;
    this.zone.run(() => this.answer(answer));
  }

  private stopLoop(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.lastSecond = -1;
  }

  // -- the results screen --------------------------------------------------

  protected again(): void {
    this.screen.set('setup');
    this.round = null;
  }

  protected showBoard(): void {
    this.showingBoard.set(true);
    this.api.board().subscribe({
      next: (result) => this.board.set(result.board),
      error: () => undefined,
    });
  }

  protected hideBoard(): void {
    this.showingBoard.set(false);
  }

  protected changeName(): void {
    this.asking.set(true);
    this.saved.set(false);
    this.playerName.set('');
  }

  protected save(): void {
    const name = this.playerName().trim();
    if (!name || this.saving()) return;
    this.remember(name);
    this.send(name);
  }

  private askForAName(): void {
    this.asking.set(true);
    this.api.board().subscribe({
      next: (result) => this.board.set(result.board),
      error: () => undefined,
    });
  }

  private send(name: string): void {
    this.saving.set(true);
    this.saveError.set('');
    this.api
      .save(
        name,
        this.category(),
        this.difficulty(),
        this.seconds(),
        this.correct(),
        this.passed(),
        this.score(),
      )
      .subscribe({
        next: (result) => {
          this.saving.set(false);
          this.saved.set(true);
          this.asking.set(false);
          this.board.set(result.board);
        },
        error: (failure: HttpErrorResponse) => {
          this.saving.set(false);
          this.asking.set(true);
          this.saveError.set(this.reason(failure));
        },
      });
  }

  // -- plumbing ------------------------------------------------------------

  private dealReason(failure: HttpErrorResponse): string {
    const body = failure.error as Record<string, unknown> | null;
    const raw = body?.['code'];
    const code = Array.isArray(raw) ? String(raw[0]) : String(raw ?? '');
    return code === 'no_words' ? this.t().headsUp.noWords : this.t().headsUp.trouble;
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

  private remembered(): string {
    try {
      return localStorage.getItem(NAME_KEY) ?? '';
    } catch {
      return '';
    }
  }

  private remember(name: string): void {
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {
      // ignore
    }
  }
}
