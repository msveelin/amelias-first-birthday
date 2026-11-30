import { Injectable, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';

import { Auth } from '../auth/auth';

/** Anything the group carries. `type` is from the contract in SRS 8.2. */
export interface SessionMessage {
  type: string;
  [field: string]: unknown;
}

/** How long to wait before each reconnection attempt, in milliseconds. */
const BACKOFF_MS = [400, 800, 1600, 3200, 5000];

/**
 * How often a display says it is still there, and how long either end waits
 * before deciding the other is gone.
 *
 * A display's heartbeat is just `state.request`, which is already in the
 * contract, so the host answers it with the current state: a TV that missed a
 * message heals itself within one beat. The host's half of the exchange is the
 * `state.sync` it sends back, which is a host-only message type, so a second
 * TV in the room cannot be mistaken for a host.
 */
const HEARTBEAT_MS = 10_000;
const WATCHDOG_MS = 5_000;
const STALE_MS = 26_000;

/**
 * The link between a host screen and its TV display (SRS 8.2).
 *
 * One device hosts one game at a time, so this is a single connection held at
 * the root: joining a different session closes the old socket. The TV display
 * is a separate browser window with its own copy.
 *
 * Reconnection matters more here than almost anywhere else in the app. The TV
 * may be a stick behind a screen, the laptop may close its lid, and the wifi at
 * a garden party is the wifi at a garden party. So a dropped socket retries
 * with a backoff, and on every fresh connection the host proves itself again
 * while a listener asks what it missed.
 *
 * The host's token is sent in a message, not in the URL: a query string is the
 * part of a request that ends up in logs.
 */
@Injectable({ providedIn: 'root' })
export class SessionSocket {
  private readonly auth = inject(Auth);

  private socket: WebSocket | null = null;
  private sessionId = '';
  private asHost = false;
  private attempt = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private lastHeard = 0;
  /** A display has asked for state and has not been answered yet. */
  private awaitingSync = false;
  private leaving = false;

  private readonly _live = signal(false);
  private readonly _driving = signal(false);
  private readonly _partnerPresent = signal(false);

  /** This screen's own socket is open. */
  readonly live = this._live.asReadonly();
  /** The server has accepted this screen as the host and will act on its messages. */
  readonly driving = this._driving.asReadonly();
  /**
   * The screen at the other end is answering: a display, for a host; the host,
   * for a display.
   *
   * Deliberately not the same thing as `live`. A host's own socket can be
   * perfectly open with no television in the room, and a host who trusts a
   * green pill and counts down to nothing has been lied to by their own
   * software.
   */
  readonly partnerPresent = this._partnerPresent.asReadonly();

  readonly incoming = new Subject<SessionMessage>();

  join(sessionId: string, options: { asHost?: boolean } = {}): void {
    const asHost = options.asHost === true;
    if (this.sessionId === sessionId && this.asHost === asHost && this.socket) return;

    this.leave();
    this.sessionId = sessionId;
    this.asHost = asHost;
    this.leaving = false;
    this.attempt = 0;
    this.open();

    this.timers.push(setInterval(() => this.watchdog(), WATCHDOG_MS));
    if (!asHost) {
      this.timers.push(setInterval(() => this.send({ type: 'state.request' }), HEARTBEAT_MS));
    }
  }

  send(message: SessionMessage): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    if (!this.asHost && message.type === 'state.request') this.awaitingSync = true;
    this.socket.send(JSON.stringify(message));
  }

  leave(): void {
    this.leaving = true;
    if (this.retry !== null) clearTimeout(this.retry);
    this.retry = null;
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    this.lastHeard = 0;
    this.awaitingSync = false;

    const socket = this.socket;
    this.socket = null;
    socket?.close();

    this._live.set(false);
    this._driving.set(false);
    this._partnerPresent.set(false);
  }

  private open(): void {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Relative to this origin: in development `ng serve` proxies /ws to Django.
    const socket = new WebSocket(`${scheme}//${location.host}/ws/session/${this.sessionId}/`);
    this.socket = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this._live.set(true);
      if (this.asHost) {
        const token = this.auth.accessToken;
        if (token) this.send({ type: 'host.auth', token });
      } else {
        // Whatever happened while this screen was away, the host knows it.
        this.awaitingSync = false;
        this.send({ type: 'state.request' });
      }
    };

    socket.onmessage = (event) => {
      let message: SessionMessage;
      try {
        message = JSON.parse(event.data as string) as SessionMessage;
      } catch {
        return; // not ours; there is nothing useful to do with it
      }
      if (message.type === 'host.accepted') this._driving.set(true);
      if (this.beatFrom(message)) {
        this.lastHeard = Date.now();
        this._partnerPresent.set(true);
        // State this display did not ask for means a host has just arrived
        // and announced itself, so the display says hello back. Without it the
        // host's own screen would claim there is no TV in the room until the
        // next heartbeat — which is exactly what happens every time a host
        // reloads their page in front of a TV that is already running.
        //
        // Keyed on whether the sync was solicited rather than on whether a
        // host was thought to be present: after a host reloads it is a new
        // host, and the display has no way to tell the difference. There is no
        // ping-pong, because the answer to this greeting clears the flag.
        if (!this.asHost) {
          const solicited = this.awaitingSync;
          this.awaitingSync = false;
          if (!solicited) this.send({ type: 'state.request' });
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
    return this.asHost ? message.type === 'state.request' : message.type === 'state.sync';
  }

  private watchdog(): void {
    this._partnerPresent.set(this._live() && Date.now() - this.lastHeard < STALE_MS);
  }
}
