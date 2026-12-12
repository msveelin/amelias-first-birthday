import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Api } from '../api/api';

/** A mission as the server sends it: both languages, as with the schedule. */
export interface Mission {
  id: number;
  title_en: string;
  title_sw: string;
  description_en: string;
  description_sw: string;
  points: number;
  position: number;
  active: boolean;
}

/** What a mission looks like once a language has been chosen. */
export interface MissionText {
  id: number;
  title: string;
  description: string;
  points: number;
}

/** The four states screen A6 draws a pill for. */
export type MissionStatus = 'todo' | 'waiting' | 'approved' | 'rejected';

export interface MyMission {
  mission: Mission;
  status: MissionStatus;
  points: number;
  entry_id: number | null;
  thumbnail_url: string;
}

export interface MyHunt {
  missions: MyMission[];
  approved: number;
  waiting: number;
  to_go: number;
  points: number;
}

export interface BoardRow {
  rank: number;
  name: string;
  points: number;
  approved: number;
}

/** An approved photograph, which is the only kind that leaves the host's laptop. */
export interface BoardPhoto {
  id: number;
  mission_title_en: string;
  mission_title_sw: string;
  credited_to: string;
  photo_url: string;
  thumbnail_url: string;
  width: number;
  height: number;
}

export interface HuntBoard {
  leaderboard: BoardRow[];
  photos: BoardPhoto[];
  counts: { waiting: number; approved: number; rejected: number };
  missions_total: number;
}

/** A submission, as the host's review grid sees it. */
export interface HuntEntry {
  id: number;
  mission: number;
  mission_title: string;
  hunter_name: string;
  team: number | null;
  credited_to: string;
  photo_url: string;
  thumbnail_url: string;
  /** Full quality, for the host who wants a proper look before deciding. */
  original_url: string;
  width: number;
  height: number;
  status: MissionStatus;
  points: number;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface Reviewed extends HuntBoard {
  entry: HuntEntry;
}

export interface Submitted extends HuntBoard {
  entry: HuntEntry;
}

/** Pick the language's column, falling back to English as every screen does. */
export function missionText(mission: Mission, swahili: boolean): MissionText {
  return {
    id: mission.id,
    title: (swahili ? mission.title_sw : mission.title_en) || mission.title_en,
    description:
      (swahili ? mission.description_sw : mission.description_en) || mission.description_en,
    points: mission.points,
  };
}

/**
 * The Berry Photo Hunt over HTTP (FR-H5).
 *
 * A photograph is the one thing in this app that a guest's phone *uploads*,
 * so `submit` sends `FormData` and not JSON. Angular's `HttpClient` must be
 * left to set the content type itself: writing `multipart/form-data` by hand
 * omits the boundary, and Django then sees a body it cannot parse.
 */
@Injectable({ providedIn: 'root' })
export class PhotoHuntApi {
  private readonly api = inject(Api);

  missions(): Observable<Mission[]> {
    return this.api.get<Mission[]>('/games/photo-hunt/missions/');
  }

  /** Screen A6: the missions with this hunter's own state on each. */
  mine(name: string, teamId: number | null): Observable<MyHunt> {
    const params: Record<string, string> = { name };
    if (teamId) params['team'] = String(teamId);
    return this.api.get<MyHunt>('/games/photo-hunt/mine/', params);
  }

  /** Public: the leaderboard and the approved photographs. */
  board(): Observable<HuntBoard> {
    return this.api.get<HuntBoard>('/games/photo-hunt/board/');
  }

  submit(
    missionId: number,
    name: string,
    teamId: number | null,
    photo: File,
  ): Observable<Submitted> {
    const form = new FormData();
    form.append('mission', String(missionId));
    form.append('hunter_name', name);
    if (teamId) form.append('team', String(teamId));
    form.append('photo', photo, photo.name || 'photo.jpg');
    return this.api.post<Submitted>('/games/photo-hunt/entries/', form);
  }

  /** The host's queue. Admin only — a list of unapproved photos is not public. */
  queue(status: 'waiting' | 'approved' | 'rejected' = 'waiting'): Observable<HuntEntry[]> {
    return this.api.get<HuntEntry[]>('/games/photo-hunt/entries/', { status });
  }

  review(entryId: number, decision: 'approve' | 'reject'): Observable<Reviewed> {
    return this.api.post<Reviewed>(`/games/photo-hunt/entries/${entryId}/review/`, { decision });
  }

  remove(entryId: number): Observable<HuntBoard> {
    return this.api.delete<HuntBoard>(`/games/photo-hunt/entries/${entryId}/`);
  }
}
