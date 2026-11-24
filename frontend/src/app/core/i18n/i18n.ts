import { Injectable, computed, signal } from '@angular/core';

import { Lang, Strings, TRANSLATIONS } from './translations';

const STORAGE_KEY = 'olb.lang';

/**
 * The language switch (NFR-15).
 *
 * A signal, so every template that reads `t()` re-renders on a switch with no
 * subscriptions to tear down. The choice is remembered on the device, because
 * a guest should not have to set it again on every page.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly _lang = signal<Lang>(this.restore());

  readonly lang = this._lang.asReadonly();
  readonly t = computed<Strings>(() => TRANSLATIONS[this._lang()]);

  constructor() {
    // A restored choice has to reach the document too, or a page loaded in
    // Swahili tells a screen reader it is English.
    this.applyToDocument(this._lang());
  }

  setLang(lang: Lang): void {
    this._lang.set(lang);
    this.applyToDocument(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // A browser with storage blocked still works; it just forgets the choice.
    }
  }

  toggle(): void {
    this.setLang(this._lang() === 'en' ? 'sw' : 'en');
  }

  private applyToDocument(lang: Lang): void {
    document.documentElement.lang = lang;
  }

  private restore(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'sw') return saved;
    } catch {
      // ignore
    }
    return 'en';
  }
}
