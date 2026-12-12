import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { Api } from '../../api/api';
import { ScoringRule, Word } from './engine';

/** The ten category codes from the design's A4 chips. */
export type CategoryCode =
  | 'baby_things'
  | 'animals'
  | 'food'
  | 'cartoons'
  | 'tanzania'
  | 'family'
  | 'everyday'
  | 'funny'
  | 'music'
  | 'birthday';

export type Difficulty = 'easy' | 'medium' | 'hard';

/** How many words a category holds, so an empty chip can be shown as such. */
export interface CategoryStock {
  code: CategoryCode;
  counts: Record<Difficulty, number>;
  total: number;
}

export interface Deck {
  category: CategoryCode;
  difficulty: Difficulty;
  words: Word[];
}

export interface BoardRow {
  rank: number;
  score_id: number;
  player_name: string;
  score: number;
  correct: number;
  passed: number;
  category: CategoryCode;
  difficulty: Difficulty;
}

export interface Board {
  board: BoardRow[];
}

export interface SavedRound extends Board {
  score: { id: number; player_name: string; score: number };
}

interface RulePayload {
  points_correct: number;
  points_pass: number;
  round_seconds: number[];
  deck_size: number;
}

/** The rule plus the round lengths the setup screen offers. */
export interface HeadsUpRules extends ScoringRule {
  roundSeconds: number[];
}

/**
 * Berry Heads Up over HTTP (screens A4 and A5).
 *
 * Three calls, none of them during play: the rule and the categories when the
 * setup screen opens, a deck when the round starts, and the result when it
 * ends. Nothing about a tilt ever leaves the phone — which is just as well,
 * because the phone is on somebody's forehead and the wifi is a garden's.
 */
@Injectable({ providedIn: 'root' })
export class HeadsUpApi {
  private readonly api = inject(Api);

  rules(): Observable<HeadsUpRules> {
    return this.api.get<RulePayload>('/games/heads-up/rules/').pipe(
      map((payload) => ({
        pointsCorrect: payload.points_correct,
        pointsPass: payload.points_pass,
        roundSeconds: payload.round_seconds,
      })),
    );
  }

  categories(): Observable<CategoryStock[]> {
    return this.api.get<CategoryStock[]>('/games/heads-up/categories/');
  }

  deck(category: CategoryCode, difficulty: Difficulty): Observable<Deck> {
    return this.api.get<Deck>('/games/heads-up/deck/', { category, difficulty });
  }

  board(): Observable<Board> {
    return this.api.get<Board>('/games/heads-up/scores/');
  }

  save(
    name: string,
    category: CategoryCode,
    difficulty: Difficulty,
    seconds: number,
    correct: number,
    passed: number,
    score: number,
  ): Observable<SavedRound> {
    return this.api.post<SavedRound>('/games/heads-up/scores/', {
      player_name: name,
      category,
      difficulty,
      seconds,
      correct,
      passed,
      score,
    });
  }
}
