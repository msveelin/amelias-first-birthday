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
  src/app/core/    i18n, countdown, API client
  src/app/features/ one folder per feature; games under features/arcade/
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

**Frontend**

```bash
npm --prefix frontend start
```

Serves on http://localhost:4200.

**Backend**

```bash
backend/.venv/Scripts/python.exe backend/manage.py runserver
```

**Database** — MariaDB 11.4.14 LTS, loopback only on **port 3307**
(XAMPP keeps 3306). Start it with:

```bash
"C:/Users/ega/mariadb/mariadb-11.4.14-winx64/bin/mariadbd.exe" --defaults-file="C:/Users/ega/mariadb/data/my.ini" --standalone
```

Then `backend/.venv/Scripts/python.exe backend/manage.py migrate`.
Credentials live in `backend/.env`, which is gitignored; copy
`backend/.env.example` to start. Why 11.4 and why a ZIP build:
[docs/architecture/0003-database-version.md](docs/architecture/0003-database-version.md).

## Where things stand

Delivery order is SRS section 10. Done so far:

- [x] **1. Visual design direction** — approved handoff in `docs/design-system/handoff/`
- [x] **2a. SCSS design system** — tokens, motifs, base, shared components
- [x] **2b. English and Swahili** — `core/i18n`, no hard-coded user-facing strings (NFR-15)
- [x] **Homepage** (FR-W1, FR-W4) — storybook chapters and the live countdown
- [x] **2c. Database** — MariaDB 11.4.14 on 3307, Django migrations applied
- [ ] 2d. Event configuration, admin login, guest list
- [ ] 3. Schedule and QR codes
- [ ] 4–11. The seven games, in SRS order

## Notes carried over from the design

The design handoff overrides three things in the SRS:

- **No invitation page and no RSVP** (FR-W2, FR-W3 dropped) — invitations are by word of mouth
- **No picnic guide** (FR-W11 dropped) — catered food in decorated tents
- The homepage groups sections into four storybook chapters

All artwork is currently a **striped placeholder**. Per NFR-7 every image, sprite,
icon and sound must be replaced with something licensed for free personal use, with
its source and licence recorded before the party.

The Swahili copy came from the design handoff and **needs a native speaker's review**.
