import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { API_BASE } from '../../../core/api/api';
import { EventConfig } from '../../../core/event/event-config';
import { I18n } from '../../../core/i18n/i18n';

/** Every destination a printed card can point at, in the order they print. */
const TARGETS = ['home', 'arcade', 'gallery', 'schedule', 'guestbook', 'wishes'] as const;

type Target = (typeof TARGETS)[number];

interface Card {
  target: Target;
  label: string;
  url: string;
  image: string;
}

/**
 * Printable QR cards (delivery step 3).
 *
 * Guests arrive and scan a card by the cake table, so these are physical
 * things: one card per destination, cut out and placed around the party. The
 * sheet prints straight from the browser — the sidebar and the controls drop
 * away on paper.
 *
 * The codes are drawn by Django from the site address the owner configures,
 * not from the address of whatever machine opened this page. A card printed
 * from a laptop pointing at `localhost` would be useless on the day, so when
 * no address is set this screen refuses to draw anything and says why.
 */
@Component({
  selector: 'olb-admin-qr',
  imports: [RouterLink],
  templateUrl: './qr-cards.html',
  styleUrl: './qr-cards.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminQrCards implements OnInit {
  private readonly i18n = inject(I18n);
  private readonly event = inject(EventConfig);

  protected readonly t = this.i18n.t;
  protected readonly base = computed(() => this.event.event()?.site_base_url ?? '');

  protected readonly cards = computed<Card[]>(() => {
    const base = this.base().replace(/\/$/, '');
    if (!base) return [];
    const labels = this.t().admin.qrTargets;
    return TARGETS.map((target) => ({
      target,
      label: labels[target],
      url: `${base}${target === 'home' ? '' : '/' + target}`,
      image: `${API_BASE}/qr/${target}.svg`,
    }));
  });

  ngOnInit(): void {
    this.event.load().subscribe({ error: () => undefined });
  }

  protected print(): void {
    window.print();
  }
}
