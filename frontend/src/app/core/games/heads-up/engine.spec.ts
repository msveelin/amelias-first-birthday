import {
  FIRE,
  HeadsUpRound,
  READY_MS,
  REARM,
  ScoringRule,
  TiltReader,
  Word,
  lean,
  screenUpness,
} from './engine';

const RULE: ScoringRule = { pointsCorrect: 1, pointsPass: -1 };

function deck(count = 20): Word[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    text_en: `Word ${i + 1}`,
    text_sw: `Neno ${i + 1}`,
  }));
}

/** A round already past its countdown, at time `READY_MS`. */
function playing(seconds = 60, words = deck()): HeadsUpRound {
  const round = new HeadsUpRound(words, seconds, RULE);
  round.begin(0);
  round.tick(READY_MS);
  return round;
}

describe('which way the phone is facing', () => {
  it('reads flat on a table, screen up, as fully up', () => {
    expect(screenUpness(0, 0)).toBeCloseTo(1, 5);
  });

  it('reads flat on a table, screen down, as fully down', () => {
    expect(screenUpness(180, 0)).toBeCloseTo(-1, 5);
  });

  it('reads a phone held upright against a forehead as neither', () => {
    // beta 90 is vertical. This is the resting position of the whole game,
    // and it has to sit at zero or the round starts mid-answer.
    expect(screenUpness(90, 0)).toBeCloseTo(0, 5);
    expect(lean(90, 0)).toBeCloseTo(0, 5);
  });

  it('does not care which way the phone was turned into landscape', () => {
    // Rotated one way gamma is +90, the other way -90, and the player's
    // "upright" is the same position in both. If this were read off gamma
    // the game would work for right-handed turns and not left-handed ones.
    expect(lean(90, 90)).toBeCloseTo(lean(90, -90), 5);
  });

  it('calls tilting the screen towards the floor a positive lean', () => {
    // Past vertical, so the screen starts facing down: the design's "tilt
    // down, got it".
    expect(lean(120, 0)).toBeGreaterThan(0);
    expect(lean(60, 0)).toBeLessThan(0);
  });

  it('crosses the firing threshold at about twenty-five degrees', () => {
    expect(lean(90 + 20, 0)).toBeLessThan(FIRE);
    expect(lean(90 + 30, 0)).toBeGreaterThan(FIRE);
  });
});

describe('the tilt reader', () => {
  it('answers once when the phone goes down', () => {
    const reader = new TiltReader();
    expect(reader.read(0)).toBeNull();
    expect(reader.read(0.9)).toBe('correct');
  });

  it('answers pass when the phone goes up', () => {
    const reader = new TiltReader();
    expect(reader.read(-0.9)).toBe('passed');
  });

  it('does not answer again while the phone is still tilted', () => {
    const reader = new TiltReader();
    expect(reader.read(0.9)).toBe('correct');
    for (const value of [0.95, 0.99, 0.9, 0.8, 0.6, 0.5]) {
      expect(reader.read(value)).toBeNull();
    }
  });

  it('re-arms only once the phone is back near vertical', () => {
    const reader = new TiltReader();
    reader.read(0.9);
    expect(reader.read(REARM + 0.05)).toBeNull();
    expect(reader.spent).toBeTrue();
    expect(reader.read(REARM - 0.05)).toBeNull();
    expect(reader.spent).toBeFalse();
    expect(reader.read(0.9)).toBe('correct');
  });

  it('counts a wobble around vertical as nothing at all', () => {
    // A player turning to face their team. Without the gap between firing
    // and re-arming this is a fistful of answers nobody gave.
    const reader = new TiltReader();
    const wobble = [0.05, -0.1, 0.18, -0.15, 0.1, -0.05, 0.12];
    expect(wobble.map((value) => reader.read(value)).filter(Boolean)).toEqual([]);
  });

  it('reads a real down-and-back as exactly one answer', () => {
    const reader = new TiltReader();
    const swing = [0, 0.2, 0.5, 0.8, 0.95, 0.8, 0.5, 0.3, 0.1, 0];
    const answers = swing.map((value) => reader.read(value)).filter(Boolean);
    expect(answers).toEqual(['correct']);
  });

  it('can be tilted down and then up for two different answers', () => {
    const reader = new TiltReader();
    const swing = [0.9, 0.3, 0, -0.9];
    expect(swing.map((value) => reader.read(value)).filter(Boolean)).toEqual([
      'correct',
      'passed',
    ]);
  });
});

describe('a round', () => {
  it('waits before it starts, so the phone can get to a forehead', () => {
    const round = new HeadsUpRound(deck(), 60, RULE);
    round.begin(0);
    expect(round.tick(0)).toBe('ready');
    expect(round.tick(READY_MS - 1)).toBe('ready');
    expect(round.tick(READY_MS)).toBe('playing');
  });

  it('ignores an answer given during the wait', () => {
    // Getting the phone up there is itself a tilt. Counting it would spend
    // the first word before the player had seen it.
    const round = new HeadsUpRound(deck(), 60, RULE);
    round.begin(0);
    round.tick(1000);
    expect(round.answer('correct')).toBeFalse();
    expect(round.correct).toBe(0);
  });

  it('shows the whole round on the clock during the wait', () => {
    const round = new HeadsUpRound(deck(), 60, RULE);
    round.begin(0);
    round.tick(1500);
    expect(round.remainingMs).toBe(60_000);
  });

  it('runs for exactly its length once it starts', () => {
    const round = playing(60);
    expect(round.tick(READY_MS + 59_999)).toBe('playing');
    expect(round.tick(READY_MS + 60_000)).toBe('over');
  });

  it('does not lose the countdown out of the round', () => {
    // The wait and the round are both measured from one moment, so three
    // seconds of getting ready are not three seconds of playing.
    const round = playing(30);
    round.tick(READY_MS + 15_000);
    expect(round.remainingMs).toBe(15_000);
  });

  it('moves to the next word on an answer', () => {
    const round = playing();
    expect(round.word?.id).toBe(1);
    round.answer('correct');
    expect(round.word?.id).toBe(2);
  });

  it('scores a pass against the player', () => {
    const round = playing();
    for (let i = 0; i < 5; i += 1) round.answer('correct');
    round.answer('passed');
    round.answer('passed');
    expect(round.correct).toBe(5);
    expect(round.passed).toBe(2);
    // The design's own results screen: "5 correct − 2 passes" under a 3.
    expect(round.score).toBe(3);
  });

  it('can end below zero', () => {
    const round = playing();
    round.answer('passed');
    round.answer('passed');
    expect(round.score).toBe(-2);
  });

  it('refuses an answer after the clock has run out', () => {
    const round = playing(30);
    round.tick(READY_MS + 30_000);
    expect(round.answer('correct')).toBeFalse();
    expect(round.correct).toBe(0);
  });

  it('keeps the two lists the results screen shows', () => {
    const round = playing();
    round.answer('correct');
    round.answer('passed');
    round.answer('correct');
    expect(round.got().map((word) => word.id)).toEqual([1, 3]);
    expect(round.missed().map((word) => word.id)).toEqual([2]);
  });

  it('ends rather than running out of words', () => {
    const round = playing(90, deck(2));
    round.answer('correct');
    expect(round.status).toBe('playing');
    round.answer('correct');
    expect(round.status).toBe('over');
    expect(round.word).toBeNull();
  });

  it('can be stopped by the player', () => {
    const round = playing();
    round.stop();
    expect(round.status).toBe('over');
    expect(round.answer('correct')).toBeFalse();
  });
});
