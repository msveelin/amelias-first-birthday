import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { I18n } from '../../../core/i18n/i18n';
import { Keepsakes, Memory } from '../../../core/keepsakes/keepsakes';

/** The form's fields, as strings, which is what `FormData` carries anyway. */
interface Draft {
  age_label_en: string;
  age_label_sw: string;
  happened_on: string;
  title_en: string;
  title_sw: string;
  caption_en: string;
  caption_sw: string;
  published: boolean;
}

const BLANK: Draft = {
  age_label_en: '',
  age_label_sw: '',
  happened_on: '',
  title_en: '',
  title_sw: '',
  caption_en: '',
  caption_sw: '',
  published: true,
};

/**
 * The memory timeline, in the dashboard (FR-W5, screen W3's other half).
 *
 * The design handoff draws a nav entry for this and no screen, so for a long
 * time it was greyed out and the timeline could only be written in Django's
 * admin. That was survivable on a laptop and not survivable once the site was
 * deployed, where Django's admin sits at a different address that nothing
 * told anybody about.
 *
 * Both languages are edited side by side, as on the schedule screen, so a
 * memory with no Swahili is visible at a glance rather than discovered by a
 * guest. The guest page falls back to English, which is easy to miss.
 *
 * **The photograph goes through the same pipeline a guest's upload does** —
 * resized, turned the right way up, stripped of the EXIF a camera attaches.
 * A family photo of a baby carries the same GPS as any other and this one
 * goes on a public page.
 */
@Component({
  selector: 'olb-admin-memories',
  imports: [FormsModule],
  templateUrl: './admin-memories.html',
  styleUrl: './admin-memories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminMemories implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly i18n = inject(I18n);

  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  protected readonly t = this.i18n.t;

  protected readonly memories = signal<Memory[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  /** Null when the form is closed; the id being edited, or 0 for a new one. */
  protected readonly editing = signal<number | null>(null);
  protected readonly draft = signal<Draft>({ ...BLANK });
  protected readonly chosen = signal<File | null>(null);
  protected readonly saving = signal(false);

  protected readonly open = computed(() => this.editing() !== null);
  protected readonly isNew = computed(() => this.editing() === 0);

  protected readonly canSave = computed(() => {
    const draft = this.draft();
    return (
      draft.age_label_en.trim() !== '' &&
      draft.title_en.trim() !== '' &&
      draft.happened_on !== '' &&
      !this.saving()
    );
  });

  protected readonly chosenName = computed(() => this.chosen()?.name ?? '');

  ngOnInit(): void {
    this.load();
  }

  protected add(): void {
    // Today's date pre-filled: a memory is almost always being added about
    // something, and a blank date field is the one that stops a save.
    this.draft.set({ ...BLANK, happened_on: new Date().toISOString().slice(0, 10) });
    this.chosen.set(null);
    this.error.set('');
    this.editing.set(0);
  }

  protected edit(memory: Memory): void {
    this.draft.set({
      age_label_en: memory.age_label_en,
      age_label_sw: memory.age_label_sw,
      happened_on: memory.happened_on,
      title_en: memory.title_en,
      title_sw: memory.title_sw,
      caption_en: memory.caption_en,
      caption_sw: memory.caption_sw,
      published: memory.published,
    });
    this.chosen.set(null);
    this.error.set('');
    this.editing.set(memory.id);
  }

  protected cancel(): void {
    this.editing.set(null);
    this.chosen.set(null);
    this.error.set('');
  }

  protected set<K extends keyof Draft>(field: K, value: Draft[K]): void {
    this.draft.update((draft) => ({ ...draft, [field]: value }));
  }

  protected choosePhoto(): void {
    const input = this.picker().nativeElement;
    input.value = '';
    input.click();
  }

  protected onPicked(event: Event): void {
    this.chosen.set((event.target as HTMLInputElement).files?.[0] ?? null);
  }

  protected save(): void {
    if (!this.canSave()) return;
    const id = this.editing();
    if (id === null) return;

    this.saving.set(true);
    this.error.set('');

    const draft = this.draft();
    const fields: Record<string, string> = {
      age_label_en: draft.age_label_en.trim(),
      age_label_sw: draft.age_label_sw.trim(),
      happened_on: draft.happened_on,
      title_en: draft.title_en.trim(),
      title_sw: draft.title_sw.trim(),
      caption_en: draft.caption_en.trim(),
      caption_sw: draft.caption_sw.trim(),
      // FormData carries strings, and Django reads "true"/"false" for a
      // boolean field. Sending the raw boolean would arrive as "[object …]".
      published: draft.published ? 'true' : 'false',
    };

    this.api.saveMemory(id || null, fields, this.chosen()).subscribe({
      next: () => {
        this.saving.set(false);
        this.cancel();
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected remove(memory: Memory): void {
    if (!confirm(this.t().adminMemories.confirmRemove)) return;
    this.api.removeMemory(memory.id).subscribe({
      next: () => this.load(),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api.memories().subscribe({
      next: (memories) => {
        this.loading.set(false);
        this.memories.set(memories);
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.reason(failure));
      },
    });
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
