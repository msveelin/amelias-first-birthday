# 0001 — The stack

**Status:** accepted · **Date:** 2026-11-23

The SRS fixes most of this: Angular with standalone components and Signals,
a custom SCSS design system, Django REST Framework, MySQL, Django Channels.
What follows is what was actually installed and why.

| Part | Chosen | Reason |
|---|---|---|
| Frontend | Angular 20 | SRS 2.2. Standalone components and Signals are the defaults in 20, so no extra configuration |
| Styling | SCSS, no Tailwind | SRS 2.2. Gingham, scalloped edges and arched windows are custom motifs; a utility framework fights them |
| Backend | Django 6.1 + DRF 3.18 | SRS 2.2 |
| Real time | Channels 4.3 with Daphne | SRS 3.1. In-memory channel layer for now; a single host laptop needs no Redis |
| Images | Pillow 13 | SRS 2.2, NFR-6 |
| Auth | SimpleJWT | FR-A1 |
| Games | Phaser 4.2 | SRS 2.2, for Berry Match and Dino Run. Added at delivery step 7; it is 297 kB over the wire, in a chunk the two games share, and arrives the first time either is opened. How it sits inside Angular: [0007](0007-berry-match.md), [0008](0008-dino-run.md) |

## Routing and code splitting

Every feature is a lazy route (`loadComponent`), so a game's code only arrives
on its own route (NFR-4). The first build confirms it: the homepage is a
27 kB chunk separate from the 1.44 MB initial bundle.

## Not used

- **Three.js.** The immersive 3D garden is out of scope (SRS 1.1). Not installed.
- **Tailwind.** Explicitly ruled out (SRS 2.2).
- **Redis.** The in-memory channel layer is enough for one host and one TV.
  Revisit only if the backend ever runs more than one process.
