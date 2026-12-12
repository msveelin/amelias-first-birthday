/**
 * The arcade's sounds, made rather than loaded.
 *
 * The design puts a "♪ On" switch in the Berry Match HUD, and a switch that
 * turns nothing on or off is worse than no switch at all. But every sound in
 * this project has to be licensed for free personal use with its source
 * recorded (NFR-7), and nothing has been licensed yet — so rather than ship a
 * silent switch or an unlicensed sound file, these notes are synthesised in
 * the browser. A generated tone has no licence to record.
 *
 * They are deliberately plain: short sine notes, quiet, with a quick fade so
 * nothing clicks. When the real sounds are chosen, this becomes the fallback
 * or goes away; the screens only ever call `play()`.
 *
 * Nothing here runs until the player's first tap. A browser will not let audio
 * start before a gesture, and asking it to only produces a console warning.
 */

/** The notes the arcade can ask for. */
export type Blip =
  | 'tap'
  | 'swap'
  | 'match'
  | 'chain'
  | 'special'
  | 'win'
  | 'lose'
  // The runner's own four (screen A3). A jump and a landing are the two
  // sounds a player makes constantly, so both are shorter and quieter than
  // anything Berry Match asks for: at a jump a second, a note with any
  // weight to it becomes a drill.
  | 'jump'
  | 'land'
  | 'berry'
  | 'golden'
  // Heads Up's three (screen A5). Louder than anything else here, on
  // purpose: the player has the phone on their forehead and cannot see the
  // screen, so the note is the *only* confirmation that their tilt was
  // read. A sound nobody hears across a noisy garden is a game where
  // people tilt twice and lose a word.
  | 'gotit'
  | 'passed'
  | 'timeup';

interface Note {
  /** Hz, in order. More than one is a little arpeggio. */
  readonly tones: number[];
  readonly seconds: number;
  readonly volume: number;
}

/**
 * A rising fifth for good news, a falling one for bad, and something short
 * and soft for everything the finger does.
 */
const NOTES: Record<Blip, Note> = {
  tap: { tones: [660], seconds: 0.05, volume: 0.1 },
  swap: { tones: [520, 660], seconds: 0.07, volume: 0.12 },
  match: { tones: [784], seconds: 0.11, volume: 0.16 },
  chain: { tones: [784, 988], seconds: 0.1, volume: 0.18 },
  special: { tones: [660, 880, 1175], seconds: 0.1, volume: 0.2 },
  win: { tones: [523, 659, 784, 1047], seconds: 0.16, volume: 0.22 },
  lose: { tones: [392, 311], seconds: 0.22, volume: 0.18 },
  jump: { tones: [587], seconds: 0.06, volume: 0.09 },
  land: { tones: [294], seconds: 0.04, volume: 0.06 },
  berry: { tones: [880], seconds: 0.07, volume: 0.13 },
  golden: { tones: [880, 1175, 1568], seconds: 0.08, volume: 0.18 },
  gotit: { tones: [784, 1047], seconds: 0.1, volume: 0.3 },
  passed: { tones: [392, 330], seconds: 0.12, volume: 0.26 },
  timeup: { tones: [523, 392, 262], seconds: 0.2, volume: 0.32 },
};

export class Blips {
  private context: AudioContext | null = null;
  private broken = false;

  constructor(private on = true) {}

  get enabled(): boolean {
    return this.on;
  }

  toggle(): boolean {
    this.on = !this.on;
    return this.on;
  }

  /**
   * Play a note, or do nothing at all.
   *
   * Every failure here is silent on purpose. A phone with audio blocked, a
   * browser that has suspended the context, an older WebKit: none of that is
   * worth an error on a screen somebody is playing a game on.
   */
  play(blip: Blip): void {
    if (!this.on || this.broken) return;

    try {
      const context = this.wake();
      if (!context) return;

      const note = NOTES[blip];
      note.tones.forEach((hz, step) => {
        const at = context.currentTime + step * note.seconds;
        const oscillator = context.createOscillator();
        const gain = context.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.value = hz;

        // Up fast, down over the note. A square-edged envelope clicks.
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(note.volume, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + note.seconds);

        oscillator.connect(gain).connect(context.destination);
        oscillator.start(at);
        oscillator.stop(at + note.seconds + 0.02);
      });
    } catch {
      this.broken = true; // asked once, refused; do not ask again
    }
  }

  /** Close the audio device. Called when the game screen goes away. */
  destroy(): void {
    void this.context?.close().catch(() => undefined);
    this.context = null;
  }

  private wake(): AudioContext | null {
    if (!this.context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) {
        this.broken = true;
        return null;
      }
      this.context = new Ctor();
    }
    // Phones suspend the context when the screen is locked or the tab hides.
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
    return this.context;
  }
}
