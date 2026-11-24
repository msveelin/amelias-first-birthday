import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

/**
 * Where the Django API lives: always a relative path.
 *
 * In production Angular and Django are served from the same origin. In
 * development `ng serve` proxies `/api`, `/media` and `/ws` to Django on 8000
 * (see `proxy.conf.json`), so the app never has to know which port it is on
 * and the browser never makes a cross-origin request.
 */
export const API_BASE = '/api';

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** A thin wrapper so no feature has to know the base path. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params?: Record<string, string | number>) {
    return this.http.get<T>(`${API_BASE}${path}`, { params });
  }

  post<T>(path: string, body: unknown) {
    return this.http.post<T>(`${API_BASE}${path}`, body);
  }

  patch<T>(path: string, body: unknown) {
    return this.http.patch<T>(`${API_BASE}${path}`, body);
  }

  delete<T>(path: string) {
    return this.http.delete<T>(`${API_BASE}${path}`);
  }
}
