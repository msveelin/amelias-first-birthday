import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { BerryMatchApi, BoardRow, Level } from '../../../core/games/berry-match/berry-match';
import { BerryMatchBoard, BoardHooks } from '../../../core/games/berry-match/board';
import { GameStatus } from '../../../core/games/berry-match/engine';
import { Blip, Blips } from '../../../core/games/blips';
import { I18n } from '../../../core/i18n/i18n';

/** Remembered on the phone, so a second visit does not start at level one. */
const LEVEL_KEY = 'olb.berry.level';

/**
 * The player's own name, shared with every other screen that asks for it.
 *
 * A guest's name is already the key to their gallery (FR-W6), and being asked
 * for it once per game would be tiresome at a party.
 */
const NAME_KEY = 'olb.name';

/** How long the design's chain toast stays up. */
const TOAST_MS = 1300;

/**
 * Screen A2 — Berry Match (SRS delivery step 7).
 *
 * The tray is the Phaser canvas and nothing else is: the dark HUD, the
 * legend pills, the chain toast and the results sheet are all here, in the
 * page, which is what the design draws. That split is also why this file has
 * no game rules in it — those are in `core/games/berry-match/engine.ts`, where
 * they can be tested.
 *
 * Phaser is created **outside the Angular zone**. Its render loop runs on
 * requestAnimationFrame, which zone.js patches, so a game created inside the
 * zone would run change detection sixty times a second for a page whose
 * numbers change a few times a move. The board reports back through hooks
 * that step into the zone for exactly as long as it takes to set a signal.
 */
@Component({
  selector: 'olb-berry-match-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './berry-match-page.html',
  styleUrl: './berry-match-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BerryMatchPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(BerryMatchApi);
  private readonly i18n = inject(I18n);
  private readonly zone = inject(NgZone);

  /** Where Phaser mounts its canvas. */
  private readonly tray = viewChild.required<ElementRef<HTMLElement>>('tray');

  private readonly blips = new Blips();
  private board: BerryMatchBoard | null = null;
  private viewReady = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected readonly levels = signal<Level[]>([]);
  protected readonly level = signal<Level | null>(null);
  protected readonly loadFailed = signal(false);

  protected readonly score = signal(0);
  protected readonly movesLeft = signal(0);
  protected readonly progress = signal(0);
  protected readonly status = signal<GameStatus>('playing');
  protected readonly toast = signal('');
  protected readonly shuffled = signal(false);
  protected readonly soundOn = signal(this.blips.enabled);

  protected readonly playerName = signal(this.rememberedName());
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly bestRuns = signal<BoardRow[]>([]);

  protected readonly over = computed(() => this.status() !== 'playing');
  protected readonly won = computed(() => this.status() === 'won');

  protected readonly levelLabel = computed(() =>
    this.t().arcade.level.replace('{n}', String(this.level()?.number ?? 1).padStart(2, '0')),
  );
  protected readonly goal = computed(() => this.level()?.goal ?? 0);
  protected readonly barWidth = computed(() => `${Math.round(this.progress() * 100)}%`);

  protected readonly resultTitle = computed(() =>
    this.won()
      ? this.t().arcade.levelDone.replace('{n}', String(this.level()?.number ?? 1))
      : this.t().arcade.outOfMoves,
  );

  /** The level after this one, if the owner has set one up. */
  protected readonly nextLevel = computed<Level | null>(() => {
    const here = this.level();
    if (!here) return null;
    return this.levels().find((other) => other.number === here.number + 1) ?? null;
  });

  protected readonly canSave = computed(
    () => this.playerName().trim() !== '' && !this.saving() && !this.saved(),
  );

  constructor() {
    // The toast is written in whichever language is on screen, so a switch
    // mid-cascade must not leave the last one in the other language.
    effect(() => {
      this.lang();
      this.toast.set('');
    });
  }

  ngOnInit(): void {
    this.api.levels().subscribe({
      next: (levels) => {
        this.levels.set(levels);
        this.level.set(this.pick(levels));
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
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.board?.destroy();
    this.board = null;
    this.blips.destroy();
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected toggleSound(): void {
    this.soundOn.set(this.blips.toggle());
    if (this.soundOn()) this.blips.play('tap');
  }

  /** Same level again. */
  protected again(): void {
    this.start();
  }

  protected onwards(): void {
    const next = this.nextLevel();
    if (!next) return;
    this.level.set(next);
    this.remember(next.number);
    this.start();
  }

  protected save(): void {
    const level = this.level();
    const name = this.playerName().trim();
    if (!level || !name || this.saving()) return;

    this.saving.set(true);
    this.saveError.set(null);
    this.rememberName(name);

    this.api
      .save({
        player_name: name,
        level: level.id,
        score: this.score(),
        moves_used: level.moves - this.movesLeft(),
        reached_goal: this.won(),
      })
      .subscribe({
        next: (result) => {
          this.saving.set(false);
          this.saved.set(true);
          this.bestRuns.set(result.board);
        },
        error: (failure: HttpErrorResponse) => {
          this.saving.set(false);
          this.saveError.set(this.reason(failure));
        },
      });
  }

  // -- the board -----------------------------------------------------------

  private startIfReady(): void {
    if (this.viewReady && this.level()) this.start();
  }

  private start(): void {
    const level = this.level();
    if (!level) return;

    this.board?.destroy();
    this.score.set(0);
    this.movesLeft.set(level.moves);
    this.progress.set(0);
    this.status.set('playing');
    this.toast.set('');
    this.shuffled.set(false);
    this.saved.set(false);
    this.saveError.set(null);
    this.bestRuns.set([]);

    // Outside the zone: see the note on the class.
    this.zone.runOutsideAngular(() => {
      this.board = new BerryMatchBoard(this.tray().nativeElement, level, this.hooks());
    });
  }

  private hooks(): BoardHooks {
    const inZone = (work: () => void) => this.zone.run(work);

    return {
      changed: (state) =>
        inZone(() => {
          this.score.set(state.score);
          this.movesLeft.set(state.movesLeft);
          this.progress.set(state.progress);
        }),

      chain: (chain, points) =>
        inZone(() => {
          // The design's toast is about a cascade. The first clear of a move
          // is not one, and a toast on every single swap would never be off.
          if (chain < 2) return;
          this.showToast(
            this.t()
              .arcade.chainToast.replace('{n}', String(chain))
              .replace('{points}', String(points)),
          );
        }),

      blip: (blip: Blip) => this.blips.play(blip),

      shuffled: () =>
        inZone(() => {
          this.shuffled.set(true);
          setTimeout(() => this.zone.run(() => this.shuffled.set(false)), 2200);
        }),

      finished: (status) =>
        inZone(() => {
          this.status.set(status);
          this.toast.set('');
          // Fetch the board the run is about to join, so the sheet can show
          // the player where they landed before they decide to save.
          const level = this.level();
          if (level) {
            this.api.board(level.number).subscribe({
              next: (result) => this.bestRuns.set(result.board),
              error: () => undefined, // the sheet is still worth showing
            });
          }
        }),
    };
  }

  private showToast(text: string): void {
    this.toast.set(text);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.zone.run(() => this.toast.set('')), TOAST_MS);
  }

  // -- what the phone remembers -------------------------------------------

  /** The level this phone got to, or the first one. */
  private pick(levels: Level[]): Level | null {
    if (levels.length === 0) return null;
    let wanted = 1;
    try {
      const saved = Number(localStorage.getItem(LEVEL_KEY));
      if (Number.isInteger(saved) && saved > 0) wanted = saved;
    } catch {
      // storage blocked; start at the beginning
    }
    return levels.find((level) => level.number === wanted) ?? levels[0];
  }

  private remember(levelNumber: number): void {
    try {
      localStorage.setItem(LEVEL_KEY, String(levelNumber));
    } catch {
      // ignore
    }
  }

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
