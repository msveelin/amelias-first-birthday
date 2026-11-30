/**
 * Berry Match: the rules, with no Phaser in them (SRS delivery step 7).
 *
 * The board, the matching, the specials and the cascades all live here as
 * plain TypeScript so they can be tested without a canvas — which is the
 * reason this file exists apart from the scene. `engine.spec.ts` builds boards
 * by hand and checks what a swap does to them; none of that is reachable
 * through a renderer.
 *
 * A move returns a **script** rather than only the board it ended on: a list
 * of steps, each saying what cleared, what it became, what fell and what came
 * in from the top. The scene replays that script with tweens. Keeping the
 * order of events here rather than in the animation code is what stops the
 * two of them disagreeing about the state of the board.
 */

/**
 * The six pieces, in the design's palette order. These names are keys, not
 * copy: nothing shows them to a player, and they are not translated.
 */
export const PIECE_KINDS = ['berry', 'daisy', 'cake', 'cherry', 'basket', 'bow'] as const;

export type PieceKind = (typeof PIECE_KINDS)[number];

/** A piece's kind, as an index into `PIECE_KINDS`. */
export type Kind = number;

/**
 * What a piece does when it goes off.
 *
 * The three specials are the design's legend, and each is named after how it
 * is made: Jam Splash from four in a line, Daisy Burst from an L or a T,
 * Golden Berry from five.
 */
export type Power = 'none' | 'splash' | 'burst' | 'golden';

/** The tray in the design: six columns, seven rows. */
export const COLS = 6;
export const ROWS = 7;
export const CELLS = COLS * ROWS;

/** Ten a piece, times the chain it fell in — which is the design's toast. */
export const POINTS_PER_PIECE = 10;

/** A piece on the board. `id` is stable, so the scene can follow it as it falls. */
export interface Piece {
  readonly id: number;
  readonly kind: Kind;
  readonly power: Power;
}

/** A piece moving down a column, by board index. */
export interface Fall {
  readonly from: number;
  readonly to: number;
}

/** A piece entering from above. `fromRow` is negative: rows above the board. */
export interface Spawn {
  readonly index: number;
  readonly fromRow: number;
  readonly piece: Piece;
}

/** A special made out of a match, in place of being cleared. */
export interface Made {
  readonly index: number;
  readonly piece: Piece;
}

/**
 * One round of clearing, plus the collapse that followed it.
 *
 * `chain` counts from 1: the first clear of a move is chain 1, whatever the
 * cascade knocks down after it is 2, 3 and up. The multiplier is the chain
 * number, so the design's "Chain ×3! +90" is three pieces on the third link.
 */
export interface Step {
  readonly chain: number;
  /** Indexes whose pieces disappear. */
  readonly cleared: number[];
  /** Specials that went off, and so widened `cleared`. */
  readonly activated: number[];
  /** Specials made by this clear. These indexes are *not* in `cleared`. */
  readonly made: Made[];
  readonly points: number;
  readonly falls: Fall[];
  readonly spawned: Spawn[];
}

/** What a swap did. `moved` is false when the board was put straight back. */
export interface MoveResult {
  readonly moved: boolean;
  readonly swap: readonly [number, number];
  readonly steps: Step[];
  readonly points: number;
  readonly bestChain: number;
}

export interface LevelRules {
  readonly number: number;
  readonly goal: number;
  readonly moves: number;
  readonly kinds: number;
}

export type GameStatus = 'playing' | 'won' | 'lost';

/** Injected, so a test can hand the engine the board it chose. */
export type Rng = () => number;

/** A cell in a hand-written board: a kind, or a kind carrying a special. */
export type LayoutCell = Kind | { kind: Kind; power: Power };

export interface GameOptions {
  readonly rng?: Rng;
  /**
   * A board written out by hand, exactly as given — no reshuffle, no check
   * that it has a move on it.
   *
   * **This is here for the tests and for nothing else.** Half of what matters
   * in a match-3 is which arrangements make which special, and the only way
   * to ask that question is to put the arrangement on the board.
   */
  readonly layout?: readonly LayoutCell[];
}

/** A run of three or more of one kind, found along a row or down a column. */
interface Run {
  readonly indexes: number[];
  readonly horizontal: boolean;
}

export const rowOf = (index: number): number => Math.floor(index / COLS);
export const colOf = (index: number): number => index % COLS;
export const indexOf = (col: number, row: number): number => row * COLS + col;

export function areAdjacent(a: number, b: number): boolean {
  const dc = Math.abs(colOf(a) - colOf(b));
  const dr = Math.abs(rowOf(a) - rowOf(b));
  return dc + dr === 1;
}

/**
 * A level's board, and everything that happens to it.
 *
 * All of the ways the board can change go through `swap()` or `shuffle()`, so
 * there is one place that records a step and one place that moves the score
 * and the moves.
 */
export class BerryMatch {
  private readonly cells: Piece[] = [];
  private nextId = 1;
  private points = 0;
  private movesTaken = 0;

  private readonly rng: Rng;

  constructor(
    readonly rules: LevelRules,
    options: GameOptions = {},
  ) {
    this.rng = options.rng ?? Math.random;
    if (options.layout) this.lay(options.layout);
    else this.deal();
  }

  // -- reading it ----------------------------------------------------------

  /** The board, in index order. A copy: the scene does not reach in here. */
  get board(): readonly Piece[] {
    return [...this.cells];
  }

  at(index: number): Piece {
    return this.cells[index];
  }

  get score(): number {
    return this.points;
  }

  get movesLeft(): number {
    return Math.max(0, this.rules.moves - this.movesTaken);
  }

  /**
   * Won the moment the goal is reached, rather than at the end of the moves.
   *
   * A player who has made the goal with moves to spare has finished the
   * level; carrying on would be playing for a number nothing reads.
   */
  get status(): GameStatus {
    if (this.points >= this.rules.goal) return 'won';
    return this.movesLeft > 0 ? 'playing' : 'lost';
  }

  /** How far along the HUD's bar is, 0 to 1. */
  get progress(): number {
    return Math.min(1, this.points / this.rules.goal);
  }

  // -- playing it ----------------------------------------------------------

  /**
   * Swap two neighbours.
   *
   * Three ways this can go:
   *
   * - a swap that lines something up: the match clears, the board collapses,
   *   and anything the collapse matched clears after it, as a chain;
   * - a swap involving a special: the special goes off whether or not the
   *   swap lined anything up, because a special you cannot set off on purpose
   *   is a special you cannot aim;
   * - a swap that does neither: the pieces go straight back and the move is
   *   not spent. The scene is still told about it, so it can show the two
   *   pieces nudging and settling back.
   */
  swap(a: number, b: number): MoveResult {
    const nothing: MoveResult = {
      moved: false,
      swap: [a, b],
      steps: [],
      points: 0,
      bestChain: 0,
    };
    if (this.status !== 'playing' || a === b || !areAdjacent(a, b)) return nothing;

    const first = this.cells[a];
    const second = this.cells[b];
    this.cells[a] = second;
    this.cells[b] = first;

    // A special is set off by being swapped, and a golden berry takes the kind
    // of the piece it was swapped with: swap it onto a cake and cakes go.
    const triggers: number[] = [];
    const goldenKinds = new Map<number, Kind>();
    if (second.power !== 'none') {
      triggers.push(a);
      if (second.power === 'golden') goldenKinds.set(a, first.kind);
    }
    if (first.power !== 'none') {
      triggers.push(b);
      if (first.power === 'golden') goldenKinds.set(b, second.kind);
    }

    const runs = this.findRuns();
    if (runs.length === 0 && triggers.length === 0) {
      this.cells[a] = first;
      this.cells[b] = second;
      return nothing;
    }

    this.movesTaken += 1;
    const steps = this.settle(runs, [a, b], triggers, goldenKinds);
    return {
      moved: true,
      swap: [a, b],
      steps,
      points: steps.reduce((total, step) => total + step.points, 0),
      bestChain: steps.reduce((best, step) => Math.max(best, step.chain), 0),
    };
  }

  /** Is there a swap left anywhere that would do something? */
  hasMove(): boolean {
    for (let index = 0; index < CELLS; index += 1) {
      if (this.cells[index].power !== 'none') return true;

      for (const other of [index + 1, index + COLS]) {
        if (other >= CELLS) continue;
        if (!areAdjacent(index, other)) continue; // the last column has no right

        const here = this.cells[index];
        const there = this.cells[other];
        this.cells[index] = there;
        this.cells[other] = here;
        const found = this.findRuns().length > 0;
        this.cells[index] = here;
        this.cells[other] = there;
        if (found) return true;
      }
    }
    return false;
  }

  /**
   * Rearrange the pieces already on the board until there is a move again.
   *
   * Dealing a fresh board would be less code and would also throw away a
   * special the player had been saving. Falls back to a fresh deal only if
   * shuffling cannot find a playable arrangement.
   */
  shuffle(): void {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      for (let index = CELLS - 1; index > 0; index -= 1) {
        const other = Math.floor(this.rng() * (index + 1));
        const here = this.cells[index];
        this.cells[index] = this.cells[other];
        this.cells[other] = here;
      }
      if (this.findRuns().length === 0 && this.hasMove()) return;
    }
    this.deal();
  }

  // -- dealing -------------------------------------------------------------

  /** A hand-written board, taken as it is. See `GameOptions.layout`. */
  private lay(layout: readonly LayoutCell[]): void {
    this.cells.length = 0;
    for (let index = 0; index < CELLS; index += 1) {
      const cell = layout[index] ?? 0;
      this.cells.push(
        typeof cell === 'number' ? this.fresh(cell) : this.fresh(cell.kind, cell.power),
      );
    }
  }

  /** A board with nothing already matched on it, and at least one move. */
  private deal(): void {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      this.cells.length = 0;
      for (let index = 0; index < CELLS; index += 1) {
        this.cells.push(this.fresh(this.kindThatDoesNotMatch(index)));
      }
      if (this.hasMove()) return;
    }
  }

  /**
   * A kind for the cell being dealt that does not complete a run with the two
   * already behind it, so a new board never opens mid-cascade.
   */
  private kindThatDoesNotMatch(index: number): Kind {
    const col = colOf(index);
    const row = rowOf(index);
    const banned = new Set<Kind>();

    if (col >= 2 && this.cells[index - 1].kind === this.cells[index - 2].kind) {
      banned.add(this.cells[index - 1].kind);
    }
    if (row >= 2 && this.cells[index - COLS].kind === this.cells[index - 2 * COLS].kind) {
      banned.add(this.cells[index - COLS].kind);
    }

    const allowed: Kind[] = [];
    for (let kind = 0; kind < this.rules.kinds; kind += 1) {
      if (!banned.has(kind)) allowed.push(kind);
    }
    const pool = allowed.length > 0 ? allowed : [0];
    return pool[Math.floor(this.rng() * pool.length)];
  }

  private fresh(kind: Kind, power: Power = 'none'): Piece {
    return { id: this.nextId++, kind, power };
  }

  // -- matching ------------------------------------------------------------

  /** Every run of three or more, across the rows and down the columns. */
  private findRuns(): Run[] {
    const runs: Run[] = [];

    for (let row = 0; row < ROWS; row += 1) {
      this.scan(runs, true, (step) => indexOf(step, row), COLS);
    }
    for (let col = 0; col < COLS; col += 1) {
      this.scan(runs, false, (step) => indexOf(col, step), ROWS);
    }
    return runs;
  }

  private scan(
    into: Run[],
    horizontal: boolean,
    at: (step: number) => number,
    length: number,
  ): void {
    let start = 0;
    while (start < length) {
      const kind = this.cells[at(start)].kind;
      let end = start + 1;
      while (end < length && this.cells[at(end)].kind === kind) end += 1;

      if (end - start >= 3) {
        const indexes: number[] = [];
        for (let step = start; step < end; step += 1) indexes.push(at(step));
        into.push({ indexes, horizontal });
      }
      start = end;
    }
  }

  /**
   * Runs sharing a cell are one shape, which is what makes an L an L.
   *
   * A three across crossing a three down is not two matches of three: it is
   * one shape of five cells, and it earns a Daisy Burst. Grouping them here
   * is what lets `powerFor` look at the whole shape at once.
   */
  private groupRuns(runs: Run[]): Run[][] {
    const groups: Run[][] = [];
    const taken = new Set<number>();

    runs.forEach((run, position) => {
      if (taken.has(position)) return;

      const group = [run];
      const cells = new Set(run.indexes);
      taken.add(position);

      let grew = true;
      while (grew) {
        grew = false;
        runs.forEach((other, otherPosition) => {
          if (taken.has(otherPosition)) return;
          if (!other.indexes.some((index) => cells.has(index))) return;
          taken.add(otherPosition);
          group.push(other);
          other.indexes.forEach((index) => cells.add(index));
          grew = true;
        });
      }
      groups.push(group);
    });
    return groups;
  }

  /** What a matched shape earns, from the design's legend. */
  private powerFor(group: Run[]): Power {
    const longest = Math.max(...group.map((run) => run.indexes.length));
    if (longest >= 5) return 'golden';
    if (group.length > 1) return 'burst'; // a run crossing a run: an L or a T
    if (longest === 4) return 'splash';
    return 'none';
  }

  /**
   * Where a new special lands.
   *
   * The cell the player just moved, when that cell is part of the shape — a
   * piece appearing where your finger was is the only placement that reads as
   * yours. Otherwise the crossing point of an L, or the middle of a run.
   */
  private placeFor(group: Run[], swapped: readonly number[]): number {
    const cells = new Set<number>();
    group.forEach((run) => run.indexes.forEach((index) => cells.add(index)));

    const theirs = swapped.find((index) => cells.has(index));
    if (theirs !== undefined) return theirs;

    if (group.length > 1) {
      const crossing = group[0].indexes.find((index) =>
        group.slice(1).some((run) => run.indexes.includes(index)),
      );
      if (crossing !== undefined) return crossing;
    }
    const longest = [...group].sort((a, b) => b.indexes.length - a.indexes.length)[0];
    return longest.indexes[Math.floor(longest.indexes.length / 2)];
  }

  // -- clearing and collapsing ---------------------------------------------

  /**
   * Clear, collapse, and clear again for as long as the board keeps matching.
   *
   * `swapped` is the pair the player moved, used only to decide where a new
   * special lands. `triggers` are specials set off by the swap itself.
   */
  private settle(
    firstRuns: Run[],
    swapped: readonly number[],
    triggers: readonly number[],
    goldenKinds: ReadonlyMap<number, Kind>,
  ): Step[] {
    const steps: Step[] = [];
    let runs = firstRuns;
    let extra = triggers;
    let extraGolden = goldenKinds;
    let chain = 1;

    // A cascade cannot outlast the board: every link clears at least one cell.
    // The ceiling is here so that a rules bug shows up as a stuck board rather
    // than a hung tab on somebody's phone.
    while (chain <= CELLS && (runs.length > 0 || extra.length > 0)) {
      const step = this.clearOnce(runs, chain, chain === 1 ? swapped : [], extra, extraGolden);
      steps.push(step);
      this.points += step.points;

      chain += 1;
      extra = [];
      extraGolden = new Map();
      runs = this.findRuns();
    }
    return steps;
  }

  private clearOnce(
    runs: Run[],
    chain: number,
    swapped: readonly number[],
    triggers: readonly number[],
    goldenKinds: ReadonlyMap<number, Kind>,
  ): Step {
    const groups = this.groupRuns(runs);

    // Decide the specials before anything clears: a shape earns its special
    // out of the pieces that made it, and those pieces are about to go.
    const made: Made[] = [];
    const keep = new Set<number>();
    for (const group of groups) {
      const power = this.powerFor(group);
      if (power === 'none') continue;

      const index = this.placeFor(group, swapped);
      made.push({ index, piece: this.fresh(this.cells[index].kind, power) });
      keep.add(index);
    }

    const cleared = new Set<number>();
    groups.forEach((group) =>
      group.forEach((run) => run.indexes.forEach((index) => cleared.add(index))),
    );
    triggers.forEach((index) => cleared.add(index));

    const activated = this.spread(cleared, goldenKinds);

    // A special being made is not also cleared, even when a blast reaches it.
    keep.forEach((index) => cleared.delete(index));

    const indexes = [...cleared].sort((a, b) => a - b);
    const points = indexes.length * POINTS_PER_PIECE * chain;

    made.forEach(({ index, piece }) => {
      this.cells[index] = piece;
    });

    const { falls, spawned } = this.collapse(indexes);
    return { chain, cleared: indexes, activated, made, points, falls, spawned };
  }

  /**
   * Let every special inside the cleared set go off, including the ones a
   * blast reaches, until nothing new is caught.
   */
  private spread(cleared: Set<number>, goldenKinds: ReadonlyMap<number, Kind>): number[] {
    const activated: number[] = [];
    const seen = new Set<number>();
    let queue = [...cleared];

    while (queue.length > 0) {
      const next: number[] = [];
      for (const index of queue) {
        const piece = this.cells[index];
        if (piece.power === 'none' || seen.has(index)) continue;

        seen.add(index);
        activated.push(index);
        for (const reached of this.blast(index, piece, goldenKinds.get(index))) {
          if (!cleared.has(reached)) {
            cleared.add(reached);
            next.push(reached);
          }
        }
      }
      queue = next;
    }
    return activated;
  }

  /** Which cells one special takes with it. */
  private blast(index: number, piece: Piece, goldenKind: Kind | undefined): number[] {
    const reached: number[] = [];
    const row = rowOf(index);
    const col = colOf(index);

    if (piece.power === 'splash') {
      // Both ways at once. A blast that ran one way only would have to show
      // which way, and every berry is a placeholder stripe until the artwork
      // is licensed (NFR-7) — a rule you cannot see is a rule you cannot aim.
      for (let step = 0; step < COLS; step += 1) reached.push(indexOf(step, row));
      for (let step = 0; step < ROWS; step += 1) reached.push(indexOf(col, step));
    } else if (piece.power === 'burst') {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const r = row + dr;
          const c = col + dc;
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) reached.push(indexOf(c, r));
        }
      }
    } else if (piece.power === 'golden') {
      const kind = goldenKind ?? piece.kind;
      for (let other = 0; other < CELLS; other += 1) {
        if (this.cells[other].kind === kind) reached.push(other);
      }
    }
    return reached;
  }

  /** Drop what is left of each column, and fill the gap from above. */
  private collapse(cleared: readonly number[]): { falls: Fall[]; spawned: Spawn[] } {
    const gone = new Set(cleared);
    const falls: Fall[] = [];
    const spawned: Spawn[] = [];

    for (let col = 0; col < COLS; col += 1) {
      let write = ROWS - 1;

      for (let row = ROWS - 1; row >= 0; row -= 1) {
        const from = indexOf(col, row);
        if (gone.has(from)) continue;

        const to = indexOf(col, write);
        if (from !== to) {
          this.cells[to] = this.cells[from];
          falls.push({ from, to });
        }
        write -= 1;
      }

      // Everything above `write` is now empty. Fill it from the top down, so
      // the new pieces arrive in the order they would have fallen in.
      const empty = write + 1;
      for (let row = write; row >= 0; row -= 1) {
        const index = indexOf(col, row);
        const piece = this.fresh(Math.floor(this.rng() * this.rules.kinds));
        this.cells[index] = piece;
        spawned.push({ index, fromRow: row - empty, piece });
      }
    }
    return { falls, spawned };
  }
}
