import { Routes } from '@angular/router';

/**
 * Routes.
 *
 * Each feature is lazy so a game's code only loads on its own route (NFR-4).
 * The website pages and the arcade are built in the SRS delivery order; until
 * each lands, an unknown path falls back to the homepage rather than erroring.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  { path: '**', redirectTo: '' },
];
