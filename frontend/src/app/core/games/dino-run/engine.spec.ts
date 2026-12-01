import {
  AIR_TIME,
  BERRY_CLEARANCE,
  DINO_HEIGHT,
  DINO_WIDTH,
  DINO_X,
  JUMP_APEX,
  Rng,
  RunEvent,
  ScoringRule,
  Thing,
  DinoRun,
  gapFor,
} from './engine';

/**
 * The scoring rule the server serves. Written out here rather than fetched,
 * because these specs are about the rules of the garden, not about HTTP — but
 * the numbers are the real ones, so a change on the server that nobody
 * mirrored shows up as the arithmetic specs failing.
 */
const RULE: ScoringRule = {
  pointsPerMetre: 1,
  pointsPerStrawberry: 10,
  pointsPerGolden: 50,
  startSpeed: 7,
  speedGain: 0.18,
  topSpeed: 16,
};

/** A seeded generator, so a spec can play the same garden twice. */
function seeded(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A sixtieth of a second, which is what a phone hands the engine. */
const FRAME = 1 / 60;

function started(seed = 1): DinoRun {
  const run = new DinoRun(RULE, { rng: seeded(seed) });
  run.jump();
  return run;
}

/** Step for this many seconds, collecting everything that happened. */
function play(run: DinoRun, seconds: number, each?: (run: DinoRun) => void): RunEvent[] {
  const events: RunEvent[] = [];
  for (let frame = 0; frame < Math.round(seconds / FRAME); frame += 1) {
    events.push(...run.step(FRAME));
    each?.(run);
    if (run.status === 'over') break;
  }
  return events;
}

const obstacles = (run: DinoRun): Thing[] =>
  run.things.filter((thing) => thing.role === 'obstacle');

/** Where the middle of the dino is, which is what a jump is timed against. */
const DINO_MIDDLE = DINO_X + DINO_WIDTH / 2;

/**
 * A player who never misses.
 *
 * Jumps so that the top of the arc lands on the middle of the nearest
 * obstacle. This is the bot the fairness spec runs: if a garden can be dealt
 * that this cannot get through, the garden deals impossible gardens.
 */
function jumpForObstacles(run: DinoRun): void {
  if (run.airborne) return;
  const next = obstacles(run)
    .filter((thing) => thing.x + thing.width > DINO_X)
    .sort((a, b) => a.x - b.x)[0];
  if (!next) return;

  const reaches = (next.x + next.width / 2 - DINO_MIDDLE) / run.speed;
  if (reaches <= AIR_TIME / 2) run.jump();
}

describe('Berry Dino Run — the rules', () => {
  it('holds still until the first tap, so nobody is killed while reading', () => {
    const run = new DinoRun(RULE, { rng: seeded(3) });

    const events = play(run, 3);

    expect(run.status).toBe('ready');
    expect(run.distance).toBe(0);
    expect(events).toEqual([]);

    run.jump();
    play(run, 0.5);
    expect(run.status).toBe('running');
    expect(run.distance).toBeGreaterThan(0);
  });

  it('deals the same garden twice from the same seed', () => {
    const a = started(42);
    const b = started(42);

    play(a, 20, jumpForObstacles);
    play(b, 20, jumpForObstacles);

    expect(b.distance).toBe(a.distance);
    expect(b.score).toBe(a.score);
    expect(b.strawberries).toBe(a.strawberries);
    expect(b.things.map((t) => [t.kind, Math.round(t.x * 100)])).toEqual(
      a.things.map((t) => [t.kind, Math.round(t.x * 100)]),
    );
  });

  it('runs the world in fixed slices, so a frame rate is not a difficulty', () => {
    /**
     * The point of the fixed timestep. A phone drawing 120 frames a second and
     * one struggling at 20 have to get the same garden, or the same seed is not
     * the same game and gravity is whatever the hardware says it is.
     */
    const smooth = started(7);
    const stuttering = started(7);

    for (let i = 0; i < 300; i += 1) smooth.step(1 / 120);
    for (let i = 0; i < 50; i += 1) stuttering.step(1 / 20);

    expect(stuttering.distance).toBe(smooth.distance);
    expect(stuttering.ranForMs).toBe(smooth.ranForMs);
  });

  it('treats a frame that took five seconds as a short one', () => {
    /** A locked screen or a backgrounded tab should cost garden, not the run. */
    const asleep = started(11);
    const awake = started(11);

    asleep.step(5);
    awake.step(0.1);

    expect(asleep.distance).toBe(awake.distance);
    expect(asleep.status).toBe('running');
  });

  it('speeds up as the run goes on, and stops at the top speed', () => {
    const run = started(5);

    expect(run.speed).toBeCloseTo(RULE.startSpeed, 1);
    play(run, 30, jumpForObstacles);
    const halfway = run.speed;
    play(run, 120, jumpForObstacles);

    expect(halfway).toBeGreaterThan(RULE.startSpeed);
    expect(run.speed).toBe(RULE.topSpeed);
  });

  it('jumps the arc the constants claim', () => {
    /**
     * `gapFor` is built out of `AIR_TIME`, and the fairness of every gap in the
     * garden rests on the jump actually taking that long. If the physics and
     * the constants part company, the spacing is a promise nothing keeps.
     */
    // Not `started()`: that taps to begin, and the first tap is also the
    // first jump. The dino is not off the ground until a slice has run, so
    // this has to step before it asks whether it is flying.
    const run = new DinoRun(RULE, { rng: seeded(2) });
    run.jump();

    let highest = 0;
    let airborneFor = 0;
    do {
      // A whole frame, not a fraction of one: a delta shorter than the
      // engine's own slice is banked rather than acted on, so a spec that
      // stepped by less than a slice would never see the dino leave the
      // ground at all.
      run.step(FRAME);
      airborneFor += FRAME;
      highest = Math.max(highest, run.dinoY);
    } while (run.airborne);

    /**
     * Just under the analytic apex, never over it. Stepping gravity in slices
     * of a hundred-and-twentieth of a second cannot land exactly on the top of
     * the curve, so the dino tops out a few centimetres short — about six here.
     * Written as a bound rather than a tolerance because that is the true
     * relationship: a discrete integrator undershoots, and a figure *above*
     * `JUMP_APEX` would mean the physics and the constants had parted company.
     */
    expect(highest).toBeLessThanOrEqual(JUMP_APEX);
    expect(highest).toBeGreaterThan(JUMP_APEX - 0.1);
    expect(airborneFor).toBeCloseTo(AIR_TIME, 1);
  });

  it('will not jump twice in the air', () => {
    const run = started(2);

    expect(run.jump()).toBeTrue();
    run.step(0.1);
    expect(run.airborne).toBeTrue();
    expect(run.jump()).toBeFalse();
  });

  it('gives the player clear garden before the first obstacle', () => {
    const run = started(9);

    play(run, 1.5);

    expect(obstacles(run)).toEqual([]);
    expect(run.distance).toBeGreaterThan(8);
  });

  it('never deals two obstacles closer together than a jump can cross', () => {
    /**
     * Measured by watching them appear, which is a tick or two after they were
     * dealt — hence the small tolerance. Checking the spacing rather than only
     * the survival below means a regression is reported where it was made.
     */
    const run = started(4);
    const seen = new Set<number>();
    let lastAt: number | null = null;
    let lastNeeded = 0;
    let checked = 0;

    play(run, 180, (live) => {
      for (const thing of obstacles(live)) {
        if (seen.has(thing.id)) continue;
        seen.add(thing.id);
        if (lastAt !== null) {
          expect(live.travelledExactly - lastAt).toBeGreaterThan(lastNeeded - 0.3);
          checked += 1;
        }
        lastAt = live.travelledExactly;
        lastNeeded = gapFor(live.speed);
      }
      jumpForObstacles(live);
    });

    expect(checked).toBeGreaterThan(40);
  });

  it('never draws a berry inside an obstacle', () => {
    const run = started(8);
    let berriesSeen = 0;

    play(run, 180, (live) => {
      const things = live.things;
      for (const berry of things.filter((t) => t.role === 'berry')) {
        berriesSeen += 1;
        for (const blocker of things.filter((t) => t.role === 'obstacle')) {
          const apart = Math.min(
            Math.abs(berry.x - (blocker.x + blocker.width)),
            Math.abs(blocker.x - (berry.x + berry.width)),
          );
          const overlapping =
            berry.x < blocker.x + blocker.width && berry.x + berry.width > blocker.x;
          expect(overlapping).toBeFalse();
          expect(apart).toBeGreaterThan(BERRY_CLEARANCE - 1.5);
        }
      }
      jumpForObstacles(live);
    });

    expect(berriesSeen).toBeGreaterThan(0);
  });

  it('ends the run on whatever the dino hit, and says which', () => {
    const run = started(6);

    const events = play(run, 60);

    expect(run.status).toBe('over');
    expect(['basket', 'mushroom']).toContain(run.endedBy!);
    expect(events.at(-1)).toEqual({ at: 'ended', by: run.endedBy! });
    expect(run.distance).toBeGreaterThan(20);
  });

  it('can be got through for four minutes by a player who times every jump', () => {
    /**
     * The spec this whole file exists for.
     *
     * An endless runner that can deal a pair of obstacles no jump can cross is
     * not difficult, it is broken, and the player cannot tell the difference —
     * they just lose and blame themselves. Four minutes at these speeds is
     * about three hundred obstacles, every one of them dealt by the real
     * spawner at the real speeds, including the long stretch at the top speed
     * where the gaps are tightest relative to the jump.
     */
    const run = started(13);

    play(run, 240, jumpForObstacles);

    expect(run.endedBy).toBeNull();
    expect(run.status).toBe('running');
    expect(run.distance).toBeGreaterThan(3000);
  });

  it('scores exactly what the rule says, after every single slice', () => {
    const run = started(21);

    play(run, 120, (live) => {
      expect(live.score).toBe(
        live.distance * RULE.pointsPerMetre +
          live.strawberries * RULE.pointsPerStrawberry +
          live.golden * RULE.pointsPerGolden,
      );
      jumpForObstacles(live);
    });

    expect(run.strawberries).toBeGreaterThan(0);
  });

  it('counts a berry once, and says what it was worth', () => {
    /**
     * A berry is touched over several slices — it is half a metre wide and the
     * garden moves a tenth of that in a tick — so it has to come off the
     * garden the moment it is taken. If it did not, one berry would count as a
     * dozen and the score would be a lie the server would then refuse.
     */
    const run = started(17);

    const events = play(run, 120, jumpForObstacles);
    const taken = events.filter((event) => event.at === 'collected');

    expect(taken.length).toBeGreaterThan(2);
    expect(taken.length).toBe(run.strawberries + run.golden);
    for (const event of taken) {
      if (event.at !== 'collected') continue;
      expect(event.points).toBe(
        event.kind === 'golden' ? RULE.pointsPerGolden : RULE.pointsPerStrawberry,
      );
    }
  });

  it('puts the golden berry inside a jump but out of reach of a run', () => {
    /**
     * Where the design's higher berry sits, checked against the arc rather
     * than by playing: the dino's box sweeps everything below
     * `JUMP_APEX + DINO_HEIGHT`, and anything above `DINO_HEIGHT` cannot be
     * had by running along the ground.
     */
    const golden = 2.4;

    expect(golden).toBeGreaterThan(DINO_HEIGHT);
    expect(golden).toBeLessThan(JUMP_APEX + DINO_HEIGHT);
  });

  it('lets a player who jumps for golden berries actually get one', () => {
    /**
     * Reachability through the real spawner, not through arithmetic: a bot
     * that times its jump for the golden berry rather than for the obstacle.
     */
    const run = started(31);

    play(run, 240, (live) => {
      if (!live.airborne) {
        const gold = live.things
          .filter((t) => t.kind === 'golden' && t.x > DINO_MIDDLE)
          .sort((a, b) => a.x - b.x)[0];
        if (gold) {
          // Catch it on the way up: the box covers 2.4 m about a seventh of a
          // second after take-off.
          const reaches = (gold.x + gold.width / 2 - DINO_MIDDLE) / live.speed;
          if (reaches <= 0.145) {
            live.jump();
            return;
          }
        }
      }
      jumpForObstacles(live);
    });

    expect(run.golden).toBeGreaterThan(0);
  });

  it('freezes when the run is over', () => {
    const run = started(6);
    play(run, 60);
    const ended = {
      score: run.score,
      distance: run.distance,
      ranForMs: run.ranForMs,
    };

    const after = run.step(1);

    expect(after).toEqual([]);
    expect(run.score).toBe(ended.score);
    expect(run.distance).toBe(ended.distance);
    expect(run.ranForMs).toBe(ended.ranForMs);
    expect(run.jump()).toBeFalse();
  });

  it('has nothing to save until the run is over, and then has all of it', () => {
    const run = started(6);

    expect(run.result()).toBeNull();
    play(run, 60);

    expect(run.result()).toEqual({
      score: run.score,
      distance: run.distance,
      strawberries: run.strawberries,
      golden: run.golden,
      ranForMs: run.ranForMs,
      endedBy: run.endedBy!,
    });
  });

  it('forgets what is behind it, so a long run does not grow without end', () => {
    const run = started(13);

    play(run, 240, jumpForObstacles);

    expect(run.distance).toBeGreaterThan(3000);
    expect(run.things.length).toBeLessThan(12);
    expect(run.things.every((thing) => thing.x > -7)).toBeTrue();
  });
});
