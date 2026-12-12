# Handoff: Our Little Berry — UI design

## Overview
UI design for **Our Little Berry**, a strawberry-themed site for Amelia's first birthday (13 Dec 2026, 10:00 EAT, Arusha). It covers the public birthday website, the seven-game Strawberry Arcade, host controls, TV displays and the admin dashboard. It implements delivery step 1 of the SRS ("visual design direction and a homepage reference").

Target stack (from the SRS): Angular (standalone components, Signals, Router), a custom **SCSS** design system (no Tailwind), Django REST Framework, MySQL, Django Channels for TV sync, Phaser for Berry Match and Dino Run, GSAP and Howler.js elsewhere.

## About the design files
The `.dc.html` files are **design references built in HTML**. They are prototypes that show the intended look and behaviour, not production code. Rebuild them as Angular standalone components styled with SCSS. Open the files in a browser to view them; `support.js` must sit next to them. Every style is inline, so **inspect elements for exact values**.

- `Our Little Berry Screens.dc.html`: **all screens. This is the main reference.**
- `Our Little Berry Mockups.dc.html`: direction exploration. **Option 3a (top section) is the approved homepage.** Turns 1 and 2 are earlier rejected options; ignore them, except that 2b is the parent of 3a.

## Fidelity
**High fidelity** for layout, colour, type, spacing, radii and component treatment. Images and illustrations are striped placeholders with monospace labels. Per NFR-7, replace them with licensed art (free for personal use; record the source and licence). Sample copy (names, memories, schedule times) is placeholder content that the admin will manage.

## Content decisions made in design (override the SRS)
- **No invitation page and no RSVP** on the site. Remove FR-W2 and FR-W3 from the UI; the guest list still exists for gallery access.
- **No picnic guide.** It is a party in decorated tents with catered food. Remove FR-W11.
- The homepage groups sections into storybook "chapters":
  1. The big day: Schedule
  2. Her first year: Memory timeline, Gallery
  3. Words for Amelia: Guestbook, Wishes, Predictions
  4. Strawberry Arcade

## Design tokens
> **Superseded.** The live palette is now the four-colour party palette — `#E00000` strawberry red,
> `#FFA97B` peach, `#FFECCB` cream, `#9FED72` leaf green — with every ramp derived from those four.
> `frontend/src/styles/_tokens.scss` is the source of truth; the table below records the original
> Organic-based handoff, which the `.dc.html` design files still show.

These are based on the **Organic** design system (`_ds/.../styles.css`). Port its `:root` variables into SCSS. Strawberry red is the one added accent.

| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#f5ead8` | page ground |
| `--color-text` | `#201e1d` | ink; dark surfaces (arcade, TV, HUD, admin sidebar) |
| card cream | `#fffaf3` | cards on the ground |
| strawberry | `#c8434f` | primary buttons, numerals, active pills |
| strawberry deep | `#a8323d` (hover), `#7d222b` (text on pink) | |
| strawberry pink | `#f7e3df` (fills), `#f3a9a5` (accent on dark) | |
| sage | `--color-accent-2-*` ramp, base `#7a8a5e`, 500 `#8fa073` | secondary voice: selected segments, approve, success |
| terracotta | `--color-accent-*` ramp | "waiting / pending" states only |
| borders | `#e5d6c4` inputs; `#ecd9c6` dashed row dividers | |
| neutrals | `--color-neutral-600/700/800` | secondary text |
| radius | `--radius-lg` 28px for cards; 999px for buttons, inputs and chips; 46px for phone frames | |
| shadows | `--shadow-sm / md / lg` | |

**Type**
- Caprasimo 400: titles and numerals. Phone h1 is 32–40px; TV display text is 34–260px.
- Figtree 400–700: UI and body text, 12–16px on phone.
- Caveat 500/700: storybook asides only (chapter labels, "Once upon a time…", handwritten notes). Use it at 17–28px, never for body text or controls.

**Signature motifs**
- **Gingham:** `background-color:#f7e3df`, two `linear-gradient(rgba(200,67,79,.24) 50%, transparent 50%)` layers (one rotated 90°), `background-size:30px` (40–60px on large screens).
- **Scalloped edge** under gingham headers: `radial-gradient(circle at 12px 18px, var(--color-bg) 12px, transparent 12.5px)` with `background-size:24px 18px` and a height of 18px.
- **Arched window:** radius `120px 120px 28px 28px` with an 8px cream border.
- **Tilted keepsake cards:** rotate between −3° and 4°.

## Screens
Each screen has a `data-screen-label` and an anchor id in the Screens file.

**Homepage: Mockups file, `#3a`** (phone width, full scroll)
- Gingham header with the arched illustration and a scalloped edge.
- Caveat "Once upon a time…", the h1 "Amelia is turning one" and the date line.
- Live countdown pill (days, hours, minutes, seconds) counting to `2026-12-13T10:00:00+03:00`.
- Three chapter cards, each with a Caveat kicker, Caprasimo title, description, link pills and a round art spot.
- Dark Strawberry Arcade card with a horizontal game strip and a Play button.
- Footer.
- EN/SW toggle; the Swahili copy is in the logic class. **Have a native speaker review it.**

**Website, guest phone (section 1)**
- **W1 Schedule:** vertical timeline with times in Caprasimo red, dot plus connector, title and description.
- **W3 Memory timeline:** an age pill, then a photo card and Caveat caption, in date order.
- **W4 Gallery name check:** blurred preview, name input and "Open the gallery", plus the not-found error state (FR-W7).
- **W5 Gallery:** filter chips, a 3-column grid of mixed-radius tiles, a "waiting for approval" toast and a sticky "+ Add your photos" button.
- **W6 Guestbook:** form card (name and message), then entries as slightly rotated cards in Caveat.
- **W7 Predictions:** question cards with pill answers and "Seal my predictions".
- **W8 Wishes:** sage confirmation card, then a two-column "wishing wall".

**Arcade, guest phone (section 2)**
- **A1 Arcade home:** dark header and seven equal-weight rows, each with a type tag (Party, Solo, Hunt or Group).
- **A2 Berry Match:** dark HUD (score, goal 500, moves 18 → 11, progress bar) and a 6×7 board on a cream tray. The two selected cells carry a 3px ink ring. Special-piece legend and a chain toast. The board is the Phaser canvas.
- **A3 Dino Run:** HUD pills (score, strawberries), sound toggle, Phaser canvas area and a game-over sheet.
- **A4 Heads Up setup:** category chips, Easy/Medium/Hard segment, 30/60/90 s segment, tilt legend and "Allow motion & start". Fallback buttons appear if motion is denied.
- **A5 Heads Up playing:** landscape, full strawberry red, a 108px word, with Pass and Got-it buttons as the fallback. The results screen shows the score and correct/passed lists.
- **A6 Photo hunt:** team, points, a five-segment progress bar and mission rows with status pills (Approved = sage, Waiting = terracotta, Try again = pink, Take photo = ink).
- **A7 Charades performer phone:** dark screen with the prompt in large Caprasimo and the timer.
- **A8 Guess That Song team phone:** listening bar, title and artist inputs, and "Send our guess".

**Host (1280×800) + TV (1280×720) (section 3)**
- Host top bar: game switcher pills and connection status.
- **H1/T1 Nappy Dash: working prototype.**
  - Start runs 3‑2‑1‑GO on the TV (700ms per step, GO for 500ms), then the stopwatch in `MM:SS.hh`.
  - Pause keeps the elapsed time. Stop records the attempt and re-sorts the leaderboard. Reset clears it.
  - Use `performance.now()` deltas, not tick counting (NFR-5).
  - T1 mirrors status, name, timer, leaderboard and fastest changer. This is the WebSocket contract.
- **H2/T2 Charades:**
  - Host screen: team scores, timer and difficulty segments, category chips, the performing panel ("Prompt sent to Daudi's phone") and Correct, Incorrect, Skip and Next team buttons.
  - TV screen: red half with the team, actor and a conic timer ring; scoreboard on gingham. **The prompt never appears on the TV.**
- **H3/T3 Guess That Song:**
  - Host screen: playlist, a YouTube player **at 400×225 (minimum 200×200), never obscured**, Play / Reveal title / Reveal artist, a list of phone guesses with ✓/✕, and scores with round history.
  - TV screen: an equaliser motif, "Listen closely…" and the timer. The player shows only at the reveal.
- **H4/T4 Photo hunt:** host review grid with Approve and Reject; the TV shows approved photos as tilted polaroids beside a leaderboard.

**Admin (1280×800) (section 4)**
- Dark sidebar with pill nav and counts, plus "Open host controls" (any admin can host).
- **AD1** Sign-in (JWT).
- **AD2** Guest list: name, group, gallery opened, uploads. No RSVP column.
- **AD3** Approval queue for guestbook, wishes, predictions and photos (nothing is public until approved).
- **AD4** Game config tabs; the Songs tab has the YouTube URL, start time, clip length and an embed check.

## Interactions and states
- Buttons darken to the deep ramp step on hover; focus is `outline:2px solid` accent with a 2px offset.
- Guest submissions always show a "waiting for approval" state.
- Language switch on every guest screen; no hard-coded strings (NFR-15).
- Phone-first, portrait. TV layouts use type that can be read across a room.

## Files
- `Our Little Berry Screens.dc.html`: all screens. Data samples and the Nappy Dash timer logic are in the `class Component` script at the bottom.
- `Our Little Berry Mockups.dc.html`: homepage 3a, with EN/SW strings.
- `_ds/organic-…/styles.css`: Organic tokens to port into SCSS.
- `support.js`: runtime that lets the HTML files open in a browser. Reference only.
