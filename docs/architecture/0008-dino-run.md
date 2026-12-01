# 0008 — Berry Dino Run, fair gardens and one copy of the scoring rule

Status: accepted · 2026-12-01 · needed by Berry Dino Run (SRS delivery step 8)

## The problem

Berry Dino Run is the second Phaser game (SRS 2.2, screen A3): an endless
runner through a strawberry garden, played on a guest's own phone with no
sign-in. The design gives it two HUD pills, a sound switch, a full-bleed
canvas and a game-over sheet that names what you hit — "Oops, a mushroom!".

It follows [0007](0007-berry-match.md) in nearly every structural decision,
and the three things below are where it differs or goes further.

## One obstacle the player cannot jump is the whole game broken

A match-3 can deal a board with no moves and recover by shuffling. A runner
cannot: if two obstacles land closer together than a jump can cross, the
player loses and has no way of knowing it was not their fault. They will
assume it was.

So the spacing is a rule rather than a feeling. `gapFor(speed)` is the span of
a jump at that speed plus room to land in, and no obstacle is ever dealt
closer than that to the one before it. It is built out of `AIR_TIME`, which is
derived from the jump's own constants rather than typed in, so the promise
cannot drift away from the physics — and a spec jumps the arc and checks it
lasts as long as `AIR_TIME` says.

The spec that matters most plays **four minutes with a player who times every
jump perfectly** and asserts they are still running: about three hundred
obstacles, dealt by the real spawner at the real speeds, including the long
stretch at the top speed where the gaps are tightest relative to the jump.
Nineteen specs in all, over rules that import no Phaser — the same split as
Berry Match, and for the same reason: a garden cannot be inspected through a
renderer.

A second rule follows from the first: **no double jump.** A tap in mid-air
does nothing. The spacing promises that one jump clears one obstacle; a second
jump would let a player over a gap nothing ever promised, which sounds
generous until the landing.

## The world runs on a fixed timestep

`step()` takes however long the last frame was and advances the garden in
slices of a hundred-and-twentieth of a second. Multiplying gravity by the
frame delta instead would make the game a different game on a 120 Hz phone
than on a tired 30 Hz one, and the same seed would not deal the same garden
twice — which would also take the specs with it.

A frame longer than a tenth of a second is treated as a tenth of a second. A
locked screen or a backgrounded tab comes back with a delta of several
seconds, and advancing the garden by all of it would run the player into
whatever arrived while they were not looking. The cost is that a phone
genuinely drawing under ten frames a second plays in slow motion rather than
skipping ahead, which is the right way round: slow is playable, teleporting
into a mushroom is not.

## The scoring rule is served, not copied

The score is a metre of garden for a point, ten for a strawberry and fifty for
a golden berry. Both ends need those numbers: the HUD counts the score up
while the player runs, and the server checks a saved run against them. Writing
them into the engine as well as into Django would be two copies of one rule,
and the day somebody tuned one, the server would start refusing perfectly
honest runs with no clue why.

So `GET /api/games/dino-run/rules/` serves them and the engine is handed them.
One source. The game cannot load without the call, which is a fair trade: it
cannot save without the server either.

### What the server can and cannot know

The same honesty as Berry Match, one step further. There is no proof that
anybody jumped — the run happened in a canvas on a phone. What the server can
check is whether a run's six numbers can all be true at once:

| Refused | Because |
|---|---|
| `score_mismatch` | the score is not the sum of the distance and the berries |
| `distance_impossible` | further than the garden could scroll at top speed in that time |
| `too_many_berries` | more berries than there was garden to hold them |
| `no_run` | a run of no length |
| `name_missing` | nothing to put on the board |

That catches a score typed into the request by hand, a stopwatch that ran
while the tab was asleep, and a decimal point in the wrong place. It does not
catch a careful lie, and nothing short of replaying every run in Django would.
An admin can delete a row, which is the real answer to a name that is not a
name.

## A date lookup that silently finds nothing

The design's sheet carries a "Best today 2,010 (Daudi)" line, so the board
needs the runs recorded today **where the party is**. The obvious way to write
that is `recorded_at__date=timezone.localdate()`, and on this database it
returns nothing at all, without an error.

Django compiles a `__date` lookup on an aware column into
`CONVERT_TZ(col, 'UTC', 'Africa/Nairobi')`, and MySQL and MariaDB answer that
with NULL unless somebody has loaded the named-zone tables into the `mysql`
schema with `mysql_tzinfo_to_sql`. Ours has not, and the deployment host may
well not either. Nothing warns you: the comparison is simply never true, so
the day looks like a day nobody played.

`today_in_party_time()` works the boundary out in Python and the query becomes
a plain range over an instant, which needs no timezone support in the database
and stays exact across a DST change. **This applies to every `__date`,
`__year` and `__hour` lookup in the project, not only this one** — there are no
others today, and this is the note for whoever writes the next one.

## The keyboard path Berry Match does not have

A canvas is not reachable by keyboard, which was left open on screen A2. Here
it is closed: the page — not Phaser — listens for Space, Enter and ArrowUp.

The rule for which key jumps is finer than "ignore anything that has focus",
and the first draft got it wrong. Space has to type a space in the name field
and has to press a focused button, so it cannot jump while either has focus;
but tapping the language switch leaves that button focused, and a player whose
only jump key was the space bar would then switch language every time they
tried to jump. So **ArrowUp jumps whatever has focus**, and Space and Enter
step aside for the control they belong to.

The language switch itself moved into the top bar for a related reason: the
game-over sheet floats over the bottom of the screen, where the switch would
have been reachable only between runs.

## The canvas measures its own box

Berry Match's tray is a fixed shape, so its canvas has a fixed logical size and
`FIT` scales it. A runner is full-bleed — the design's ground strip sits on the
bottom edge of the phone — and a fixed logical size inside a flexible box would
letterbox it away from that edge. So the size is measured from the element when
the game is created, and `FIT` only comes into it if the window changes
afterwards. Screen A3 is portrait; a phone turned sideways mid-run letterboxes
until the next run.

Everything else is as 0007 describes it: Phaser is created outside the Angular
zone, its canvas is styled through `canvasStyle` because an appended canvas
never carries Angular's scoping attribute, and the sounds are synthesised
because none have been licensed (NFR-7). The runner adds four notes of its own,
quieter than the rest — at a jump a second, a note with any weight becomes a
drill.

One addition on the zone: the score changes with every metre, which is seven to
sixteen times a second, and each report crosses into Angular. The runner tells
the page **at most ten times a second**, which is plenty for a number a player
glances at and keeps a sixty-frame loop from asking for sixty rounds of change
detection it has nothing to show for.

## Phaser is paid for once

Phaser arrives in a shared chunk: 297 kB over the wire the first time either
game is opened, and nothing the second time. The Dino Run route itself is
6 kB. The initial bundle every page downloads is unchanged.

That last part took a correction. The design prints scores as "1,284", and
Angular's `DecimalPipe` does that — at the cost of pulling the framework's
number formatting into the initial bundle, 2.6 kB on every page of the site to
put commas in on one screen. A one-line helper over `toLocaleString` does the
same job for nothing. Its locale is fixed rather than the device's, so that two
phones side by side at the same party do not write the same score two
different ways.

## Known gaps

- **Every shape is a placeholder** — a labelled rounded rectangle for the dino,
  the basket and the mushroom, and plain circles for the berries, exactly as
  the design draws its stand-ins. They go when the artwork arrives (NFR-7).
- **The five pacing numbers are a first guess.** The start speed, how fast it
  rises, the top speed, the grace before the first obstacle and how often
  berries come were chosen to fit the design's screen — a run of a couple of
  minutes reaching a four-figure score — and no child has played it. They are
  constants in `engine.ts` rather than a table in the admin, because a runner
  has no levels to set; if they need tuning after the party they want editing
  and redeploying.
- **The Swahili has had no native-speaker review**, as with every other screen.
- **`ng test` still cannot run from this folder** — the apostrophe in the path
  breaks Angular's test builder. See 0007. The forty specs are real and pass;
  they were run against a copy of the project at a path without one.
