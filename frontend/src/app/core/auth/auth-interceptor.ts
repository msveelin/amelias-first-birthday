import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { API_BASE } from '../api/api';
import { Auth } from './auth';

/**
 * Attaches the admin's bearer token.
 *
 * Only to our own API, and never to the sign-in call itself — sending a stale
 * token there would make a fresh sign-in fail for no reason.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const ours = req.url.startsWith(API_BASE);
  const isSignIn = req.url.includes('/auth/token');
  const token = ours && !isSignIn ? inject(Auth).accessToken : null;

  return token
    ? next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
    : next(req);
};
