import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { API_BASE } from '../api/api';
import { Auth } from './auth';

/**
 * Attaches the admin's bearer token, and deals with one the server refuses.
 *
 * Only our own API, and never the sign-in or refresh calls themselves —
 * sending a stale token there would make a fresh sign-in fail for no reason.
 *
 * On a 401 the token is tried once more by way of the refresh token, because a
 * host running games for an afternoon should not be signed out between two
 * rounds. If that fails the token is dropped and the request is sent again as
 * a guest: authentication runs before permissions in DRF, so a dead token
 * would otherwise turn the public homepage and schedule into 401s for anyone
 * who had ever signed in on that phone.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const ours = req.url.startsWith(API_BASE);
  const isTokenCall = req.url.includes('/auth/token');
  if (!ours || isTokenCall) return next(req);

  const auth = inject(Auth);
  const token = auth.accessToken;
  if (!token) return next(req);

  const withToken = (bearer: string) =>
    req.clone({ setHeaders: { Authorization: `Bearer ${bearer}` } });

  return next(withToken(token)).pipe(
    catchError((failure: HttpErrorResponse) => {
      if (failure.status !== 401) return throwError(() => failure);

      return auth.refresh().pipe(
        switchMap((fresh) => next(withToken(fresh))),
        catchError(() => {
          auth.signOut();
          return next(req);
        }),
      );
    }),
  );
};
