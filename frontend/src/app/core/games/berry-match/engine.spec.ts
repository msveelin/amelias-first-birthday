/**
 * Berry Match rules (SRS delivery step 7).
 *
 * These are the project's first frontend tests, and they are here because
 * half of what matters in a match-3 is which arrangement earns which special
 * — a question you can only ask by putting the arrangement on the board. A
 * canvas cannot be asked it at all, which is why the rules live apart from
 * the scene in `engine.ts`.
 *
 * Boards are written out by hand on top of a pattern that cannot match
 * itself, so every match in here is one the test put there.
 */
import {
  BerryMatch,
  CELLS,
  COLS,
  LayoutCell,
  POINTS_PER_PIECE,
  Piece,
  ROWS,
  areAdjacent,
  colOf,
  indexOf,
  rowOf,
} from './engine';

/** 500 in 18, the design's level one. */
const LEVEL = { number: 1, goal: 500, moves: 18, kinds: 6 };

/**
 * A board with no match anywhere on it.
 *
 * `(col + 2 * row) % 4` moves by one across and by two down, and neither step
 * is zero mod four, so no two neighbouring cells are ever the same kind. It
 * uses kinds 0 to 3, which leaves 4 and 5 as kinds that appear nowhere — handy
 * for dropping in a special that must not join a run by accident.
 */
function quietBoard(): LayoutCell[] {
  const cells: LayoutCell[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) cells.push((col + 2 * row) % 4);
  }
  return cells;
}

function put(board: LayoutCell[], col: number, row: number, cell: LayoutCell): void {
  board[indexOf(col, row)] = cell;
}

/** A fixed-seed generator, so a failing run can be read twice. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Runs of three or more, found by the test rather than by the engine.
 *
 * Deliberately a second implementation: asking the engine whether it left a
 * match behind would be asking the thing under test to mark its own work.
 */
function runsOn(board: readonly Piece[]): number[][] {
  const found: number[][] = [];

  const scan = (length: number, at: (step: number) => number) => {
    let start = 0;
    while (start < length) {
      let end = start + 1;
      while (end < length && board[at(end)].kind === board[at(start)].kind) end += 1;
      if (end - start >= 3) {
        const run: number[] = [];
        for (let step = start; step < end; step += 1) run.push(at(step));
        found.push(run);
      }
      start = end;
    }
  };

  for (let row = 0; row < ROWS; row += 1) scan(COLS, (step) => indexOf(step, row));
  for (let col = 0; col < COLS; col += 1) scan(ROWS, (step) => indexOf(col, step));
  return found;
}

describe('the board', () => {
  it('knows which cells touch, and that a row does not wrap', () => {
    expect(areAdjacent(0, 1)).toBeTrue();
    expect(areAdjacent(0, COLS)).toBeTrue();
    expect(areAdjacent(0, 2)).toBeFalse();
    expect(areAdjacent(0, 0)).toBeFalse();
    // The last cell of row 0 and the first of row 1 are neighbours in the
    // array and nowhere on screen.
    expect(areAdjacent(COLS - 1, COLS)).toBeFalse();
  });

  it('is dealt with nothing already matched and at least one move on it', () => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const game = new BerryMatch(LEVEL, { rng: seeded(attempt + 1) });

      expect(runsOn(game.board)).toEqual([]);
      expect(game.hasMove()).toBeTrue();
      expect(game.board.length).toBe(CELLS);
    }
  });

  it('deals every piece its own id, so the scene can follow one as it falls', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(7) });

    expect(new Set(game.board.map((piece) => piece.id)).size).toBe(CELLS);
  });
});

describe('a swap', () => {
  /**
   * Three of kind 5 along row 3 once the piece above column 1 comes down.
   * Nothing else on the board matches, so every assertion below is about the
   * match this sets up.
   */
  function threeInARow(): LayoutCell[] {
    const board = quietBoard();
    put(board, 0, 3, 5);
    put(board, 2, 3, 5);
    put(board, 1, 2, 5);
    return board;
  }

  const ABOVE = indexOf(1, 2);
  const INTO = indexOf(1, 3);

  it('clears the three it lines up, and spends a move', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(1), layout: threeInARow() });

    const move = game.swap(ABOVE, INTO);

    expect(move.moved).toBeTrue();
    expect(move.steps[0].cleared).toEqual([18, 19, 20]);
    expect(move.steps[0].points).toBe(3 * POINTS_PER_PIECE);
    expect(move.steps[0].made).toEqual([]);
    expect(game.movesLeft).toBe(LEVEL.moves - 1);
  });

  it('refills what it cleared, so the board is never short', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(1), layout: threeInARow() });

    game.swap(ABOVE, INTO);

    expect(game.board.length).toBe(CELLS);
    expect(new Set(game.board.map((piece) => piece.id)).size).toBe(CELLS);
    expect(runsOn(game.board)).toEqual([]);
  });

  it('that lines up nothing goes straight back, and costs nothing', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(1), layout: quietBoard() });
    const before = game.board.map((piece) => piece.id);

    const move = game.swap(0, 1);

    expect(move.moved).toBeFalse();
    expect(move.steps).toEqual([]);
    expect(game.movesLeft).toBe(LEVEL.moves);
    expect(game.score).toBe(0);
    expect(game.board.map((piece) => piece.id)).toEqual(before);
  });

  it('is refused between cells that do not touch', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(1), layout: threeInARow() });

    expect(game.swap(ABOVE, ABOVE + 2).moved).toBeFalse();
    expect(game.swap(COLS - 1, COLS).moved).toBeFalse();
  });
});

describe('the specials in the design legend', () => {
  it('makes a Jam Splash from four in a line, where the finger was', () => {
    const board = quietBoard();
    put(board, 0, 3, 5);
    put(board, 2, 3, 5);
    put(board, 3, 3, 5);
    put(board, 1, 2, 5);

    const game = new BerryMatch(LEVEL, { rng: seeded(2), layout: board });
    const move = game.swap(indexOf(1, 2), indexOf(1, 3));

    expect(move.steps[0].made.length).toBe(1);
    expect(move.steps[0].made[0].index).toBe(indexOf(1, 3));
    expect(move.steps[0].made[0].piece.power).toBe('splash');
    // The special is not also cleared: three pieces vanished, not four.
    expect(move.steps[0].cleared).toEqual([18, 20, 21]);
  });

  it('makes a Daisy Burst from an L, at the corner', () => {
    const board = quietBoard();
    put(board, 1, 3, 5);
    put(board, 2, 3, 5);
    put(board, 0, 4, 5);
    put(board, 0, 5, 5);
    put(board, 0, 2, 5);

    const game = new BerryMatch(LEVEL, { rng: seeded(3), layout: board });
    const move = game.swap(indexOf(0, 2), indexOf(0, 3));

    expect(move.steps[0].made[0].index).toBe(indexOf(0, 3));
    expect(move.steps[0].made[0].piece.power).toBe('burst');
    expect(move.steps[0].cleared).toEqual([19, 20, 24, 30]);
  });

  it('makes a Golden Berry from five in a line', () => {
    const board = quietBoard();
    for (const col of [0, 1, 3, 4]) put(board, col, 3, 5);
    put(board, 2, 2, 5);

    const game = new BerryMatch(LEVEL, { rng: seeded(4), layout: board });
    const move = game.swap(indexOf(2, 2), indexOf(2, 3));

    expect(move.steps[0].made[0].index).toBe(indexOf(2, 3));
    expect(move.steps[0].made[0].piece.power).toBe('golden');
    expect(move.steps[0].cleared).toEqual([18, 19, 21, 22]);
  });

  it('keeps a special it just made, even when a blast reaches it', () => {
    // The four-in-a-line above, but one of the four is already a Daisy Burst.
    // The burst goes off because the match clears it; the Jam Splash the
    // match earns still has to appear.
    const board = quietBoard();
    put(board, 0, 3, 5);
    put(board, 2, 3, 5);
    put(board, 3, 3, { kind: 5, power: 'burst' });
    put(board, 1, 2, 5);

    const game = new BerryMatch(LEVEL, { rng: seeded(5), layout: board });
    const move = game.swap(indexOf(1, 2), indexOf(1, 3));

    expect(move.steps[0].activated).toEqual([indexOf(3, 3)]);
    expect(move.steps[0].cleared).not.toContain(indexOf(1, 3));
    expect(game.at(indexOf(1, 3)).power).toBe('splash');
  });
});

describe('setting a special off', () => {
  /** A board whose only special sits at (2,3), in a kind nothing else uses. */
  function withSpecial(power: 'splash' | 'burst' | 'golden'): LayoutCell[] {
    const board = quietBoard();
    put(board, 2, 3, { kind: 4, power });
    return board;
  }

  const SPECIAL = indexOf(2, 3);
  const NEIGHBOUR = indexOf(3, 3);

  it('happens on the swap itself, even though nothing lined up', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(6), layout: withSpecial('burst') });

    const move = game.swap(SPECIAL, NEIGHBOUR);

    expect(move.moved).toBeTrue();
    expect(game.movesLeft).toBe(LEVEL.moves - 1);
  });

  it('clears a Jam Splash across its row and down its column', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(6), layout: withSpecial('splash') });

    const cleared = game.swap(SPECIAL, NEIGHBOUR).steps[0].cleared;

    // The splash ends up where it was swapped to: row 3, column 3.
    const expected = new Set<number>();
    for (let col = 0; col < COLS; col += 1) expected.add(indexOf(col, 3));
    for (let row = 0; row < ROWS; row += 1) expected.add(indexOf(3, row));

    expect(new Set(cleared)).toEqual(expected);
    expect(cleared.length).toBe(COLS + ROWS - 1);
  });

  it('clears a Daisy Burst around itself, three by three', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(6), layout: withSpecial('burst') });

    const cleared = game.swap(SPECIAL, NEIGHBOUR).steps[0].cleared;

    expect(cleared.length).toBe(9);
    for (const index of cleared) {
      expect(Math.abs(colOf(index) - 3)).toBeLessThanOrEqual(1);
      expect(Math.abs(rowOf(index) - 3)).toBeLessThanOrEqual(1);
    }
  });

  it('clears every berry of the kind a Golden Berry is swapped onto', () => {
    const game = new BerryMatch(LEVEL, { rng: seeded(6), layout: withSpecial('golden') });
    const swappedKind = game.at(NEIGHBOUR).kind;
    const ofThatKind = game.board.filter((piece) => piece.kind === swappedKind).length;

    const cleared = game.swap(SPECIAL, NEIGHBOUR).steps[0].cleared;

    // Every piece of that kind, plus the golden berry that called for them.
    expect(cleared.length).toBe(ofThatKind + 1);
    expect(cleared).toContain(NEIGHBOUR);
  });

  it('sets off a second special its blast reaches', () => {
    const board = quietBoard();
    put(board, 2, 3, { kind: 4, power: 'splash' });
    put(board, 3, 2, { kind: 4, power: 'splash' });

    const game = new BerryMatch(LEVEL, { rng: seeded(8), layout: board });
    const step = game.swap(indexOf(2, 3), indexOf(3, 3)).steps[0];

    // The first ends up at (3,3) and clears row 3 and column 3. Column 3
    // holds the second, at (3,2), which then clears row 2 as well.
    const expected = new Set<number>();
    for (let col = 0; col < COLS; col += 1) {
      expected.add(indexOf(col, 2));
      expected.add(indexOf(col, 3));
    }
    for (let row = 0; row < ROWS; row += 1) expected.add(indexOf(3, row));

    expect(step.activated.length).toBe(2);
    expect(new Set(step.cleared)).toEqual(expected);
  });
});

describe('the level', () => {
  function threeInARow(): LayoutCell[] {
    const board = quietBoard();
    put(board, 0, 3, 5);
    put(board, 2, 3, 5);
    put(board, 1, 2, 5);
    return board;
  }

  it('is won the moment the goal is reached, with moves still in hand', () => {
    const game = new BerryMatch(
      { number: 1, goal: 10, moves: 5, kinds: 6 },
      { rng: seeded(9), layout: threeInARow() },
    );

    game.swap(indexOf(1, 2), indexOf(1, 3));

    expect(game.status).toBe('won');
    expect(game.movesLeft).toBe(4);
    expect(game.progress).toBe(1);
  });

  it('is lost when the moves run out short of the goal', () => {
    const game = new BerryMatch(
      { number: 1, goal: 100_000, moves: 1, kinds: 6 },
      { rng: seeded(10), layout: threeInARow() },
    );

    game.swap(indexOf(1, 2), indexOf(1, 3));

    expect(game.movesLeft).toBe(0);
    expect(game.status).toBe('lost');
  });

  it('takes no more swaps once it is over', () => {
    const game = new BerryMatch(
      { number: 1, goal: 10, moves: 5, kinds: 6 },
      { rng: seeded(11), layout: threeInARow() },
    );
    game.swap(indexOf(1, 2), indexOf(1, 3));
    const after = game.board.map((piece) => piece.id);

    const move = game.swap(0, 1);

    expect(move.moved).toBeFalse();
    expect(game.board.map((piece) => piece.id)).toEqual(after);
  });
});

describe('a shuffle', () => {
  it('leaves a board with no resting match and a move on it', () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const game = new BerryMatch(LEVEL, { rng: seeded(attempt + 100) });

      game.shuffle();

      expect(runsOn(game.board)).toEqual([]);
      expect(game.hasMove()).toBeTrue();
    }
  });
});

describe('a long run', () => {
  /**
   * Two hundred real moves against a seeded board.
   *
   * Hand-built boards cover what each arrangement earns; what they cannot
   * cover is a cascade, because a cascade depends on pieces the board has not
   * dealt yet. So this plays the game and checks the things that must hold
   * after every single move.
   */
  it('keeps the board full, the scoring honest and the chains multiplying', () => {
    const game = new BerryMatch(
      { number: 1, goal: 1_000_000, moves: 200, kinds: 6 },
      { rng: seeded(2026) },
    );

    let moves = 0;
    let running = 0;
    let longestChain = 0;

    while (game.status === 'playing' && moves < 200) {
      if (!game.hasMove()) {
        game.shuffle();
        continue;
      }

      const move = (() => {
        for (let index = 0; index < CELLS; index += 1) {
          for (const other of [index + 1, index + COLS]) {
            if (other >= CELLS || !areAdjacent(index, other)) continue;
            const attempt = game.swap(index, other);
            if (attempt.moved) return attempt;
          }
        }
        return null;
      })();

      expect(move).withContext(`a move was available at move ${moves}`).not.toBeNull();
      if (!move) break;

      moves += 1;
      running += move.points;
      longestChain = Math.max(longestChain, move.bestChain);

      for (const step of move.steps) {
        expect(step.points).toBe(step.cleared.length * POINTS_PER_PIECE * step.chain);
        expect(step.cleared.length).toBeGreaterThan(0);
        for (const made of step.made) expect(step.cleared).not.toContain(made.index);
      }

      expect(game.board.length).toBe(CELLS);
      expect(new Set(game.board.map((piece) => piece.id)).size).toBe(CELLS);
      expect(runsOn(game.board))
        .withContext(`a match was left sitting on the board after move ${moves}`)
        .toEqual([]);
      expect(game.score).toBe(running);
    }

    expect(moves).toBeGreaterThan(50);
    expect(longestChain)
      .withContext('two hundred moves with no cascade at all would mean the chain never fires')
      .toBeGreaterThan(1);
  });
});
