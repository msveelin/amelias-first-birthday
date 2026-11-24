import { Routes } from '@angular/router';

import { adminGuard } from './core/auth/admin-guard';

/**
 * Routes.
 *
 * Each feature is lazy so a game's code only loads on its own route (NFR-4),
 * and so a guest's phone never downloads the dashboard.
 *
 * The website pages and the arcade are built in the SRS delivery order; until
 * each lands, an unknown path falls back to the homepage rather than erroring.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },

  {
    path: 'schedule',
    loadComponent: () =>
      import('./features/schedule/schedule-page').then((m) => m.SchedulePage),
  },

  // -- the admin dashboard (FR-A1, FR-A2) ------------------------------------
  {
    path: 'admin/login',
    loadComponent: () => import('./features/admin/login/login').then((m) => m.AdminLogin),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/shell/shell').then((m) => m.AdminShell),
    children: [
      { path: '', redirectTo: 'guests', pathMatch: 'full' },
      {
        path: 'guests',
        loadComponent: () =>
          import('./features/admin/guests/guests').then((m) => m.AdminGuests),
      },
      {
        path: 'event',
        loadComponent: () =>
          import('./features/admin/event/event-settings').then((m) => m.AdminEventSettings),
      },
      {
        path: 'qr',
        loadComponent: () => import('./features/admin/qr/qr-cards').then((m) => m.AdminQrCards),
      },
    ],
  },

  { path: '**', redirectTo: '' },
];
