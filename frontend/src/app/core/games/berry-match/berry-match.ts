import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../../api/api';
import { LevelRules } from './engine';

export interface Level extends LevelRules {
  id: number;
}

export interface BoardRow {
  rank: number;
  score_id: number;
  player_name: string;
  score: number;
  moves_used: number;
  level_number: number;
  reached_goal: boolean;
}

export interface RunToSave {
  player_name: string;
  level: number;
  score: number;
  moves_used: number;
  reached_goal: boolean;
}

export interface SavedRun {
  score: { id: number; player_name: string; score: number; level_number: number };
  board: BoardRow[];
}

/**
 * Berry Match over HTTP (SRS delivery step 7).
 *
 * Two calls, and neither of them is in the game loop: the levels come down
 * once when the screen opens, and a score goes up once when a run ends. The
 * board itself never leaves the phone — a swap a second with a round trip
 * behind it would be unplayable on party wifi, and a one-year-old's match-3
 * is not worth an authoritative server.
 */
@Injectable({ providedIn: 'root' })
export class BerryMatchApi {
  private readonly api = inject(Api);

  /** Every level, in order. Public: a guest's phone holds no token. */
  levels(): Observable<Level[]> {
    return this.api.get<Level[]>('/games/berry-match/levels/');
  }

  board(levelNumber?: number): Observable<{ board: BoardRow[] }> {
    return this.api.get<{ board: BoardRow[] }>(
      '/games/berry-match/scores/',
      levelNumber ? { level: levelNumber } : undefined,
    );
  }

  /** Answers with the board the run landed on, so the sheet shows both at once. */
  save(run: RunToSave): Observable<SavedRun> {
    return this.api.post<SavedRun>('/games/berry-match/scores/', run);
  }
}
