# Our Little Berry

A strawberry-themed web app for **Amelia's first birthday** — Sunday 13 December 2026,
10:00 am East Africa Time, Arusha. A keepsake website guests visit before and after the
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

The frontend has tests too — the Berry Match and Dino Run rules, forty specs
between them — but **`ng test` cannot run from this folder**. Angular's test builder writes the project's absolute
path into a generated module without quoting it, and this path has an
apostrophe in it (`amelia's first birthday`), so the bundle fails to parse
before a single spec runs. Renaming the folder to something without one fixes
it; until then the specs can only be run against a copy at a clean path.

```bash
npm --prefix frontend test -- --watch=false --browsers=ChromeHeadless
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
- [ ] 9–11. The remaining two games and the photo hunt, in SRS order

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
Swahili counts the hours from dawn — 10:00 am is "saa nne asubuhi", which no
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
medium and two hard in each of the nine categories, in both languages. The team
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
prompts are read off a phone by a guest, mid-party, with their team watching**.
Song titles and artists are not translated at all — a song's name is its name.

## Before this leaves the laptop

- Root on the development MariaDB instance has no password — see the end of
  [0003-database-version.md](docs/architecture/0003-database-version.md)
- `DJANGO_DEBUG` must be false, and `DJANGO_SECRET_KEY` must be the generated
  one, not the placeholder in `.env.example`
- **Set the site address** on the event screen, then print the QR cards from
  `/admin/qr` — the codes are built from it
- Play both arcade games on a real phone and tune them: the five Berry Match
  levels in the admin, the five Dino Run pacing constants in
  `core/games/dino-run/engine.ts`. Neither has been played by a child
