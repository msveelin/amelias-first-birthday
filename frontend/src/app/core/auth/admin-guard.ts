import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { Auth } from './auth';

/** Keeps the dashboard behind a sign-in, remembering where the admin was heading. */
export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);

  return auth.restore().pipe(
    map((admin) =>
      admin
        ? true
        : router.createUrlTree(['/admin/login'], {
            queryParams: state.url === '/admin' ? null : { next: state.url },
          }),
    ),
  );
};
