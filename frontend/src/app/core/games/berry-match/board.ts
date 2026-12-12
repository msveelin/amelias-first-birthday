import Phaser from 'phaser';

import { Blip } from '../blips';
import {
  BerryMatch,
  CELLS,
  COLS,
  GameStatus,
  LevelRules,
  Made,
  PIECE_KINDS,
  Piece,
  ROWS,
  Step,
  areAdjacent,
  colOf,
  rowOf,
} from './engine';

/**
 * Berry Match on a canvas (screen A2, SRS delivery step 7).
 *
 * The rules are not in this file. `engine.ts` owns the board and answers a
 * swap with a script of steps; everything here is the drawing of it, plus the
 * finger. Keeping them apart is what let the rules be tested at all, and it
 * means a tween that misbehaves cannot put the board into a state the rules
 * never produced.
 *
 * The HUD is not here either. The design puts the score, the goal, the moves
 * and the chain toast in the dark bar above the tray and in the pills below
 * it, which are Angular's — so this reports to the page through `BoardHooks`
 * and draws no text outside the tray.
 */

// -- the tray, in the design's measurements --------------------------------
/** One tile's box. The berry inside is 70% of it, as in the design. */
const CELL = 64;
const GAP = 6;
const PAD = 10;
const TRAY_RADIUS = 30;
const TILE_RADIUS = 16;

export const BOARD_WIDTH = PAD * 2 + COLS * CELL + (COLS - 1) * GAP;
export const BOARD_HEIGHT = PAD * 2 + ROWS * CELL + (ROWS - 1) * GAP;

const TRAY = 0xfffaf0;
const TILE = 0xffffff;
const INK = 0x2b1612;
const GOLD = 0xffa97b; // --color-accent-400, the palette's "golden"

/** The design's palette, in `PIECE_KINDS` order. */
// berry, daisy, cake, cherry, basket, bow — all drawn from the four-colour
// palette, kept far enough apart that two pieces are never told apart by art
// alone: a player sorting six things at a glance sorts them by colour first.
const COLOURS = [0xe00000, 0x9fed72, 0xffdbd2, 0x8f0000, 0xa74c1b, 0xf5dbad];

/**
 * The disc an ordinary piece sits on, in `PIECE_KINDS` order.
 *
 * Not a wash of `COLOURS`: a disc the colour of the thing drawn on it hides
 * the thing drawn on it, which is what happened to the brown basket on brown
 * and the dark cherries on rose. Each ground is picked to throw its own art
 * forward — the red berry and the red bow on pale ground, the brown basket on
 * the palette's leaf green — while staying far enough from the other five
 * that a kind is still findable by colour across the tray.
 *
 * A special keeps the full-strength `COLOURS` instead, which is part of how a
 * special announces itself.
 */
const TINTS = [0xffd4ce, 0xd7f5bc, 0xfff0d2, 0xf6b9cb, 0x9fed72, 0xefc98f];

/**
 * The art for the six kinds (NFR-7, now met).
 *
 * The flat style of Microsoft's Fluent Emoji, MIT-licensed and vendored into
 * `public/match` — see the README beside the files. They are emoji rather than
 * a match-3 asset pack on purpose: the free packs are all Candy Crush gloss or
 * generic gems, and neither sits next to the gingham and the baby photographs.
 * These are the six things the game is actually about, and emoji are drawn to
 * be told apart at the size of a fingertip, which is exactly this problem.
 *
 * Keyed by the engine's own `PIECE_KINDS` names, so a new kind is a name in
 * that list and a file of the same name in `public/match`.
 */
const ART_FILE = (kind: string): string => `/match/${kind}.svg`;
const artKey = (kind: number): string => `art-${PIECE_KINDS[kind % PIECE_KINDS.length]}`;

/** Rasterised well above its drawn size, so the tray stays crisp on a retina phone. */
const ART_TEXTURE = 128;
const ART_SIZE = 34;

/** A special covers its art with a mark instead, so the legend can name it. */
const MARKS: Record<string, string> = { splash: '+', burst: '*', golden: 'G' };

// -- how long each thing takes ---------------------------------------------
const SWAP_MS = 150;
const CLEAR_MS = 170;
const FALL_MS = 200;
const POP_MS = 160;
const FLASH_MS = 220;

export interface BoardHooks {
  /** After every change the HUD reads: the score, the moves and the bar. */
  changed(state: { score: number; movesLeft: number; progress: number }): void;
  /** A link in a cascade, for the design's "Chain x3! +90" toast. */
  chain(chain: number, points: number): void;
  blip(blip: Blip): void;
  /** The board had no moves left on it and was rearranged. */
  shuffled(): void;
  finished(status: GameStatus): void;
}

const xOf = (col: number): number => PAD + CELL / 2 + col * (CELL + GAP);
const yOf = (row: number): number => PAD + CELL / 2 + row * (CELL + GAP);

/**
 * The scene.
 *
 * One piece is one container — a shade, the berry, a ring if it is special,
 * and the label — so a fall is one tween on one object. `ids` mirrors the
 * engine's board as the script is replayed, which is how a `{ from, to }` fall
 * finds the container to move.
 *
 * The engine is held as `rules`, not `game`: `Phaser.Scene` already owns a
 * property called `game`, and it is its own.
 */
class BoardScene extends Phaser.Scene {
  private readonly sprites = new Map<number, Phaser.GameObjects.Container>();
  private ids: number[] = [];

  private selected: number | null = null;
  private pressedOn: number | null = null;
  private ring!: Phaser.GameObjects.Rectangle;
  private busy = false;

  constructor(
    private readonly rules: BerryMatch,
    private readonly hooks: BoardHooks,
  ) {
    super({ key: 'board' });
  }

  /**
   * Phaser runs this before `create`, so every piece hatched below can count
   * on its texture being there. `load.svg` rasterises at the size it is given
   * rather than the file's own 32px, which is why the art is sharp.
   */
  preload(): void {
    PIECE_KINDS.forEach((kind) => {
      this.load.svg(`art-${kind}`, ART_FILE(kind), {
        width: ART_TEXTURE,
        height: ART_TEXTURE,
      });
    });
  }

  create(): void {
    const tray = this.add.graphics();
    tray.fillStyle(TRAY, 1);
    tray.fillRoundedRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT, TRAY_RADIUS);

    for (let index = 0; index < CELLS; index += 1) {
      this.add
        .rectangle(xOf(colOf(index)), yOf(rowOf(index)), CELL, CELL, TILE)
        .setRounded(TILE_RADIUS);
    }

    // The design's selection: a 3px ink ring on the tile, not on the berry.
    this.ring = this.add
      .rectangle(0, 0, CELL, CELL)
      .setRounded(TILE_RADIUS)
      .setStrokeStyle(3, INK, 1)
      .setVisible(false);

    this.paint();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.pressedOn = this.cellUnder(pointer);
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const from = this.pressedOn;
      this.pressedOn = null;
      if (from === null) return;

      const to = this.cellUnder(pointer);
      // A drag onto a neighbour is a swap; letting go where you pressed is a
      // tap. Both have to work: a thumb flicks, a finger points.
      if (to !== null && to !== from && areAdjacent(from, to)) this.play(from, to);
      else if (to === from) this.tapped(from);
    });

    this.report();
  }

  /** Throw away every berry and draw the board as it now stands. */
  private paint(fade = false): void {
    this.sprites.forEach((sprite) => sprite.destroy());
    this.sprites.clear();

    this.ids = this.rules.board.map((piece) => piece.id);
    this.rules.board.forEach((piece, index) => {
      const sprite = this.hatch(piece, index);
      if (!fade) return;
      sprite.setAlpha(0);
      this.tweens.add({ targets: sprite, alpha: 1, duration: 200, ease: 'Quad.easeOut' });
    });
    this.select(null);
  }

  private hatch(piece: Piece, index: number, atRow = rowOf(index)): Phaser.GameObjects.Container {
    const radius = (CELL * 0.7) / 2;
    const palette = piece.power === 'none' ? TINTS : COLOURS;
    const colour = piece.power === 'golden' ? GOLD : palette[piece.kind % palette.length];

    // A darker circle two pixels lower, peeking out at the bottom: the
    // design's `inset 0 -3px 0 rgba(0,0,0,.12)`, with no shadow to draw.
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.circle(0, 2, radius, 0x000000, 0.18),
      this.add.circle(0, 0, radius, colour),
    ];

    if (piece.power === 'none') {
      parts.push(this.add.image(0, 0, artKey(piece.kind)).setDisplaySize(ART_SIZE, ART_SIZE));
    } else {
      parts.push(
        this.add.circle(0, 0, radius - 2).setStrokeStyle(3, 0xffffff, 0.95),
        this.add
          .text(0, 0, MARKS[piece.power] ?? '', {
            fontFamily: 'ui-monospace, Menlo, monospace',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5),
      );
    }

    const sprite = this.add.container(xOf(colOf(index)), yOf(atRow), parts);
    this.sprites.set(piece.id, sprite);
    return sprite;
  }

  private cellUnder(pointer: Phaser.Input.Pointer): number | null {
    const col = Math.floor((pointer.worldX - PAD) / (CELL + GAP));
    const row = Math.floor((pointer.worldY - PAD) / (CELL + GAP));
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return row * COLS + col;
  }

  private tapped(index: number): void {
    if (this.busy || this.rules.status !== 'playing') return;

    if (this.selected === null) {
      this.select(index);
      this.hooks.blip('tap');
      return;
    }
    if (this.selected === index) {
      this.select(null);
      return;
    }
    if (areAdjacent(this.selected, index)) {
      this.play(this.selected, index);
      return;
    }
    // Two taps far apart are not an attempted swap; the second is a new pick.
    this.select(index);
    this.hooks.blip('tap');
  }

  private select(index: number | null): void {
    this.selected = index;
    if (index === null) {
      this.ring.setVisible(false);
      return;
    }
    this.ring.setPosition(xOf(colOf(index)), yOf(rowOf(index))).setVisible(true);
    this.children.bringToTop(this.ring);
  }

  // -- replaying a move ----------------------------------------------------

  private play(a: number, b: number): void {
    if (this.busy || this.rules.status !== 'playing') return;

    this.busy = true;
    this.select(null);

    const first = this.sprites.get(this.ids[a]);
    const second = this.sprites.get(this.ids[b]);
    const move = this.rules.swap(a, b);

    if (!first || !second) {
      this.busy = false;
      return;
    }

    if (!move.moved) {
      // Out and back, so the player can see the swap was tried and refused.
      this.hooks.blip('tap');
      this.slide(first, b);
      this.slide(second, a, () => {
        this.slide(first, a);
        this.slide(second, b, () => {
          this.busy = false;
        });
      });
      return;
    }

    this.hooks.blip('swap');
    const held = this.ids[a];
    this.ids[a] = this.ids[b];
    this.ids[b] = held;

    this.slide(first, b);
    this.slide(second, a, () => this.runStep(move.steps, 0));
  }

  private slide(sprite: Phaser.GameObjects.Container, to: number, then?: () => void): void {
    this.tweens.add({
      targets: sprite,
      x: xOf(colOf(to)),
      y: yOf(rowOf(to)),
      duration: SWAP_MS,
      ease: 'Quad.easeInOut',
      onComplete: then,
    });
  }

  /** One link of the cascade: clear, make, drop, then the next link. */
  private runStep(steps: Step[], at: number): void {
    if (at >= steps.length) {
      this.afterMove();
      return;
    }
    const step = steps[at];

    this.hooks.chain(step.chain, step.points);
    this.hooks.blip(step.made.length > 0 ? 'special' : step.chain > 1 ? 'chain' : 'match');

    // A special going off gets a mark of its own. Without it, a Jam Splash
    // taking out twelve berries at once reads as a bug rather than a reward.
    // It is a separate ring rather than a scale on the berry, because the
    // berry is about to be tweened away and two tweens on one property fight.
    step.activated.forEach((index) => this.flash(index));

    step.cleared.forEach((index) => {
      const id = this.ids[index];
      const sprite = this.sprites.get(id);
      this.ids[index] = 0;
      this.sprites.delete(id);
      if (!sprite) return;

      this.tweens.add({
        targets: sprite,
        scale: 0,
        alpha: 0,
        duration: CLEAR_MS,
        ease: 'Back.easeIn',
        onComplete: () => sprite.destroy(),
      });
    });

    this.time.delayedCall(CLEAR_MS, () => {
      step.made.forEach((made) => this.pop(made));
      this.drop(step);
      this.time.delayedCall(FALL_MS + 40, () => this.runStep(steps, at + 1));
    });
  }

  /** A ring thrown out from a special that has just gone off. */
  private flash(index: number): void {
    const ring = this.add
      .circle(xOf(colOf(index)), yOf(rowOf(index)), CELL * 0.3)
      .setStrokeStyle(3, 0xffffff, 0.9);

    this.tweens.add({
      targets: ring,
      scale: 2.6,
      alpha: 0,
      duration: FLASH_MS,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  /** A special appearing where the match was. */
  private pop(made: Made): void {
    const old = this.ids[made.index];
    this.sprites.get(old)?.destroy();
    this.sprites.delete(old);

    const sprite = this.hatch(made.piece, made.index);
    this.ids[made.index] = made.piece.id;
    sprite.setScale(0.2);
    this.tweens.add({ targets: sprite, scale: 1, duration: POP_MS, ease: 'Back.easeOut' });
  }

  private drop(step: Step): void {
    // The engine produces falls bottom-up within a column, so the cell being
    // fallen into has always been vacated already.
    step.falls.forEach(({ from, to }) => {
      const id = this.ids[from];
      this.ids[to] = id;
      this.ids[from] = 0;

      const sprite = this.sprites.get(id);
      if (!sprite) return;
      this.tweens.add({
        targets: sprite,
        y: yOf(rowOf(to)),
        duration: FALL_MS,
        ease: 'Quad.easeIn',
      });
    });

    step.spawned.forEach(({ index, fromRow, piece }) => {
      const sprite = this.hatch(piece, index, fromRow);
      this.ids[index] = piece.id;
      this.tweens.add({
        targets: sprite,
        y: yOf(rowOf(index)),
        duration: FALL_MS,
        ease: 'Quad.easeIn',
      });
    });
  }

  private afterMove(): void {
    this.report();

    const status = this.rules.status;
    if (status !== 'playing') {
      this.hooks.blip(status === 'won' ? 'win' : 'lose');
      this.busy = false;
      this.hooks.finished(status);
      return;
    }

    if (!this.rules.hasMove()) {
      // Nothing left to swap. Rearranging what is there keeps a special the
      // player was saving, which a fresh deal would throw away.
      this.rules.shuffle();
      this.hooks.shuffled();
      this.paint(true);
      this.busy = false;
      return;
    }
    this.busy = false;
  }

  private report(): void {
    this.hooks.changed({
      score: this.rules.score,
      movesLeft: this.rules.movesLeft,
      progress: this.rules.progress,
    });
  }
}

/**
 * The canvas, from the page's side.
 *
 * `Phaser.Game` has to be created after the element it mounts into exists, and
 * torn down when the route leaves: a game left behind keeps its own
 * requestAnimationFrame loop running for as long as the tab is open.
 *
 * The scene is handed over already built, rather than as a class for Phaser to
 * construct, because it needs the level's rules and the page's hooks and
 * Phaser starts its first scene the moment the game boots.
 */
export class BerryMatchBoard {
  private readonly phaser: Phaser.Game;
  readonly rules: BerryMatch;

  constructor(parent: HTMLElement, level: LevelRules, hooks: BoardHooks) {
    this.rules = new BerryMatch(level);
    this.phaser = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      // The tray's rounded corners have the page's gingham behind them, so
      // the canvas cannot carry a background of its own.
      transparent: true,
      // Set here rather than in the page's stylesheet, because Phaser appends
      // this canvas itself and so it never carries Angular's scoping
      // attribute — a `canvas { … }` rule in the component's SCSS compiles to
      // a selector that cannot match it. `display:block` keeps the element off
      // the text baseline, which would otherwise leave a descender's worth of
      // dead space under the tray; `touch-action:none` stops a swipe across
      // the board also dragging the page about.
      canvasStyle: 'display:block;touch-action:none;',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: BOARD_WIDTH,
        height: BOARD_HEIGHT,
      },
      // A match-3 board has nothing to type into, and a game that grabs the
      // keyboard on a page carrying a language switch is a nuisance.
      input: { keyboard: false },
      banner: false,
      scene: new BoardScene(this.rules, hooks),
    });
  }

  destroy(): void {
    this.phaser.destroy(true);
  }
}
