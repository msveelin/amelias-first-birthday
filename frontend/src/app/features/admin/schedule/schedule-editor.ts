import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Schedule, ScheduleDraft, ScheduleItem } from '../../../core/event/schedule';
import { I18n } from '../../../core/i18n/i18n';

const EMPTY: ScheduleDraft = {
  at: '',
  position: 0,
  title_en: '',
  title_sw: '',
  description_en: '',
  description_sw: '',
};

/**
 * The schedule editor, inside the dashboard's "Event & schedule" section.
 *
 * Both languages sit side by side in one row rather than behind a tab, so the
 * owner can see at a glance which lines still have no Swahili — the guest page
 * falls back to English, which is easy to miss if the two are never shown
 * together.
 */
@Component({
  selector: 'olb-admin-schedule-editor',
  imports: [FormsModule],
  templateUrl: './schedule-editor.html',
  styleUrl: './schedule-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminScheduleEditor implements OnInit {
  private readonly schedule = inject(Schedule);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly rows = signal<ScheduleItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly editing = signal<number | 'new' | null>(null);
  protected readonly draft = signal<ScheduleDraft>({ ...EMPTY });
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.reload();
  }

  protected startAdd(): void {
    this.error.set(null);
    this.draft.set({ ...EMPTY });
    this.editing.set('new');
  }

  protected startEdit(item: ScheduleItem): void {
    this.error.set(null);
    const { id: _ignored, ...draft } = item;
    this.draft.set(draft);
    this.editing.set(item.id);
  }

  protected cancel(): void {
    this.editing.set(null);
    this.error.set(null);
  }

  protected patch(changes: Partial<ScheduleDraft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  protected save(): void {
    const editing = this.editing();
    if (editing === null) return;

    const draft = this.draft();
    const request =
      editing === 'new' ? this.schedule.create(draft) : this.schedule.update(editing, draft);

    request.subscribe({
      next: () => {
        this.editing.set(null);
        this.reload();
      },
      error: (failure: HttpErrorResponse) => this.error.set(reason(failure)),
    });
  }

  protected remove(item: ScheduleItem): void {
    if (!confirm(`${this.t().admin.confirmRemove}\n\n${item.at} ${item.title_en}`)) return;
    this.schedule.remove(item.id).subscribe({
      next: () => this.reload(),
      error: (failure: HttpErrorResponse) => this.error.set(reason(failure)),
    });
  }

  private reload(): void {
    this.schedule.list().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(reason(failure));
      },
    });
  }
}

/** The server's own words; nothing here is phrased for a guest. */
function reason(failure: HttpErrorResponse): string {
  const body = failure.error;
  if (body && typeof body === 'object') {
    for (const value of Object.values(body as Record<string, unknown>)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
      if (typeof value === 'string') return value;
    }
  }
  return [failure.status, failure.statusText].filter(Boolean).join(' ');
}
