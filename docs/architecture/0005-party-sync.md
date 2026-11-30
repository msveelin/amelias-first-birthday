# 0005 — How a host screen and a TV stay in step

Status: accepted · 2026-11-30 · first needed by Nappy Dash (SRS delivery step 4),
extended for Charades (step 5)

## The problem

Four of the seven games are run by a host on a laptop and watched on a TV
(FR-H2 to FR-H5). The design handoff calls Nappy Dash's host and TV screens
"the WebSocket contract", so whatever is decided here is decided for Charades,
Guess That Song and the photo hunt too.

## The clock lives on the host, and ticks are never broadcast

The host's stopwatch is the only clock. It measures with `performance.now()`
deltas, as NFR-5 requires, and broadcasts only the moments its state changes:
each step of 3-2-1-GO, the start, a pause, a stop, a new board.

The TV runs its own `performance.now()` loop anchored on the message it last
received. So:

- the TV's running digits can sit one message behind — milliseconds on a local
  network — and they never drift further, because each message re-anchors them;
- every pause and stop carries the host's exact number and the TV snaps to it;
- the time that reaches the database is always the host's.

The alternative, broadcasting the digits, would mean thirty messages a second
down a garden party's wifi to tell the TV something it can work out itself.

A consequence worth knowing: the TV's clock is painted on an animation frame,
so a TV display left in a background browser tab stops repainting. The number
is still right the moment anyone can see it, because it is computed rather than
counted, and nothing about the recorded time depends on it.

## Only a signed-in admin may drive a session

The socket is open to listeners on purpose. A television should not have to
hold a token to show names and times, and asking somebody to sign a TV stick
in before the party is how the party starts late.

But that means anybody on the party's wifi can open the socket. So a
connection has to prove itself with a `host.auth` message carrying an access
token before the server will act on anything it sends; a listener that tries
gets `not_the_host` and the TV never hears it. A token whose account has been
switched off is refused, so taking an admin away takes their hold on the TV
with it.

The token travels in a message, not in the URL. A query string is the part of
a request that ends up in logs and in `Referer` headers.

## One message can go to one screen

Charades broke the assumption that everything in a session is for everybody.
The design says the prompt never appears on the TV, and a TV template cannot
promise that: anyone could read the words out of that window's own traffic.

So the performer's phone claims the role and the server puts it in a second
group of its own, `session.<id>.performer`. The host's `prompt.sent` is
delivered to that group alone. The prompt is not hidden on the TV; it never
arrives there. `state.sync`, which every screen receives, carries the category
and the difficulty but never the words.

Only one phone holds the role, so a second claim takes it rather than listening
in alongside. That is also the safeguard against a guest grabbing the prompts
to cheat: a claim puts its name on the host's screen, so taking the prompts
means announcing yourself to the person running the game. A phone that has lost
the role goes quiet until its owner asks for it back — otherwise its next
heartbeat claims it straight back and two phones trade it every ten seconds.

## Each side proves it is still there, using the contract we already have

A display repeats `state.request` every ten seconds and a performer's phone
repeats its `performer.claim`. The host answers each with what that screen
needs, which is also how a TV that missed a message, or a phone that missed its
prompt, heals itself within one beat. The host's half of the exchange is
`state.sync`, a host-only message type, so another screen in the room cannot be
mistaken for a host. Each end marks the other absent after 26 seconds of
silence.

A host stamps every message with an id for its page load, and a display greets
an id it has not greeted before. That is what stops the greeting looping, and
it took two tries to get right. Counting unanswered questions instead does
loop: the host answers a performer's claim with both state and a prompt, so a
screen receives more syncs than it asked for, each extra one looks like a new
host, the greeting draws another answer, and the three screens settle into a
few hundred messages a second. Identifying the host is the thing actually worth
knowing, and it cannot be miscounted.

This is what makes the host's "TV connected" pill honest. Without it the pill
would only say that the host's own socket was open, and a host who trusts a
green pill and counts down to nothing has been lied to by their own software.
It also means a display that missed a message heals itself within one beat.

## The TV takes its language from the host; a phone does not

The TV is the one guest-facing screen with nothing to tap, and nobody is going
to find a mouse for the television. So `state.sync` carries the host's language
and the TV follows it (NFR-15).

A player's phone keeps its own choice. It has a switch on the screen and a
guest holding it, and the prompt travels in both languages so each phone shows
the one its owner reads.

## The channel layer is in memory

`channels.layers.InMemoryChannelLayer`, not Redis. One server process runs this
party, the groups are a handful of browser windows in one garden, and adding
Redis would add a service to install and keep alive on the personal server for
no benefit today.

**This only works while Django runs as a single process.** The moment the
deployment grows a second worker, two screens can land on different processes
and stop hearing each other. That is the point at which `channels-redis` has to
go in — not before. Which phone holds the performer role is module state in
that same process, and rests on the same assumption.

## No game state is kept on the server

A session holds no state between messages. The host device holds the clock, and
anything a screen must survive a refresh with comes either from the database
over HTTP (the leaderboard) or from the host answering `state.request` (the
running clock, whose turn it is). A server restart mid-party therefore costs
nothing but a reconnection.
