# 0003 — MariaDB 11.4 LTS on port 3307

**Status:** accepted (supersedes the open blocker of 2026-11-23) · **Date:** 2026-11-24

## The problem

XAMPP ships **MariaDB 10.4.32**. Django 6.1 requires **MariaDB 10.11+**, so
`manage.py migrate` stopped with `NotSupportedError`. The connection and the
PyMySQL driver were already proven; only the server version was wrong.

## The decision

Install **MariaDB 11.4.14 LTS** alongside XAMPP rather than pin Django back
to 4.2, whose extended support ended in April 2026 and which would run
unpatched on a server reachable from the internet (SRS 2.2).

## How it was installed

The official **ZIP build**, not the MSI. This account is not an
administrator, so an MSI service install would need a UAC prompt. The ZIP
needs no elevation, and the project already starts its database by command
rather than as a service.

- Downloaded from `downloads.mariadb.org`, SHA256 verified against the
  published checksum `9d9b410e…50df` before extracting
- Server: `C:\Users\ega\mariadb\mariadb-11.4.14-winx64`
- Data: `C:\Users\ega\mariadb\data`
- **Port 3307**, so XAMPP keeps 3306 for anything else that still uses it
- `bind-address=127.0.0.1`. The generated config left this unset, which
  means every interface; on a laptop with a passwordless root that is an
  open database on any network it joins
- Django connects as **`berry`**, not root, with a generated password in
  `backend/.env` (gitignored). It is granted rights on `our_little_berry`
  and nothing else

## Verified

`migrate` applied 18 migrations, 10 tables exist, `manage.py check` reports
no issues, Django reports `berry@localhost on port 3307, 11.4.14-MariaDB`,
and the Channels `ProtocolTypeRouter` loads with its one WebSocket route.

## Left for the production server

Root on this instance has no password. That is tolerable for a loopback-only
development instance and **is not** for the personal server the site will be
deployed to: set a root password and run it as a service there.
