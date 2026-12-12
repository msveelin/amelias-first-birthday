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

import { I18n } from '../../core/i18n/i18n';
import { Album, GalleryPhoto, Keepsakes } from '../../core/keepsakes/keepsakes';
import { GuestHeader } from '../../shared/guest-header/guest-header';

/** The name every guest screen remembers. */
const NAME_KEY = 'olb.name';

/**
 * That this phone has been through the name check.
 *
 * Remembered separately from the name, because the two are different facts:
 * a guest types their name on the arcade screens too, and typing it there
 * must not open the gallery. Only a name the server matched against the
 * guest list sets this.
 */
const OPENED_KEY = 'olb.gallery';

/** The chips across the top of screen W5. */
const ALBUMS: (Album | '')[] = ['', 'first_year', 'party_day', 'photo_hunt'];

/**
 * Screens W4 and W5 — the gallery (FR-W6, FR-W7).
 *
 * One component for the gate and the grid: they are one screen with two
 * states, and the gate is passed once per phone.
 *
 * **The gate is soft and the code should not pretend otherwise.** Typing a
 * name that is on the guest list is all it takes. What this component must
 * get right is that it never shows photographs it has not been given — the
 * check is on the server, on every call, and this screen simply asks.
 */
@Component({
  selector: 'olb-gallery-page',
  imports: [FormsModule, GuestHeader],
  templateUrl: './gallery-page.html',
  styleUrl: './gallery-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryPage implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly i18n = inject(I18n);

  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  protected readonly t = this.i18n.t;

  protected readonly guestName = signal(this.remembered(OPENED_KEY));
  protected readonly typed = signal(this.remembered(NAME_KEY));
  protected readonly checking = signal(false);
  protected readonly gateError = signal('');

  protected readonly photos = signal<GalleryPhoto[]>([]);
  protected readonly waiting = signal(0);
  protected readonly album = signal<Album | ''>('');
  protected readonly loading = signal(false);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal('');

  protected readonly albums = ALBUMS;

  /** Past the gate: the name came back from the server, not from a text box. */
  protected readonly open = computed(() => this.guestName() !== '');

  protected readonly greeting = computed(() =>
    this.t().keepsakes.greeting.replace('{name}', this.guestName()),
  );

  protected readonly waitingLine = computed(() => {
    const strings = this.t().keepsakes;
    const count = this.waiting();
    if (count === 0) return '';
    return count === 1 ? strings.waitingOne : strings.waitingMany.replace('{n}', String(count));
  });

  protected readonly canOpen = computed(() => this.typed().trim() !== '' && !this.checking());

  ngOnInit(): void {
    if (this.open()) this.load();
  }

  /**
   * What a downloaded photo is called on the guest's phone.
   *
   * The stored name is a random hex string, which is deliberate — see the
   * note in `apps/gallery/images.py` — but it makes a useless filename in
   * somebody's downloads folder. This puts the party and the photographer
   * on it instead, keeping the extension the server actually stored, since
   * a PNG upload is archived as a PNG.
   */
  protected downloadName(photo: GalleryPhoto): string {
    const url = photo.original_url || photo.photo_url;
    const extension = url.split('?')[0].split('.').pop() ?? 'jpg';
    const who = (photo.author_name || 'guest').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase();
    return `our-little-berry-${who}-${Math.abs(photo.id)}.${extension}`;
  }

  protected albumLabel(album: Album | ''): string {
    const strings = this.t().keepsakes;
    switch (album) {
      case 'first_year':
        return strings.albumFirstYear;
      case 'party_day':
        return strings.albumPartyDay;
      case 'photo_hunt':
        return strings.albumPhotoHunt;
      default:
        return strings.albumAll;
    }
  }

  protected enter(): void {
    const name = this.typed().trim();
    if (!name) return;
    this.checking.set(true);
    this.gateError.set('');

    this.api.openGallery(name).subscribe({
      next: (opened) => {
        this.checking.set(false);
        // The spelling the family wrote, not the one that was typed.
        this.guestName.set(opened.name);
        this.remember(NAME_KEY, opened.name);
        this.remember(OPENED_KEY, opened.name);
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.checking.set(false);
        this.gateError.set(this.gateReason(failure));
      },
    });
  }

  /** "Not you?" — back to the gate, for a phone that gets passed around. */
  protected leave(): void {
    this.guestName.set('');
    this.photos.set([]);
    this.forget(OPENED_KEY);
  }

  protected pick(album: Album | ''): void {
    this.album.set(album);
    this.load();
  }

  protected addPhotos(): void {
    const input = this.picker().nativeElement;
    input.value = '';
    input.click();
  }

  protected onPicked(event: Event): void {
    const files = (event.target as HTMLInputElement).files;
    if (!files || files.length === 0) return;
    this.send([...files]);
  }

  /**
   * Upload the chosen photographs one after another.
   *
   * Sequentially rather than all at once: a guest picking six photos on a
   * phone at a garden party is six uploads over the same thin connection,
   * and six parallel requests make all six slower and the first one no
   * faster. The count on screen moves as each lands.
   */
  private send(files: File[]): void {
    const [next, ...rest] = files;
    if (!next) {
      this.uploading.set(false);
      return;
    }
    this.uploading.set(true);
    this.uploadError.set('');

    this.api
      .addPhoto(this.guestName(), (this.album() || 'party_day') as Album, '', next)
      .subscribe({
        next: (result) => {
          this.waiting.set(result.waiting);
          this.send(rest);
        },
        error: (failure: HttpErrorResponse) => {
          this.uploading.set(false);
          this.uploadError.set(this.uploadReason(failure));
        },
      });
  }

  private load(): void {
    this.loading.set(true);
    this.api.photos(this.guestName(), this.album()).subscribe({
      next: (page) => {
        this.loading.set(false);
        this.photos.set(page.photos);
        this.waiting.set(page.waiting);
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        // A name that has stopped matching — the guest list was edited —
        // puts this phone back at the gate rather than leaving it on an
        // empty grid with no explanation.
        if (this.codeOf(failure) === 'name_not_found') this.leave();
      },
    });
  }

  private codeOf(failure: HttpErrorResponse): string {
    const body = failure.error as Record<string, unknown> | null;
    const raw = body?.['code'];
    return Array.isArray(raw) ? String(raw[0]) : typeof raw === 'string' ? raw : '';
  }

  private gateReason(failure: HttpErrorResponse): string {
    const strings = this.t().keepsakes;
    return this.codeOf(failure) === 'name_not_found' ? strings.nameNotFound : strings.trouble;
  }

  private uploadReason(failure: HttpErrorResponse): string {
    const strings = this.t().keepsakes;
    const known: Record<string, string> = {
      too_big: strings.tooBig,
      not_an_image: strings.notAnImage,
      image_too_large: strings.imageTooLarge,
      name_not_found: strings.nameNotFound,
      name_missing: strings.nameMissing,
    };
    return known[this.codeOf(failure)] ?? strings.trouble;
  }

  private remembered(key: string): string {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  }

  private remember(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }

  private forget(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}
