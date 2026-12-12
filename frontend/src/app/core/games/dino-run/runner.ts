import Phaser from 'phaser';

import { Blip } from '../blips';
import {
  DINO_HEIGHT,
  DINO_WIDTH,
  DINO_X,
  DinoRun,
  Ending,
  RunSummary,
  ScoringRule,
  Thing,
} from './engine';

/**
 * Berry Dino Run on a canvas (screen A3, SRS delivery step 8).
 *
 * The rules are not in this file. `engine.ts` owns the garden, the jump and
 * the scoring; this draws what it says and sends it the taps. Same split as
 * Berry Match, for the same reason: it is the only arrangement in which the
 * rules can be tested, and a tween that misbehaves cannot put the run into a
 * state the rules never produced.
 *
 * The HUD is not here either — the design puts the score and the strawberry
 * count in pills above the canvas, which are Angular's — so this reports
 * through `RunnerHooks` and draws no text outside the garden.
 */

/**
 * How big a metre is on screen.
 *
 * Read off the design rather than chosen: screen A3 draws the dino 62px tall
 * and the engine's dino is 1.55 m, which is forty pixels to the metre. The
 * basket (38px, 0.95 m) and the golden berry (22px, 0.55 m) agree.
 */
const PX_PER_METRE = 40;

/** The design's ground strip. */
const GROUND_HEIGHT = 118;

// -- the palette, from the design's tokens ---------------------------------
const HILLS = 0xbef59e; // --color-accent-2-300
const BUSHES = 0x9fed72; // --color-accent-2-400
const GROUND = 0x59b422; // --color-accent-2-600
const GROUND_DEEP = 0x377016; // --color-accent-2-700
const GRASS = 0x7fe147; // --color-accent-2-500
const DINO = 0xffffff;
const STRAWBERRY = 0xe00000;
const GOLDEN = 0xffa97b; // --color-accent-400
const INK = 0x2b1612;

/** The two obstacles, as the design draws the one it draws. */
const OBSTACLE_COLOURS: Record<Ending, number> = {
  basket: 0xa74c1b, // --color-accent-700
  mushroom: 0xe0cfbe, // --color-neutral-300
};

/**
 * Every shape on this canvas is a placeholder with its name written on it, as
 * the design draws them and for the design's reason: nothing has been licensed
 * yet (NFR-7). The labels go when the artwork arrives.
 */
const LABELS: Record<string, string> = {
  basket: 'basket',
  mushroom: 'shroom',
};

/**
 * How far each layer moves against the garden, and how wide its pattern is.
 *
 * The span matters as much as the drift: a band is slid left by the remainder
 * of the distance over its own span, which only looks continuous if the humps
 * repeat on exactly that span. Get the two out of step and the hills jump back
 * every few seconds.
 */
const HILL_DRIFT = 0.2;
const HILL_SPAN = 120;
const BUSH_DRIFT = 0.5;
const BUSH_SPAN = 74;
const TUFT_SPAN = 48;

/**
 * How often the page is told the numbers changed.
 *
 * The score climbs with every metre, which is seven to sixteen times a second,
 * and each report crosses into the Angular zone and runs change detection.
 * Three a quarter-second is plenty for a number a player glances at, and it
 * keeps a game running at sixty frames a second from asking Angular to do
 * sixty rounds of work it has nothing to show for.
 */
const REPORT_EVERY_MS = 100;

export interface RunnerHooks {
  changed(state: { score: number; strawberries: number; golden: number }): void;
  blip(blip: Blip): void;
  /** The first tap. The page stops saying "tap to jump". */
  began(): void;
  finished(summary: RunSummary): void;
}

class GardenScene extends Phaser.Scene {
  /** The engine's thing id, to the container drawing it. */
  private readonly drawn = new Map<number, Phaser.GameObjects.Container>();

  private dino!: Phaser.GameObjects.Container;
  private hills!: Phaser.GameObjects.Container;
  private bushes!: Phaser.GameObjects.Container;
  private grass!: Phaser.GameObjects.Container;

  private groundY = 0;
  private reportedAt = 0;
  private lastScore = -1;

  constructor(
    private readonly run: DinoRun,
    private readonly hooks: RunnerHooks,
    private readonly size: { readonly width: number; readonly height: number },
  ) {
    super({ key: 'garden' });
  }

  create(): void {
    const { width, height } = this.size;
    this.groundY = height - GROUND_HEIGHT;

    // Two bands of garden behind the action, drifting at a fraction of the
    // speed. The sky is the page showing through: the canvas is transparent.
    this.hills = this.band(width, HILLS, 54, HILL_SPAN, this.groundY - 10);
    this.bushes = this.band(width, BUSHES, 30, BUSH_SPAN, this.groundY - 4);

    const ground = this.add.graphics();
    ground.fillStyle(GROUND, 1);
    ground.fillRect(0, this.groundY, width, GROUND_HEIGHT);
    ground.fillStyle(GROUND_DEEP, 1);
    ground.fillRect(0, this.groundY + 26, width, GROUND_HEIGHT - 26);

    // Tufts along the top of the ground, so the garden visibly moves even
    // where there is nothing in it.
    this.grass = this.tufts(width);

    this.dino = this.hatchDino();
    this.lay();

    this.input.on('pointerdown', () => this.tap());
    this.report(true);
  }

  /** A tap, from the canvas or from the page's keyboard handler. */
  tap(): void {
    const ready = this.run.status === 'ready';
    if (!this.run.jump()) return;
    if (ready) this.hooks.began();
    this.hooks.blip('jump');
  }

  override update(_now: number, deltaMs: number): void {
    const events = this.run.step(deltaMs / 1000);

    let ended: RunSummary | null = null;
    for (const event of events) {
      if (event.at === 'landed') this.hooks.blip('land');
      if (event.at === 'collected') this.hooks.blip(event.kind === 'golden' ? 'golden' : 'berry');
      if (event.at === 'ended') {
        this.hooks.blip('lose');
        ended = this.run.result();
      }
    }

    this.lay();
    this.report(ended !== null);

    if (ended) {
      // Stop drawing before handing the run over: the sheet is about to cover
      // the garden, and a canvas still running its loop behind a dialog is
      // just a phone getting warm.
      this.scene.pause();
      this.hooks.finished(ended);
    }
  }

  // -- drawing -------------------------------------------------------------

  /**
   * Put every drawn thing where the engine says it is, and make the garden
   * and the two bands behind it move.
   */
  private lay(): void {
    const travelled = this.run.travelledExactly * PX_PER_METRE;

    this.hills.x = -((travelled * HILL_DRIFT) % HILL_SPAN);
    this.bushes.x = -((travelled * BUSH_DRIFT) % BUSH_SPAN);
    this.grass.x = -(travelled % TUFT_SPAN);

    // Every container is positioned by its middle, so each one is lifted half
    // its own height off the engine's figure — which is the bottom edge.
    this.dino.y = this.groundY - (this.run.dinoY + DINO_HEIGHT / 2) * PX_PER_METRE;
    // A lean into the jump and out of the landing. The design's dino is a
    // rounded square, so a tilt is the only body language it has.
    this.dino.rotation = this.run.airborne ? -0.12 : 0;

    const live = new Set<number>();
    for (const thing of this.run.things) {
      live.add(thing.id);
      const sprite = this.drawn.get(thing.id) ?? this.hatchThing(thing);
      sprite.x = (thing.x + thing.width / 2) * PX_PER_METRE;
      sprite.y = this.groundY - (thing.y + thing.height / 2) * PX_PER_METRE;
    }

    for (const [id, sprite] of this.drawn) {
      if (live.has(id)) continue;
      sprite.destroy();
      this.drawn.delete(id);
    }
  }

  private report(always: boolean): void {
    const score = this.run.score;
    const now = this.time.now;
    if (!always && (score === this.lastScore || now - this.reportedAt < REPORT_EVERY_MS)) return;

    this.lastScore = score;
    this.reportedAt = now;
    this.hooks.changed({
      score,
      strawberries: this.run.strawberries,
      golden: this.run.golden,
    });
  }

  private hatchDino(): Phaser.GameObjects.Container {
    const size = DINO_HEIGHT * PX_PER_METRE;
    const body = this.add
      .rectangle(0, 0, DINO_WIDTH * PX_PER_METRE, size, DINO)
      .setRounded(20);
    const label = this.add
      .text(0, 0, 'dino', {
        fontFamily: 'ui-monospace, Menlo, monospace',
        fontSize: '8px',
        color: 'rgba(0,0,0,0.55)',
      })
      .setOrigin(0.5);

    // `lay()` puts it at the right height on the first frame.
    return this.add.container((DINO_X + DINO_WIDTH / 2) * PX_PER_METRE, this.groundY, [
      body,
      label,
    ]);
  }

  private hatchThing(thing: Thing): Phaser.GameObjects.Container {
    const width = thing.width * PX_PER_METRE;
    const height = thing.height * PX_PER_METRE;
    const parts: Phaser.GameObjects.GameObject[] = [];

    if (thing.role === 'berry') {
      const radius = width / 2;
      const golden = thing.kind === 'golden';
      if (golden) {
        // The design's `box-shadow: 0 0 0 5px rgba(255,169,123,.3)`.
        parts.push(this.add.circle(0, 0, radius + 5, GOLDEN, 0.3));
      }
      parts.push(this.add.circle(0, 0, golden ? radius : radius - 1, golden ? GOLDEN : STRAWBERRY));
    } else {
      parts.push(
        this.add
          .rectangle(0, 0, width, height, OBSTACLE_COLOURS[thing.kind as Ending])
          .setRounded(12),
        this.add
          .text(0, 0, LABELS[thing.kind] ?? '', {
            fontFamily: 'ui-monospace, Menlo, monospace',
            fontSize: '7px',
            color: 'rgba(255,255,255,0.85)',
          })
          .setOrigin(0.5),
      );
    }

    const sprite = this.add.container(0, this.groundY, parts);
    this.drawn.set(thing.id, sprite);
    return sprite;
  }

  /**
   * A row of overlapping humps, one span wider than the canvas at each end so
   * that sliding it left by up to a whole span never uncovers the edge.
   */
  private band(
    width: number,
    colour: number,
    rise: number,
    span: number,
    baseline: number,
  ): Phaser.GameObjects.Container {
    const shape = this.add.graphics();
    shape.fillStyle(colour, 1);
    for (let x = -span; x <= width + span * 2; x += span) {
      shape.fillEllipse(x, baseline, span * 1.8, rise * 2);
    }
    shape.fillRect(-span, baseline, width + span * 3, rise);
    return this.add.container(0, 0, [shape]);
  }

  /** Tufts of grass along the top of the ground, on the same span rule. */
  private tufts(width: number): Phaser.GameObjects.Container {
    const shape = this.add.graphics();
    shape.fillStyle(GRASS, 1);
    for (let x = 0; x <= width + TUFT_SPAN * 2; x += TUFT_SPAN) {
      shape.fillRect(x, this.groundY, 22, 5);
      shape.fillRect(x + 30, this.groundY, 10, 3);
    }
    return this.add.container(0, 0, [shape]);
  }
}

/**
 * The canvas, from the page's side.
 *
 * The logical size is **measured from the element** rather than fixed, because
 * a runner is full-bleed: the design's ground strip sits on the bottom edge of
 * the phone, and a fixed logical size inside a flexible box would letterbox it
 * away from that edge. Measuring once at creation means the canvas starts at
 * exactly one pixel to the pixel; FIT then keeps it proportional if the window
 * changes rather than stretching the garden. Screen A3 is portrait, and a
 * phone turned sideways mid-run will letterbox until the next run.
 */
export class DinoRunner {
  private readonly phaser: Phaser.Game;
  private readonly scene: GardenScene;
  readonly run: DinoRun;

  constructor(parent: HTMLElement, rule: ScoringRule, hooks: RunnerHooks) {
    this.run = new DinoRun(rule);

    const size = {
      width: Math.max(300, Math.round(parent.clientWidth) || 390),
      height: Math.max(360, Math.round(parent.clientHeight) || 640),
    };
    this.scene = new GardenScene(this.run, hooks, size);

    this.phaser = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      // The sky is the page's own sage ground showing through.
      transparent: true,
      // Set here rather than in the component's SCSS: Phaser appends this
      // canvas itself, so it never carries Angular's scoping attribute and a
      // `canvas { … }` rule compiles to a selector that cannot match it.
      canvasStyle: 'display:block;touch-action:none;',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: size.width,
        height: size.height,
      },
      // The keyboard path is the page's, not Phaser's — a game that grabs the
      // keyboard would also eat the space bar the player needs for the name
      // field on the game-over sheet.
      input: { keyboard: false },
      banner: false,
      scene: this.scene,
    });
  }

  /** A tap from somewhere other than the canvas: the space bar, say. */
  jump(): void {
    this.scene.tap();
  }

  destroy(): void {
    this.phaser.destroy(true);
  }
}
