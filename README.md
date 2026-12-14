# Our Little Berry

A strawberry-themed web app for **Amelia's first birthday** — Saturday 12 December 2026,
1:00 pm to 4:00 pm East Africa Time, Arusha. A keepsake website guests visit before and after the
party, plus the **Strawberry Arcade**, seven games played during it.

Angular 20 · SCSS · Django 6.1 + DRF · MySQL · Django Channels · Phaser

---

## Layout

```
frontend/          Angular: website, arcade, host controls, TV display, admin
  src/styles/      the one SCSS design system (tokens, motifs, base, components)
  src/app/core/    i18n, countdown + event config, schedule, API client, auth,
                   the party socket and the stopwatch
  src/app/shared/  pieces several features share (the guest page header)
  src/app/features/ one folder per feature; arcade games under features/arcade/,
                   host controls under features/host/, TV displays under
                   features/tv/, players' phones under features/play/
  proxy.conf.json  /api, /media and /ws go to Django during development
backend/           Django
  config/          settings, URLs, ASGI (HTTP + WebSocket routing)
  apps/            one app per domain: events, guests, memories, gallery,
                   guestbook, games, party_display, users
  apps/games/      one sub-package per game
docs/
  architecture/    why each technology was chosen (SRS 3.3)
  design-system/handoff/  the approved UI design reference
```

## Running it

**Database** — MariaDB 11.4.14 LTS, loopback only on **port 3307**
(XAMPP keeps 3306). Start it first:

```bash
"C:/Users/ega/mariadb/mariadb-11.4.14-winx64/bin/mariadbd.exe" --defaults-file="C:/Users/ega/mariadb/data/my.ini" --standalone
```

Credentials live in `backend/.env`, which is gitignored; copy
`backend/.env.example` to start. Why 11.4 and why a ZIP build:
[docs/architecture/0003-database-version.md](docs/architecture/0003-database-version.md).

**Backend**

```bash
backend/.venv/Scripts/python.exe backend/manage.py migrate
```

```bash
backend/.venv/Scripts/python.exe backend/manage.py runserver
```

**Frontend**

```bash
npm --prefix frontend start
```

Serves on http://localhost:4200 and proxies the API to Django on 8000, so the
browser only ever talks to one origin.

**The first admin account** — there are no accounts until you make one. Every
account is an admin and any admin can host (FR-H1). The login field is the
email address, so this asks for an email, not a username:

```bash
backend/.venv/Scripts/python.exe backend/manage.py createsuperuser
```

Then sign in at http://localhost:4200/admin.

**Tests**

```bash
backend/.venv/Scripts/python.exe backend/manage.py test apps
```

The frontend has tests too — the Berry Match, Dino Run and Heads Up rules,
sixty-five specs between them — but **`ng test` cannot run from this folder**. Angular's test builder writes the project's absolute
path into a generated module without quoting it, and this path has an
apostrophe in it (`amelia's first birthday`), so the bundle fails to parse
before a single spec runs. Renaming the folder to something without one fixes
it; until then the specs can only be run against a copy at a clean path.

```bash
npm --prefix frontend test -- --watch=false --browsers=ChromeHeadless
```

## On the deployed site

`deploy.sh` puts the whole project behind the server's own nginx. Two things
about the deployed site are not obvious from a laptop, and both have already
cost an afternoon.

**Django's admin is at `/django-admin/`, not `/admin/`.** The Angular
dashboard owns `/admin` in the browser (screens AD1 to AD4), and nginx hands
every path it does not recognise to the built Angular app — so `/admin/`
reaches the dashboard and never reaches Django. The path is set by
`DJANGO_ADMIN_PATH` in `docker-compose.yml` and matched by a `location` block
in `docker/nginx.conf`; locally, where nothing sits in front of Django, it
stays at `/admin/`.

**The memory timeline and the gallery are managed in the dashboard**, at
`/admin/memories` and `/admin/gallery`. The design handoff draws nav entries
for both and no screens, so for a while they were greyed out and Django's
admin was the only way in; they are built now and Django's admin is a back
door rather than the route.

| | |
|---|---|
| Write the timeline (FR-W5) | **Memories** — both languages side by side, photo upload, publish toggle |
| Look through uploads and decide | **Gallery** — the photographs as photographs, with Approve, Reject and Delete |
| Add the family's own photos | **Gallery** — they skip the queue, because you are the person who would approve them |
| Everything else guests write | **Approvals**, which holds all four kinds in one list |
| Add guests so the gallery opens to them | **Guests** |

A guest adds their own photographs through `/gallery` after typing a name on
the guest list, and those wait for approval. Photo-hunt entries are not in
the gallery screen: the host reviews them during the game on screen H4, and
a second place to approve them would be a second answer.

**Only a superuser can open Django's admin.** Every account can sign into the
dashboard, but `create_user` sets `is_staff = False`, so an account made any
way other than `createsuperuser` will be refused by `/django-admin/` while
working perfectly at `/admin`. To promote one:

```bash
docker compose exec backend python manage.py shell -c "from django.contrib.auth import get_user_model; U=get_user_model(); u=U.objects.get(email='you@example.com'); u.is_staff=u.is_superuser=True; u.save()"
```

## Where things stand

Delivery order is SRS section 10. Done so far:

- [x] **1. Visual design direction** — approved handoff in `docs/design-system/handoff/`
- [x] **2a. SCSS design system** — tokens, motifs, base, shared components
- [x] **2b. English and Swahili** — `core/i18n`, no hard-coded user-facing strings (NFR-15)
- [x] **Homepage** (FR-W1, FR-W4) — storybook chapters and the live countdown
- [x] **2c. Database** — MariaDB 11.4.14 on 3307, Django migrations applied
- [x] **2d. Event configuration, admin login, guest list** (FR-A1, FR-A2, FR-A5)
- [x] **3. Schedule and QR codes** (FR-W1)
- [x] **4. Nappy Dash** (FR-H1, FR-H2) — host controls, TV display, the sync contract
- [x] **5. Strawberry Charades** (FR-H3) — host, TV and the performer's phone
- [x] **6. Guess That Song** (FR-H4) — host with the YouTube clip, TV and team phones
- [x] **7. Berry Match** (screens A1, A2) — the arcade's front door and the first Phaser game
- [x] **8. Berry Dino Run** (screen A3) — the endless garden, and the keyboard path
- [x] **9. Berry Photo Hunt** (A6, H4, T4) — uploads, the host's review, the TV wall
- [x] **10. Berry Heads Up** (A4, A5) — tilt to answer, with buttons that always work
- [x] **11. The keepsake screens** (W3–W8) and the dashboard's approvals and game config (AD3, AD4)

### What 2d covers

| | |
|---|---|
| `GET /api/event/` | public, so a guest's phone can read the date |
| `PATCH /api/event/` | admin only |
| `POST /api/auth/token/`, `/refresh/`, `GET /api/auth/me/` | JWT sign-in (FR-A1) |
| `/api/guests/`, `/api/guests/<id>/` | the guest list (FR-A2), admin only |
| `/admin/login`, `/admin/guests`, `/admin/event` | screens AD1 and AD2, plus event config |

### What 3 covers

| | |
|---|---|
| `GET /api/schedule/` | public, unpaginated — a party schedule is a handful of lines |
| `POST /api/schedule/`, `/api/schedule/<id>/` | admin only |
| `GET /api/qr/<target>.svg` | an SVG code for one printed card |
| `/schedule` | screen W1, the guest timeline |
| `/admin/qr` | the printable sheet of cards |

The schedule editor sits on the **Event & schedule** screen, because the
design's sidebar has one section for both. Each line is written in both
languages side by side rather than behind a tab, so a line with no Swahili yet
is visible at a glance — the guest page falls back to English, which is easy
to miss otherwise.

The five sample lines from the design ship as a starting point, in a data
migration that runs only when the schedule is empty. Edit or delete them.

**QR codes are built from the site address on the event screen, not from the
machine that opens the page.** With no address set, the sheet refuses to draw
anything and says why: a card printed from a laptop pointing at `localhost`
would be worthless on the day. Set it before printing.

The event row is the single source for the party's date, so the homepage
countdown follows it rather than a constant in the Angular source. The date
line under the title is two hand-written columns, one per language, because
Swahili counts the hours from dawn — 1:00 pm is "saa saba mchana", which no
date formatter produces. **It does not follow the start time: change it
yourself if you move the party.**

A guest's name is the gallery's key (FR-W6), so guest names must be unique
after folding away case, spacing and accents. A clash is refused with the name
it clashed with, and the dashboard phrases that in the language on screen.

### What 4 covers

| | |
|---|---|
| `GET /api/games/nappy-dash/leaderboard/` | public — the TV reads it without a token |
| `POST /api/games/nappy-dash/attempts/` | record a run; answers with the new board |
| `DELETE /api/games/nappy-dash/attempts/<id>/` | undo one |
| `/host`, `/host/nappy-dash` | screen H1, admin only |
| `/tv/nappy-dash` | screen T1, no sign-in — a television only listens |
| `ws/session/nappy-dash/` | the host-to-TV contract (SRS 8.2) |

Open the host screen from the dashboard sidebar ("Open host controls"), then
the TV display from the bar at the top of it. The TV opens in a new window
because the host screen holds the running clock and has to stay put.

How the two screens stay in step, why the socket is open to listeners but
closed to anything they send, and why the channel layer is in memory:
[docs/architecture/0005-party-sync.md](docs/architecture/0005-party-sync.md).

**Every attempt is kept; the leaderboard shows each changer's best one.** The
design prototype replaced a name's row with their newest attempt, which at a
real party means somebody who fumbles a second go loses a good first run while
a board headed "Fastest changers" shows something that is not the fastest.
Names are folded the same way guest names are, so "Baba Joh" and "baba joh"
are one changer — the board shows the spelling from the run it is displaying.

A run can be taken off the board from its row, and the run just recorded can be
undone from beside the clock. Both exist: the board only shows a changer's best
time, so a stop pressed by accident on a clock left running produces an attempt
that never appears there and is reachable from nowhere else.

### What 5 covers

| | |
|---|---|
| `GET /api/games/teams/` | public — names and scores, for the TV |
| `POST /api/games/teams/`, `PATCH`/`DELETE` `/api/games/teams/<id>/` | admin |
| `GET /api/games/charades/scoreboard/` | public |
| `GET /api/games/charades/categories/` | admin — how many prompts are left in each |
| `GET /api/games/charades/draw/` | admin, `no-store` — the next prompt |
| `POST /api/games/charades/rounds/` | record a round; answers with the new scoreboard |
| `DELETE /api/games/charades/rounds/<id>/` | undo one |
| `/host/charades` | screen H2, admin only |
| `/tv/charades` | screen T2 |
| `/play/charades` | screen A7, the performer's phone — no sign-in |

**Tapping a category is what starts a round.** It draws a prompt, sends it to
the performer's phone and starts the clock in one move; the design gives this
screen no start button, and a round needing two taps is a round somebody starts
late. Correct, Incorrect, Skip and the clock running out all end the round and
all write a record, so the scoreboard is a history of the party rather than a
tally being kept in step by hand. A skip keeps the clock running and swaps the
prompt.

**The prompt never reaches the TV.** It is delivered to the performer's phone
alone, so there is nothing on the TV to hide — not in the template, not in that
window's traffic. Only one phone holds the role: a second claim takes it, and
puts its own name on the host's screen, which is what stops a guest quietly
listening in for the prompts.

A round will still run with no phone claimed. A phone can go flat, and a host
who can see the prompt behind **Peek** can whisper it and carry on.

**Teams and prompts ship seeded** — three teams and 63 prompts, two easy, three
medium and two hard in each of the nine categories, in both languages. They live
in `apps/games/charades/prompts.py`, and the rule for adding one is written at
the top of it: **a prompt is a concrete, well-known thing one person can mime
and a team can shout** — an elephant, a bicycle, a broom. Not a scene. The first
bank was full of little scenes and they were unplayable; the performer could not
find a place to start and the team had no word to shout even when they knew
exactly what was being acted. The team
names are from the design's mockup and are meant to be replaced: until the games
config screen (AD4) exists, rename them in the Django admin at
http://localhost:8000/admin/games/team/, where the prompts can be edited too.

### What 6 covers

| | |
|---|---|
| `GET /api/games/scoreboard/` | public — every team's total across every game |
| `GET`/`POST` `/api/games/songs/` | the playlist. **Admin only: it is the answers** |
| `PATCH`/`DELETE` `/api/games/songs/<id>/` | admin |
| `POST /api/games/songs/<id>/embed-check/` | record whether a clip will actually play |
| `POST /api/games/songs/guesses/` | public — a team's phone has no sign-in |
| `GET /api/games/songs/guesses/` | admin — the host's list |
| `POST /api/games/songs/guesses/<id>/judge/` | the tick or the cross |
| `GET /api/games/songs/rounds/` | admin — the round history |
| `/host/guess-that-song` | screen H3, admin only |
| `/tv/guess-that-song` | screen T3 |
| `/play/guess-that-song` | screen A8, a team's phone |

**The playlist is empty, on purpose.** Which fifteen songs to use is still an
open question in the SRS, and a seeded playlist would be fifteen guesses at
somebody else's party. Add them at
http://localhost:8000/admin/games/song/ — paste a YouTube link into the id
field and the id is taken out of it.

**Then play every clip once before the party.** A rights holder can block
embedding per video, and nothing says so in advance: the player only reports it
when asked to play. The host screen records what it learns, so the playlist
reads "Plays here" or "Will not play here" per song. Rehearsing is what fills
that column in.

The clip plays on the host's laptop and never on the TV: YouTube requires an
embedded player to stay visible and unobscured, and a second embed on the TV
would play the same clip a beat out of step. At the reveal the TV shows the
title and artist as text. Until then **the answer is in no message any other
screen receives** — not the TV's, not a phone's.

A tick awards one point for each half of the answer the team filled in, so the
round history can say "R1 · Cherries (artist)" and mean one point. Why that
rather than the design's flat "+1", and the rest of the reasoning:
[docs/architecture/0006-youtube-clips.md](docs/architecture/0006-youtube-clips.md).

Scores are one number per team across every game: a point won at charades and a
point won on a song go to the same place, and there is one endpoint that answers
for it.

### What 7 covers

| | |
|---|---|
| `GET /api/games/berry-match/levels/` | public — a guest's phone holds no token |
| `POST`/`PATCH`/`DELETE` on levels | admin |
| `GET /api/games/berry-match/scores/` | public, `?level=n` to narrow it |
| `POST /api/games/berry-match/scores/` | public — saving answers with the new board |
| `DELETE /api/games/berry-match/scores/<id>/` | admin |
| `/arcade` | screen A1, the arcade's front door |
| `/arcade/berry-match` | screen A2 |

The arcade home lists all seven games with equal weight, as the design does.
Three of them are run by the host on the TV and say so rather than opening a
screen that is not the guest's; the three not built yet say that instead.

**The rules are not in the Phaser scene.** The board, the matching, the
specials and the cascades are plain TypeScript in
`core/games/berry-match/engine.ts`, which is why they have tests: boards are
written out by hand and checked, and one spec plays two hundred real moves and
verifies after every one that the board is full, that nothing is left matched
and that the points are exactly `pieces × 10 × chain`.

**Nothing about a swap goes to the server**, so a saved score is what somebody
said they scored. Impossibilities are refused; the rest is trusted, and an
admin can delete a row. Why that, what the three specials do, where the level
ladder came from and how Phaser is kept out of Angular's change detection:
[docs/architecture/0007-berry-match.md](docs/architecture/0007-berry-match.md).

**Five levels ship seeded and the numbers are a first guess.** They raise the
goal and leave the moves at eighteen. Tune them at
http://localhost:8000/admin/games/berrymatchlevel/ after actually playing
level five.

The "♪ On" switch in the HUD makes its own sounds with WebAudio rather than
playing a file, because no sound has been licensed yet (NFR-7) and a switch
that turns nothing on or off is worse than no switch.

### What 8 covers

| | |
|---|---|
| `GET /api/games/dino-run/rules/` | public — the scoring rule the engine is handed |
| `GET /api/games/dino-run/scores/` | the board, and the day's best run |
| `POST /api/games/dino-run/scores/` | save a run; answers with the new board |
| `DELETE /api/games/dino-run/scores/<id>/` | take one off, admin only |
| `/arcade/dino-run` | screen A3 |

**No obstacle is ever dealt closer to the one before it than a jump can
cross.** A runner that can deal an impossible pair is not hard, it is broken,
and the player cannot tell the difference — they just lose and blame
themselves. The spacing is worked out from the jump's own physics, and a spec
plays four minutes with a player who times every jump and checks they are
still running. The rules are plain TypeScript in `core/games/dino-run/`, apart
from Phaser, which is what makes nineteen specs like that possible.

**The scoring rule is served, not copied.** A metre is a point, a strawberry
ten and a golden berry fifty — and both the HUD and the server need those
numbers, so they come from `/rules/` rather than being written out twice. A
saved run is refused if its own figures cannot all be true at once; beyond
that it is trusted, as Berry Match is.

**This screen can be played from a keyboard**, which Berry Match cannot:
ArrowUp jumps whatever has the focus, and Space and Enter jump unless a field
or a button has it.

The five pacing numbers — start speed, how fast it rises, the top speed, the
grace before the first obstacle, how often berries come — are a first guess in
`engine.ts`, fitted to the design's screen rather than to a child. A runner has
no levels, so there is nothing to tune in the admin; tuning them means editing
those constants.

Why the world runs on a fixed timestep, what the server can and cannot know
about a run, the MariaDB date lookup that silently finds nothing, and why the
language switch is in the top bar:
[docs/architecture/0008-dino-run.md](docs/architecture/0008-dino-run.md).

### What 9 covers

| | |
|---|---|
| `GET /api/games/photo-hunt/missions/` | public — the list of things to photograph |
| `GET /api/games/photo-hunt/mine/?name=&team=` | public — one hunter's own progress |
| `GET /api/games/photo-hunt/board/` | public — the leaderboard and the approved photos |
| `POST /api/games/photo-hunt/entries/` | **public** — a guest sends a photograph in |
| `GET /api/games/photo-hunt/entries/?status=` | **admin** — the review queue |
| `POST /api/games/photo-hunt/entries/<id>/review/` | admin — Approve or Reject |
| `/arcade/photo-hunt` | screen A6, a guest's phone |
| `/host/photo-hunt` | screen H4, the review grid |
| `/tv/photo-hunt` | screen T4, the polaroid wall |

**The permissions run backwards here.** A guest with no sign-in has to be able
to *send* a photograph, and nobody but the host may *read* the ones waiting —
a list of unapproved photos is exactly what "nothing shows until you approve
it" is about.

**Every upload is stored three times** — the full-quality original, a 1600px
copy for screens, and a 480px thumbnail. Screens only load the small two; a
download link only ever points at the original, so a guest saving their own
photograph gets the photograph and the TV still is not asked to move 6 MB a
tile. A JPEG that needs no rotation keeps its exact pixels — its metadata is
cut out of the byte stream and nothing is re-encoded — and only a rotated or
non-JPEG upload goes through an encoder, at quality 95.

**What is removed is the metadata, not the picture.** The EXIF a phone
attaches includes the GPS coordinates of the house. The orientation is applied
first, because it lives in the tag being thrown away, and the files are saved
under random names, because Django serves `media/` as plain files and an API
that refuses to name a file cannot protect one whose name can be guessed.

A mission pays once however many of its photos are approved, and the hunt's
board is its own: it includes guests who never joined a team.
[docs/architecture/0009-photo-hunt.md](docs/architecture/0009-photo-hunt.md).

### What 10 covers

| | |
|---|---|
| `GET /api/games/heads-up/rules/` | public — what a pass costs, and the round lengths |
| `GET /api/games/heads-up/categories/` | public — the ten chips and what is in them |
| `GET /api/games/heads-up/deck/?category=&difficulty=` | public, `no-store` — a round's words |
| `GET`/`POST` `/api/games/heads-up/scores/` | public — the board, and saving a round |
| `GET`/`POST` `/api/games/heads-up/words/` | the word bank; **admin to write** |
| `/arcade/heads-up` | screens A4 and A5 |

**The tilt has never been tested on a real forehead**, and cannot be from a
laptop. The reading it acts on is derived and unit-tested — it uses
`cos(beta)·cos(gamma)`, which is independent of the compass and of which way
the phone was turned into landscape — but down meaning "got it" is unverified.
So the on-screen buttons are not a fallback: they are always there, and screen
A4 offers "Start with buttons" beside "Allow motion & start".

Ninety words ship seeded across ten categories, in
`apps/games/heads_up/words.py`. **Every one is a thing a room full of people can
describe out loud** — animals they have seen, food they have eaten, things in the
house. Difficulty is how long a word takes to describe, not how obscure it is.
A round is dealt a whole deck rather than a word at a time, and a thin difficulty
widens to its category so a round cannot end by running out.
[docs/architecture/0010-heads-up.md](docs/architecture/0010-heads-up.md).

### What 11 covers

| | |
|---|---|
| `GET`/`POST` `/api/memories/` | the timeline; public to read, admin to write |
| `POST /api/gallery/open/` | the name check (FR-W7) |
| `GET`/`POST` `/api/gallery/photos/?name=&album=` | the grid, and adding to it |
| `GET`/`POST` `/api/guestbook/`, `/api/wishes/` | approved rows; anyone may write |
| `GET`/`POST` `/api/predictions/`, `/api/predictions/questions/` | the four questions and the answers |
| `GET /api/approvals/`, `POST /api/approvals/<kind>/<id>/` | **admin** — the one queue |
| `GET`/`POST` `/api/games/charades/prompts/` | **admin in both directions** |
| `/memories`, `/gallery`, `/guestbook`, `/predictions`, `/wishes` | screens W3 to W8 |
| `/admin/approvals`, `/admin/games` | screens AD3 and AD4 |

**Nothing a guest writes is visible to anybody until an admin approves it** —
not to other guests, and not on the page the guest wrote it on. The four kinds
share one shape (`apps/moderation.py`) and one queue (`apps/approvals.py`), so
screen AD3 is a list with two buttons per row rather than four screens.

**The gallery's name check is a soft gate and the code says so.** Anybody who
knows a guest's name can type it and get in; there is no password, because the
design does not ask for one. What it buys is that the gallery is not simply
open, and the check is enforced on every endpoint rather than only on the way
in. There is a test asserting the gate's openness as a property, so nobody
later mistakes it for security.

The admin's game config screen is one table used six times, driven by a column
spec per tab. Charades prompts are the one game's content that is admin-only
to *read*: a prompt stops being a game the moment the wrong person sees it.
[docs/architecture/0011-keepsakes.md](docs/architecture/0011-keepsakes.md).

## Notes carried over from the design

The design handoff overrides three things in the SRS:

- **No invitation page and no RSVP** (FR-W2, FR-W3 dropped) — invitations are by word of mouth
- **No picnic guide** (FR-W11 dropped) — catered food in decorated tents
- The homepage groups sections into four storybook chapters

All artwork is currently a **striped placeholder**. Per NFR-7 every image, sprite,
icon and sound must be replaced with something licensed for free personal use, with
its source and licence recorded before the party.

The Swahili copy **needs a native speaker's review**. The guest-facing copy came
from the design handoff; the dashboard, schedule, host and arcade copy in
`core/i18n/translations.ts` was written for this build and has had no review at
all. The host and game strings matter more than most: the TV takes its language
from the host and guests read it across the garden, and **the 63 charades
prompts and the 90 Heads Up words are read off a phone by a guest, mid-party,
with their team watching**. Song titles and artists are not translated at all —
a song's name is its name.

## Before this leaves the laptop

- Root on the development MariaDB instance has no password — see the end of
  [0003-database-version.md](docs/architecture/0003-database-version.md)
- `DJANGO_DEBUG` must be false, and `DJANGO_SECRET_KEY` must be the generated
  one, not the placeholder in `.env.example`
- **Set the site address** on the event screen, then print the QR cards from
  `/admin/qr` — the codes are built from it
- Play the three arcade games on a real phone and tune them: the five Berry
  Match levels and the hunt's missions from `/admin/games`, and the five Dino
  Run pacing constants in `core/games/dino-run/engine.ts`. None has been
  played by a child
- **Hold a phone to your forehead and check Heads Up.** Down should mean "got
  it" and up should mean "pass". The reading is derived and tested but has
  never met a real device; if it is backwards, flip the sign of `lean` in
  `core/games/heads-up/engine.ts`. The on-screen buttons work either way
- Write the memory timeline (`/admin/memories` does not exist — use
  http://localhost:8000/admin/memories/memory/) and add the guest list, or
  the gallery lets nobody in
- Add the song playlist from `/admin/games`, then play every clip once: a
  rights holder can block embedding per video and nothing says so in advance
