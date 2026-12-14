# 0011 — The keepsake screens, and one queue for everything guests write

Status: accepted · 2026-12-01 · needed by SRS delivery step 11 (screens W3–W8, AD3, AD4)

## The problem

Six guest screens and two admin ones: the memory timeline (FR-W5), the
gallery and its name check (FR-W6, FR-W7), the guestbook (FR-W8), predictions
(FR-W9), wishes (FR-W10), the approval queue (AD3) and game configuration
(AD4).

Four of the six are the same idea wearing different clothes — a guest writes
something and an admin decides whether anyone else sees it — so most of the
work here was finding the one shape and using it four times.

## One moderation shape, in `apps/moderation.py`

An abstract model with the author, the folded author key, a status, and who
reviewed it when. Four models inherit it. It lives outside every app because
no app owns it: the guestbook would be an odd home for the gallery's photos.

**Rejected rows are kept.** A rejection is a decision somebody made at speed
at a party, and an admin who rejects the wrong row should be able to approve
it after all rather than asking the guest to write it again. Screen AD3 has a
"show rejected" view for exactly that. Deleting is a separate, deliberate act.

**A guest who edits an approved submission sends it back for approval.** This
only applies to predictions, which are the one thing a guest can change — and
without it, editing an approved prediction would be a way to put anything on
the wall without an admin ever seeing it. There is a test.

## The approval queue is one endpoint over four tables

`apps/approvals.py` describes the four kinds; the view knows none of them.
A row in the queue is thin on purpose — kind, author, one line to read, a
thumbnail if there is one — because the admin's decision needs nothing else
and sending whole objects would mean four shapes on one screen.

It sorts in Python over four small queries rather than in SQL over a union: a
party produces tens of these, and a four-table union would be a query nobody
could read in exchange for nothing anybody could measure.

**The photo hunt is deliberately not in this queue.** Its photographs are
approved by the host, on the host's own screen, during the game, with the TV
beside them. Two places that both claim to be where photos are approved would
be worse than either.

## The gallery's name check is a soft gate, and the code says so

Screen W4 asks for a name as it appears on the guest list. Anybody who knows
that Neema Mushi was invited can type it and get in. There is no password,
because the design does not ask for one and eighty people cannot be given
accounts.

What the gate does buy is that the gallery is not simply open: the address can
be shared or guessed, and the next thing asked for is a name from a list the
family wrote. That is the level of protection the family asked for. It is not
the level that would protect something that mattered more, and the
photographs should be understood that way — which is why `models.py` says so
in plain words and why there is a test named
`test_the_gate_opens_for_anybody_who_knows_a_guests_name`, asserting the
property rather than leaving it to be discovered.

**The check is on every endpoint, not only at the door.** A gate asked once by
a page is a gate that exists only in the page: the list and upload endpoints
are reachable without ever loading screen W4.

The server answers with the spelling from the guest list rather than what was
typed, so screen W5 greets a guest the way the family wrote their name.

## The hunt's photographs are read where they live

The gallery's "Photo hunt" chip shows approved hunt entries. They are not
copied into the gallery table: two rows for one photograph could disagree
about whether it is approved, and the one that disagreed would be the one on
screen. They come back with negative ids, so nothing can delete a gallery row
by sending a hunt row's id.

## Predictions are free text, and one row per answer

The design's answer pills look like inputs — "Type your guess", "Pick a
month" — and its sample answers are `"Baba", obviously` and `A pilot`, which
are jokes no dropdown could hold. The point of the page is what somebody
wrote, read back in eighteen years.

"Seal my predictions" sends every answer at once, because that is what the
button says and because a guest at a party should not discover that three of
their four arrived. They are **stored one row per answer**, because the
approval queue approves things one at a time: somebody who writes something
unsuitable in one box should not lose their other three with it.

Blank answers are dropped rather than refused. Two of the design's four
questions are drawn empty, and somebody who answers two of four has taken
part.

## A wish and a guestbook note stay apart

Their rows look identical. They are different things to the people writing
them — a wish is a line, a note is a letter Amelia reads in twenty years — they
are shown differently, and the design gives each its own screen. One table
with a `kind` column would have saved nothing and made "all the guestbook
notes" a filter rather than a fact.

## The timeline reads forwards

Every other list in this project is newest-first. The memory timeline is
oldest-first, because a first year is a story and a story starts at the
beginning. It is the one place a date formatter is the right tool — a month
name is a month name — unlike the party's own date line, where Swahili counts
the hours from dawn and no formatter produces "saa nne asubuhi".

Memories are written by the family, so there is nothing to approve. Their
photographs still go through the same pipeline a guest's upload does
([0009](0009-photo-hunt.md)): a family photo of a baby carries the same GPS in
its EXIF as any other, and this one is going on a public page. The Django
admin's form has an upload box that is **not** the model's field, so that a
photo chosen there cannot skip the pipeline.

## Screen AD4 is one table, six times

Six models with six shapes. The alternative was six components that each did
add, edit and delete against a different endpoint — the same screen written
six times, and five more places for a bug to live. Instead each tab is a
column spec: field, label, kind, width. Every endpoint it uses already
existed for its own game; this screen adds no API of its own except charades
prompt CRUD.

**Charades prompts are the one game's content that is admin-only to read.**
Heads Up words and hunt missions are public because the guest holding the
phone is meant to see them. A charades prompt stops being a game the moment
the wrong person reads it, and the drawing endpoint goes to some length to
keep it off every screen but the performer's — a public list of all 63 would
make that pointless.

Scores and rounds are not editable there. They are a record of what happened,
and a screen that let somebody type a different one would make every board in
this app a claim rather than a fact.

### A paginated list would have lied

The word and prompt endpoints were paginated by the project's DRF default,
`PAGE_SIZE` 50. The config table would have shown the first fifty of ninety
words and offered to edit them, with nothing on screen saying the rest
existed. Both are unpaginated now: a word bank is a few hundred rows, and
being able to see all of them is the point of the screen.

## Known gaps

- ~~**Memories and the gallery have no dashboard screen.**~~ Built after the
  party, once the gap stopped being theoretical: on the deployed site the
  Django admin sits at a different address, so a greyed-out nav entry
  pointing at it was a dead end. `/admin/memories` and `/admin/gallery` now
  do the work, and two decisions came with them. An admin uploading to the
  gallery is **not** required to be on the guest list — the family are not
  guests — and their uploads do **not** wait for approval, because they are
  the person who would approve them. The same endpoint answers a guest and an
  admin differently by who is asking; see `apps/gallery/views.py`.
- **Nothing prunes `media/`.** Rejected photographs keep their files.
- **The Swahili across all eight screens is unreviewed**, as everywhere else.
- The gallery grid loads every approved photograph at once. At this party's
  scale that is fine; at a thousand photographs it would not be.
- A guest's own waiting photographs are counted by the folded name they
  uploaded under, so a guest who opens the gallery under a different spelling
  sees a count of zero until the server folds it the same way — which it
  does, but only for names that are on the list.
