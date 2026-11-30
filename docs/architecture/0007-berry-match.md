# 0007 — Berry Match, and how Phaser sits inside Angular

Status: accepted · 2026-11-30 · needed by Berry Match (SRS delivery step 7)

## The problem

Berry Match is the first of the two Phaser games (SRS 2.2, screen A2): a 6×7
match-3 board on a cream tray, with a dark HUD above it, a legend below it and
a chain toast. It is played on a guest's own phone, with no sign-in, probably
on party wifi.

## The rules are not in the scene

`core/games/berry-match/engine.ts` holds the board, the matching, the specials
and the cascades, in plain TypeScript with no Phaser import. `board.ts` holds
the scene, which draws it.

This split is the whole reason there is a test suite. Half of what matters in
a match-3 is *which arrangement earns which special*, and the only way to ask
that question is to put the arrangement on the board — which you cannot do
through a renderer. `engine.spec.ts` lays out boards by hand on a pattern that
cannot match itself, and 21 specs check what a swap does to each one. One of
them plays two hundred real moves against a seeded generator and checks, after
every single one, that the board is still full, that every piece still has its
own id, that no match was left sitting there, and that the points are exactly
`pieces × 10 × chain`. It finds its own matches with a second, independent
run-finder, because asking the engine whether it left a match behind would be
asking the thing under test to mark its own work.

A move returns a **script** — a list of steps, each saying what cleared, what
it became, what fell and what came in from the top — rather than just the
board it finished on. The scene replays the script with tweens. Keeping the
order of events in the rules rather than in the animation code is what stops
a misbehaving tween putting the board into a state the rules never produced.

## Nothing about a swap goes to the server

A board is thirty swaps a minute, and a round trip per swap on garden wifi
would make the game unplayable. So the rules run on the phone, and the two
things the server keeps are the levels (set before the party) and the scores
(worth keeping after it).

**This means a score is what somebody said they scored.** There is no sign-in
behind it and no proof in it. The server throws out what cannot have happened
— more moves than the level allows, a score above what the level could yield,
a claim of reaching a goal with too few points — and accepts the rest. An
authoritative server would mean replaying every board in Django, which is a
great deal of work to referee a solo game at a one-year-old's birthday. The
admin can delete a row, which is the real answer to a name that is not a name.

## What the three specials do

The design's legend names them by how they are made, not by what they do, so
what they do was ours to choose:

| Legend | Made by | Does |
|---|---|---|
| Jam Splash | four in a line | clears its whole row **and** column |
| Daisy Burst | an L or a T | clears the three-by-three around it |
| Golden Berry | five in a line | clears every berry of one kind |

A Jam Splash clearing both ways is a departure from the usual match-3, where a
four-match makes a blast that runs along the line it was made in. That rule
needs the piece to show which way it will go, and every berry on this board is
a coloured circle standing in for a sprite nobody has licensed yet (NFR-7). A
rule the player cannot see is a rule they cannot aim, so the piece does the
same thing whichever way it was made.

A special also goes off when it is **swapped**, whether or not the swap lines
anything up — a special you cannot set off on purpose is a special you cannot
aim either. A Golden Berry swapped onto a cake clears the cakes.

## Scoring, and where the ladder came from

Ten points a berry, multiplied by the chain it fell in. That is the design's
own toast read backwards: "Chain ×3! +90" is three berries on the third link.

The five seeded levels raise the goal and leave the moves at eighteen, because
the moves are what the HUD counts down and a level that shortens them as well
gets harder in two directions at once. **The five numbers are a first guess.**
A mockup showing 320 points after seven moves puts an average move near 46,
which is where the ladder comes from — and that is one screenshot's worth of
evidence. The honest way to tune them is to play level five and see whether
anybody ever finishes it. The Django admin is where to change them until the
games config screen (AD4) exists.

The phone remembers the level it got to, so a second visit does not start at
level one, and remembers the player's name under the same key the gallery
(FR-W6) will want later.

## Phaser is created outside the Angular zone

Phaser's render loop runs on `requestAnimationFrame`, which zone.js patches.
A game created inside the zone runs change detection sixty times a second for
a page whose numbers change a few times a move. So the game is built inside
`runOutsideAngular`, and it reports back through hooks that step into the zone
for exactly as long as it takes to set a signal.

The canvas is Phaser's own element, appended by Phaser, so it never carries
Angular's scoping attribute — a `canvas { … }` rule in the component's SCSS
compiles to a selector that cannot match it. Its two rules (`display:block`,
so it does not sit on the text baseline and leave a descender's worth of dead
space under the tray, and `touch-action:none`, so a swipe across the board
does not also drag the page) are set through Phaser's `canvasStyle` config.

The canvas is transparent and draws the tray itself, because the tray's
rounded corners have the page's gingham showing through them.

## The sound is synthesised, not loaded

The design puts a "♪ On" switch in the HUD, and a switch that turns nothing on
or off is worse than no switch. Every sound in this project has to be licensed
for free personal use with its source recorded (NFR-7), and nothing has been
licensed yet. So `core/games/blips.ts` makes short sine notes with WebAudio: a
generated tone has no licence to record. When the real sounds are chosen this
becomes the fallback or goes away, and the screens only ever call `play()`.

## Known gaps

- **The board is not keyboard reachable.** It is a canvas, and a match-3 on a
  phone is a touch game. Giving it a keyboard path means a focus model and a
  cursor drawn into the scene; that is worth doing and is not done.
- **Every berry is a placeholder** — a coloured circle with its name in 8px
  monospace, exactly as the design drew the stand-ins, and labelled because two
  of the six colours are close. The labels go when the artwork arrives.
- **`ng test` cannot run from this folder.** Angular's test builder writes the
  project's absolute path into a generated module without quoting it, and the
  path contains an apostrophe (`amelia's first birthday`), so the bundle fails
  to parse. The specs are real and pass — they were run against a copy of the
  project at a path without one. Renaming the folder would fix it for good.
