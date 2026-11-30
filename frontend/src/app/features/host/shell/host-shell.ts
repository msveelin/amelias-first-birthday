import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { SessionSocket } from '../../../core/games/session-socket';
import { I18n } from '../../../core/i18n/i18n';

/**
 * The switcher, in the design's order. Game names are not translated.
 *
 * `phone` marks a game played partly on a guest's own handset, which is what
 * decides whether the bar reports one.
 */
const GAMES = [
  { name: 'Nappy Dash', slug: 'nappy-dash', built: true, phone: false },
  { name: 'Charades', slug: 'charades', built: true, phone: true },
  { name: 'Guess That Song', slug: 'guess-that-song', built: true, phone: true },
  { name: 'Photo hunt', slug: 'photo-hunt', built: false, phone: false },
];

/**
 * The host frame, screens H1 to H4.
 *
 * A laptop screen, not a phone: the host stands at the party with this open
 * and drives whatever is on the TV. The bar carries the game switcher, whether
 * the TV is actually listening, and the link that opens the TV display.
 *
 * The TV link opens in a new window on purpose. The host screen has to stay
 * where it is — it holds the running clock.
 */
@Component({
  selector: 'olb-host-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './host-shell.html',
  styleUrl: './host-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostShell {
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly socket = inject(SessionSocket);

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;
  // Whether a television is actually answering, not merely whether this
  // screen's own socket is open.
  protected readonly tvHere = this.socket.partnerPresent;
  protected readonly phoneName = this.socket.performerName;
  protected readonly phoneLabels = this.socket.partnerLabels;
  protected readonly games = GAMES;

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** The game whose host screen is open, if it is one that has been built. */
  private readonly open = computed(
    () => GAMES.find((game) => game.built && this.url().includes(`/host/${game.slug}`)) ?? null,
  );

  /** Which TV display belongs to the game on screen. */
  protected readonly tvPath = computed(() => {
    const open = this.open();
    return open ? `/tv/${open.slug}` : null;
  });

  /** Only a game played on a guest's phone reports whether one is there. */
  protected readonly wantsPhone = computed(() => this.open()?.phone === true);

  /**
   * How the bar reports the phones.
   *
   * Charades has one phone, named, because the host needs to know who is
   * holding it. Guess That Song has one per team, so a count is what matters
   * and a list of three names would not fit anyway.
   */
  protected readonly phonesHere = computed(() =>
    this.open()?.slug === 'charades' ? (this.phoneName() ? 1 : 0) : this.phoneLabels().length,
  );

  protected readonly phoneLabel = computed(() => {
    const slug = this.open()?.slug;
    if (slug === 'charades') {
      const name = this.phoneName();
      return name
        ? this.t().charades.phoneHere.replace('{name}', name)
        : this.t().charades.phoneWaiting;
    }
    const count = this.phoneLabels().length;
    const strings = this.t().songs;
    return count ? strings.teamPhones.replace('{n}', String(count)) : strings.noPhones;
  });

  protected toggleLang(): void {
    this.i18n.toggle();
  }
}
