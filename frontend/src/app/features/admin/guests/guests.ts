import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, switchMap } from 'rxjs';

import { I18n } from '../../../core/i18n/i18n';
import { GUEST_GROUPS, Guest, GuestDraft, GuestGroup, Guests } from '../guest-api';

const EMPTY_DRAFT: GuestDraft = { name: '', group: 'family', note: '' };

/** DRF answers with every value in a list, field errors and codes alike. */
function first(value: unknown): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  return typeof value === 'string' ? value : undefined;
}

/**
 * The guest list, screen AD2 (FR-A2).
 *
 * The list is the gate on the gallery (FR-W6), so the thing to get right is
 * the name: a clash is refused by the server with an explanation, which this
 * screen shows verbatim rather than replacing with "invalid".
 *
 * No RSVP column — the design dropped invitations and RSVP entirely.
 */
@Component({
  selector: 'olb-admin-guests',
  imports: [FormsModule],
  templateUrl: './guests.html',
  styleUrl: './guests.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminGuests implements OnInit {
  private readonly guests = inject(Guests);
  private readonly i18n = inject(I18n);
  private readonly searches = new Subject<string>();

  protected readonly t = this.i18n.t;
  protected readonly groups = GUEST_GROUPS;

  protected readonly rows = signal<Guest[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly search = signal('');

  /** `'new'` while adding, an id while editing a row, null otherwise. */
  protected readonly editing = signal<number | 'new' | null>(null);
  protected readonly draft = signal<GuestDraft>({ ...EMPTY_DRAFT });
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.searches
      .pipe(
        debounceTime(250),
        switchMap((term) => this.guests.list(term)),
      )
      .subscribe({
        next: (page) => {
          this.rows.set(page.results);
          this.total.set(page.count);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });

    this.reload();
  }

  protected groupLabel(group: GuestGroup): string {
    return this.t().admin.groups[group];
  }

  protected onSearch(term: string): void {
    this.search.set(term);
    this.loading.set(true);
    this.searches.next(term);
  }

  protected startAdd(): void {
    this.error.set(null);
    this.draft.set({ ...EMPTY_DRAFT });
    this.editing.set('new');
  }

  protected startEdit(guest: Guest): void {
    this.error.set(null);
    this.draft.set({ name: guest.name, group: guest.group, note: guest.note });
    this.editing.set(guest.id);
  }

  protected cancel(): void {
    this.editing.set(null);
    this.error.set(null);
  }

  protected patchDraft(changes: Partial<GuestDraft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  protected save(): void {
    const editing = this.editing();
    if (editing === null) return;

    const draft = this.draft();
    const request =
      editing === 'new' ? this.guests.create(draft) : this.guests.update(editing, draft);

    request.subscribe({
      next: () => {
        this.editing.set(null);
        this.error.set(null);
        this.reload();
      },
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  protected remove(guest: Guest): void {
    if (!confirm(this.t().admin.confirmRemove + '\n\n' + guest.name)) return;
    this.guests.remove(guest.id).subscribe({
      next: () => this.reload(),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  private reload(): void {
    this.searches.next(this.search());
  }

  /**
   * Turns a rejection into a sentence in the language on screen.
   *
   * The server sends a `code` for anything it expects the dashboard to
   * phrase, so nothing user-facing arrives already written in English
   * (NFR-15). Anything unexpected falls back to the server's own words,
   * which is still better than "something went wrong".
   */
  private reason(failure: HttpErrorResponse): string {
    const body = failure.error;
    if (body && typeof body === 'object') {
      if (first(body.code) === 'duplicate_name') {
        return this.t().admin.duplicateName.replace('{name}', first(body.clashes_with) ?? '');
      }
      const anything = Object.values(body as Record<string, unknown>).map(first).find(Boolean);
      if (anything) return anything;
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
