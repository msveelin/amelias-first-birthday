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

import { CategoryCode, Difficulty } from '../../../core/games/charades';
import { CHARADES_SESSION, CharadesPhase } from '../../../core/games/charades-sync';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { Stopwatch, formatCountdown } from '../../../core/games/stopwatch';
import { I18n } from '../../../core/i18n/i18n';

/** Remembered so a phone that locks and wakes does not have to be told again. */
const NAME_KEY = 'olb.performer';

interface HeldPrompt {
  text_en: string;
  text_sw: string;
  category: CategoryCode;
  difficulty: Difficulty;
}

/**
 * Screen A7 — the performer's phone (FR-H3).
 *
 * A guest's own phone, so there is no sign-in: it says who is holding it and
 * claims the performer role, and the server then addresses the prompt to this
 * connection alone.
 *
 * Only one phone holds the role at a time, so a second claim takes it. That is
 * deliberate, and it is also the safeguard: a claim puts its name on the host's
 * screen, so a guest who grabs the prompts to cheat announces themselves to the
 * person running the game.
 *
 * The claimed name is kept on the device and re-claimed on every heartbeat, so
 * a screen that locks mid-round comes back holding its prompt rather than
 * having quietly handed it over.
 *
 * Dark, large type, and a line telling the performer to hide the screen: this
 * is read at arm's length in a garden while people shout guesses.
 */
@Component({
  selector: 'olb-play-charades',
  imports: [FormsModule],
  templateUrl: './play-charades.html',
  styleUrl: './play-charades.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayCharades implements OnInit, OnDestroy {
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  private readonly watch = new Stopwatch();

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  protected readonly hostHere = this.socket.partnerPresent;

  protected readonly name = signal(this.remembered());
  protected readonly draft = signal(this.remembered());
  protected readonly claimed = signal(false);
  /** Another phone has taken the role from this one. */
  protected readonly displaced = signal(false);

  protected readonly phase = signal<CharadesPhase>('idle');
  protected readonly teamName = signal('');
  protected readonly lengthMs = signal(60_000);
  protected readonly ranOut = signal(false);
  protected readonly prompt = signal<HeldPrompt | null>(null);

  protected readonly remainingMs = computed(() =>
    Math.max(0, this.lengthMs() - this.watch.elapsedMs()),
  );
  protected readonly clock = computed(() => formatCountdown(this.remainingMs()));

  /** The prompt in this phone's own language, falling back to English. */
  protected readonly words = computed(() => {
    const prompt = this.prompt();
    if (!prompt) return '';
    return (this.lang() === 'sw' ? prompt.text_sw : prompt.text_en) || prompt.text_en;
  });

  protected readonly tag = computed(() => {
    const prompt = this.prompt();
    if (!prompt) return '';
    const strings = this.t().charades;
    return `${strings.categories[prompt.category]} · ${strings.difficulties[prompt.difficulty]}`;
  });

  protected readonly greeting = computed(() =>
    this.t().charades.yourTurn.replace('{name}', this.name()),
  );

  ngOnInit(): void {
    this.socket.join(CHARADES_SESSION, { role: 'performer' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    // A name already on this device means this phone was the performer before
    // it was locked or reloaded, so it takes the role straight back.
    if (this.name()) this.socket.claimAs(this.name());
  }

  ngOnDestroy(): void {
    this.watch.destroy();
    this.socket.leave();
  }

  protected claim(): void {
    const name = this.draft().trim().replace(/\s+/g, ' ');
    if (!name) return;
    this.name.set(name);
    this.remember(name);
    this.displaced.set(false);
    this.socket.claimAs(name);
  }

  protected startOver(): void {
    this.name.set('');
    this.claimed.set(false);
    this.prompt.set(null);
    this.socket.release();
    this.remember('');
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  private heard(message: SessionMessage): void {
    switch (message.type) {
      case 'performer.accepted':
        this.claimed.set(true);
        this.displaced.set(false);
        break;

      case 'performer.claimed':
        // Somebody else's claim reached this phone, which means the role has
        // moved. Said plainly, because the prompt will stop arriving.
        if (String(message['name'] ?? '') !== this.name()) {
          this.displaced.set(true);
          this.claimed.set(false);
          this.prompt.set(null);
          // Stop asking for it back on every heartbeat, or the two phones
          // trade the role between them until somebody puts one down.
          this.socket.release();
        }
        break;

      case 'prompt.sent':
        this.prompt.set({
          text_en: String(message['text_en'] ?? ''),
          text_sw: String(message['text_sw'] ?? ''),
          category: message['category'] as CategoryCode,
          difficulty: message['difficulty'] as Difficulty,
        });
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
        this.prompt.set(null);
        this.watch.reset();
        break;

      case 'round.changed':
        this.teamName.set(String(message['team_name'] ?? ''));
        break;

      case 'state.sync':
        this.applyState(message);
        break;

      default:
        break;
    }
  }

  private applyState(message: SessionMessage): void {
    const phase = String(message['phase'] ?? 'idle') as CharadesPhase;
    const elapsed = Number(message['elapsed_ms'] ?? 0);

    this.phase.set(phase);
    this.teamName.set(String(message['team_name'] ?? ''));
    this.lengthMs.set(Number(message['length_ms'] ?? 60_000));
    this.ranOut.set(message['ran_out'] === true);

    if (phase === 'running') this.watch.resumeFrom(elapsed);
    else if (elapsed > 0) this.watch.settle(elapsed);
    else this.watch.reset();

    // The language is this guest's own choice here, not the host's: they are
    // holding the phone and there is a switch on the screen.
  }

  private remembered(): string {
    try {
      return localStorage.getItem(NAME_KEY) ?? '';
    } catch {
      return ''; // storage blocked; the name just has to be typed again
    }
  }

  private remember(name: string): void {
    try {
      if (name) localStorage.setItem(NAME_KEY, name);
      else localStorage.removeItem(NAME_KEY);
    } catch {
      // ignore
    }
  }
}
