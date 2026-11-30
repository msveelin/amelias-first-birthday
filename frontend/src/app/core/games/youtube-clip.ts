/**
 * The YouTube clip player for Guess That Song (FR-H4).
 *
 * Three things about embedding YouTube are not ours to negotiate, and all
 * three shape this file:
 *
 * 1. The player has to be **visible and unobscured**, at least 200x200. So
 *    there is no hidden-audio trick here: the design puts a real 400x225
 *    player on the host screen, and nothing is ever laid over it. It is on the
 *    host's laptop rather than the TV, which is also what keeps the answer off
 *    the big screen until the host reveals it.
 * 2. Some videos **refuse to be embedded**, and the only way to find out is to
 *    try. The player reports it as error 101 or 150, which is what the
 *    playlist's embed check records — a song that will not play is something
 *    to discover the week before, not in front of the guests.
 * 3. The API arrives as a script that calls one global function when it is
 *    ready. So loading is done once per page and shared.
 */

/** The slice of the IFrame API this uses. */
interface YouTubePlayer {
  loadVideoById(options: { videoId: string; startSeconds: number; endSeconds: number }): void;
  stopVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}

interface PlayerEvent {
  data?: number;
}

interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      width: number;
      height: number;
      playerVars: Record<string, number | string>;
      events: {
        onReady?: () => void;
        onStateChange?: (event: PlayerEvent) => void;
        onError?: (event: PlayerEvent) => void;
      };
    },
  ) => YouTubePlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_SRC = 'https://www.youtube.com/iframe_api';

/** Errors YouTube uses for "this video may not be embedded". */
const NOT_EMBEDDABLE = [101, 150];

let apiReady: Promise<YouTubeApi> | null = null;

/**
 * The IFrame API, loaded once per page.
 *
 * It rejects rather than hanging if the script never arrives, because a host
 * with no internet needs to be told that, not left looking at an empty box.
 */
function loadApi(): Promise<YouTubeApi> {
  if (apiReady) return apiReady;

  apiReady = new Promise<YouTubeApi>((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }

    const failed = setTimeout(() => reject(new Error('youtube_api_unreachable')), 15_000);

    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(failed);
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('youtube_api_unreachable'));
    };

    const script = document.createElement('script');
    script.src = API_SRC;
    script.async = true;
    script.onerror = () => {
      clearTimeout(failed);
      reject(new Error('youtube_api_unreachable'));
    };
    document.head.appendChild(script);
  }).catch((reason) => {
    apiReady = null; // let a later attempt try again, e.g. once wifi is back
    throw reason;
  });

  return apiReady;
}

export type ClipEnding = 'finished' | 'blocked' | 'failed';

export interface ClipHandlers {
  /** The clip reached the end of its window, or could not play. */
  onEnded(reason: ClipEnding): void;
}

/**
 * One player, reused for every clip in the playlist.
 *
 * Reused rather than rebuilt per song: creating an iframe per round is slower,
 * flickers, and gives YouTube a fresh chance to show a different consent
 * interstitial in the middle of the game.
 */
export class YouTubeClip {
  private player: YouTubePlayer | null = null;
  private api: YouTubeApi | null = null;
  private handlers: ClipHandlers | null = null;
  private stopAt: ReturnType<typeof setTimeout> | null = null;

  /**
   * Put a player in this element.
   *
   * The element is replaced by the iframe, so it must be a visible box of at
   * least 200x200 that nothing covers.
   */
  async attach(into: HTMLElement, handlers: ClipHandlers): Promise<void> {
    this.handlers = handlers;
    const api = await loadApi();
    this.api = api;

    await new Promise<void>((ready) => {
      this.player = new api.Player(into, {
        width: 400,
        height: 225,
        playerVars: {
          // No related videos to wander off into, no keyboard control for a
          // guest leaning over the laptop, and the host's own origin declared.
          rel: 0,
          disablekb: 1,
          modestbranding: 1,
          playsinline: 1,
          origin: location.origin,
        },
        events: {
          onReady: () => ready(),
          onStateChange: (event) => {
            if (event.data === api.PlayerState.ENDED) this.finish('finished');
          },
          onError: (event) => {
            const code = event.data ?? 0;
            this.finish(NOT_EMBEDDABLE.includes(code) ? 'blocked' : 'failed');
          },
        },
      });
    });
  }

  /**
   * Play one clip: from `startSeconds`, for `clipSeconds`.
   *
   * `endSeconds` is given to YouTube, and a timer is set as well. The API's own
   * end point is not always exact, and a clip that runs on past its window
   * gives the answer away to anyone who knows the song's next line.
   */
  play(videoId: string, startSeconds: number, clipSeconds: number): void {
    if (!this.player) return;
    this.clearStop();
    this.player.loadVideoById({
      videoId,
      startSeconds,
      endSeconds: startSeconds + clipSeconds,
    });
    this.stopAt = setTimeout(() => this.finish('finished'), (clipSeconds + 0.4) * 1000);
  }

  stop(): void {
    this.clearStop();
    this.player?.stopVideo();
  }

  destroy(): void {
    this.clearStop();
    this.player?.destroy();
    this.player = null;
    this.handlers = null;
  }

  private finish(reason: ClipEnding): void {
    this.clearStop();
    this.player?.pauseVideo();
    this.handlers?.onEnded(reason);
  }

  private clearStop(): void {
    if (this.stopAt !== null) clearTimeout(this.stopAt);
    this.stopAt = null;
  }
}
