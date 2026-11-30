import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';

export type Difficulty = 'easy' | 'medium' | 'hard';

/** The nine categories from the design handoff; labels come from i18n. */
export const CATEGORY_CODES = [
  'baby_things',
  'animals',
  'movies',
  'everyday',
  'family',
  'funny',
  'disney',
  'tanzanian',
  'birthday',
] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];

export interface CategoryStock {
  code: CategoryCode;
  counts: Record<Difficulty, number>;
}

export interface TeamScore {
  id: number;
  name: string;
  position: number;
  score: number;
}

export interface Prompt {
  id: number;
  text_en: string;
  text_sw: string;
  category: CategoryCode;
  difficulty: Difficulty;
}

export type Outcome = 'correct' | 'incorrect' | 'skipped' | 'timed_out';

export interface RoundDraft {
  team: number;
  prompt: number | null;
  performer_name: string;
  outcome: Outcome;
  seconds: number;
}

export interface RecordedRound {
  round: { id: number; outcome: Outcome; points: number };
  teams: TeamScore[];
}

/**
 * Strawberry Charades over HTTP (FR-H3).
 *
 * Drawing a prompt is an admin call and the response is never cached: this is
 * the one piece of the game that must not reach another screen. From here it
 * travels to the performer's phone over the socket, addressed to that phone
 * alone.
 */
@Injectable({ providedIn: 'root' })
export class Charades {
  private readonly api = inject(Api);

  teams(): Observable<TeamScore[]> {
    return this.api.get<TeamScore[]>('/games/teams/');
  }

  /** Every team's total, across every game. One number, one endpoint. */
  scoreboard(): Observable<{ teams: TeamScore[] }> {
    return this.api.get<{ teams: TeamScore[] }>('/games/scoreboard/');
  }

  categories(): Observable<CategoryStock[]> {
    return this.api.get<CategoryStock[]>('/games/charades/categories/');
  }

  draw(category: CategoryCode, difficulty: Difficulty): Observable<Prompt> {
    return this.api.get<Prompt>('/games/charades/draw/', { category, difficulty });
  }

  record(round: RoundDraft): Observable<RecordedRound> {
    return this.api.post<RecordedRound>('/games/charades/rounds/', round);
  }

  undo(roundId: number): Observable<{ teams: TeamScore[] }> {
    return this.api.delete<{ teams: TeamScore[] }>(`/games/charades/rounds/${roundId}/`);
  }
}
