# 0009 — The photo hunt, and what happens to a photograph

Status: accepted · 2026-12-01 · needed by the Berry Photo Hunt (SRS delivery step 9)

## The problem

The Berry Photo Hunt (FR-H5, screens A6, H4 and T4) is the first feature in
this project where a **guest uploads a file**. Everything before it was words
and numbers. That one difference carries most of the decisions below, and the
pipeline it needed is used by the gallery and the memory timeline too — see
[0011](0011-keepsakes.md).

## A photograph is not stored as it arrived

`apps/gallery/images.py` re-encodes every upload. Three reasons, in the order
they matter.

**Metadata.** A photo taken on a phone carries EXIF, and EXIF routinely
carries the exact coordinates where the picture was taken, the device and its
serial number. These photographs are taken at a family's home, shown on a
television and kept afterwards as a keepsake anyone with a link can open.
Re-encoding writes a new file from the pixels alone, so none of it survives.
Stripping named tags would not have been enough: formats carry the same
information in several places, and keeping up with that list is not a job
this project should take on.

**Orientation, applied first.** A phone does not rotate the pixels it saves;
it writes "this is sideways" into the very tag we are about to discard. Strip
first and every portrait photo at the party comes out on its side. There is a
test for this, because it is the sort of thing that is obvious once and
invisible forever afterwards.

**Size — three copies, because two jobs were in conflict.** The largest a
photograph is ever *shown* is the TV's hero polaroid, 420px wide on a 1280px
screen, and the gallery grid draws a hundred tiles at once over a garden's
wifi. Both want small files. But the family has to be able to download these
photographs afterwards and still have the photographs, and that wants the file
untouched. One file cannot do both, so every upload is stored three times:
`original` at full resolution, `display` capped at 1600px, and a 480px
`thumb`. Screens only ever load the latter two; a download link only ever
points at the first.

"Full quality" means it. A JPEG that needs no rotation never reaches an
encoder: its metadata segments are cut out of the byte stream and the
compressed scan data is copied over, so the file is the file that was uploaded
minus the metadata. A PNG stays a PNG. Only a photo that must be rotated, or
that arrives as something else, is re-encoded — at quality 95 with no chroma
subsampling, which is as close to free as re-encoding gets.

The ICC colour profile is kept, deliberately: dropping it would change how the
photograph renders, which is a quality loss even though no pixel moved.

This was not the first implementation. Pillow's `quality="keep"` reads as
though it copies the compressed data and does not — it decodes and re-runs the
DCT, and although it reuses the original quantization tables the round trip is
not bit-exact. The test written alongside it passed anyway, because it used a
flat-colour rectangle, and flat colour survives any re-encode. Uploading a
detailed photograph through the running app is what showed the file shrinking
by a fifth. There are now two tests: one asserting the pixels are identical,
and one asserting that the image used in it *would* register a re-encode.

That makes rotation the one case that costs an original a generation, and it is
a trade worth making: a sideways keepsake is not a keepsake.

Uploads are checked **before** they are decoded (NFR-6): a byte cap from
settings, and a pixel cap, because a few hundred kilobytes of PNG can describe
a 30,000 × 30,000 image that becomes gigabytes the moment Pillow opens it.

### The filename is random, and that is not tidiness

Django serves `MEDIA_ROOT` as plain files. A photo's URL works for anybody who
knows it. The hunt holds photographs back until the host approves them — but
an API that refuses to name a file cannot protect a file whose name can be
guessed, and `mission-3-grace.jpg` can be guessed. A random stem is what makes
"not public until approved" true rather than merely stated.

## A hunter is a team or a person

The design's TV leaderboard reads "Team Daisies 40, Grace 30, Team Cherries
30, Daudi 20", so the board holds both. Requiring everyone to join a team
would have been tidier in the database and wrong at the party, where an auntie
with a phone is not going to join a team to take one photograph.

**A mission pays once**, however many approved photographs it collects. Five
photographs of the same hug are not fifty points, and the first person to
notice would otherwise win the hunt. Two team-mates both photographing the
same mission is not an error worth refusing — it just does not pay twice.

**The hunt's points are not in the party scoreboard.** Charades and Guess That
Song add into one per-team total; the hunt does not. Its board includes people
who never joined a team, and its arithmetic is "one mission, one payment",
which a sum over rows cannot do. Folding the two together would make one of
the two boards wrong.

## The permissions run backwards here, on purpose

Everywhere else in this API, reading is public and writing is an admin's.
Here:

| | |
|---|---|
| `GET /api/games/photo-hunt/missions/` | public — a guest's phone holds no token |
| `GET /api/games/photo-hunt/board/` | public — the TV shows it across the room |
| `GET /api/games/photo-hunt/mine/` | public — one hunter's own progress |
| `POST /api/games/photo-hunt/entries/` | **public** — a guest sends a photograph in |
| `GET /api/games/photo-hunt/entries/` | **admin** — the queue of unapproved photos |
| `POST /api/games/photo-hunt/entries/<id>/review/` | admin — Approve or Reject |

A list of photographs nobody has approved is exactly what the design's
"nothing is public until approved" rule is about, so reading is the privileged
direction and writing is the open one.

Points are taken from the mission at the moment of approval and stored on the
entry, so re-pricing a mission next year cannot rewrite what happened at this
party. Rejecting an approved photo takes its points back, which is what makes
a mis-tap undoable.

## The quietest sync contract in the project

The other three games exist to keep a clock in step across two screens. The
hunt has no clock. So one message carries the whole board — the leaderboard
and the approved photographs, exactly what `/board/` answers with — and the
television is handed state rather than assembling it from events. Nothing can
drift, because there is nothing to accumulate.

It reuses `leaderboard.updated`, already a host-only message type, so the
consumer needed no change at all.

The TV could poll `/board/` and be no less correct. It does not, because a
photograph going up on the big screen is the hunt's reward: a guest standing
in front of the TV should see their photo appear when the host taps Approve,
not up to ten seconds later.

**The guest's phone does poll**, and that asymmetry is deliberate. The TV is
one screen showing one thing; screen A6 is every guest's phone. Thirty open
sockets to hear an answer that concerns one of them is a worse trade than a
request every eight seconds — which stops the moment nothing of that hunter's
is waiting.

## "Announce winner" is a state, not an event

The design draws the button; this implements it as a flag that rides with the
board. A television plugged in while the winner is up has to be told the
winner is up, and a one-off announcement message would have been missed by
anything that was not already watching.

## Known gaps

- **The TV's polaroid wall is a flow layout, not the design's absolute
  positions.** The design pins two photographs at fixed coordinates, which
  works for exactly two. An afternoon produces more than two.
- **Every shape is still a placeholder** where a photograph has not arrived:
  the mission thumbnails and the loading state are the striped stand-in
  (NFR-7).
- **The Swahili is unreviewed**, including the five seeded missions.
- A rejected photograph is kept, and its files with it. Nothing prunes
  `media/`. Keeping originals makes this bigger than it was — a few hundred
  party photographs is a gigabyte or two rather than a few dozen megabytes.
  On a family laptop that is nothing; it is still a decision made by not
  deciding.
