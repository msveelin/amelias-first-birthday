import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Api } from '../../../core/api/api';
import { I18n } from '../../../core/i18n/i18n';
import { Strings } from '../../../core/i18n/translations';

/** What a column holds, and how it is edited. */
type ColumnKind = 'text' | 'number' | 'bool' | 'select';

interface Column {
  field: string;
  /** Reads its own label out of the strings, so the header translates. */
  label: (t: Strings) => string;
  kind: ColumnKind;
  options?: string[];
  /** How much of the row's width it takes, as a grid track. */
  track: string;
  blank: string | number | boolean;
}

interface Tab {
  key: string;
  label: (t: Strings) => string;
  /** The list endpoint. A row's own endpoint is this plus its id. */
  path: string;
  columns: Column[];
  /** Rows come back as a bare array from every one of these endpoints. */
  sortBy?: string;
}

const CHARADES_CATEGORIES = [
  'baby_things',
  'animals',
  'movies',
  'everyday',
  'family',
  'funny',
  'disney',
  'tanzanian',
  'birthday',
];

const HEADS_UP_CATEGORIES = [
  'baby_things',
  'animals',
  'food',
  'cartoons',
  'tanzania',
  'family',
  'everyday',
  'funny',
  'music',
  'birthday',
];

const DIFFICULTIES = ['easy', 'medium', 'hard'];

/**
 * The six tabs of screen AD4, as data.
 *
 * Six models with six shapes, one table. The alternative was six components
 * that each did add, edit and delete against a different endpoint, which is
 * the same screen written six times and five more places for a bug to live.
 *
 * Every endpoint here already existed for its own game; this screen adds no
 * API of its own.
 */
const TABS: Tab[] = [
  {
    key: 'songs',
    label: (t) => t.gamesConfig.tabs.songs,
    path: '/games/songs/',
    sortBy: 'position',
    columns: [
      { field: 'position', label: (t) => t.gamesConfig.colOrder, kind: 'number', track: '70px', blank: 0 },
      { field: 'title', label: (t) => t.songs.songTitle, kind: 'text', track: '1.4fr', blank: '' },
      { field: 'artist', label: (t) => t.songs.artistLabel, kind: 'text', track: '1fr', blank: '' },
      { field: 'youtube_id', label: (t) => t.gamesConfig.colYoutube, kind: 'text', track: '1fr', blank: '' },
      { field: 'start_seconds', label: (t) => t.gamesConfig.colStart, kind: 'number', track: '80px', blank: 45 },
      { field: 'clip_seconds', label: (t) => t.gamesConfig.colClip, kind: 'number', track: '80px', blank: 15 },
    ],
  },
  {
    key: 'charades',
    label: (t) => t.gamesConfig.tabs.charades,
    path: '/games/charades/prompts/',
    columns: [
      { field: 'text_en', label: (t) => t.gamesConfig.colText, kind: 'text', track: '1.4fr', blank: '' },
      { field: 'text_sw', label: (t) => t.gamesConfig.colTextSw, kind: 'text', track: '1.4fr', blank: '' },
      {
        field: 'category',
        label: (t) => t.gamesConfig.colCategory,
        kind: 'select',
        options: CHARADES_CATEGORIES,
        track: '150px',
        blank: 'animals',
      },
      {
        field: 'difficulty',
        label: (t) => t.gamesConfig.colDifficulty,
        kind: 'select',
        options: DIFFICULTIES,
        track: '120px',
        blank: 'medium',
      },
    ],
  },
  {
    key: 'headsUp',
    label: (t) => t.gamesConfig.tabs.headsUp,
    path: '/games/heads-up/words/',
    columns: [
      { field: 'text_en', label: (t) => t.gamesConfig.colText, kind: 'text', track: '1.4fr', blank: '' },
      { field: 'text_sw', label: (t) => t.gamesConfig.colTextSw, kind: 'text', track: '1.4fr', blank: '' },
      {
        field: 'category',
        label: (t) => t.gamesConfig.colCategory,
        kind: 'select',
        options: HEADS_UP_CATEGORIES,
        track: '150px',
        blank: 'animals',
      },
      {
        field: 'difficulty',
        label: (t) => t.gamesConfig.colDifficulty,
        kind: 'select',
        options: DIFFICULTIES,
        track: '120px',
        blank: 'medium',
      },
    ],
  },
  {
    key: 'missions',
    label: (t) => t.gamesConfig.tabs.missions,
    path: '/games/photo-hunt/missions/',
    sortBy: 'position',
    columns: [
      { field: 'position', label: (t) => t.gamesConfig.colOrder, kind: 'number', track: '70px', blank: 0 },
      { field: 'title_en', label: (t) => t.gamesConfig.colText, kind: 'text', track: '1fr', blank: '' },
      { field: 'title_sw', label: (t) => t.gamesConfig.colTextSw, kind: 'text', track: '1fr', blank: '' },
      { field: 'description_en', label: (t) => t.admin.colDescriptionEn, kind: 'text', track: '1.2fr', blank: '' },
      { field: 'description_sw', label: (t) => t.admin.colDescriptionSw, kind: 'text', track: '1.2fr', blank: '' },
      { field: 'points', label: (t) => t.gamesConfig.colPoints, kind: 'number', track: '80px', blank: 10 },
      { field: 'active', label: (t) => t.gamesConfig.colActive, kind: 'bool', track: '60px', blank: true },
    ],
  },
  {
    key: 'levels',
    label: (t) => t.gamesConfig.tabs.levels,
    path: '/games/berry-match/levels/',
    sortBy: 'number',
    columns: [
      { field: 'number', label: (t) => t.gamesConfig.colLevel, kind: 'number', track: '80px', blank: 1 },
      { field: 'goal', label: (t) => t.gamesConfig.colGoal, kind: 'number', track: '120px', blank: 500 },
      { field: 'moves', label: (t) => t.gamesConfig.colMoves, kind: 'number', track: '120px', blank: 18 },
      { field: 'kinds', label: (t) => t.gamesConfig.colKinds, kind: 'number', track: '120px', blank: 5 },
    ],
  },
  {
    key: 'teams',
    label: (t) => t.gamesConfig.tabs.teams,
    path: '/games/teams/',
    sortBy: 'position',
    columns: [
      { field: 'position', label: (t) => t.gamesConfig.colOrder, kind: 'number', track: '80px', blank: 0 },
      { field: 'name', label: (t) => t.gamesConfig.colName, kind: 'text', track: '1fr', blank: '' },
    ],
  },
];

type Row = Record<string, unknown> & { id?: number };

/**
 * Screen AD4 — game configuration.
 *
 * Six tabs over six endpoints, driven by the table above. What this screen
 * is for is the things the owner has to change before the party and cannot
 * change from a game: the songs (the playlist ships empty on purpose), the
 * team names (seeded from a mockup), the Berry Match levels and the hunt's
 * missions.
 *
 * Scores and rounds are not editable here. They are a record of what
 * happened, and a screen that let somebody type a different one would make
 * every board in this app a claim rather than a fact.
 */
@Component({
  selector: 'olb-admin-games',
  imports: [FormsModule],
  templateUrl: './games-config.html',
  styleUrl: './games-config.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminGamesConfig implements OnInit {
  private readonly api = inject(Api);
  private readonly i18n = inject(I18n);

  protected readonly t = this.i18n.t;

  protected readonly tabs = TABS;
  protected readonly tabKey = signal(TABS[0].key);
  protected readonly rows = signal<Row[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly editingId = signal<number | null>(null);
  protected readonly draft = signal<Row>({});
  protected readonly adding = signal(false);
  protected readonly saving = signal(false);

  protected readonly tab = computed(() => TABS.find((t) => t.key === this.tabKey()) ?? TABS[0]);

  /** The CSS grid template for the current tab, plus the actions column. */
  protected readonly template = computed(
    () => `${this.tab().columns.map((column) => column.track).join(' ')} 150px`,
  );

  protected readonly countLine = computed(() =>
    this.t().gamesConfig.count.replace('{n}', String(this.rows().length)),
  );

  ngOnInit(): void {
    this.load();
  }

  protected label(column: Column): string {
    return column.label(this.t());
  }

  protected tabLabel(tab: Tab): string {
    return tab.label(this.t());
  }

  protected show(key: string): void {
    this.tabKey.set(key);
    this.cancel();
    this.load();
  }

  protected cellOf(row: Row, column: Column): string {
    const value = row[column.field];
    if (column.kind === 'bool') return value ? '✓' : '—';
    return value === null || value === undefined ? '' : String(value);
  }

  protected draftValue(column: Column): string | number | boolean {
    const value = this.draft()[column.field];
    return (value ?? column.blank) as string | number | boolean;
  }

  protected setDraft(column: Column, value: unknown): void {
    const typed = column.kind === 'number' ? Number(value) : value;
    this.draft.update((row) => ({ ...row, [column.field]: typed }));
  }

  protected add(): void {
    const blank: Row = {};
    for (const column of this.tab().columns) blank[column.field] = column.blank;
    this.draft.set(blank);
    this.adding.set(true);
    this.editingId.set(null);
  }

  protected edit(row: Row): void {
    this.draft.set({ ...row });
    this.editingId.set(row.id ?? null);
    this.adding.set(false);
  }

  protected cancel(): void {
    this.adding.set(false);
    this.editingId.set(null);
    this.draft.set({});
    this.error.set('');
  }

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');

    const body: Row = {};
    for (const column of this.tab().columns) body[column.field] = this.draftValue(column);

    const id = this.editingId();
    const request = id
      ? this.api.patch<Row>(`${this.tab().path}${id}/`, body)
      : this.api.post<Row>(this.tab().path, body);

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.cancel();
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(this.reason(failure));
      },
    });
  }

  protected remove(row: Row): void {
    if (!row.id || !confirm(this.t().gamesConfig.confirmRemove)) return;
    this.api.delete(`${this.tab().path}${row.id}/`).subscribe({
      next: () => this.load(),
      error: (failure: HttpErrorResponse) => this.error.set(this.reason(failure)),
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api.get<Row[]>(this.tab().path).subscribe({
      next: (rows) => {
        this.loading.set(false);
        const sortBy = this.tab().sortBy;
        // Every one of these endpoints is unpaginated and already ordered by
        // the model, but the sort is repeated here so that a row just added
        // lands where it belongs rather than wherever the server put it.
        this.rows.set(
          sortBy
            ? [...rows].sort((a, b) => Number(a[sortBy] ?? 0) - Number(b[sortBy] ?? 0))
            : rows,
        );
      },
      error: (failure: HttpErrorResponse) => {
        this.loading.set(false);
        this.rows.set([]);
        this.error.set(this.reason(failure));
      },
    });
  }

  private reason(failure: HttpErrorResponse): string {
    const body = failure.error;
    if (body && typeof body === 'object') {
      for (const value of Object.values(body as Record<string, unknown>)) {
        if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
        if (typeof value === 'string') return value;
      }
    }
    return [failure.status, failure.statusText].filter(Boolean).join(' ');
  }
}
