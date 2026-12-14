import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Auth } from '../../../core/auth/auth';
import { Approvals } from '../../../core/keepsakes/approvals';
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
export class AdminShell implements OnInit {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly approvals = inject(Approvals);

  /**
   * How many submissions are waiting, for the badge on the Approvals pill.
   *
   * Read once when the dashboard opens rather than polled: an admin who has
   * just approved six things is looking at the approvals screen, which keeps
   * its own count, and a number in the sidebar that twitches is a number
   * nobody trusts.
   */
  private readonly waiting = signal(0);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  protected readonly admin = this.auth.admin;

  protected readonly nav = computed<NavItem[]>(() => {
    const nav = this.t().admin.nav;
    return [
      { label: () => nav.guests, path: '/admin/guests', count: () => '' },
      {
        label: () => nav.approvals,
        path: '/admin/approvals',
        count: () => (this.waiting() ? String(this.waiting()) : ''),
      },
      { label: () => nav.event, path: '/admin/event', count: () => '' },
      { label: () => nav.memories, path: '/admin/memories', count: () => '' },
      { label: () => nav.gallery, path: '/admin/gallery', count: () => '' },
      { label: () => nav.games, path: '/admin/games', count: () => '' },
      { label: () => nav.scores, path: null, count: () => '' },
    ];
  });

  ngOnInit(): void {
    this.approvals.queue().subscribe({
      next: (queue) => this.waiting.set(queue.counts.all),
      error: () => undefined, // a badge is not worth an error message
    });
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected signOut(): void {
    this.auth.signOut();
    this.router.navigateByUrl('/admin/login');
  }
}
