import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Api } from '../../api/api';
import { RunSummary, ScoringRule } from './engine';

/** The scoring rule as the server sends it, before it is given nicer names. */
interface RulePayload {
  points_per_metre: number;
  points_per_strawberry: number;
  points_per_golden: number;
  start_speed: number;
  speed_gain: number;
  top_speed: number;
}

export interface BoardRow {
  rank: number;
  score_id: number;
  player_name: string;
  score: number;
  distance: number;
  strawberries: number;
  golden: number;
}

/** The design's "Best today 2,010 (Daudi)" line. */
export interface BestToday {
  player_name: string;
  score: number;
}

export interface Board {
  board: BoardRow[];
  best_today: BestToday | null;
}

export interface SavedRun extends Board {
  score: { id: number; player_name: string; score: number };
}

/**
 * Berry Dino Run over HTTP (SRS delivery step 8).
 *
 * Three calls, none of them in the game loop: the scoring rule comes down once
 * when the screen opens, and a finished run goes up once when it ends. Nothing
 * about a jump ever leaves the phone.
 */
@Injectable({ providedIn: 'root' })
export class DinoRunApi {
  private readonly api = inject(Api);

  /**
   * The scoring rule.
   *
   * Fetched rather than written into the engine so there is one copy of it: a
   * strawberry is worth what the server says it is worth, and the server
   * checks a saved run against the same arithmetic the HUD counted up with.
   */
  rules(): Observable<ScoringRule> {
    return this.api.get<RulePayload>('/games/dino-run/rules/').pipe(
      map((payload) => ({
        pointsPerMetre: payload.points_per_metre,
        pointsPerStrawberry: payload.points_per_strawberry,
        pointsPerGolden: payload.points_per_golden,
        startSpeed: payload.start_speed,
        speedGain: payload.speed_gain,
        topSpeed: payload.top_speed,
      })),
    );
  }

  board(): Observable<Board> {
    return this.api.get<Board>('/games/dino-run/scores/');
  }

  /** Answers with the board the run landed on, so the sheet shows both at once. */
  save(name: string, run: RunSummary): Observable<SavedRun> {
    return this.api.post<SavedRun>('/games/dino-run/scores/', {
      player_name: name,
      score: run.score,
      distance: run.distance,
      strawberries: run.strawberries,
      golden: run.golden,
      ran_for_ms: run.ranForMs,
      ended_by: run.endedBy,
    });
  }
}
