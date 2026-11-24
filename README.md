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
  src/app/core/    i18n, countdown + event config, schedule, API client, auth
  src/app/shared/  pieces several features share (the guest page header)
  src/app/features/ one folder per feature; games under features/arcade/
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

## Where things stand

Delivery order is SRS section 10. Done so far:

- [x] **1. Visual design direction** — approved handoff in `docs/design-system/handoff/`
- [x] **2a. SCSS design system** — tokens, motifs, base, shared components
- [x] **2b. English and Swahili** — `core/i18n`, no hard-coded user-facing strings (NFR-15)
- [x] **Homepage** (FR-W1, FR-W4) — storybook chapters and the live countdown
- [x] **2c. Database** — MariaDB 11.4.14 on 3307, Django migrations applied
- [x] **2d. Event configuration, admin login, guest list** (FR-A1, FR-A2, FR-A5)
- [x] **3. Schedule and QR codes** (FR-W1)
- [ ] 4–11. The seven games, in SRS order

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

## Notes carried over from the design

The design handoff overrides three things in the SRS:

- **No invitation page and no RSVP** (FR-W2, FR-W3 dropped) — invitations are by word of mouth
- **No picnic guide** (FR-W11 dropped) — catered food in decorated tents
- The homepage groups sections into four storybook chapters

All artwork is currently a **striped placeholder**. Per NFR-7 every image, sprite,
icon and sound must be replaced with something licensed for free personal use, with
its source and licence recorded before the party.

The Swahili copy **needs a native speaker's review**. The guest-facing copy came
from the design handoff; the dashboard copy in `core/i18n/translations.ts` was
written for this build and has had no review at all.

## Before this leaves the laptop

- Root on the development MariaDB instance has no password — see the end of
  [0003-database-version.md](docs/architecture/0003-database-version.md)
- `DJANGO_DEBUG` must be false, and `DJANGO_SECRET_KEY` must be the generated
  one, not the placeholder in `.env.example`
- **Set the site address** on the event screen, then print the QR cards from
  `/admin/qr` — the codes are built from it
