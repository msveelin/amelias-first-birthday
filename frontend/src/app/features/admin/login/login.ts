import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { Auth } from '../../../core/auth/auth';
import { I18n } from '../../../core/i18n/i18n';

/**
 * Admin sign-in, screen AD1 (FR-A1).
 *
 * The only screen in the dashboard with full decoration — once past it the
 * working area stays plain so it can be dense.
 */
@Component({
  selector: 'olb-admin-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLogin {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  protected submit(): void {
    if (this.busy() || !this.email() || !this.password()) return;
    this.busy.set(true);
    this.failed.set(false);

    this.auth.signIn(this.email(), this.password()).subscribe({
      next: () => {
        const next = new URLSearchParams(location.search).get('next');
        this.router.navigateByUrl(next ?? '/admin/guests');
      },
      error: () => {
        // Any failure reads the same to the visitor: wrong details. Saying
        // which half was wrong would help someone guessing at the door.
        this.failed.set(true);
        this.busy.set(false);
        this.password.set('');
      },
    });
  }
}
