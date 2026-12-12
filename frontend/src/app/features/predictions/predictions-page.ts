import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { I18n } from '../../core/i18n/i18n';
import { Keepsakes, Question } from '../../core/keepsakes/keepsakes';
import { GuestHeader } from '../../shared/guest-header/guest-header';

const NAME_KEY = 'olb.name';

interface Asked {
  id: number;
  question: string;
  placeholder: string;
}

/**
 * Screen W7 — predictions (FR-W9).
 *
 * Four questions about who Amelia will turn out to be, answered in free
 * text and sealed in one go.
 *
 * **Free text, not a list of choices.** The design draws answer pills that
 * look like inputs — "Type your guess", "Pick a month" — and the sample
 * answers are "Baba", obviously" and "A pilot", which are jokes a form with
 * a dropdown could not hold. The point of this page is what somebody wrote,
 * read back in eighteen years.
 *
 * Partial answers are fine: a guest who answers two of four has taken part,
 * and the server drops the blanks rather than refusing the lot.
 */
@Component({
  selector: 'olb-predictions-page',
  imports: [FormsModule, GuestHeader],
  templateUrl: './predictions-page.html',
  styleUrl: './predictions-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PredictionsPage implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;

  private readonly questions = signal<Question[]>([]);
  protected readonly answers = signal<Record<number, string>>({});
  protected readonly loaded = signal(false);

  protected readonly name = signal(this.remembered());
  protected readonly sending = signal(false);
  protected readonly sealed = signal(false);
  protected readonly error = signal('');

  protected readonly asked = computed<Asked[]>(() => {
    const swahili = this.i18n.lang() === 'sw';
    return this.questions().map((question) => ({
      id: question.id,
      question: (swahili ? question.text_sw : question.text_en) || question.text_en,
      placeholder:
        (swahili ? question.placeholder_sw : question.placeholder_en) || question.placeholder_en,
    }));
  });

  protected readonly canSeal = computed(() => {
    if (this.name().trim() === '' || this.sending()) return false;
    return Object.values(this.answers()).some((answer) => answer.trim() !== '');
  });

  ngOnInit(): void {
    this.api.questions().subscribe({
      next: (questions) => {
        this.questions.set(questions);
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true),
    });
  }

  protected answerFor(id: number): string {
    return this.answers()[id] ?? '';
  }

  protected setAnswer(id: number, value: string): void {
    this.answers.update((all) => ({ ...all, [id]: value }));
  }

  protected seal(): void {
    const name = this.name().trim();
    if (!this.canSeal()) return;

    this.sending.set(true);
    this.error.set('');
    this.remember(name);

    this.api.seal(name, this.answers()).subscribe({
      next: () => {
        this.sending.set(false);
        this.sealed.set(true);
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
    if (code === 'nothing_answered') return strings.nothingAnswered;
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
