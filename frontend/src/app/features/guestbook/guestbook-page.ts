import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { I18n } from '../../core/i18n/i18n';
import { Keepsakes, Note } from '../../core/keepsakes/keepsakes';
import { GuestHeader } from '../../shared/guest-header/guest-header';

const NAME_KEY = 'olb.name';

/** The angles keepsake cards tilt to, from the design handoff. */
const TILTS = [-1, 1, -0.5, 1.5, -1.2, 0.8];

/**
 * Screen W6 — the guestbook (FR-W8).
 *
 * A form at the top, then the notes as slightly tilted cards in the
 * handwriting face. A guest signs it once and reads everybody else's.
 *
 * **A note does not appear when it is sent.** It goes to the approval queue
 * and shows up on this page when an admin has read it, which is the rule for
 * every guest submission on this site. The screen says so rather than
 * quietly doing nothing, because a note that vanishes reads as a bug and
 * invites a second attempt.
 */
@Component({
  selector: 'olb-guestbook-page',
  imports: [FormsModule, GuestHeader],
  templateUrl: './guestbook-page.html',
  styleUrl: './guestbook-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestbookPage implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;

  protected readonly notes = signal<Note[]>([]);
  protected readonly loaded = signal(false);

  protected readonly name = signal(this.remembered());
  protected readonly message = signal('');
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');

  protected readonly canSign = computed(
    () => this.name().trim() !== '' && this.message().trim() !== '' && !this.sending(),
  );

  protected readonly tilts = TILTS;

  ngOnInit(): void {
    this.load();
  }

  protected tiltFor(index: number): number {
    return TILTS[index % TILTS.length];
  }

  protected sign(): void {
    const name = this.name().trim();
    const message = this.message().trim();
    if (!name || !message || this.sending()) return;

    this.sending.set(true);
    this.error.set('');
    this.remember(name);

    this.api.sign(name, message).subscribe({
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

  private load(): void {
    this.api.guestbook().subscribe({
      next: (notes) => {
        this.notes.set(notes);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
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
