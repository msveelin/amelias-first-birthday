import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';

export interface LeaderboardRow {
  rank: number;
  attempt_id: number;
  changer_name: string;
  elapsed_ms: number;
  recorded_at: string;
}

export interface Leaderboard {
  board: LeaderboardRow[];
  fastest: LeaderboardRow | null;
}

export interface RecordedAttempt extends Leaderboard {
  attempt: { id: number; changer_name: string; elapsed_ms: number; recorded_at: string };
}

/**
 * Nappy Dash over HTTP (FR-H2).
 *
 * Recording answers with the recomputed board in the same response, so the
 * host screen can never show a time the leaderboard disagrees with.
 */
@Injectable({ providedIn: 'root' })
export class NappyDash {
  private readonly api = inject(Api);

  leaderboard(): Observable<Leaderboard> {
    return this.api.get<Leaderboard>('/games/nappy-dash/leaderboard/');
  }

  record(changerName: string, elapsedMs: number): Observable<RecordedAttempt> {
    return this.api.post<RecordedAttempt>('/games/nappy-dash/attempts/', {
      changer_name: changerName,
      elapsed_ms: Math.round(elapsedMs),
    });
  }

  undo(attemptId: number): Observable<Leaderboard> {
    return this.api.delete<Leaderboard>(`/games/nappy-dash/attempts/${attemptId}/`);
  }
}
