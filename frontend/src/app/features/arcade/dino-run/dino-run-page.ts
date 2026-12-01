import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { BestToday, BoardRow, DinoRunApi } from '../../../core/games/dino-run/dino-run';
import { RunSummary, ScoringRule } from '../../../core/games/dino-run/engine';
import { DinoRunner, RunnerHooks } from '../../../core/games/dino-run/runner';
import { Blip, Blips } from '../../../core/games/blips';
import { I18n } from '../../../core/i18n/i18n';

/**
 * The player's own name, under the key every other screen uses.
 *
 * Shared with Berry Match and with the gallery (FR-W6) to come. It is why this
 * screen can follow the design and have no name field on the game-over sheet:
 * by the time somebody is running in the garden they have usually typed their
 * name once already, and asking again at the end of every run would be a
 * nuisance at a party. If it is not known, the field appears.
 */
const NAME_KEY = 'olb.name';

/**
 * A score with its thousands grouped: the design's "1,284" and "2,010".
 *
 * A one-line helper rather than Angular's `DecimalPipe`, which would pull the
 * framework's number formatting into the bundle every page of this site
 * downloads in order to put commas in on one screen. The locale is fixed
 * rather than the device's for a reason of its own: two phones side by side at
 * the same party should not write the same score two different ways, and both
 * of the site's languages group in threes with a comma.
 */
const groupDigits = (value: number): string => value.toLocaleString('en-US');

/**
 * The keys that jump, for a player who is not using a touchscreen.
 *
 * `ArrowUp` is the one that always works, whatever has the focus. See
 * `onKey` for why the other two cannot be.
 */
const JUMP_KEYS = ['Space', 'ArrowUp', 'Enter'];

/**
 * Screen A3 — Berry Dino Run (SRS delivery step 8).
 *
 * The garden is the Phaser canvas and nothing else is: the two HUD pills, the
 * sound switch and the game-over sheet are the page's, which is what the
 * design draws. The rules are in `core/games/dino-run/engine.ts`, where they
 * can be tested, and the scoring rule itself comes from the server.
 *
 * Phaser is created **outside the Angular zone**, as on screen A2: its loop
 * runs on requestAnimationFrame, which zone.js patches, so a game built inside
 * the zone would run change detection sixty times a second. The runner reports
 * back through hooks that step into the zone only long enough to set a signal,
 * and only about ten times a second — see `REPORT_EVERY_MS` in `runner.ts`.
 */
@Component({
  selector: 'olb-dino-run-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './dino-run-page.html',
  styleUrl: './dino-run-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DinoRunPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(DinoRunApi);
  private readonly i18n = inject(I18n);
  private readonly zone = inject(NgZone);

  /** Where Phaser mounts its canvas. */
  private readonly garden = viewChild.required<ElementRef<HTMLElement>>('garden');

  private readonly blips = new Blips();
  private runner: DinoRunner | null = null;
  private viewReady = false;

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected readonly rule = signal<ScoringRule | null>(null);
  protected readonly loadFailed = signal(false);

  protected readonly score = signal(0);
  protected readonly strawberries = signal(0);
  protected readonly golden = signal(0);
  protected readonly running = signal(false);
  protected readonly soundOn = signal(this.blips.enabled);

  protected readonly summary = signal<RunSummary | null>(null);
  protected readonly board = signal<BoardRow[]>([]);
  protected readonly bestToday = signal<BestToday | null>(null);
  protected readonly showingBoard = signal(false);

  protected readonly playerName = signal(this.rememberedName());
  protected readonly asking = signal(false);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly over = computed(() => this.summary() !== null);

  /** For the template; see the note on `groupDigits`. */
  protected readonly grouped = groupDigits;

  protected readonly resultTitle = computed(() =>
    this.summary()?.endedBy === 'basket'
      ? this.t().arcade.dino.endedBasket
      : this.t().arcade.dino.endedMushroom,
  );

  /** The design's one line: "23 strawberries · 1 golden · Best today 2,010 (Daudi)". */
  protected readonly statsLine = computed(() => {
    const dino = this.t().arcade.dino;
    const run = this.summary();
    const today = this.bestToday();
    const picked = run?.strawberries ?? 0;
    const parts = [
      picked === 1 ? dino.berryOne : dino.berries.replace('{n}', String(picked)),
    ];
    if ((run?.golden ?? 0) > 0) {
      parts.push(dino.andGolden.replace('{n}', String(run?.golden ?? 0)));
    }
    if (today) {
      parts.push(
        dino.bestToday
          .replace('{score}', groupDigits(today.score))
          .replace('{name}', today.player_name),
      );
    }
    return parts.join(' · ');
  });

  protected readonly savedLine = computed(() =>
    this.t().arcade.dino.savedAs.replace('{name}', this.playerName().trim()),
  );

  protected readonly canSave = computed(
    () => this.playerName().trim() !== '' && !this.saving() && !this.saved(),
  );

  ngOnInit(): void {
    this.api.rules().subscribe({
      next: (rule) => {
        this.rule.set(rule);
        this.startIfReady();
      },
      error: () => this.loadFailed.set(true),
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.startIfReady();
  }

  ngOnDestroy(): void {
    this.runner?.destroy();
    this.runner = null;
    this.blips.destroy();
  }

  /**
   * The keyboard path, which Berry Match does not have.
   *
   * Handled here rather than by Phaser, so that the page's own controls keep
   * their ordinary behaviour — and the rule for that is finer than "ignore
   * anything focused". The space bar has to type a space in the name field
   * and has to press a focused button, which is why `ArrowUp` jumps whatever
   * is focused: tap the language switch and that button keeps the focus, so a
   * player who could only jump with the space bar would find themselves
   * switching language every time they tried.
   */
  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (!JUMP_KEYS.includes(event.code) || this.over()) return;

    const tag = (event.target as HTMLElement | null)?.tagName ?? '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (['BUTTON', 'A'].includes(tag) && event.code !== 'ArrowUp') return;

    event.preventDefault();
    this.runner?.jump();
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected toggleSound(): void {
    this.soundOn.set(this.blips.toggle());
    if (this.soundOn()) this.blips.play('tap');
  }

  protected again(): void {
    this.start();
  }

  protected showBoard(): void {
    this.showingBoard.set(true);
  }

  protected hideBoard(): void {
    this.showingBoard.set(false);
  }

  /** "Not you?" — put the field back so somebody else can claim the run. */
  protected changeName(): void {
    this.asking.set(true);
    this.saved.set(false);
    this.playerName.set('');
  }

  protected save(): void {
    const run = this.summary();
    const name = this.playerName().trim();
    if (!run || !name || this.saving()) return;
    this.rememberName(name);
    this.send(name, run);
  }

  // -- the garden ----------------------------------------------------------

  private startIfReady(): void {
    if (this.viewReady && this.rule()) this.start();
  }

  private start(): void {
    const rule = this.rule();
    if (!rule) return;

    this.runner?.destroy();
    this.score.set(0);
    this.strawberries.set(0);
    this.golden.set(0);
    this.running.set(false);
    this.summary.set(null);
    this.showingBoard.set(false);
    this.asking.set(false);
    this.saved.set(false);
    this.saveError.set(null);

    // Outside the zone: see the note on the class.
    this.zone.runOutsideAngular(() => {
      this.runner = new DinoRunner(this.garden().nativeElement, rule, this.hooks());
    });
  }

  private hooks(): RunnerHooks {
    const inZone = (work: () => void) => this.zone.run(work);

    return {
      changed: (state) =>
        inZone(() => {
          this.score.set(state.score);
          this.strawberries.set(state.strawberries);
          this.golden.set(state.golden);
        }),

      blip: (blip: Blip) => this.blips.play(blip),

      began: () => inZone(() => this.running.set(true)),

      finished: (run) =>
        inZone(() => {
          this.summary.set(run);
          const name = this.playerName().trim();
          // A name the phone already knows is the design's sheet: no field,
          // the run simply goes on the board. Otherwise ask for one.
          if (name) this.send(name, run);
          else this.askForAName();
        }),
    };
  }

  private askForAName(): void {
    this.asking.set(true);
    this.api.board().subscribe({
      next: (result) => {
        this.board.set(result.board);
        this.bestToday.set(result.best_today);
      },
      error: () => undefined, // the sheet is still worth showing
    });
  }

  private send(name: string, run: RunSummary): void {
    this.saving.set(true);
    this.saveError.set(null);

    this.api.save(name, run).subscribe({
      next: (result) => {
        this.saving.set(false);
        this.saved.set(true);
        this.asking.set(false);
        this.board.set(result.board);
        this.bestToday.set(result.best_today);
      },
      error: (failure: HttpErrorResponse) => {
        this.saving.set(false);
        this.asking.set(true);
        this.saveError.set(this.reason(failure));
      },
    });
  }

  // -- what the phone remembers -------------------------------------------

  private rememberedName(): string {
    try {
      return localStorage.getItem(NAME_KEY) ?? '';
    } catch {
      return '';
    }
  }

  private rememberName(name: string): void {
    try {
      localStorage.setItem(NAME_KEY, name);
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
