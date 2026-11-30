import { Injectable, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';

import { Auth } from '../auth/auth';

/** Anything the group carries. `type` is from the contract in SRS 8.2. */
export interface SessionMessage {
  type: string;
  [field: string]: unknown;
}

/**
 * What this screen is in the session.
 *
 * - `host`: the laptop driving the game. The only role the server will take
 *   actions from, and only once it has proved itself with a token.
 * - `display`: the TV. Listens, and never sends anything but "what is going on?"
 * - `performer`: a player's phone in Charades. Claims the role by name, which
 *   is what gets it the prompt the TV must never see.
 */
export type SessionRole = 'host' | 'display' | 'performer';

/** How long to wait before each reconnection attempt, in milliseconds. */
const BACKOFF_MS = [400, 800, 1600, 3200, 5000];

/**
 * How often a screen says it is still there, and how long either end waits
 * before deciding the other is gone.
 *
 * A display's heartbeat is `state.request` and a performer's is
 * `performer.claim`, both already in the contract, so the host answers each
 * with what that screen needs: a TV that missed a message heals itself within
 * one beat, and so does a phone that missed its prompt. The host's half of the
 * exchange is the `state.sync` it sends back, which is a host-only message
 * type, so another phone in the room cannot be mistaken for a host.
 */
const HEARTBEAT_MS = 10_000;
const WATCHDOG_MS = 5_000;
const STALE_MS = 26_000;

/**
 * The link between a host screen and the screens watching it (SRS 8.2).
 *
 * One device hosts one game at a time, so this is a single connection held at
 * the root: joining a different session closes the old socket. The TV display
 * and each player's phone are separate browser windows with their own copies.
 *
 * Reconnection matters more here than almost anywhere else in the app. The TV
 * may be a stick behind a screen, the laptop may close its lid, and the wifi at
 * a garden party is the wifi at a garden party. So a dropped socket retries
 * with a backoff, and on every fresh connection the host proves itself again
 * while a display asks what it missed and a performer claims their role back.
 *
 * The host's token is sent in a message, not in the URL: a query string is the
 * part of a request that ends up in logs.
 */
@Injectable({ providedIn: 'root' })
export class SessionSocket {
  private readonly auth = inject(Auth);

  private socket: WebSocket | null = null;
  private sessionId = '';
  private role: SessionRole = 'display';
  private claimedName = '';
  /** A label a phone travels under, so the host can count the phones. */
  private label = '';
  private attempt = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private lastHeard = 0;
  private lastPerformer = 0;
  /** Labels seen from other screens, and when, for a host. */
  private seenLabels = new Map<string, number>();
  /**
   * Which host this screen has already said hello to.
   *
   * A host stamps every message with the id of its page load, and a display
   * greets an id it has not greeted before. That is the thing actually worth
   * knowing — "a host has arrived" — and it cannot loop however many messages
   * the host sends.
   *
   * Counting unanswered questions instead does loop. The host answers a
   * performer's claim with both state and a prompt, so a screen receives more
   * syncs than it asked for; each extra one looked like a new host, was
   * greeted, and the greeting drew another answer. Claim, sync, claim, sync,
   * as fast as the wifi allowed.
   */
  private greetedHost: string | null = null;
  private leaving = false;

  /** This page load, so screens can tell one host from the next. */
  private readonly instanceId = Math.random().toString(36).slice(2, 10);

  private readonly _live = signal(false);
  private readonly _driving = signal(false);
  private readonly _partnerPresent = signal(false);
  private readonly _performerName = signal<string | null>(null);
  private readonly _labels = signal<string[]>([]);

  /** This screen's own socket is open. */
  readonly live = this._live.asReadonly();
  /** The server has accepted this screen as the host and will act on its messages. */
  readonly driving = this._driving.asReadonly();
  /**
   * The screen at the other end is answering: the TV, for a host; the host,
   * for a TV or a phone.
   *
   * Deliberately not the same thing as `live`. A host's own socket can be
   * perfectly open with no television in the room, and a host who trusts a
   * green pill and counts down to nothing has been lied to by their own
   * software.
   */
  readonly partnerPresent = this._partnerPresent.asReadonly();
  /**
   * The name on the phone currently holding the performer role, as the host
   * sees it. Null when no phone has claimed, or when the last one went quiet.
   */
  readonly performerName = this._performerName.asReadonly();
  /**
   * The labels of the screens currently checking in — in Guess That Song, the
   * teams whose phones are there.
   *
   * It rides inside `state.request`, the message every screen already sends to
   * say it is still here, so counting phones needed no new message type. A TV
   * travels without a label and so is not counted as a phone.
   */
  readonly partnerLabels = this._labels.asReadonly();

  readonly incoming = new Subject<SessionMessage>();

  join(sessionId: string, options: { role: SessionRole }): void {
    const role = options.role;
    if (this.sessionId === sessionId && this.role === role && this.socket) return;

    this.leave();
    this.sessionId = sessionId;
    this.role = role;
    this.leaving = false;
    this.attempt = 0;
    this.open();

    this.timers.push(setInterval(() => this.watchdog(), WATCHDOG_MS));
    if (role !== 'host') {
      this.timers.push(setInterval(() => this.checkIn(), HEARTBEAT_MS));
    }
  }

  /**
   * Take the performer role under this name, and keep it.
   *
   * The name is remembered so every heartbeat and every reconnection claims it
   * again: a phone that locks itself and comes back must not quietly stop
   * being the performer.
   */
  claimAs(name: string): void {
    this.claimedName = name;
    this.checkIn();
  }

  /**
   * Travel under a label, so the host can see this screen is there.
   *
   * Used by a team's phone in Guess That Song. Unlike the performer role it
   * grants nothing and excludes nobody: two phones on one team are two people
   * on one team, which is how teams work.
   */
  identifyAs(label: string): void {
    this.label = label;
    this.checkIn();
  }

  /**
   * Stop claiming the performer role.
   *
   * A phone that has had the role taken from it must go quiet, or its next
   * heartbeat claims the role straight back and the two phones trade it every
   * ten seconds for the rest of the game. Tapping "I'm acting" again is what
   * resumes it.
   */
  release(): void {
    this.claimedName = '';
  }

  send(message: SessionMessage): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    const stamped = this.role === 'host' ? { ...message, from: this.instanceId } : message;
    this.socket.send(JSON.stringify(stamped));
  }

  leave(): void {
    this.leaving = true;
    if (this.retry !== null) clearTimeout(this.retry);
    this.retry = null;
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    this.lastHeard = 0;
    this.lastPerformer = 0;
    this.claimedName = '';
    this.label = '';
    this.seenLabels.clear();
    this.greetedHost = null;

    const socket = this.socket;
    this.socket = null;
    socket?.close();

    this._live.set(false);
    this._driving.set(false);
    this._partnerPresent.set(false);
    this._performerName.set(null);
    this._labels.set([]);
  }

  /** What this screen sends to say it is still here, and to be caught up. */
  private checkIn(): void {
    if (this.role === 'performer' && this.claimedName) {
      this.send({ type: 'performer.claim', name: this.claimedName });
      return;
    }
    if (this.role !== 'host') {
      this.send(this.label ? { type: 'state.request', label: this.label } : { type: 'state.request' });
    }
  }

  private open(): void {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Relative to this origin: in development `ng serve` proxies /ws to Django.
    const socket = new WebSocket(`${scheme}//${location.host}/ws/session/${this.sessionId}/`);
    this.socket = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this._live.set(true);
      if (this.role === 'host') {
        const token = this.auth.accessToken;
        if (token) this.send({ type: 'host.auth', token });
        return;
      }
      // Whatever happened while this screen was away, the host knows it.
      this.greetedHost = null;
      this.send({ type: 'state.request' });
      if (this.role === 'performer' && this.claimedName) this.checkIn();
    };

    socket.onmessage = (event) => {
      let message: SessionMessage;
      try {
        message = JSON.parse(event.data as string) as SessionMessage;
      } catch {
        return; // not ours; there is nothing useful to do with it
      }

      if (message.type === 'host.accepted') this._driving.set(true);

      if (this.role === 'host' && message.type === 'performer.claimed') {
        this.lastPerformer = Date.now();
        this._performerName.set(String(message['name'] ?? '') || null);
      }

      if (this.role === 'host' && message.type === 'state.request') {
        const label = String(message['label'] ?? '');
        if (label) {
          this.seenLabels.set(label, Date.now());
          this.pruneLabels();
        }
      }

      if (this.beatFrom(message)) {
        this.lastHeard = Date.now();
        this._partnerPresent.set(true);
        // A host this screen has not greeted has just arrived, so it says
        // hello: without that, the host's own screen would claim there is
        // nothing watching until the next heartbeat, which is what happens
        // every time a host reloads their page in front of a running TV.
        //
        // Greeting one host once is what stops this looping.
        if (this.role !== 'host') {
          const host = String(message['from'] ?? '');
          if (host !== this.greetedHost) {
            this.greetedHost = host;
            this.checkIn();
          }
        }
      }

      this.incoming.next(message);
    };

    socket.onerror = () => socket.close();

    socket.onclose = () => {
      if (this.socket !== socket) return; // already replaced by a later join
      this._live.set(false);
      this._driving.set(false);
      this._partnerPresent.set(false);
      if (this.leaving) return;
      const wait = BACKOFF_MS[Math.min(this.attempt, BACKOFF_MS.length - 1)];
      this.attempt += 1;
      this.retry = setTimeout(() => this.open(), wait);
    };
  }

  /** Does this message prove the screen at the other end is still there? */
  private beatFrom(message: SessionMessage): boolean {
    return this.role === 'host' ? message.type === 'state.request' : message.type === 'state.sync';
  }

  private watchdog(): void {
    const now = Date.now();
    this._partnerPresent.set(this._live() && now - this.lastHeard < STALE_MS);
    if (this.role === 'host' && now - this.lastPerformer >= STALE_MS) {
      this._performerName.set(null);
    }
    if (this.role === 'host') this.pruneLabels();
  }

  private pruneLabels(): void {
    const cutoff = Date.now() - STALE_MS;
    for (const [label, seen] of this.seenLabels) {
      if (seen < cutoff) this.seenLabels.delete(label);
    }
    const labels = [...this.seenLabels.keys()].sort();
    // Only replace the signal when the set actually changed, or the watchdog
    // would hand every screen bound to it a new array every five seconds.
    if (labels.join(' ') !== this._labels().join(' ')) this._labels.set(labels);
  }
}
