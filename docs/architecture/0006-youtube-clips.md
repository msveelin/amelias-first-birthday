# 0006 — Playing song clips from YouTube

Status: accepted · 2026-11-30 · needed by Guess That Song (SRS delivery step 6)

## The problem

Guess That Song plays a short clip and asks teams to name the title and the
artist (FR-H4). The SRS says fifteen songs, and the design puts a YouTube
player on the host's screen at 400×225, "visible, unobscured".

Three things about embedding YouTube are not ours to decide, and between them
they settle most of this design.

## The player is visible, on the host's laptop, and never covered

YouTube's terms require an embedded player to be at least 200×200 and not
obscured. So there is no hidden-audio arrangement here, and no playing the
clip through a muted off-screen iframe: the player is a real 400×225 box on the
host screen, it is rendered whether or not there is a song to play, and nothing
is ever laid over it.

Putting it on the host's laptop rather than the TV is what the design asks for,
and it is also the game. The room hears the music; the title and the artist stay
off every screen until the host chooses to give them away.

**The TV gets no player at all.** Two embeds would play the same clip a beat
apart and the garden would hear it twice. At the reveal the TV shows the title
and artist as text instead.

## A video that refuses to be embedded can only be found out by trying

Rights holders can disable embedding per video, and nothing in the API tells
you in advance: the player reports it as error 101 or 150 once you ask it to
play. There is no server-side check either — asking YouTube from Django would
answer a different question than "will this play in that laptop's browser".

So the host screen records what it learns. Playing a clip posts the verdict to
`/api/games/songs/<id>/embed-check/`, and the playlist shows each song as
"Plays here", "Will not play here" or "Not checked". Rehearsing the playlist is
what fills that column in, which is the point: a song that will not play is
something to discover the week before, not in front of the guests.

## The clip is stopped twice over

The player is given `endSeconds`, and a timer is set for the same moment. The
API's own end point is not reliably exact, and a clip that runs a second past
its window hands the answer to anyone who knows the next line.

## Nothing is seeded

Which fifteen songs to use is an open question in the SRS, and a playlist
invented here would be fifteen guesses at somebody else's party. The owner adds
them in the Django admin — paste a link and the id is taken out of it — until
the games config screen (AD4) exists.

## Titles are not translated

The playlist has one title and one artist, not one per language. A song's name
is its name, and a Swahili song does not have an English title waiting to be
filled in. The design's AD4 column header suggests otherwise; this is a
deliberate departure.

## The host marks the guesses, and no code tries to

Matching free text to a song title automatically is a worse idea than it
sounds. A typo, a live version, the Swahili spelling and the English one are all
the same answer to a room full of people, and none of them match a string
comparison. The host sees the answer on their own screen and decides.

A tick awards one point for each half of the answer the team actually filled in,
so a team that sent only the artist gets one and a team that sent both gets two.
The design draws a single tick labelled "+1", which leaves no way to say that a
team had the artist but not the title; scoring what they attempted keeps the
host's job to one tap while letting the round history mean something.
