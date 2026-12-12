import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { HUNT_SESSION } from '../../../core/games/hunt-sync';
import { BoardPhoto, BoardRow, PhotoHuntApi } from '../../../core/games/photo-hunt';
import { SessionMessage, SessionSocket } from '../../../core/games/session-socket';
import { I18n } from '../../../core/i18n/i18n';
import { Lang } from '../../../core/i18n/translations';

/** How many polaroids the wall holds. Beyond this the oldest drop off. */
const WALL = 5;

/** A photo with everything the template needs already worked out. */
interface Polaroid {
  id: number;
  url: string;
  caption: string;
  tilt: number;
}

/** The angles keepsake cards are tilted to, from the design handoff. */
const TILTS = [-3, 2, -1.5, 4, -2.5];

/**
 * Screen T4 — the television during the photo hunt (FR-H5).
 *
 * Approved photographs as tilted polaroids on gingham, with the leaderboard
 * beside them. The newest one is the large card, because the hunt's reward is
 * seeing your own photo go up: it should be the thing that changes, and it
 * should be the biggest thing on the screen.
 *
 * This display takes everything from one message. There is no clock to keep in
 * step and no state to accumulate — the host sends the whole board each time
 * it changes, so a television that was unplugged and brought back cannot be
 * showing a stale leaderboard beside a current photo.
 *
 * It does read the board over HTTP once at startup, so that a TV switched on
 * before the host opens their screen is not an empty rectangle.
 */
@Component({
  selector: 'olb-tv-hunt',
  templateUrl: './tv-hunt.html',
  styleUrl: './tv-hunt.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvHunt implements OnInit, OnDestroy {
  private readonly api = inject(PhotoHuntApi);
  private readonly socket = inject(SessionSocket);
  private readonly i18n = inject(I18n);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly t = this.i18n.t;
  protected readonly hostHere = this.socket.partnerPresent;

  protected readonly leaderboard = signal<BoardRow[]>([]);
  protected readonly photos = signal<BoardPhoto[]>([]);
  protected readonly announced = signal(false);
  private readonly latestId = signal<number | null>(null);

  /**
   * The photos in the order the wall shows them: the newest first.
   *
   * The host names the photo it just approved, and that one goes to the front
   * even though the board is already newest-first — because "newest" is by
   * review time, and re-approving something rejected an hour ago should put
   * *that* on the big card, which is what the host just did in front of the
   * room.
   */
  protected readonly wall = computed<Polaroid[]>(() => {
    const swahili = this.i18n.lang() === 'sw';
    const latest = this.latestId();
    const photos = [...this.photos()];
    const moved = photos.findIndex((photo) => photo.id === latest);
    if (moved > 0) photos.unshift(...photos.splice(moved, 1));

    return photos.slice(0, WALL).map((photo, index) => ({
      id: photo.id,
      url: photo.photo_url,
      caption: `${(swahili ? photo.mission_title_sw : photo.mission_title_en) || photo.mission_title_en} · ${photo.credited_to}`,
      tilt: TILTS[index % TILTS.length],
    }));
  });

  protected readonly hero = computed(() => this.wall()[0] ?? null);
  protected readonly rest = computed(() => this.wall().slice(1));

  protected readonly winnerLine = computed(() => {
    const top = this.leaderboard()[0];
    return top ? this.t().hunt.winnerIs.replace('{name}', top.name) : '';
  });

  ngOnInit(): void {
    this.socket.join(HUNT_SESSION, { role: 'display' });
    this.socket.incoming
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((message) => this.heard(message));

    this.api.board().subscribe({
      next: (board) => {
        this.leaderboard.set(board.leaderboard);
        this.photos.set(board.photos);
      },
      // A television has nobody to tell. The host's next message fills it in.
      error: () => undefined,
    });
  }

  ngOnDestroy(): void {
    this.socket.leave();
  }

  private heard(message: SessionMessage): void {
    if (message.type !== 'leaderboard.updated' && message.type !== 'state.sync') return;

    this.leaderboard.set((message['leaderboard'] as BoardRow[]) ?? []);
    this.photos.set((message['photos'] as BoardPhoto[]) ?? []);
    this.latestId.set((message['latest_id'] as number | null) ?? null);
    this.announced.set(message['announced'] === true);

    // The TV follows the host's language, as the other displays do: the room
    // reads this across the garden and nobody is going to walk over to it.
    const lang = message['lang'];
    if (lang === 'en' || lang === 'sw') this.i18n.setLang(lang as Lang);
  }
}
