import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';

import { Api } from '../api/api';

const ACCESS_KEY = 'olb.access';
const REFRESH_KEY = 'olb.refresh';

export interface Admin {
  id: number;
  email: string;
  display_name: string;
  name: string;
}

interface TokenPair {
  access: string;
  refresh: string;
  admin: Admin;
}

interface RefreshedPair {
  access: string;
  /** Present because tokens rotate on refresh. */
  refresh?: string;
}

/**
 * Admin sign-in (FR-A1).
 *
 * The tokens live in localStorage so the owner is not signing in again on
 * every visit, and so a refresh in the middle of hosting a game does not lose
 * the session. Every account here is an admin and any admin may host (FR-H1),
 * so there are no roles to model.
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly api = inject(Api);

  private readonly _admin = signal<Admin | null>(null);
  /** The one refresh in flight, shared so parallel 401s do not race. */
  private refreshing: Observable<string> | null = null;
  /** Null until the stored token has been checked, so a guard can wait. */
  private readonly _restored = signal(false);

  readonly admin = this._admin.asReadonly();
  readonly restored = this._restored.asReadonly();
  readonly isSignedIn = computed(() => this._admin() !== null);

  get accessToken(): string | null {
    return this.read(ACCESS_KEY);
  }

  signIn(email: string, password: string): Observable<Admin> {
    return this.api.post<TokenPair>('/auth/token/', { email, password }).pipe(
      tap((pair) => {
        this.write(ACCESS_KEY, pair.access);
        this.write(REFRESH_KEY, pair.refresh);
        this._admin.set(pair.admin);
        this._restored.set(true);
      }),
      map((pair) => pair.admin),
    );
  }

  /**
   * Trades the refresh token for a new access token.
   *
   * Callers share whichever refresh is already in flight. Tokens rotate, so
   * two refreshes at once would mean the second one presenting a token the
   * first had already spent, and an admin signed out mid-game for no reason.
   */
  refresh(): Observable<string> {
    const stored = this.read(REFRESH_KEY);
    if (!stored) return throwError(() => new Error('No refresh token stored.'));

    this.refreshing ??= this.api
      .post<RefreshedPair>('/auth/token/refresh/', { refresh: stored })
      .pipe(
        tap((pair) => {
          this.write(ACCESS_KEY, pair.access);
          if (pair.refresh) this.write(REFRESH_KEY, pair.refresh);
        }),
        map((pair) => pair.access),
        finalize(() => (this.refreshing = null)),
        shareReplay({ bufferSize: 1, refCount: true }),
      );

    return this.refreshing;
  }

  signOut(): void {
    this.refreshing = null;
    this.clear(ACCESS_KEY);
    this.clear(REFRESH_KEY);
    this._admin.set(null);
  }

  /**
   * Checks a stored token against the server once, at startup.
   *
   * A token that has expired is thrown away rather than retried: the sign-in
   * screen is a better answer than a dashboard that half works.
   */
  restore(): Observable<Admin | null> {
    if (this._restored()) return of(this._admin());
    if (!this.accessToken) {
      this._restored.set(true);
      return of(null);
    }

    return this.api.get<Admin>('/auth/me/').pipe(
      tap((admin) => {
        this._admin.set(admin);
        this._restored.set(true);
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.signOut();
          this._restored.set(true);
          return of(null);
        }
        this._restored.set(true);
        return throwError(() => error);
      }),
    );
  }

  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage blocked: the session then lasts only as long as the tab.
    }
  }

  private clear(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}
