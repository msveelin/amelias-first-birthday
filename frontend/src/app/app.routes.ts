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

  // -- the keepsake screens (FR-W5 to FR-W10, screens W3 to W8) -------------
  // Everything a guest reads or writes outside the arcade. Each is its own
  // chunk: somebody opening the guestbook should not download the gallery.
  {
    path: 'memories',
    loadComponent: () =>
      import('./features/memories/memories-page').then((m) => m.MemoriesPage),
  },
  {
    path: 'gallery',
    loadComponent: () => import('./features/gallery/gallery-page').then((m) => m.GalleryPage),
  },
  {
    path: 'guestbook',
    loadComponent: () =>
      import('./features/guestbook/guestbook-page').then((m) => m.GuestbookPage),
  },
  {
    path: 'predictions',
    loadComponent: () =>
      import('./features/predictions/predictions-page').then((m) => m.PredictionsPage),
  },
  {
    path: 'wishes',
    loadComponent: () => import('./features/wishes/wishes-page').then((m) => m.WishesPage),
  },

  // -- the Strawberry Arcade (SRS 1.2, screens A1 to A8) ---------------------
  // Guest screens, played on a guest's own phone, so no sign-in. A game's
  // code is its own chunk: Berry Match carries Phaser with it, and a guest
  // reading the schedule should not download a game engine (NFR-4).
  {
    path: 'arcade',
    loadComponent: () => import('./features/arcade/home/arcade-home').then((m) => m.ArcadeHome),
  },
  {
    path: 'arcade/berry-match',
    loadComponent: () =>
      import('./features/arcade/berry-match/berry-match-page').then((m) => m.BerryMatchPage),
  },
  {
    path: 'arcade/dino-run',
    loadComponent: () =>
      import('./features/arcade/dino-run/dino-run-page').then((m) => m.DinoRunPage),
  },
  {
    path: 'arcade/photo-hunt',
    loadComponent: () =>
      import('./features/arcade/photo-hunt/hunt-page').then((m) => m.HuntPage),
  },
  {
    path: 'arcade/heads-up',
    loadComponent: () =>
      import('./features/arcade/heads-up/heads-up-page').then((m) => m.HeadsUpPage),
  },

  // -- host controls and the TV display (FR-H1, FR-H2) -----------------------
  // The host screens are an admin's; the TV display is not. A television
  // should not have to sign in to show names and times, and it can only
  // listen — the socket refuses actions from a screen that has not proved
  // itself (see apps/party_display/consumers.py).
  {
    path: 'host',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/host/shell/host-shell').then((m) => m.HostShell),
    children: [
      { path: '', redirectTo: 'nappy-dash', pathMatch: 'full' },
      {
        path: 'nappy-dash',
        loadComponent: () =>
          import('./features/host/nappy-dash/host-nappy-dash').then((m) => m.HostNappyDash),
      },
      {
        path: 'charades',
        loadComponent: () =>
          import('./features/host/charades/host-charades').then((m) => m.HostCharades),
      },
      {
        path: 'guess-that-song',
        loadComponent: () =>
          import('./features/host/guess-that-song/host-songs').then((m) => m.HostSongs),
      },
      {
        path: 'photo-hunt',
        loadComponent: () =>
          import('./features/host/photo-hunt/host-hunt').then((m) => m.HostHunt),
      },
    ],
  },
  {
    path: 'tv/nappy-dash',
    loadComponent: () =>
      import('./features/tv/nappy-dash/tv-nappy-dash').then((m) => m.TvNappyDash),
  },
  {
    path: 'tv/charades',
    loadComponent: () => import('./features/tv/charades/tv-charades').then((m) => m.TvCharades),
  },
  {
    path: 'tv/guess-that-song',
    loadComponent: () =>
      import('./features/tv/guess-that-song/tv-songs').then((m) => m.TvSongs),
  },
  {
    path: 'tv/photo-hunt',
    loadComponent: () => import('./features/tv/photo-hunt/tv-hunt').then((m) => m.TvHunt),
  },

  // A player's own phone. No sign-in: it says who is holding it, and the
  // server then addresses the charades prompt to that connection alone.
  {
    path: 'play/charades',
    loadComponent: () =>
      import('./features/play/charades/play-charades').then((m) => m.PlayCharades),
  },
  {
    path: 'play/guess-that-song',
    loadComponent: () =>
      import('./features/play/guess-that-song/play-songs').then((m) => m.PlaySongs),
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
        path: 'approvals',
        loadComponent: () =>
          import('./features/admin/approvals/approvals').then((m) => m.AdminApprovals),
      },
      {
        path: 'games',
        loadComponent: () =>
          import('./features/admin/games/games-config').then((m) => m.AdminGamesConfig),
      },
      {
        path: 'memories',
        loadComponent: () =>
          import('./features/admin/memories/admin-memories').then((m) => m.AdminMemories),
      },
      {
        path: 'gallery',
        loadComponent: () =>
          import('./features/admin/gallery/admin-gallery').then((m) => m.AdminGallery),
      },
      {
        path: 'qr',
        loadComponent: () => import('./features/admin/qr/qr-cards').then((m) => m.AdminQrCards),
      },
    ],
  },

  { path: '**', redirectTo: '' },
];
