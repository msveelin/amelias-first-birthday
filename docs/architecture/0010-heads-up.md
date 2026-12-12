# 0010 — Berry Heads Up, and a tilt nobody has tested on a forehead

Status: accepted · 2026-12-01 · needed by Berry Heads Up (SRS delivery step 10)

## The problem

Screens A4 and A5: a guest holds a phone to their forehead, everyone else
describes the word on it, and the player tilts the phone down for "got it"
and up for "pass". It is the last of the three arcade games and the only one
whose control is the phone's own motion.

## The reading the game acts on

A browser gives us `alpha`, `beta` and `gamma` — three Euler angles. Using
`beta` or `gamma` directly is the obvious thing and it is wrong here, because
the phone is in landscape and which of the two is "forward and back" depends
on which way it was turned.

What the game actually wants is **how far the screen is facing up or down**,
which for the orientation event's ZXY angles is:

```
screenUpness = cos(beta) · cos(gamma)
```

That is the z-component of gravity in the device's own frame. Two properties
make it the right quantity:

- **It does not involve `alpha`.** Which way the player is facing is not part
  of this game, and alpha is the angle that drifts and that some devices do
  not report at all.
- **It does not care how the phone was turned into landscape.** Held upright
  against a forehead the screen faces neither up nor down, so this is 0
  whether the phone was rotated clockwise or anticlockwise — where `gamma`
  would be +90 in one case and −90 in the other. There is a spec for exactly
  that, because it is the difference between a game that works for
  right-handed turns only and one that works.

## The gap between firing and re-arming is the whole feature

A phone held against a forehead is never still. A player turning to face
their team swings it through several degrees, and a single threshold would
read that as four answers in a second.

So a tilt fires once past about 25° and cannot fire again until the phone has
come back inside about 11° of vertical. That round trip is a deliberate
movement, not a wobble. The state machine is twenty lines and has six specs,
including one that feeds it a real down-and-back swing and asserts it
produces exactly one answer.

## The tilt is unproven, and the buttons are not a fallback

The derivation above is sound and unit-tested against synthetic angles.
**Nobody has held a real phone to a real forehead and checked that down means
down.** It cannot be checked in a browser pane.

So the design's on-screen Pass and Got-it buttons are not a fallback that
appears when motion is denied: they are always on screen, always work, and
screen A4 offers "Start with buttons" beside "Allow motion & start". If the
sensor turns out to be the wrong way round at the party, the game still
works, and whoever discovers it only has to flip the sign of `lean`.

iOS 13 and later will not deliver orientation events until the page asks, and
only lets it ask from inside a user gesture — which is why the design's button
says "Allow motion & start" rather than "Start". A refusal is not a failure
here; the round begins anyway.

## Three seconds that are not in the design

A4's button starts the game and A5 is already playing. Between the two, the
player has to get the phone off their hand and onto their forehead — and since
a tilt is also how you answer, without a pause they lose the first word *by
accidentally answering it*. So there is a three-second countdown, measured
from the same instant the round is, so the wait cannot eat into the round.

## The sounds are the only feedback the player gets

The player cannot see the screen. A note is the sole confirmation that a tilt
registered, which is why Heads Up's three sounds are the loudest in
`blips.ts`. A sound nobody hears across a noisy garden is a game where people
tilt twice and lose a word.

## Its own word bank, not the charades prompts

The admin's game config screen lists them as separate tabs, and the two games
want different things from a word. Charades is mimed in silence, so "Changing
a nappy in the dark" is a good prompt. Heads Up is described out loud by a
room of people, so it wants nouns. Ninety words ship seeded: ten categories,
three per difficulty.

**A round is dealt a deck, not a word at a time.** The phone is on somebody's
forehead and the next word has to be there the instant they tilt; a request
per word would put the party's wifi between a guest and the game.

**A thin band widens to its category.** Three hard animals is a third of a
minute's play, and a round that runs out of words thirty seconds in ends by
accident. The chosen difficulty is dealt first, then the rest of the category,
each shuffled — so the choice still means something for as long as it lasts.

## What the server checks

As with the other two arcade games, it cannot know whether anybody tilted
anything. It checks whether the round's own numbers can all be true at once:

| Refused | Because |
|---|---|
| `score_mismatch` | the score is not correct minus passes |
| `too_many_answers` | more answers than a round of that length had room for |
| `unknown_length` | a round length nobody was offered |
| `name_missing` | nothing to put on the board |

The answer-rate ceiling is one per second. It is a measurement of the
hardware, not of a person: the tilt has to leave the firing band and come back
between two answers, and an arm cannot do that much faster. It is there to
catch a round of two hundred, not to judge a quick player.

## Known gaps

- **The tilt direction is unverified on a real device** — see above. This is
  the one thing on the pre-party list that cannot be done from a laptop.
- **The orientation cannot be locked.** The game wants landscape; the web
  cannot force it outside full screen, and not at all on iOS. The screen says
  "turn the phone sideways" in portrait, which is cheaper than pretending.
- **The Swahili of ninety words is a first pass by a non-native writer.**
  This is the copy most likely to be read aloud to a room, and most worth a
  review.
- Scores are per player and per round; there is no team mode. The design does
  not draw one.
