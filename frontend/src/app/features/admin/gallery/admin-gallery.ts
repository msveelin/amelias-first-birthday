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
import { Approvals } from '../../../core/keepsakes/approvals';
import { Album, GalleryPhoto, Keepsakes } from '../../../core/keepsakes/keepsakes';

/** The name the family's own uploads are attributed to, remembered. */
const UPLOADER_KEY = 'olb.uploader';

type Filter = '' | 'waiting' | 'approved' | 'rejected';

/**
 * The gallery, in the dashboard (FR-W6's other half).
 *
 * Another screen the design handoff draws a nav entry for and no screen, so
 * until now the only way to manage uploads was Django's admin.
 *
 * Two jobs: look through what guests have sent and decide, and add the
 * family's own photographs. The first overlaps the Approvals screen, which
 * handles every kind of submission in one queue — this one shows the
 * photographs as photographs, which is the thing you actually need to look
 * at before deciding.
 *
 * **An admin's own uploads do not wait for approval.** They are the person
 * who would approve them. The server decides that, not this screen — see
 * `apps/gallery/serializers.py`.
 *
 * Photo-hunt entries are deliberately absent. They are reviewed on the host
 * screen during the game, with the TV beside it, and a second place to
 * approve them would be a second answer to one question.
 */
@Component({
  selector: 'olb-admin-gallery',
  imports: [FormsModule],
  templateUrl: './admin-gallery.html',
  styleUrl: './admin-gallery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminGallery implements OnInit {
  private readonly api = inject(Keepsakes);
  private readonly approvals = inject(Approvals);
  private readonly i18n = inject(I18n);

  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  protected readonly t = this.i18n.t;

  protected readonly photos = signal<GalleryPhoto[]>([]);
  protected readonly counts = signal<Record<string, number>>({});
  protected readonly total = signal(0);
  protected readonly filter = signal<Filter>('');
  protected readonly album = signal<Album | ''>('');
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busy = signal<Set<number>>(new Set());

  protected readonly uploadAs = signal(this.remembered());
  protected readonly uploadAlbum = signal<Album>('party_day');
  protected readonly uploading = signal(0);

  protected readonly albums: (Album | '')[] = ['', 'first_year', 'party_day'];
  protected readonly uploadAlbums: Album[] = ['first_year', 'party_day'];

  protected readonly pills = computed(() => {
    const strings = this.t().adminGallery;
    const counts = this.counts();
    return [
      { key: '' as Filter, label: strings.all.replace('{n}', String(this.total())) },
      {
        key: 'waiting' as Filter,
        label: strings.waiting.replace('{n}', String(counts['waiting'] ?? 0)),
      },
      {
        key: 'approved' as Filter,
        label: strings.approved.replace('{n}', String(counts['approved'] ?? 0)),
      },
      {
        key: 'rejected' as Filter,
        label: strings.rejected.replace('{n}', String(counts['rejected'] ?? 0)),
      },
    ];
  });

  protected readonly canUpload = computed(
    () => this.uploadAs().trim() !== '' && this.uploading() === 0,
  );

  ngOnInit(): void {
    this.load();
  }

  protected albumLabel(album: Album | ''): string {
    const strings = this.t().adminGallery;
    if (album === 'first_year') return strings.albumFirstYear;
    if (album === 'party_day') return strings.albumPartyDay;
    return strings.albumAll;
  }

  /** One photo's state, as a word. */
  protected stateLabel(photo: GalleryPhoto): string {
    const strings = this.t().adminGallery;
    if (photo.status === 'approved') return strings.stateApproved;
    if (photo.status === 'rejected') return strings.stateRejected;
    return strings.stateWaiting;
  }

  protected caption(photo: GalleryPhoto): string {
    return this.t()
      .adminGallery.addedBy.replace('{name}', photo.author_name)
      .replace('{album}', this.albumLabel(photo.album));
  }

  protected show(filter: Filter): void {
    this.filter.set(filter);
    this.load();
  }

  protected pickAlbum(album: Album | ''): void {
    this.album.set(album);
    this.load();
  }

  protected isBusy(photo: GalleryPhoto): boolean {
    return this.busy().has(photo.id);
  }

  protected decide(photo: GalleryPhoto, decision: 'approve' | 'reject'): void {
    this.hold(photo.id);
    this.approvals.decide('photo', photo.id, decision).subscribe({
      next: () => {
        this.release(photo.id);
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.release(photo.id);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected remove(photo: GalleryPhoto): void {
    if (!confirm(this.t().adminGallery.confirmRemove)) return;
    this.hold(photo.id);
    this.api.removePhoto(photo.id).subscribe({
      next: () => {
        this.release(photo.id);
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.release(photo.id);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected addPhotos(): void {
    const input = this.picker().nativeElement;
    input.value = '';
    input.click();
  }

  protected onPicked(event: Event): void {
    const files = (event.target as HTMLInputElement).files;
    if (!files || files.length === 0) return;
    this.remember(this.uploadAs().trim());
    this.send([...files]);
  }

  /**
   * Upload one after another rather than all at once.
   *
   * The same reasoning as the guest screen: a handful of photographs over one
   * connection are not faster in parallel, and the counter on screen moves as
   * each one lands instead of everything arriving at the end.
   */
  private send(files: File[]): void {
    const [next, ...rest] = files;
    if (!next) {
      this.uploading.set(0);
      this.load();
      return;
    }
    this.uploading.set(rest.length + 1);
    this.error.set('');

    this.api.addPhoto(this.uploadAs().trim(), this.uploadAlbum(), '', next).subscribe({
      next: () => this.send(rest),
      error: (failure: HttpErrorResponse) => {
        this.uploading.set(0);
        this.error.set(this.reason(failure));
        this.load();
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api.allPhotos(this.filter(), this.album()).subscribe({
      next: (page) => {
        this.loading.set(false);
        this.photos.set(page.photos);
        this.counts.set(page.counts ?? {});
        this.total.set(page.total ?? page.photos.length);
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  private hold(id: number): void {
    this.error.set('');
    this.busy.update((set) => new Set(set).add(id));
  }

  private release(id: number): void {
    this.busy.update((set) => {
      const next = new Set(set);
      next.delete(id);
      return next;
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

  private remembered(): string {
    try {
      return localStorage.getItem(UPLOADER_KEY) ?? '';
    } catch {
      return '';
    }
  }

  private remember(name: string): void {
    try {
      localStorage.setItem(UPLOADER_KEY, name);
    } catch {
      // ignore
    }
  }
}
