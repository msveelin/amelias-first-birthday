import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';

import { I18n } from '../../core/i18n/i18n';
import { Keepsakes, Memory } from '../../core/keepsakes/keepsakes';
import { GuestHeader } from '../../shared/guest-header/guest-header';

interface Moment {
  id: number;
  age: string;
  when: string;
  title: string;
  caption: string;
  photo: string;
  width: number;
  height: number;
}

/**
 * Screen W3 — the memory timeline (FR-W5).
 *
 * An age pill, a date, a photograph and a handwritten caption, oldest first.
 * The family writes it, so there is nothing to submit and nothing to approve;
 * this screen only reads.
 */
@Component({
  selector: 'olb-memories-page',
  imports: [GuestHeader],
  templateUrl: './memories-page.html',
  styleUrl: './memories-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemoriesPage implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly loaded = signal(false);
  private readonly memories = signal<Memory[]>([]);

  protected readonly moments = computed<Moment[]>(() => {
    const swahili = this.i18n.lang() === 'sw';
    return this.memories().map((memory) => ({
      id: memory.id,
      age: (swahili ? memory.age_label_sw : memory.age_label_en) || memory.age_label_en,
      when: this.monthAndYear(memory.happened_on),
      title: (swahili ? memory.title_sw : memory.title_en) || memory.title_en,
      caption: (swahili ? memory.caption_sw : memory.caption_en) || memory.caption_en,
      photo: memory.thumbnail_url || memory.photo_url,
      width: memory.width,
      height: memory.height,
    }));
  });

  ngOnInit(): void {
    this.api.memories().subscribe({
      next: (memories) => {
        this.memories.set(memories);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }

  /**
   * "Mar 2026" — the design's second line.
   *
   * Formatted in the language on screen, which is the one place in this app
   * where a date formatter is the right tool: a month name is a month name,
   * unlike the party's own date line, where Swahili counts the hours from
   * dawn and no formatter produces "saa nne asubuhi".
   */
  private monthAndYear(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const locale = this.i18n.lang() === 'sw' ? 'sw-TZ' : 'en-GB';
    return date.toLocaleDateString(locale, { month: 'short', year: 'numeric' });
  }
}
