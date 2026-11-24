import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Auth } from '../../../core/auth/auth';
import { I18n } from '../../../core/i18n/i18n';

interface NavItem {
  label: () => string;
  path: string | null;
  count: () => string;
}

/**
 * The dashboard frame, screens AD2 to AD4.
 *
 * A dark sidebar with pill navigation, and the working area left plain — no
 * gingham inside it, so it can carry a dense table. Sections the SRS delivery
 * order has not reached yet are shown but not clickable, so the shape of the
 * finished dashboard is visible from the start.
 */
@Component({
  selector: 'olb-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShell {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  protected readonly admin = this.auth.admin;

  protected readonly nav = computed<NavItem[]>(() => {
    const nav = this.t().admin.nav;
    return [
      { label: () => nav.guests, path: '/admin/guests', count: () => '' },
      { label: () => nav.approvals, path: null, count: () => '' },
      { label: () => nav.event, path: '/admin/event', count: () => '' },
      { label: () => nav.memories, path: null, count: () => '' },
      { label: () => nav.gallery, path: null, count: () => '' },
      { label: () => nav.games, path: null, count: () => '' },
      { label: () => nav.scores, path: null, count: () => '' },
    ];
  });

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected signOut(): void {
    this.auth.signOut();
    this.router.navigateByUrl('/admin/login');
  }
}
