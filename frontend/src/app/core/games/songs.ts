import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';
import { TeamScore } from './charades';

export type Embeddable = 'unknown' | 'ok' | 'blocked';

export interface Song {
  id: number;
  youtube_id: string;
  title: string;
  artist: string;
  start_seconds: number;
  clip_seconds: number;
  position: number;
  embeddable: Embeddable;
  embed_checked_at: string | null;
}

export interface Guess {
  id: number;
  song: number;
  team: number;
  team_name: string;
  guessed_title: string;
  guessed_artist: string;
  parts: string[];
  outcome: 'pending' | 'correct' | 'wrong';
  points: number;
  submitted_at: string;
}

export interface JudgedGuess {
  guess: Guess;
  teams: TeamScore[];
}

export interface SongRound {
  round: number;
  song: number;
  title: string;
  played: boolean;
  winners: { team_name: string; parts: string[]; points: number }[];
}

export interface GuessDraft {
  song: number;
  team: number;
  guessed_title: string;
  guessed_artist: string;
}

/**
 * Guess That Song over HTTP (FR-H4).
 *
 * The playlist is an admin call. It holds the answers, and a public list of
 * titles and artists would hand every phone in the garden the thing the game
 * is asking the room to work out. Sending a guess needs no sign-in, because it
 * comes from a guest's own phone.
 */
@Injectable({ providedIn: 'root' })
export class Songs {
  private readonly api = inject(Api);

  playlist(): Observable<Song[]> {
    return this.api.get<Song[]>('/games/songs/');
  }

  rounds(): Observable<SongRound[]> {
    return this.api.get<SongRound[]>('/games/songs/rounds/');
  }

  /** What a browser found out by trying to play it. */
  recordEmbedCheck(songId: number, embeddable: 'ok' | 'blocked'): Observable<Song> {
    return this.api.post<Song>(`/games/songs/${songId}/embed-check/`, { embeddable });
  }

  guesses(songId: number): Observable<Guess[]> {
    return this.api.get<Guess[]>('/games/songs/guesses/', { song: songId });
  }

  sendGuess(draft: GuessDraft): Observable<Guess> {
    return this.api.post<Guess>('/games/songs/guesses/', draft);
  }

  judge(guessId: number, outcome: 'correct' | 'wrong' | 'pending'): Observable<JudgedGuess> {
    return this.api.post<JudgedGuess>(`/games/songs/guesses/${guessId}/judge/`, { outcome });
  }

  /** Every team's total, across every game. Public. */
  scoreboard(): Observable<{ teams: TeamScore[] }> {
    return this.api.get<{ teams: TeamScore[] }>('/games/scoreboard/');
  }
}
