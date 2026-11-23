# 0003 — The database version is not settled

**Status:** OPEN — blocks all backend work · **Date:** 2026-11-23

## The problem

XAMPP on this machine ships **MariaDB 10.4.32**. **Django 6.1 requires
MariaDB 10.11 or later** (or MySQL 8.0.11+). `manage.py migrate` stops with:

    django.db.utils.NotSupportedError: MariaDB 10.11 or later is required (found 10.4.32).

The database `our_little_berry` was created successfully, so the connection,
the credentials and the PyMySQL driver are all proven. Only the server
version is wrong.

## The options

| Option | Effect | Cost |
|---|---|---|
| **Install MariaDB 11.4 LTS or MySQL 8.4 LTS** and point `DB_PORT` at it | Keeps Django 6.1 | A system install; XAMPP's MariaDB can stay for anything else that uses it |
| **Pin Django to 4.2 LTS** | Works with MariaDB 10.4 as it stands | Django 4.2's extended support **ended in April 2026**. Unpatched, on a server exposed to the internet |
| **Upgrade XAMPP** | Newer bundled MariaDB | Replaces the whole XAMPP install; affects anything else relying on it |

## Recommendation

Install a current MariaDB or MySQL alongside XAMPP. Downgrading Django by
four major versions to an unsupported release is the wrong trade for
something that will be reachable from the internet (SRS 2.2, "the site shall
run on the owner's personal server").

**This must be settled before any model, migration or endpoint is written.**
