/**
 * Berry Dino Run — the rules (screen A3, SRS delivery step 8).
 *
 * No Phaser in this file, for the reason the Berry Match engine has none: a
 * runner's rules are the part worth testing, and they cannot be tested through
 * a renderer. `runner.ts` draws what this says and reads nothing else.
 *
 * Two things in here are load-bearing and easy to get wrong, so both are
 * written down rather than left to the physics:
 *
 * 1. **The world runs on a fixed timestep.** `step()` takes however long the
 *    last frame was and advances the world in slices of a fixed size. A runner
 *    whose gravity is multiplied by the frame delta is a different game on a
 *    120 Hz phone than on a tired 30 Hz one, and the same seed would not give
 *    the same garden twice.
 * 2. **Every obstacle is placed far enough behind the last one to be jumpable
 *    at the speed the garden will have when it arrives.** An endless runner
 *    that can deal an impossible pair is not hard, it is broken, and at a
 *    first birthday party nobody is going to forgive it. `gapFor()` is that
 *    guarantee, and a spec plays four minutes of a perfect jumper to check it
 *    holds.
 *
 * The scoring rule is not in here either: it comes from the server
 * (`/api/games/dino-run/rules/`) so that the sum the HUD counts up and the sum
 * the server checks a saved run against are the same sum.
 */

/** What can end a run. The design's sheet names it: "Oops, a mushroom!". */
export type Ending = 'basket' | 'mushroom';

export type BerryKind = 'strawberry' | 'golden';

export type RunStatus = 'ready' | 'running' | 'over';

/** The scoring rule, as the server serves it. */
export interface ScoringRule {
  readonly pointsPerMetre: number;
  readonly pointsPerStrawberry: number;
  readonly pointsPerGolden: number;
  readonly startSpeed: number;
  readonly speedGain: number;
  readonly topSpeed: number;
}

// -- the garden, in metres and seconds -------------------------------------
// Metres, because the server scores a run by the metre and both sides have to
// mean the same thing by one. The renderer decides how many pixels that is.

/** The dino's box. It never moves along the garden; the garden moves past it. */
export const DINO_X = 1;
export const DINO_WIDTH = 1.55;
export const DINO_HEIGHT = 1.55;

/** How hard a jump is thrown, and what pulls it back. */
export const JUMP_SPEED = 15;
export const GRAVITY = 40;

/** 0.75 s in the air, 2.81 m at the top of it. Both are used by `gapFor`. */
export const AIR_TIME = (2 * JUMP_SPEED) / GRAVITY;
export const JUMP_APEX = (JUMP_SPEED * JUMP_SPEED) / (2 * GRAVITY);

/**
 * Room to land in, beyond the span of the jump itself.
 *
 * It also absorbs the garden speeding up while a thing is on its way in:
 * placement is worked out at the speed the garden has when the thing is
 * dealt, and it arrives two or three seconds later, by which time the speed
 * has grown by half a metre a second at most.
 */
export const LANDING_ROOM = 3;

/** The least garden between two obstacles at a given speed. */
export const gapFor = (speed: number): number => speed * AIR_TIME + LANDING_ROOM;

/** How much further apart than that they may be, at random. */
const GAP_SPREAD = 6;

/** Metres of empty garden before the first obstacle, to read the screen in. */
const GRACE = 26;

/** Where a thing is dealt. Past the edge of the screen, whatever its size. */
const AHEAD = 26;

/** A thing this far behind the dino is gone and is dropped. */
const BEHIND = -6;

/**
 * A berry is never dealt closer than this to an obstacle.
 *
 * It is small on purpose. A berry near an obstacle is not a trap — the jump
 * that collects it is the jump that clears the obstacle, and the spacing below
 * guarantees there is one — so the only thing this clearance has to buy is that
 * a berry is never drawn sitting inside a basket. An earlier draft used seven
 * metres, which is wider than most of the gaps the garden deals at walking
 * speed: berries all but disappeared for the first minute and then arrived in
 * a rush as the gaps grew. The player would have read that as the game
 * breaking, and they would have been half right.
 */
export const BERRY_CLEARANCE = 2.5;

/** And never closer than this to the last berry. */
const BERRY_GAP = 13;
const BERRY_SPREAD = 14;

/** One berry in eight is a golden one, when there is room for one. */
const GOLDEN_CHANCE = 0.125;

/**
 * How much clear garden a golden berry needs ahead of it.
 *
 * It sits at `GOLDEN_HEIGHT`, which is only reached in the top third of a jump,
 * so taking one means jumping on its timing rather than an obstacle's. That is
 * the whole appeal, and it is only fair where the next obstacle is far enough
 * off that the landing is the player's own business.
 */
const GOLDEN_ROOM = 6;

/**
 * The heights a berry sits at, in metres above the ground.
 *
 * The first is collected by running into it; the other two need a jump, and
 * the golden one needs most of a good one — `JUMP_APEX` is 2.81, so a berry at
 * 2.4 is reached in the top third of the arc. That is the design's intent: the
 * golden berry in screen A3 is drawn higher than the strawberry beside it.
 */
const STRAWBERRY_HEIGHTS = [0.4, 1.7];
const GOLDEN_HEIGHT = 2.4;

/** The obstacles, in the design's two shapes. */
const OBSTACLES: Record<Ending, { width: number; height: number }> = {
  basket: { width: 0.95, height: 0.95 },
  mushroom: { width: 0.8, height: 1.15 },
};

const BERRY_SIZE = 0.55;

/** The slice the world is advanced in. 120 a second. */
const TICK = 1 / 120;

/**
 * The longest frame the world will believe in.
 *
 * A phone that locks its screen, or a tab put in the background, comes back
 * with a delta of several seconds. Advancing the garden by all of it would run
 * the player into whatever happened to be in front of them while they were not
 * looking, so a long gap is treated as a short one: the run loses a moment of
 * garden rather than the player losing their run.
 */
const LONGEST_FRAME = 0.1;

export interface Thing {
  readonly id: number;
  readonly role: 'obstacle' | 'berry';
  readonly kind: Ending | BerryKind;
  /** Metres ahead of the start of the dino's box. Falls as the garden moves. */
  x: number;
  /** Metres above the ground, of the thing's bottom edge. */
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * What a slice of the world produced.
 *
 * There is no `jumped` here: a jump is something the player did, not something
 * the world did, and `jump()` already answers whether it took. Two ways to
 * learn the same thing is one way too many.
 */
export type RunEvent =
  | { readonly at: 'landed' }
  | { readonly at: 'collected'; readonly kind: BerryKind; readonly points: number }
  | { readonly at: 'ended'; readonly by: Ending };

/** What gets saved. The page turns this into the request body. */
export interface RunSummary {
  readonly score: number;
  readonly distance: number;
  readonly strawberries: number;
  readonly golden: number;
  readonly ranForMs: number;
  readonly endedBy: Ending;
}

export type Rng = () => number;

export interface RunOptions {
  /**
   * Where the garden comes from.
   *
   * Handed in so a spec can play the same garden twice, and for no other
   * reason: the game itself never passes one.
   */
  readonly rng?: Rng;
}

export class DinoRun {
  private readonly rng: Rng;

  private state: RunStatus = 'ready';
  private ended: Ending | null = null;

  /** Metres of garden gone past, as a real number. `distance` is its floor. */
  private travelled = 0;
  private seconds = 0;

  /** The dino's bottom edge, and how fast it is rising. */
  private y = 0;
  private vy = 0;

  private berries = 0;
  private goldenBerries = 0;

  private stuff: Thing[] = [];
  private nextId = 1;

  private nextObstacleAt = GRACE;
  private nextBerryAt = GRACE / 2;
  private lastObstacleAt = -Infinity;

  /** Left over from the last frame, so no slice of time is lost or doubled. */
  private spare = 0;

  constructor(
    readonly rule: ScoringRule,
    options: RunOptions = {},
  ) {
    this.rng = options.rng ?? Math.random;
  }

  get status(): RunStatus {
    return this.state;
  }

  get endedBy(): Ending | null {
    return this.ended;
  }

  /** Whole metres, which is what a point is worth one of. */
  get distance(): number {
    return Math.floor(this.travelled);
  }

  /** The real number behind `distance`, for the renderer's parallax. */
  get travelledExactly(): number {
    return this.travelled;
  }

  get strawberries(): number {
    return this.berries;
  }

  get golden(): number {
    return this.goldenBerries;
  }

  get ranForMs(): number {
    return Math.round(this.seconds * 1000);
  }

  get speed(): number {
    return Math.min(
      this.rule.topSpeed,
      this.rule.startSpeed + this.rule.speedGain * this.seconds,
    );
  }

  get dinoY(): number {
    return this.y;
  }

  get airborne(): boolean {
    return this.y > 0;
  }

  /** The one sum, from the one rule. */
  get score(): number {
    return (
      this.distance * this.rule.pointsPerMetre +
      this.berries * this.rule.pointsPerStrawberry +
      this.goldenBerries * this.rule.pointsPerGolden
    );
  }

  /** A copy, so nothing outside can move the garden about. */
  get things(): readonly Thing[] {
    return this.stuff.map((thing) => ({ ...thing }));
  }

  /**
   * Tap. Starts the run if it has not started, otherwise jumps.
   *
   * A tap while already in the air does nothing — no double jump. The garden is
   * dealt on the promise that one jump clears one obstacle, and a second jump
   * mid-air would let a player over a gap the spacing never promised, which
   * sounds generous until the landing.
   */
  jump(): boolean {
    if (this.state === 'over') return false;
    if (this.state === 'ready') this.state = 'running';
    if (this.airborne) return false;
    this.vy = JUMP_SPEED;
    return true;
  }

  /**
   * Advance the world by however long the last frame took.
   *
   * Nothing happens before the first tap: the screen holds still with the
   * garden in front of the player until they ask for it.
   */
  step(delta: number): RunEvent[] {
    if (this.state !== 'running') return [];

    const events: RunEvent[] = [];
    this.spare += Math.min(Math.max(delta, 0), LONGEST_FRAME);

    while (this.spare >= TICK && this.state === 'running') {
      this.spare -= TICK;
      this.tick(events);
    }
    return events;
  }

  /** What is saved, once the run is over. */
  result(): RunSummary | null {
    if (this.state !== 'over' || this.ended === null) return null;
    return {
      score: this.score,
      distance: this.distance,
      strawberries: this.berries,
      golden: this.goldenBerries,
      ranForMs: this.ranForMs,
      endedBy: this.ended,
    };
  }

  // -- one slice of time ---------------------------------------------------

  private tick(events: RunEvent[]): void {
    const was = this.airborne;
    this.seconds += TICK;

    const moved = this.speed * TICK;
    this.travelled += moved;

    if (this.airborne || this.vy > 0) {
      this.vy -= GRAVITY * TICK;
      this.y += this.vy * TICK;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
      }
    }
    if (was && !this.airborne) events.push({ at: 'landed' });

    for (const thing of this.stuff) thing.x -= moved;
    this.deal();

    // Collect before colliding. A berry and an obstacle are never dealt close
    // enough together for both to be touched in one slice, but if a later
    // change to the spacing ever allowed it, the player should get the berry
    // they earned on the way into the thing that ended their run.
    this.collect(events);
    this.hit(events);

    this.stuff = this.stuff.filter((thing) => thing.x + thing.width > BEHIND);
  }

  private deal(): void {
    if (this.travelled >= this.nextObstacleAt) {
      const kind: Ending = this.rng() < 0.5 ? 'basket' : 'mushroom';
      const shape = OBSTACLES[kind];
      this.stuff.push({
        id: this.nextId++,
        role: 'obstacle',
        kind,
        x: AHEAD,
        y: 0,
        width: shape.width,
        height: shape.height,
      });
      this.lastObstacleAt = this.nextObstacleAt;
      this.nextObstacleAt += gapFor(this.speed) + this.rng() * GAP_SPREAD;
    }

    if (this.travelled >= this.nextBerryAt) {
      // A berry that would be drawn inside an obstacle is pushed past it
      // rather than dropped, so the garden keeps its rhythm.
      const tooNear =
        this.nextBerryAt - this.lastObstacleAt < BERRY_CLEARANCE ||
        this.nextObstacleAt - this.nextBerryAt < BERRY_CLEARANCE;
      if (tooNear) {
        this.nextBerryAt = this.nextObstacleAt + BERRY_CLEARANCE;
        return;
      }

      // Golden only where there is room to land after going up for it.
      const roomAhead = this.nextObstacleAt - this.nextBerryAt;
      const golden = this.rng() < GOLDEN_CHANCE && roomAhead >= GOLDEN_ROOM;
      const height = golden
        ? GOLDEN_HEIGHT
        : STRAWBERRY_HEIGHTS[Math.floor(this.rng() * STRAWBERRY_HEIGHTS.length)];
      this.stuff.push({
        id: this.nextId++,
        role: 'berry',
        kind: golden ? 'golden' : 'strawberry',
        x: AHEAD,
        y: height,
        width: BERRY_SIZE,
        height: BERRY_SIZE,
      });
      this.nextBerryAt += BERRY_GAP + this.rng() * BERRY_SPREAD;
    }
  }

  private collect(events: RunEvent[]): void {
    const taken = new Set<number>();

    for (const thing of this.stuff) {
      if (thing.role !== 'berry' || !this.touching(thing)) continue;
      taken.add(thing.id);
      if (thing.kind === 'golden') {
        this.goldenBerries += 1;
        events.push({ at: 'collected', kind: 'golden', points: this.rule.pointsPerGolden });
      } else {
        this.berries += 1;
        events.push({
          at: 'collected',
          kind: 'strawberry',
          points: this.rule.pointsPerStrawberry,
        });
      }
    }
    if (taken.size > 0) this.stuff = this.stuff.filter((thing) => !taken.has(thing.id));
  }

  private hit(events: RunEvent[]): void {
    const struck = this.stuff.find(
      (thing) => thing.role === 'obstacle' && this.touching(thing),
    );
    if (!struck) return;
    this.state = 'over';
    this.ended = struck.kind as Ending;
    events.push({ at: 'ended', by: this.ended });
  }

  /** Boxes, not circles. A runner is read by its silhouette. */
  private touching(thing: Thing): boolean {
    return (
      thing.x < DINO_X + DINO_WIDTH &&
      thing.x + thing.width > DINO_X &&
      thing.y < this.y + DINO_HEIGHT &&
      thing.y + thing.height > this.y
    );
  }
}
