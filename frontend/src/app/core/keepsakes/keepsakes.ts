import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';

/**
 * The four things guests write and the two the family writes, over HTTP
 * (FR-W5 to FR-W10, screens W3 to W8).
 *
 * One service rather than six, because they are one idea — the keepsake side
 * of the site, as opposed to the arcade — and every screen that uses one of
 * them is a sibling of the screens that use the others. The alternative was
 * six files of four lines each.
 */

/** A moment on the timeline (screen W3). */
export interface Memory {
  id: number;
  age_label_en: string;
  age_label_sw: string;
  happened_on: string;
  title_en: string;
  title_sw: string;
  caption_en: string;
  caption_sw: string;
  photo_url: string;
  thumbnail_url: string;
  original_url: string;
  width: number;
  height: number;
  published: boolean;
}

export type Album = 'first_year' | 'party_day' | 'photo_hunt';

export interface GalleryPhoto {
  id: number;
  album: Album;
  caption: string;
  author_name: string;
  photo_url: string;
  thumbnail_url: string;
  /** The full-quality copy. Downloads point here; the grid never does. */
  original_url: string;
  width: number;
  height: number;
  /**
   * Always `approved` on the guest screen — it is sent nothing else — and
   * any of the three on the dashboard's.
   */
  status: 'waiting' | 'approved' | 'rejected';
  created_at: string;
}

export interface GalleryPage {
  photos: GalleryPhoto[];
  name: string;
  /** The design's "2 of your photos are waiting for approval". */
  waiting: number;
  /** Admin only: how many are in each state, for the filter pills. */
  counts?: Record<string, number>;
  total?: number;
}

export interface GuestOpened {
  name: string;
  group: string;
}

export interface Note {
  id: number;
  author_name: string;
  message: string;
  status: string;
  created_at: string;
}

export interface Question {
  id: number;
  text_en: string;
  text_sw: string;
  placeholder_en: string;
  placeholder_sw: string;
}

export interface PredictionRow {
  id: number;
  question: number;
  question_text: string;
  author_name: string;
  answer: string;
}

export interface Sealed {
  sealed: number;
  predictions: PredictionRow[];
}

@Injectable({ providedIn: 'root' })
export class Keepsakes {
  private readonly api = inject(Api);

  // -- the memory timeline, screen W3 --------------------------------------
  memories(): Observable<Memory[]> {
    return this.api.get<Memory[]>('/memories/');
  }

  // -- the gallery, screens W4 and W5 --------------------------------------

  /** The name check. Refuses with `name_not_found` when it is not on the list. */
  openGallery(name: string): Observable<GuestOpened> {
    return this.api.post<GuestOpened>('/gallery/open/', { name });
  }

  photos(name: string, album: Album | ''): Observable<GalleryPage> {
    const params: Record<string, string> = { name };
    if (album) params['album'] = album;
    return this.api.get<GalleryPage>('/gallery/photos/', params);
  }

  /**
   * Add a photograph.
   *
   * `FormData`, and the content type is left to `HttpClient`: writing
   * `multipart/form-data` by hand omits the boundary and Django then sees a
   * body it cannot parse.
   */
  addPhoto(name: string, album: Album, caption: string, photo: File) {
    const form = new FormData();
    form.append('author_name', name);
    form.append('album', album);
    if (caption) form.append('caption', caption);
    form.append('photo', photo, photo.name || 'photo.jpg');
    return this.api.post<{ photo: GalleryPhoto; waiting: number }>('/gallery/photos/', form);
  }

  // -- the guestbook, screen W6 --------------------------------------------
  guestbook(): Observable<Note[]> {
    return this.api.get<Note[]>('/guestbook/');
  }

  sign(name: string, message: string): Observable<Note> {
    return this.api.post<Note>('/guestbook/', { author_name: name, message });
  }

  // -- the wishing wall, screen W8 -----------------------------------------
  wishes(): Observable<Note[]> {
    return this.api.get<Note[]>('/wishes/');
  }

  wish(name: string, message: string): Observable<Note> {
    return this.api.post<Note>('/wishes/', { author_name: name, message });
  }


  // -- the dashboard's own calls (screens the design never drew) ------------

  /**
   * Every photograph, whatever state it is in.
   *
   * The same endpoint the gallery screen uses, without a name: the server
   * answers an authenticated caller with the lot. See `apps/gallery/views.py`
   * for why that is one endpoint and not two.
   */
  allPhotos(status: string, album: Album | ''): Observable<GalleryPage> {
    const params: Record<string, string> = {};
    if (status) params['status'] = status;
    if (album) params['album'] = album;
    return this.api.get<GalleryPage>('/gallery/photos/', params);
  }

  removePhoto(id: number): Observable<void> {
    return this.api.delete<void>(`/gallery/photos/${id}/`);
  }

  // -- the memory timeline, from the dashboard -----------------------------

  /**
   * Add or change a memory.
   *
   * `FormData` because a memory carries a photograph, and the content type is
   * left to `HttpClient` — writing `multipart/form-data` by hand omits the
   * boundary and Django cannot parse the body.
   */
  saveMemory(id: number | null, fields: Record<string, string>, photo: File | null) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    if (photo) form.append('photo', photo, photo.name || 'photo.jpg');
    return id
      ? this.api.patch<Memory>(`/memories/${id}/`, form)
      : this.api.post<Memory>('/memories/', form);
  }

  removeMemory(id: number): Observable<void> {
    return this.api.delete<void>(`/memories/${id}/`);
  }

  // -- predictions, screen W7 ----------------------------------------------
  questions(): Observable<Question[]> {
    return this.api.get<Question[]>('/predictions/questions/');
  }

  predictions(): Observable<PredictionRow[]> {
    return this.api.get<PredictionRow[]>('/predictions/');
  }

  /** "Seal my predictions": every answer at once, keyed by question id. */
  seal(name: string, answers: Record<number, string>): Observable<Sealed> {
    return this.api.post<Sealed>('/predictions/', { author_name: name, answers });
  }
}
