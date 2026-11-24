# 0004 — Accounts are admins, and the login field is the email address

Status: accepted · 24 November 2026

## Context

FR-A1 asks for an admin sign-in with JWT. Screen AD1 shows an email and a
password, no username. FR-H1 says any signed-in admin may run the host
controls, so there is no second role to model. Guests never sign in at all:
they are identified by the name they type (FR-W6), which is the guest list's
job, not an account's.

Django's built-in `User` has a mandatory `username` alongside `email`. Keeping
it would mean carrying a second identifier that nothing uses, and writing
sign-in code that looks a user up by email while the model insists the
username is the key.

Django cannot swap `AUTH_USER_MODEL` once rows depend on it. At the time of
this decision the database held zero accounts, so this was the only moment the
change was free.

## Decision

A custom `apps.users.User`:

- `AbstractBaseUser` + `PermissionsMixin`, `USERNAME_FIELD = "email"`, no username
- `REQUIRED_FIELDS` empty, so `manage.py createsuperuser` asks only for an
  email and a password; `display_name` is optional and falls back to the part
  of the email before the `@`
- `is_staff` defaults to `True`, because every account here is an admin

Tokens come from `djangorestframework-simplejwt`. Access tokens last 8 hours
and refresh tokens 30 days, with rotation on refresh.

## Consequences

The empty database was dropped and rebuilt to apply this. Nothing was lost —
it held only Django's own tables.

The long access-token lifetime is deliberate. A host runs games for a couple of
hours on one device, and being signed out between two rounds in front of a room
of guests is worse than a long-lived token on the family laptop. The site is
not multi-tenant and holds no payment or identity data; the worst case for a
stolen token is a stranger editing a guest list.

`AUTH_USER_MODEL` is now effectively fixed. Any later change to it means a
migration written by hand.

## Still to do before the party

The admin password is the only thing guarding the approval queue and the guest
list, so it needs to be a real one, not "strawberry" as the mockup shows.
