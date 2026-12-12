import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Charades, TeamScore } from '../../../core/games/charades';
import { MissionStatus, MyHunt, MyMission, PhotoHuntApi } from '../../../core/games/photo-hunt';
import { I18n } from '../../../core/i18n/i18n';

/** The player's own name, under the key every other guest screen uses. */
const NAME_KEY = 'olb.name';

/**
 * How often this screen asks whether the host has got to a photo yet.
 *
 * It polls, and only while something of this hunter's is waiting. The
 * alternative was to put the phone on the hunt's socket, which is what the
 * television does — but the TV is one screen showing one thing, and this is
 * every guest's phone. Thirty open WebSockets to hear an answer that concerns
 * one of them is a worse trade than a request every eight seconds that stops
 * the moment the queue is empty.
 *
 * Eight seconds because the wait is social: a guest hands their photo in and
 * looks up at the TV. A minute of staring at "Waiting" would read as broken,
 * and a second would be a poll nobody asked for.
 */
const POLL_MS = 8000;

/**
 * Which team this phone is hunting for.
 *
 * Remembered separately from the name, because they change independently: a
 * guest keeps their name all afternoon and may be handed a team halfway
 * through. "0" and a missing key both mean on my own.
 */
const TEAM_KEY = 'olb.team';

/** A mission as the template draws it: one row of screen A6. */
interface Row {
  id: number;
  title: string;
  description: string;
  points: number;
  status: MissionStatus;
  thumbnail: string;
  sending: boolean;
  error: string;
}

/**
 * Screen A6 — the Berry Photo Hunt on a guest's own phone (FR-H5).
 *
 * Five missions, a photograph for each, and a status pill that says where it
 * has got to. Nothing here is a game loop: the phone takes a photo, sends it,
 * and waits for the host to approve it, which is the whole interaction.
 *
 * **The camera is reached through a plain file input.** `capture="environment"`
 * asks a phone for its back camera, and a phone that does not understand it
 * offers the photo library instead — which is the right fallback, because a
 * guest may well want the photo they took five minutes ago. Opening the camera
 * through `getUserMedia` and drawing frames to a canvas would be a worse
 * photograph taken with more code: no flash, no focus tap, no HDR, and a
 * permission prompt before anything is on screen.
 *
 * There is no sign-in. The name is typed and remembered, and the server
 * treats it as a label rather than as proof — all it decides is whose missions
 * these are, and the host can see every photograph either way.
 */
@Component({
  selector: 'olb-hunt-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './hunt-page.html',
  styleUrl: './hunt-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HuntPage implements OnInit, OnDestroy {
  private readonly api = inject(PhotoHuntApi);
  /** `/games/teams/` is shared across the party games and lives in this service. */
  private readonly teamsApi = inject(Charades);
  private readonly i18n = inject(I18n);

  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  protected readonly t = this.i18n.t;
  protected readonly lang = this.i18n.lang;

  protected readonly hunt = signal<MyHunt | null>(null);
  protected readonly teams = signal<TeamScore[]>([]);
  protected readonly loadFailed = signal(false);

  protected readonly playerName = signal(this.remembered(NAME_KEY));
  protected readonly teamId = signal(Number(this.remembered(TEAM_KEY)) || 0);
  /** Who-are-you is shown until a name is known, and again on "Not you?". */
  protected readonly asking = signal(this.remembered(NAME_KEY) === '');

  /** Per-mission upload state, keyed by mission id. */
  private readonly sending = signal<Set<number>>(new Set());
  private readonly errors = signal<Record<number, string>>({});

  /** Which mission the file picker was opened for. */
  private pickingFor = 0;

  /** Running only while a photo of ours is with the host. */
  private poll: ReturnType<typeof setInterval> | null = null;

  protected readonly teamName = computed(
    () => this.teams().find((team) => team.id === this.teamId())?.name ?? '',
  );

  protected readonly rows = computed<Row[]>(() => {
    const swahili = this.lang() === 'sw';
    const sending = this.sending();
    const errors = this.errors();
    return (this.hunt()?.missions ?? []).map((row: MyMission) => ({
      id: row.mission.id,
      title: (swahili ? row.mission.title_sw : row.mission.title_en) || row.mission.title_en,
      description:
        (swahili ? row.mission.description_sw : row.mission.description_en) ||
        row.mission.description_en,
      points: row.mission.points,
      status: row.status,
      thumbnail: row.thumbnail_url,
      sending: sending.has(row.mission.id),
      error: errors[row.mission.id] ?? '',
    }));
  });

  /** The design's five-segment bar: one segment per mission, in its state. */
  protected readonly segments = computed(() => this.rows().map((row) => row.status));

  protected readonly progressLine = computed(() => {
    const hunt = this.hunt();
    if (!hunt) return '';
    return this.t()
      .hunt.progress.replace('{approved}', String(hunt.approved))
      .replace('{waiting}', String(hunt.waiting))
      .replace('{togo}', String(hunt.to_go));
  });

  protected readonly pointsLine = computed(() =>
    this.t().hunt.points.replace('{n}', String(this.hunt()?.points ?? 0)),
  );

  protected readonly playingLine = computed(() => {
    const strings = this.t().hunt;
    const team = this.teamName();
    return team
      ? strings.playingFor.replace('{team}', team)
      : strings.playingAs.replace('{name}', this.playerName());
  });

  protected readonly canStart = computed(() => this.playerName().trim() !== '');

  ngOnInit(): void {
    // The team list is public and small; it is needed before the hunt so the
    // chooser has something in it.
    this.teamsApi.teams().subscribe({
      next: (teams) => this.teams.set(teams),
      error: () => undefined, // playing alone still works
    });
    if (!this.asking()) this.load();
  }

  ngOnDestroy(): void {
    if (this.poll !== null) clearInterval(this.poll);
  }

  protected toggleLang(): void {
    this.i18n.toggle();
  }

  protected start(): void {
    const name = this.playerName().trim();
    if (!name) return;
    this.playerName.set(name);
    this.remember(NAME_KEY, name);
    this.remember(TEAM_KEY, String(this.teamId()));
    this.asking.set(false);
    this.load();
  }

  protected changeName(): void {
    this.asking.set(true);
  }

  protected pickTeam(id: number): void {
    this.teamId.set(id);
  }

  /** Open the camera (or the photo library) for one mission. */
  protected takePhoto(missionId: number): void {
    this.pickingFor = missionId;
    const input = this.picker().nativeElement;
    // Cleared first, or choosing the same file twice in a row fires no change
    // event and the second attempt silently does nothing.
    input.value = '';
    input.click();
  }

  protected onPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const missionId = this.pickingFor;
    if (!file || !missionId) return;
    this.send(missionId, file);
  }

  protected statusLabel(status: MissionStatus): string {
    const strings = this.t().hunt;
    switch (status) {
      case 'approved':
        return strings.statusApproved;
      case 'waiting':
        return strings.statusWaiting;
      case 'rejected':
        return strings.statusRejected;
      default:
        return strings.statusTodo;
    }
  }

  protected buttonLabel(status: MissionStatus): string {
    return status === 'rejected' ? this.t().hunt.retake : this.t().hunt.takePhoto;
  }

  private send(missionId: number, file: File): void {
    this.sending.update((set) => new Set(set).add(missionId));
    this.errors.update((all) => ({ ...all, [missionId]: '' }));

    this.api.submit(missionId, this.playerName().trim(), this.teamId() || null, file).subscribe({
      next: () => {
        this.stopSending(missionId);
        // Re-read rather than patching the row by hand: the server decides
        // what a submission did to this hunter's counts, and two answers to
        // that question is one too many.
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.stopSending(missionId);
        this.errors.update((all) => ({ ...all, [missionId]: this.reason(failure) }));
      },
    });
  }

  private stopSending(missionId: number): void {
    this.sending.update((set) => {
      const next = new Set(set);
      next.delete(missionId);
      return next;
    });
  }

  private load(): void {
    this.api.mine(this.playerName().trim(), this.teamId() || null).subscribe({
      next: (hunt) => {
        this.hunt.set(hunt);
        this.loadFailed.set(false);
        this.watchForTheHost(hunt.waiting > 0);
      },
      error: () => this.loadFailed.set(true),
    });
  }

  /**
   * Keep asking while the host has something of ours, and stop when they do not.
   *
   * Started and stopped from the answer itself rather than from a flag kept
   * alongside it, so the two cannot disagree: if the server says nothing is
   * waiting, there is nothing left to wait for.
   */
  private watchForTheHost(waiting: boolean): void {
    if (waiting === (this.poll !== null)) return;
    if (!waiting) {
      clearInterval(this.poll!);
      this.poll = null;
      return;
    }
    this.poll = setInterval(() => this.load(), POLL_MS);
  }

  /**
   * Turn a refusal into something a guest can read.
   *
   * The server's codes are translated here; anything else falls back to the
   * status line, which is not pretty but is at least true.
   */
  private reason(failure: HttpErrorResponse): string {
    const strings = this.t().hunt;
    const body = failure.error as Record<string, unknown> | null;
    const raw = body?.['code'];
    const code = Array.isArray(raw) ? String(raw[0]) : typeof raw === 'string' ? raw : '';
    const known: Record<string, string> = {
      too_big: strings.tooBig,
      not_an_image: strings.notAnImage,
      image_too_large: strings.imageTooLarge,
      name_missing: strings.nameMissing,
    };
    return known[code] ?? strings.trouble;
  }

  private remembered(key: string): string {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  }

  private remember(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }
}
