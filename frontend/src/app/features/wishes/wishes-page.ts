import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { I18n } from '../../core/i18n/i18n';
import { Keepsakes, Note } from '../../core/keepsakes/keepsakes';
import { GuestHeader } from '../../shared/guest-header/guest-header';

const NAME_KEY = 'olb.name';

/** Tilts and card colours, alternating as the design's wall does. */
const TILTS = [-1.5, 1, 1.2, -1, -0.6, 1.4];

/**
 * Screen W8 — birthday wishes (FR-W10).
 *
 * A line each, on a two-column wall of tilted cards. The design draws this
 * screen *after* sending, with the sage confirmation card at the top, which
 * is the state this component spends most of its life in: a guest writes one
 * wish and then reads everyone else's.
 */
@Component({
  selector: 'olb-wishes-page',
  imports: [FormsModule, GuestHeader],
  templateUrl: './wishes-page.html',
  styleUrl: './wishes-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WishesPage implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;

  protected readonly wishes = signal<Note[]>([]);
  protected readonly loaded = signal(false);

  protected readonly name = signal(this.remembered());
  protected readonly message = signal('');
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');

  protected readonly canSend = computed(
    () => this.name().trim() !== '' && this.message().trim() !== '' && !this.sending(),
  );

  ngOnInit(): void {
    this.api.wishes().subscribe({
      next: (wishes) => {
        this.wishes.set(wishes);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }

  protected tiltFor(index: number): number {
    return TILTS[index % TILTS.length];
  }

  /** Every other card is pink, as the design's wall alternates. */
  protected pinkAt(index: number): boolean {
    return index % 2 === 1;
  }

  protected send(): void {
    const name = this.name().trim();
    const message = this.message().trim();
    if (!name || !message || this.sending()) return;

    this.sending.set(true);
    this.error.set('');
    this.remember(name);

    this.api.wish(name, message).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
        this.message.set('');
      },
      error: (failure: HttpErrorResponse) => {
        this.sending.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  private reason(failure: HttpErrorResponse): string {
    const strings = this.t().keepsakes;
    const body = failure.error as Record<string, unknown> | null;
    const raw = body?.['code'];
    const code = Array.isArray(raw) ? String(raw[0]) : typeof raw === 'string' ? raw : '';
    if (code === 'name_missing') return strings.nameMissing;
    if (code === 'message_missing') return strings.messageMissing;
    return strings.trouble;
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
