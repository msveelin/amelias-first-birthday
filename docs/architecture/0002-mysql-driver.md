# 0002 — PyMySQL instead of mysqlclient

**Status:** accepted · **Date:** 2026-11-23

Django's first-choice MySQL driver, `mysqlclient`, is a C extension. On
Windows it needs MySQL's development headers and a matching compiler, which
this machine does not have and which would have to be installed again on the
personal server.

`PyMySQL` is pure Python and registers itself as a drop-in through
`pymysql.install_as_MySQLdb()`, called at the top of `config/settings.py`.
Django cannot tell the difference.

**Cost:** PyMySQL is slower than the C driver under load. For a party of
about fifteen guests (SRS 2.3) that difference is not measurable.

**Reversible:** drop the two lines in settings and `pip install mysqlclient`
if the server ever has a toolchain.
